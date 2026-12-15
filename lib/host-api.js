/**
 * Host HTTP API for dsh-session-delete.
 *
 * One exact, same-origin route is registered on DSH's webServer:
 *   POST /dsh-session-delete  { action: 'list' | 'trash' | 'delete' | 'restore' | 'purge', ... }
 *
 * The route uses the same loopback + same-origin fence as dsh-archive-trash.
 * Authentication is handled by DSH's web gateway; this handler only guards
 * against cross-site/remote requests that somehow reach it.
 */
import fs from 'node:fs/promises'
import path from 'node:path'

import { readSessionHeader } from './session-log.js'
import { createTrashStore, isSafeName } from './trash-store.js'

export const API_PATH = '/dsh-session-delete'
const MAX_BODY_BYTES = 1_000_000

function httpError(status, code, message) {
  const error = new Error(message)
  error.status = status
  error.code = code
  return error
}

function sendJson(res, status, body, extraHeaders = {}) {
  if (res.writableEnded || res.headersSent) return
  const data = Buffer.from(JSON.stringify(body), 'utf8')
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.setHeader('content-length', String(data.length))
  for (const [name, value] of Object.entries(extraHeaders)) res.setHeader(name, value)
  res.end(data)
}

async function readJsonBody(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    size += buf.length
    if (size > MAX_BODY_BYTES) throw httpError(413, 'body-too-large', '请求体过大')
    chunks.push(buf)
  }
  if (chunks.length === 0) return {}
  const text = Buffer.concat(chunks).toString('utf8').trim()
  if (text === '') return {}
  let parsed
  try {
    parsed = JSON.parse(text)
  } catch {
    throw httpError(400, 'bad-json', '请求体不是合法的 JSON')
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw httpError(400, 'bad-json', '请求体必须是 JSON 对象')
  }
  return parsed
}

function normalizeHostname(hostname) {
  return String(hostname || '')
    .toLowerCase()
    .replace(/^\[|\]$/g, '')
}

function isLoopbackHostname(hostname) {
  const normalized = normalizeHostname(hostname)
  return (
    normalized === 'localhost' ||
    normalized === '::1' ||
    normalized === '0:0:0:0:0:0:0:1' ||
    normalized === '127.0.0.1' ||
    normalized.startsWith('127.')
  )
}

function parseHostHeader(value) {
  if (typeof value !== 'string' || value.trim() === '') return null
  try {
    const url = new URL(`http://${value.trim()}`)
    const port = url.port || (url.protocol === 'https:' ? '443' : '80')
    return {
      hostname: normalizeHostname(url.hostname),
      port,
      raw: value.trim().toLowerCase(),
    }
  } catch {
    return null
  }
}

/**
 * Returns a rejection message, or null when the request is allowed.
 * Loopback requests are allowed; non-loopback requests are only allowed if the
 * host provides the optional `connection.requestRejection` policy hook.
 */
function rejectRequest(ctx, req) {
  const headers = req.headers || {}
  const host = parseHostHeader(headers.host)
  const loopbackHost = host !== null && isLoopbackHostname(host.hostname)
  const originHeader = headers.origin

  if (originHeader !== undefined) {
    if (String(originHeader).toLowerCase() === 'null') return '跨站请求被拒绝'
    let origin
    try {
      origin = new URL(String(originHeader))
    } catch {
      return '跨站请求被拒绝'
    }
    const originPort = origin.port || (origin.protocol === 'https:' ? '443' : '80')
    if (
      !host ||
      normalizeHostname(origin.hostname) !== host.hostname ||
      originPort !== host.port
    ) {
      return '跨站请求被拒绝'
    }
  }

  if (String(headers['sec-fetch-site'] || '').toLowerCase() === 'cross-site') {
    return '跨站请求被拒绝'
  }

  if (!loopbackHost) {
    let connection = null
    try {
      connection = ctx?.get?.('connection') ?? null
    } catch {
      connection = null
    }
    if (connection && typeof connection.requestRejection === 'function') {
      try {
        const reason = connection.requestRejection(req)
        if (reason) return String(reason)
      } catch {
        return '请求被拒绝'
      }
    } else {
      return '仅允许本机访问'
    }
  }

  return null
}

function getService(ctx, name) {
  try {
    return ctx?.get?.(name) ?? null
  } catch {
    return null
  }
}

const TRASH_FILTER_MARK = Symbol.for('dsh-session-delete.trash-filter')

/**
 * hide rows whose files already sit in the recycle bin.
 *
 * A trashed session normally stays live in the host (its agent and write
 * handles are left alone so a same-process restore keeps working). The live
 * SessionStore and SessionQuery therefore keep reporting it, which would make
 * a list refresh or a page reload resurrect its sidebar row. Filter trashed
 * ids out of `sessionQuery.listSessions`, which is the source for both the
 * remote `session.list` and cold lists, without detaching the session.
 */
function ensureTrashVisibilityFilter(ctx, store) {
  const query = getService(ctx, 'sessionQuery')
  if (!query || typeof query.listSessions !== 'function' || query[TRASH_FILTER_MARK]) return false
  const original = query.listSessions
  const filtered = async function listSessionsWithoutTrash(...args) {
    const records = await original.apply(this, args)
    if (!Array.isArray(records) || records.length === 0) return records
    let entries = []
    try {
      entries = await store.listEntries()
    } catch {
      return records
    }
    if (!Array.isArray(entries) || entries.length === 0) return records
    const trashed = new Set(entries.map((entry) => entry.sessionId).filter(Boolean))
    if (trashed.size === 0) return records
    return records.filter((record) => {
      const id = record?.header?.id ?? record?.sessionId ?? record?.id
      return typeof id !== 'string' || !trashed.has(id)
    })
  }
  try {
    Object.defineProperty(query, TRASH_FILTER_MARK, { value: true, configurable: true })
  } catch {
    query[TRASH_FILTER_MARK] = true
  }
  query.listSessions = filtered
  return true
}

function isSessionRunning(ctx, sessionId) {
  try {
    return getService(ctx, 'agents')?.get?.(sessionId)?.status === 'running'
  } catch {
    return false
  }
}

function isSessionBlank(ctx, sessionId) {
  try {
    const agents = getService(ctx, 'agents')
    const live = agents?.get?.(sessionId)
    if (!live?.session || typeof agents?.turnBoundaryOf !== 'function') return false
    const boundary = agents.turnBoundaryOf(live.session)
    return boundary?.openTurnStartSeq === null && boundary?.lastTurn === 0
  } catch {
    return false
  }
}

/** Collect a session's header and display title from the running host, falling back to disk. */
async function describeSession(ctx, store, sessionId) {
  let header = null
  let title = ''
  const query = getService(ctx, 'sessionQuery')

  if (query) {
    try {
      if (typeof query.listSessions === 'function') {
        const records = await query.listSessions()
        if (Array.isArray(records)) {
          for (const record of records) {
            const candidate = record?.header
            if (candidate && String(candidate.id ?? '') === sessionId) {
              header = candidate
              break
            }
          }
        }
      }
    } catch {
      // metadata is best effort; the disk header below is authoritative
    }

    try {
      if (typeof query.readTitleSnapshots === 'function') {
        const results = await query.readTitleSnapshots([sessionId])
        if (Array.isArray(results)) {
          for (const result of results) {
            if (result?.status !== 'fulfilled') continue
            const resultId = String(result.sessionId ?? result?.value?.session?.id ?? '')
            if (resultId !== sessionId) continue
            const value = result.value?.title?.title
            if (typeof value === 'string') title = value
            if (!header && result.value?.session) header = result.value.session
          }
        }
      }
    } catch {
      // title is optional
    }
  }

  if (!header || !header.cwd) {
    try {
      const dir = await store.findSessionDir(sessionId)
      if (dir) {
        const diskHeader = await readSessionHeader(dir)
        if (diskHeader) header = { ...(header || {}), ...diskHeader }
      }
    } catch {
      // best effort
    }
  }

  return { header: header || {}, title, cwd: String(header?.cwd ?? '') }
}

async function unarchiveSession(ctx, sessionId) {
  try {
    const registry = getService(ctx, 'workspaceRegistry')
    if (typeof registry?.unarchiveSession === 'function') {
      await registry.unarchiveSession(sessionId)
    }
  } catch {
    // Archiving is an admission/UX gate, not part of the file move; a failure
    // here must not roll back a successful trash/delete operation.
  }
}

/**
 * A blank Session is reused by `session.create` while its client still holds a
 * stale id. Archiving it before removal makes the host's `reusable` check
 * return false, so the next New Session mints a fresh id instead of reopening
 * the directory we just moved away.
 */
async function archiveBlankForRemoval(ctx, sessionId, body) {
  try {
    const registry = getService(ctx, 'workspaceRegistry')
    if (typeof registry?.archiveSession !== 'function') return false
    const archived = Array.isArray(registry.archivedSessionIds) ? registry.archivedSessionIds : []
    if (archived.includes(sessionId)) return true
    if (body?.blank !== true && !isSessionBlank(ctx, sessionId)) return false
    await registry.archiveSession(sessionId)
    return true
  } catch (error) {
    console.warn(
      '[dsh-session-delete] could not archive the blank session before removal:',
      error?.message || error,
    )
    return false
  }
}

async function refreshSessionList(ctx) {
  const sessions = getService(ctx, 'sessions')
  if (sessions) {
    for (const method of ['refresh', 'reload', 'list']) {
      if (typeof sessions[method] === 'function') {
        try {
          await sessions[method]()
        } catch {
          // Keep probing; older/newer hosts may expose a different method.
        }
      }
    }
  }
  try {
    const query = getService(ctx, 'sessionQuery')
    if (typeof query?.listSessions === 'function') await query.listSessions()
  } catch {
    // Listing is a warm-up only; UI updates are driven by api-session events.
  }
}

function emitHostEvent(ctx, name, payload) {
  try {
    if (typeof ctx?.emit === 'function') ctx.emit(name, payload)
  } catch {
    // Event delivery must not fail the underlying filesystem operation.
  }
}

/**
 * Permanently deleting a session that is still live in this host process needs
 * its SessionStore entry detached first: that drains and closes the persistence
 * write handle (`session/disposed`), removes it from `session.list`, and lets
 * the file deletion go through. Trash deliberately does not detach the live
 * Session because restoring it in the same process has to keep that agent
 * usable; the client hides trashed rows until they are restored or the host
 * restarts.
 */
function detachLiveSession(ctx, sessionId) {
  try {
    const sessions = getService(ctx, 'sessions')
    if (!sessions) return false
    const store = sessions.store
    const entry = store && typeof store.get === 'function' ? store.get(sessionId) : null
    if (entry && typeof entry.detach === 'function') {
      entry.detach()
      return true
    }
  } catch (error) {
    console.warn(
      '[dsh-session-delete] could not detach the live session before deleting:',
      error?.message || error,
    )
  }
  return false
}

/**
 * DSH keeps one projection-cache document per session under
 * `<DSH_HOME>/storages/session_projcache/sessions/<id>.json`. The cache has no
 * eviction API and writes a final checkpoint asynchronously on
 * `session/disposed`, so permanent delete/purge removes the document
 * out-of-band after that write settles. It is best effort: a failed cleanup
 * must never turn a successful session deletion into an error.
 */
function projectionCacheFile(store, sessionId) {
  if (!store || typeof store.home !== 'string' || !isSafeName(sessionId)) return null
  return path.join(store.home, 'storages', 'session_projcache', 'sessions', `${sessionId}.json`)
}

async function removeProjectionCache(store, sessionId) {
  const file = projectionCacheFile(store, sessionId)
  if (!file) return
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await fs.rm(file, { force: true })
    } catch {
      // best effort
    }
    await new Promise((resolve) => setTimeout(resolve, attempt === 0 ? 80 : 120))
    try {
      await fs.access(file)
    } catch {
      return
    }
  }
}

function summaryForRestoredSession(sessionId, header, meta) {
  const createdAt = Number(header?.createdAt) > 0 ? Number(header.createdAt) : Number(meta?.createdAt) > 0 ? Number(meta.createdAt) : Number(meta?.deletedAt) > 0 ? Number(meta.deletedAt) : Date.now()
  const cwd = typeof header?.cwd === 'string' && header.cwd ? header.cwd : typeof meta?.cwd === 'string' ? meta.cwd : ''
  const parentSessionId = header?.parentSession ?? meta?.parentSessionId
  const origin = header?.origin ?? meta?.origin
  const title = typeof meta?.title === 'string' ? meta.title.trim() : ''
  return {
    sessionId,
    updatedAt: createdAt,
    agentAvailable: false,
    formatStatus: 'current',
    running: false,
    blank: false,
    ...(cwd ? { cwd } : {}),
    ...(parentSessionId ? { parentSessionId: String(parentSessionId) } : {}),
    ...(origin ? { origin: String(origin) } : {}),
    // The removed summary's projection store is discarded with the row, so
    // seed the title again with the restored summary; otherwise the immediate
    // row falls back to "未命名" until a later list refresh fills it.
    ...(title
      ? { projections: { kind: 'cached', asOfSeq: 0, values: { title } } }
      : {}),
  }
}

async function handleTrash(ctx, store, body, res) {
  const sessionId = typeof body.sessionId === 'string' ? body.sessionId : ''
  if (!isSafeName(sessionId)) throw httpError(400, 'bad-session', '会话 ID 无效')
  if (isSessionRunning(ctx, sessionId)) {
    throw httpError(409, 'session-running', '会话正在运行，请先停止后再删除')
  }

  // Keep the session archived while it sits in the trash. Restore unarchives
  // it again; until then a stale client reference cannot reuse a blank id.
  await archiveBlankForRemoval(ctx, sessionId, body)

  const described = await describeSession(ctx, store, sessionId)
  const requestedTitle = typeof body.title === 'string' ? body.title.trim().slice(0, 300) : ''
  const title = requestedTitle || described.title
  const result = await store.moveToTrash(sessionId, {
    title,
    cwd: described.cwd,
    header: described.header,
  })

  emitHostEvent(ctx, 'api-session/removed', sessionId)
  await refreshSessionList(ctx)

  sendJson(res, 200, {
    ok: true,
    entryId: result.entryId,
    sessionId,
    title: result.meta.title,
  })
}

async function handleDelete(ctx, store, body, res) {
  const sessionId = typeof body.sessionId === 'string' ? body.sessionId : ''
  if (!isSafeName(sessionId)) throw httpError(400, 'bad-session', '会话 ID 无效')
  if (isSessionRunning(ctx, sessionId)) {
    throw httpError(409, 'session-running', '会话正在运行，请先停止后再删除')
  }

  // A blank session id must not stay reusable while the row is disappearing
  // from the client; archive it first and leave the archive marker in place.
  await archiveBlankForRemoval(ctx, sessionId, body)

  // Permanent delete: detach the live Session before removing its files so the
  // write handle closes cleanly and a later list refresh cannot resurrect it.
  detachLiveSession(ctx, sessionId)
  const result = await store.deleteSession(sessionId)
  emitHostEvent(ctx, 'api-session/removed', sessionId)
  await refreshSessionList(ctx)
  await removeProjectionCache(store, sessionId)

  sendJson(res, 200, {
    ok: true,
    sessionId,
    bytes: result.bytes,
  })
}

async function handleRestore(ctx, store, body, res) {
  const entryId = typeof body.entryId === 'string' ? body.entryId : ''
  if (!isSafeName(entryId)) throw httpError(400, 'bad-entry', '回收站条目无效')

  const result = await store.restoreEntry(entryId)
  const summary = summaryForRestoredSession(result.sessionId, result.header, result.meta)

  await unarchiveSession(ctx, result.sessionId)
  // Keep both events: `added` merges with the cached summary, `removed` would
  // wrongly delete it. The archive format uses `api-session/added` for restore.
  emitHostEvent(ctx, 'api-session/added', summary)
  await refreshSessionList(ctx)

  sendJson(res, 200, {
    ok: true,
    entryId,
    sessionId: result.sessionId,
    summary,
    ...(result.cleanupWarning ? { cleanupWarning: true } : {}),
  })
}

async function handlePurge(store, body, res) {
  const all = body.all === true
  let entryId = ''
  if (!all) {
    entryId = typeof body.entryId === 'string' ? body.entryId : ''
    if (!isSafeName(entryId)) throw httpError(400, 'bad-entry', '回收站条目无效')
  }

  const knownEntries = await store.listEntries().catch(() => [])
  const sessionByEntry = new Map(knownEntries.map((entry) => [entry.entryId, entry.sessionId]))
  const result = await store.purgeEntries(all ? { all: true } : { entryId })
  if (!all && result.purged.length === 0 && result.failed.length > 0) {
    const failure = result.failed[0]
    const status = failure.code === 'not-found' ? 404 : 500
    throw httpError(status, failure.code || 'purge-failed', failure.error)
  }

  for (const purgedEntryId of result.purged) {
    const sessionId = sessionByEntry.get(purgedEntryId)
    if (sessionId) await removeProjectionCache(store, sessionId)
  }

  sendJson(res, 200, {
    ok: true,
    purged: result.purged,
    failed: result.failed,
  })
}

export function createHandler(ctx, store) {
  return async function handleSessionDeleteRequest(req, res) {
    try {
      // Installed lazily as well: the sessionQuery service may not be ready
      // when the plugin is first applied, but it always is by request time.
      ensureTrashVisibilityFilter(ctx, store)
      const rejection = rejectRequest(ctx, req)
      if (rejection) {
        sendJson(res, 403, { ok: false, code: 'forbidden', error: rejection })
        return
      }

      let action = 'list'
      let body = {}

      if (req.method === 'GET') {
        let url
        try {
          url = new URL(req.url || API_PATH, 'http://127.0.0.1')
        } catch {
          throw httpError(400, 'bad-request', '请求地址无效')
        }
        action = url.searchParams.get('action') || 'list'
        if (action !== 'list') {
          sendJson(res, 405, { ok: false, code: 'method-not-allowed', error: '该操作需要 POST 请求' })
          return
        }
      } else if (req.method === 'POST') {
        body = await readJsonBody(req)
        action = typeof body.action === 'string' && body.action ? body.action : 'list'
      } else {
        sendJson(res, 405, { ok: false, code: 'method-not-allowed', error: '仅支持 GET / POST' })
        return
      }

      if (action === 'list') {
        const entries = await store.listEntries()
        sendJson(res, 200, { ok: true, entries })
        return
      }
      if (action === 'trash') {
        await handleTrash(ctx, store, body, res)
        return
      }
      if (action === 'delete') {
        await handleDelete(ctx, store, body, res)
        return
      }
      if (action === 'restore') {
        await handleRestore(ctx, store, body, res)
        return
      }
      if (action === 'purge') {
        await handlePurge(store, body, res)
        return
      }
      throw httpError(400, 'bad-action', `未知操作：${action}`)
    } catch (error) {
      const status = Number.isInteger(error?.status) ? error.status : 500
      const code = typeof error?.code === 'string' && error.code ? error.code : 'internal'
      const message = error?.message || '服务器内部错误'
      if (!res.writableEnded && !res.headersSent) {
        sendJson(res, status, { ok: false, code, error: message })
      }
    }
  }
}

export function apply(ctx) {
  const store = createTrashStore()
  ensureTrashVisibilityFilter(ctx, store)
  // Reconcile clients that were already connected when trashed rows existed
  // (for example after a host plugin reload): drop any stale sidebar rows.
  void store
    .listEntries()
    .then((entries) => {
      for (const entry of entries) {
        if (entry && typeof entry.sessionId === 'string') {
          emitHostEvent(ctx, 'api-session/removed', entry.sessionId)
        }
      }
    })
    .catch(() => {
      // best effort; the list filter remains the source of truth
    })
  ctx.inject(['webServer'], (c) => {
    const handler = createHandler(ctx, store)
    const register = () => {
      const result = c.webServer.register({
        kind: 'exact',
        path: API_PATH,
        handler: (req, res) => {
          void handler(req, res)
        },
      })
      return () => {
        try {
          if (typeof result === 'function') result()
          else if (result && typeof result.dispose === 'function') result.dispose()
        } catch {
          // disposal is best effort
        }
      }
    }
    if (typeof c.effect === 'function') c.effect(register)
    else register()
  })
}

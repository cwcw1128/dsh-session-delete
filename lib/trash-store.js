/**
 * Filesystem layer for session deletion / recycle bin.
 *
 * Session directories live at:
 *   <DSH_HOME>/sessions/<encoded-project>/<sessionId>/session.v*.jsonl[.zstd]
 *
 * Trash entries are kept in a format compatible with dsh-archive-trash:
 *   <DSH_HOME>/.trash/sessions/<timestamp>-<seq>-<sessionId>/meta.json
 *   <DSH_HOME>/.trash/sessions/<timestamp>-<seq>-<sessionId>/payload/
 *
 * The payload is the moved session directory. Keeping the same layout means
 * entries created by an earlier dsh-archive-trash install can still be listed,
 * restored and purged here.
 */
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { readSessionHeader } from './session-log.js'

const SAFE_NAME_RE = /^[A-Za-z0-9._-]+$/
const LOG_FILE_RE = /^session\..+\.jsonl(\.zstd)?$/
const MAX_TITLE_LENGTH = 300

export function storeError(code, message, status = 500) {
  const error = new Error(message)
  error.code = code
  error.status = status
  return error
}

export function isSafeName(value) {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= 240 &&
    SAFE_NAME_RE.test(value) &&
    value !== '.' &&
    value !== '..'
  )
}

/** True when `candidate` is strictly inside `root` and, if given, `depth` levels below it. */
export function isInside(root, candidate, depth) {
  const rel = path.relative(path.resolve(root), path.resolve(candidate))
  if (rel === '' || rel.startsWith('..') || path.isAbsolute(rel)) return false
  const parts = rel.split(path.sep).filter(Boolean)
  return depth === undefined || parts.length === depth
}

function toFinite(value, fallback = 0) {
  const n = Number(value)
  return Number.isFinite(n) && n > 0 ? n : fallback
}

function toString(value, fallback = '') {
  return typeof value === 'string' ? value : fallback
}

async function exists(target) {
  try {
    await fs.stat(target)
    return true
  } catch {
    return false
  }
}

async function dirBytes(dir) {
  let total = 0
  let entries
  try {
    entries = await fs.readdir(dir, { withFileTypes: true })
  } catch {
    return 0
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) total += await dirBytes(full)
    else if (entry.isFile()) {
      try {
        total += (await fs.stat(full)).size
      } catch {
        // ignore unreadable files
      }
    }
  }
  return total
}

function normalizeMeta(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const deletedAt = toFinite(raw.deletedAt, 0)
  const sessionId = toString(raw.sessionId)
  const originalPath = toString(raw.originalPath)
  return {
    sessionId,
    originalPath,
    cwd: toString(raw.cwd),
    title: toString(raw.title).slice(0, MAX_TITLE_LENGTH),
    deletedAt,
    createdAt: toFinite(raw.createdAt, deletedAt),
    ...(toString(raw.parentSessionId) ? { parentSessionId: toString(raw.parentSessionId) } : {}),
    ...(toString(raw.origin) ? { origin: toString(raw.origin) } : {}),
  }
}

async function readMeta(entryDir) {
  try {
    const text = await fs.readFile(path.join(entryDir, 'meta.json'), 'utf8')
    return normalizeMeta(JSON.parse(text))
  } catch {
    return null
  }
}

export function createTrashStore(options = {}) {
  const home = path.resolve(
    options.dshHome ||
      (process.env.DSH_HOME && process.env.DSH_HOME.trim()) ||
      path.join(os.homedir(), '.dsh'),
  )
  const sessionsRoot = path.resolve(options.sessionsRoot || path.join(home, 'sessions'))
  const trashRoot = path.resolve(options.trashRoot || path.join(home, '.trash', 'sessions'))

  function resolveOriginalPath(sessionId, originalPath) {
    if (typeof originalPath !== 'string' || !sessionId || !path.isAbsolute(originalPath)) {
      return null
    }
    const resolved = path.resolve(originalPath)
    if (!isInside(sessionsRoot, resolved, 2)) return null
    if (path.basename(resolved) !== sessionId) return null
    return resolved
  }

  /** sessionId -> session directory (two-level scan under sessionsRoot). */
  async function indexSessionDirs() {
    const map = new Map()
    let projects
    try {
      projects = await fs.readdir(sessionsRoot, { withFileTypes: true })
    } catch {
      return map
    }
    for (const project of projects) {
      if (!project.isDirectory()) continue
      const projectDir = path.join(sessionsRoot, project.name)
      let dirs
      try {
        dirs = await fs.readdir(projectDir, { withFileTypes: true })
      } catch {
        continue
      }
      for (const dir of dirs) {
        if (!dir.isDirectory() || !isSafeName(dir.name)) continue
        const full = path.join(projectDir, dir.name)
        let names
        try {
          names = await fs.readdir(full)
        } catch {
          continue
        }
        if (names.some((name) => LOG_FILE_RE.test(name))) map.set(dir.name, full)
      }
    }
    return map
  }

  async function findSessionDir(sessionId) {
    if (!isSafeName(sessionId)) return null
    const index = await indexSessionDirs()
    return index.get(sessionId) ?? null
  }

  async function listEntries() {
    let dirs
    try {
      dirs = await fs.readdir(trashRoot, { withFileTypes: true })
    } catch {
      return []
    }

    const entries = []
    for (const dir of dirs) {
      if (!dir.isDirectory() || !isSafeName(dir.name)) continue
      const entryId = dir.name
      const entryDir = path.join(trashRoot, entryId)
      const meta = await readMeta(entryDir)
      const payloadDir = path.join(entryDir, 'payload')
      const payloadExists = await exists(payloadDir)

      let restoreBlocked = ''
      if (!meta || !isSafeName(meta.sessionId)) restoreBlocked = 'invalid-meta'
      else if (!payloadExists) restoreBlocked = 'payload-missing'
      else if (!resolveOriginalPath(meta.sessionId, meta.originalPath)) restoreBlocked = 'invalid-path'
      else if (await exists(meta.originalPath)) restoreBlocked = 'target-exists'

      const fallbackSessionId = meta?.sessionId || entryId.replace(/^\d+-\d+-/, '')
      entries.push({
        entryId,
        sessionId: meta?.sessionId || fallbackSessionId,
        title: meta?.title || '',
        cwd: meta?.cwd || '',
        deletedAt: meta?.deletedAt || 0,
        createdAt: meta?.createdAt || 0,
        bytes: payloadExists ? await dirBytes(payloadDir) : 0,
        restorable: restoreBlocked === '',
        restoreBlocked,
      })
    }

    entries.sort(
      (a, b) => (b.deletedAt || 0) - (a.deletedAt || 0) || b.entryId.localeCompare(a.entryId),
    )
    return entries
  }

  async function moveToTrash(sessionId, extra = {}) {
    if (!isSafeName(sessionId)) throw storeError('bad-session', '会话 ID 无效', 400)
    const sessionDir = await findSessionDir(sessionId)
    if (!sessionDir) throw storeError('not-found', '未找到该会话，可能已被删除或移动', 404)

    const diskHeader = await readSessionHeader(sessionDir)
    const header = { ...(extra.header || {}), ...(diskHeader || {}) }
    const now = Date.now()
    const title = toString(extra.title).trim().slice(0, MAX_TITLE_LENGTH)
    const cwd = toString(extra.cwd) || toString(header.cwd)
    const meta = {
      sessionId,
      originalPath: sessionDir,
      cwd,
      title,
      deletedAt: now,
      createdAt: toFinite(header.createdAt, now),
      ...(toString(header.parentSession) || toString(extra.parentSessionId)
        ? { parentSessionId: toString(header.parentSession) || toString(extra.parentSessionId) }
        : {}),
      ...(toString(header.origin) || toString(extra.origin)
        ? { origin: toString(header.origin) || toString(extra.origin) }
        : {}),
    }

    let seq = 0
    let entryId
    let entryDir
    while (true) {
      entryId = `${now}-${seq}-${sessionId}`
      entryDir = path.join(trashRoot, entryId)
      if (!(await exists(entryDir))) break
      seq += 1
      if (seq > 10_000) throw storeError('move-failed', '无法分配回收站条目编号', 500)
    }

    const payloadDir = path.join(entryDir, 'payload')
    let moved = false
    try {
      await fs.mkdir(entryDir, { recursive: true })
      await fs.rename(sessionDir, payloadDir)
      moved = true
      await fs.writeFile(path.join(entryDir, 'meta.json'), JSON.stringify(meta, null, 2), 'utf8')
    } catch (error) {
      if (moved) {
        try {
          await fs.rename(payloadDir, sessionDir)
        } catch {
          // If rollback fails, leave the payload in trash; the caller gets an
          // error and the entry remains restorable manually.
          throw storeError(
            'move-rollback-failed',
            `移入回收站失败，且会话文件留在回收站中：${error?.message ?? error}`,
            500,
          )
        }
      }
      try {
        await fs.rm(entryDir, { recursive: true, force: true })
      } catch {
        // best effort
      }
      throw storeError('move-failed', `移入回收站失败：${error?.message ?? error}`, 500)
    }

    return { entryId, meta, sessionDir }
  }

  async function restoreEntry(entryId) {
    if (!isSafeName(entryId)) throw storeError('bad-entry', '回收站条目无效', 400)
    const entryDir = path.join(trashRoot, entryId)
    if (!isInside(trashRoot, entryDir, 1)) throw storeError('bad-entry', '回收站条目无效', 400)
    if (!(await exists(entryDir))) throw storeError('not-found', '回收站条目不存在，可能已被还原或清除', 404)

    const meta = await readMeta(entryDir)
    if (!meta || !isSafeName(meta.sessionId)) {
      throw storeError('invalid-meta', '回收站记录已损坏，无法还原', 422)
    }
    const originalPath = resolveOriginalPath(meta.sessionId, meta.originalPath)
    if (!originalPath) {
      throw storeError('invalid-path', '回收站记录的原始路径不安全，已拒绝还原', 422)
    }

    const payloadDir = path.join(entryDir, 'payload')
    if (!(await exists(payloadDir))) {
      throw storeError('payload-missing', '回收站中的会话文件缺失，无法还原', 409)
    }
    if (await exists(originalPath)) {
      throw storeError('target-exists', '原位置已存在同名会话，无法还原', 409)
    }

    const header = (await readSessionHeader(payloadDir)) || {}
    try {
      await fs.mkdir(path.dirname(originalPath), { recursive: true })
      await fs.rename(payloadDir, originalPath)
    } catch (error) {
      throw storeError('restore-failed', `还原会话失败：${error?.message ?? error}`, 500)
    }

    let cleanupWarning = false
    try {
      await fs.rm(entryDir, { recursive: true, force: true })
    } catch {
      cleanupWarning = true
    }

    return { entryId, meta, header, sessionId: meta.sessionId, target: originalPath, cleanupWarning }
  }

  /** Permanently remove a session directory (no trash copy). */
  async function deleteSession(sessionId) {
    if (!isSafeName(sessionId)) throw storeError('bad-session', '会话 ID 无效', 400)
    const sessionDir = await findSessionDir(sessionId)
    if (!sessionDir) throw storeError('not-found', '未找到该会话，可能已被删除或移动', 404)
    if (!isInside(sessionsRoot, sessionDir, 2)) {
      throw storeError('invalid-path', '会话路径异常，已拒绝删除', 422)
    }
    const bytes = await dirBytes(sessionDir)
    try {
      await fs.rm(sessionDir, { recursive: true, force: true })
    } catch (error) {
      throw storeError('delete-failed', `删除会话失败：${error?.message ?? error}`, 500)
    }
    return { sessionDir, bytes }
  }

  /**
   * Permanently remove one trash entry (`entryId`) or all of them (`all: true`).
   * Returns { purged, failed }; a missing single entry is reported as a failure
   * with code `not-found` so the HTTP layer can choose a 404.
   */
  async function purgeEntries(options = {}) {
    const targets = []
    if (options.all === true) {
      let dirs
      try {
        dirs = await fs.readdir(trashRoot, { withFileTypes: true })
      } catch {
        dirs = []
      }
      for (const dir of dirs) {
        if (!dir.isDirectory() || !isSafeName(dir.name)) continue
        targets.push({ entryId: dir.name, dir: path.join(trashRoot, dir.name) })
      }
    } else {
      if (!isSafeName(options.entryId)) throw storeError('bad-entry', '回收站条目无效', 400)
      const dir = path.join(trashRoot, options.entryId)
      if (!(await exists(dir))) {
        return {
          purged: [],
          failed: [{ entryId: options.entryId, code: 'not-found', error: '回收站条目不存在，可能已被清除' }],
        }
      }
      targets.push({ entryId: options.entryId, dir })
    }

    const purged = []
    const failed = []
    for (const target of targets) {
      try {
        if (!isInside(trashRoot, target.dir, 1)) throw new Error('路径越界')
        await fs.rm(target.dir, { recursive: true, force: true })
        purged.push(target.entryId)
      } catch (error) {
        failed.push({
          entryId: target.entryId,
          code: error?.code || 'purge-failed',
          error: `永久删除失败：${error?.message ?? error}`,
        })
      }
    }
    return { purged, failed }
  }

  return {
    home,
    sessionsRoot,
    trashRoot,
    indexSessionDirs,
    findSessionDir,
    listEntries,
    moveToTrash,
    restoreEntry,
    deleteSession,
    purgeEntries,
  }
}

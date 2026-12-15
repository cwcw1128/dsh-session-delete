/**
 * Offline tests for dsh-session-delete.
 *
 * Run with DSH's bundled Electron Node:
 *   $env:ELECTRON_RUN_AS_NODE='1'
 *   & $env:DSH_NODE_EXECUTABLE .\test\harness.test.mjs
 *
 * The tests use a temporary DSH_HOME and a fake host context; they never touch
 * the real profile or real sessions.
 */
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import zlib from 'node:zlib'

import { createHandler } from '../lib/host-api.js'
import { readSessionHeader } from '../lib/session-log.js'
import { createTrashStore, isInside, isSafeName } from '../lib/trash-store.js'

const PROJECT = 'demo-project'
const CWD = 'D:\\demo'

async function makeHome() {
  const home = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-session-delete-test-'))
  return { home, sessionsRoot: path.join(home, 'sessions'), trashRoot: path.join(home, '.trash', 'sessions') }
}

function headerFor(sessionId, extra = {}) {
  return {
    type: 'session',
    id: sessionId,
    createdAt: 1_700_000_000_000,
    cwd: CWD,
    ...extra,
  }
}

async function makeSession(home, sessionId, options = {}) {
  const dir = path.join(home.sessionsRoot, options.project || PROJECT, sessionId)
  await fs.mkdir(dir, { recursive: true })
  const header = options.header || headerFor(sessionId, options.extraHeader || {})
  const lines = [JSON.stringify(header)]
  if (options.title !== undefined) lines.push(JSON.stringify({ type: 'session/title', title: options.title }))
  if (options.extraEvents) for (const event of options.extraEvents) lines.push(JSON.stringify(event))
  if (options.plain) {
    await fs.writeFile(path.join(dir, 'session.v4.jsonl'), lines.join('\n') + '\n', 'utf8')
  } else if (options.singleFrame) {
    await fs.writeFile(
      path.join(dir, 'session.v4.jsonl.zstd'),
      zlib.zstdCompressSync(Buffer.from(lines.join('\n') + '\n', 'utf8')),
    )
  } else {
    // One zstd frame per event, matching the persisted log layout.
    const frames = lines.map((line) => zlib.zstdCompressSync(Buffer.from(line + '\n', 'utf8')))
    await fs.writeFile(path.join(dir, 'session.v4.jsonl.zstd'), Buffer.concat(frames))
  }
  return { dir, header }
}

function fakeCtx({
  headers = {},
  titles = {},
  running = new Set(),
  archived = new Set(),
  blank = new Set(),
} = {}) {
  const state = {
    removed: [],
    added: [],
    unarchived: [],
    archived: [],
    refreshed: 0,
    listCalls: 0,
    titleCalls: [],
  }
  const ctx = {
    get(name) {
      if (name === 'sessionQuery') {
        return {
          async listSessions() {
            state.listCalls += 1
            return Object.entries(headers).map(([id, header]) => ({ header }))
          },
          async readTitleSnapshots(ids) {
            state.titleCalls.push([...ids])
            return ids.map((id) => ({
              status: 'fulfilled',
              sessionId: id,
              value: {
                ...(headers[id] ? { session: headers[id] } : {}),
                ...(titles[id] !== undefined ? { title: { title: titles[id] } } : {}),
              },
            }))
          },
        }
      }
      if (name === 'workspaceRegistry') {
        return {
          get archivedSessionIds() {
            return [...archived]
          },
          async archiveSession(id) {
            state.archived.push(id)
            archived.add(id)
          },
          async unarchiveSession(id) {
            state.unarchived.push(id)
            archived.delete(id)
          },
        }
      }
      if (name === 'sessions') {
        return {
          async refresh() {
            state.refreshed += 1
          },
        }
      }
      if (name === 'agents') {
        return {
          get(id) {
            if (blank.has(id)) return { status: 'idle', session: { id } }
            return running.has(id) ? { status: 'running' } : { status: 'idle' }
          },
          turnBoundaryOf(session) {
            return blank.has(session.id)
              ? { openTurnStartSeq: null, lastTurn: 0 }
              : { openTurnStartSeq: 1, lastTurn: 1 }
          },
        }
      }
      return null
    },
    emit(name, payload) {
      if (name === 'api-session/removed') state.removed.push(payload)
      if (name === 'api-session/added') state.added.push(payload)
    },
  }
  return { ctx, state }
}

async function startApi(ctx, store) {
  const handler = createHandler(ctx, store)
  const server = http.createServer((req, res) => {
    void handler(req, res)
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const port = server.address().port
  const origin = `http://127.0.0.1:${port}`
  async function request(method, body, headers = {}, query = '') {
    const response = await fetch(`${origin}/dsh-session-delete${query}`, {
      method,
      headers: {
        origin,
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        ...headers,
      },
      ...(body === undefined ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }),
    })
    let data = null
    try {
      data = await response.json()
    } catch {
      data = null
    }
    return { status: response.status, data }
  }
  return {
    port,
    origin,
    get: (query = '') => request('GET', undefined, {}, query),
    post: (body, headers = {}) => request('POST', body, headers),
    raw: (method, body, headers = {}) => request(method, body, headers),
    close: () => new Promise((resolve) => server.close(resolve)),
  }
}

test('isSafeName / isInside path validation', () => {
  assert.equal(isSafeName('abc-123'), true)
  assert.equal(isSafeName('../abc'), false)
  assert.equal(isSafeName('a/b'), false)
  assert.equal(isSafeName('..'), false)
  assert.equal(isSafeName(''), false)
  assert.equal(isInside('C:\\dsh\\sessions', 'C:\\dsh\\sessions\\p\\s1', 2), true)
  assert.equal(isInside('C:\\dsh\\sessions', 'C:\\dsh\\sessions\\p\\s1\\x', 2), false)
  assert.equal(isInside('C:\\dsh\\sessions', 'C:\\dsh\\sessions\\..\\evil\\s1', 2), false)
  assert.equal(isInside('C:\\dsh\\sessions', 'C:\\dsh\\sessions', 1), false)
})

test('readSessionHeader decodes multi-frame zstd, plain JSONL and single-frame zstd', async () => {
  const home = await makeHome()
  try {
    await makeSession(home, 's-zstd', { extraHeader: { parentSession: 'p-1', origin: 'subagent' } })
    const zstdHeader = await readSessionHeader(path.join(home.sessionsRoot, PROJECT, 's-zstd'))
    assert.equal(zstdHeader?.id, 's-zstd')
    assert.equal(zstdHeader?.cwd, CWD)
    assert.equal(zstdHeader?.parentSession, 'p-1')

    await makeSession(home, 's-plain', { plain: true })
    assert.equal((await readSessionHeader(path.join(home.sessionsRoot, PROJECT, 's-plain')))?.id, 's-plain')

    await makeSession(home, 's-single', { singleFrame: true })
    assert.equal((await readSessionHeader(path.join(home.sessionsRoot, PROJECT, 's-single')))?.id, 's-single')

    const missing = await readSessionHeader(path.join(home.sessionsRoot, PROJECT, 'nope'))
    assert.equal(missing, null)
  } finally {
    await fs.rm(home.home, { recursive: true, force: true })
  }
})

test('trash store: move, list, restore, target conflict, invalid path, direct delete, purge', async () => {
  const home = await makeHome()
  try {
    const store = createTrashStore({ dshHome: home.home })
    const a = await makeSession(home, 's-a', { title: '会话 A' })
    const b = await makeSession(home, 's-b', { extraHeader: { parentSession: 's-a', origin: 'subagent' } })
    const c = await makeSession(home, 's-c', { project: 'other-project' })

    assert.deepEqual(await store.listEntries(), [])

    // move s-a to trash with metadata collected by the host layer
    const moved = await store.moveToTrash('s-a', {
      title: '会话 A',
      cwd: CWD,
      header: a.header,
    })
    assert.match(moved.entryId, /^\d+-\d+-s-a$/)
    await assert.rejects(fs.stat(a.dir), { code: 'ENOENT' })
    const meta = JSON.parse(await fs.readFile(path.join(home.trashRoot, moved.entryId, 'meta.json'), 'utf8'))
    assert.equal(meta.sessionId, 's-a')
    assert.equal(meta.title, '会话 A')
    assert.equal(meta.cwd, CWD)
    assert.equal(meta.originalPath, a.dir)
    assert.equal(meta.createdAt, 1_700_000_000_000)
    assert.ok(meta.deletedAt > 0)

    let entries = await store.listEntries()
    assert.equal(entries.length, 1)
    assert.equal(entries[0].entryId, moved.entryId)
    assert.equal(entries[0].sessionId, 's-a')
    assert.equal(entries[0].title, '会话 A')
    assert.equal(entries[0].restorable, true)
    assert.ok(entries[0].bytes > 0)

    // restore returns the header from the payload and puts the directory back
    const restored = await store.restoreEntry(moved.entryId)
    assert.equal(restored.sessionId, 's-a')
    assert.equal(restored.header.id, 's-a')
    assert.equal(restored.target, a.dir)
    await fs.stat(a.dir)
    assert.deepEqual(await store.listEntries(), [])
    await assert.rejects(fs.stat(path.join(home.trashRoot, moved.entryId)), { code: 'ENOENT' })

    // target-exists blocks restore and is reported by listEntries
    const movedB = await store.moveToTrash('s-b', { title: '子会话', cwd: CWD, header: b.header })
    await makeSession(home, 's-b')
    entries = await store.listEntries()
    assert.equal(entries[0].restorable, false)
    assert.equal(entries[0].restoreBlocked, 'target-exists')
    await assert.rejects(store.restoreEntry(movedB.entryId), { code: 'target-exists', status: 409 })
    await fs.stat(path.join(home.trashRoot, movedB.entryId, 'payload'))

    // once the conflicting directory is removed, restore succeeds; subagent meta is kept
    await fs.rm(path.join(home.sessionsRoot, PROJECT, 's-b'), { recursive: true, force: true })
    const restoredB = await store.restoreEntry(movedB.entryId)
    assert.equal(restoredB.meta.parentSessionId, 's-a')
    assert.equal(restoredB.meta.origin, 'subagent')
    assert.equal(restoredB.header.parentSession, 's-a')

    // tampered originalPath is rejected, entry stays in trash
    const movedC = await store.moveToTrash('s-c', { title: '其他项目', cwd: 'D:\\other', header: c.header })
    const metaPath = path.join(home.trashRoot, movedC.entryId, 'meta.json')
    const tampered = JSON.parse(await fs.readFile(metaPath, 'utf8'))
    tampered.originalPath = path.join(home.home, 'outside', 's-c')
    await fs.writeFile(metaPath, JSON.stringify(tampered), 'utf8')
    entries = await store.listEntries()
    assert.equal(entries[0].restoreBlocked, 'invalid-path')
    await assert.rejects(store.restoreEntry(movedC.entryId), { code: 'invalid-path', status: 422 })
    await fs.stat(path.join(home.trashRoot, movedC.entryId, 'payload'))

    // direct delete removes the session directory and does not create a trash entry
    const d = await makeSession(home, 's-d', { project: 'third-project' })
    const deleted = await store.deleteSession('s-d')
    assert.ok(deleted.bytes > 0)
    await assert.rejects(fs.stat(d.dir), { code: 'ENOENT' })
    assert.equal((await store.listEntries()).length, 1)

    // single purge of a missing entry reports not-found
    const missingPurge = await store.purgeEntries({ entryId: '999-0-s-missing' })
    assert.equal(missingPurge.purged.length, 0)
    assert.equal(missingPurge.failed[0].code, 'not-found')

    // purge the one remaining entry
    const purged = await store.purgeEntries({ entryId: movedC.entryId })
    assert.deepEqual(purged.purged, [movedC.entryId])
    assert.equal(purged.failed.length, 0)
    assert.deepEqual(await store.listEntries(), [])

    // purge all with two entries
    const e1 = await makeSession(home, 's-e1')
    const e2 = await makeSession(home, 's-e2')
    await store.moveToTrash('s-e1', { title: 'e1' })
    await store.moveToTrash('s-e2', { title: 'e2' })
    const purgedAll = await store.purgeEntries({ all: true })
    assert.equal(purgedAll.purged.length, 2)
    assert.equal(purgedAll.failed.length, 0)
    assert.deepEqual(await store.listEntries(), [])
    await assert.rejects(fs.stat(e1.dir), { code: 'ENOENT' })
    await assert.rejects(fs.stat(e2.dir), { code: 'ENOENT' })
  } finally {
    await fs.rm(home.home, { recursive: true, force: true })
  }
})

test('trash store: archive-trash compatible entry and cleanup on rollback-free moves', async () => {
  const home = await makeHome()
  try {
    const store = createTrashStore({ dshHome: home.home })
    const old = await makeSession(home, 's-old', { title: '旧条目' })
    const entryId = '1700000000000-0-s-old'
    const entryDir = path.join(home.trashRoot, entryId)
    await fs.mkdir(entryDir, { recursive: true })
    await fs.rename(
      path.join(home.sessionsRoot, PROJECT, 's-old'),
      path.join(entryDir, 'payload'),
    )
    // archive-trash v0.6.2 wrote exactly these fields (no createdAt / parent / origin)
    await fs.writeFile(
      path.join(entryDir, 'meta.json'),
      JSON.stringify({ sessionId: 's-old', originalPath: old.dir, cwd: CWD, title: '旧条目', deletedAt: 1_700_000_000_500 }),
      'utf8',
    )

    const entries = await store.listEntries()
    assert.equal(entries.length, 1)
    assert.equal(entries[0].restorable, true)
    assert.equal(entries[0].createdAt, 1_700_000_000_500)
    const restored = await store.restoreEntry(entryId)
    assert.equal(restored.sessionId, 's-old')
    assert.equal(restored.header.id, 's-old')
    assert.equal(restored.meta.createdAt, 1_700_000_000_500)
    await fs.stat(old.dir)
  } finally {
    await fs.rm(home.home, { recursive: true, force: true })
  }
})

test('HTTP API: list, trash, restore, delete, purge, trust fence, running rejection, validation', async () => {
  const home = await makeHome()
  try {
    const store = createTrashStore({ dshHome: home.home })
    const s1 = await makeSession(home, 's-1', { title: '待删除', extraHeader: { parentSession: 'p-1', origin: 'subagent' } })
    const s2 = await makeSession(home, 's-2', { title: '运行中' })
    const s3 = await makeSession(home, 's-3', { title: '直接删除' })
    const s4 = await makeSession(home, 's-4', { title: '归档会话' })
    const s5 = await makeSession(home, 's-5', { title: '空白会话' })

    const headers = {}
    for (const [id, info] of [['s-1', s1], ['s-2', s2], ['s-3', s3], ['s-4', s4], ['s-5', s5]]) headers[id] = info.header
    const titles = { 's-1': '待删除', 's-2': '运行中', 's-3': '直接删除', 's-4': '归档会话', 's-5': '空白会话' }
    const { ctx, state } = fakeCtx({
      headers,
      titles,
      running: new Set(['s-2']),
      archived: new Set(['s-4']),
      blank: new Set(['s-5']),
    })
    const cacheDir = path.join(home.home, 'storages', 'session_projcache', 'sessions')
    await fs.mkdir(cacheDir, { recursive: true })
    await fs.writeFile(path.join(cacheDir, 's-3.json'), '{"stale":true}', 'utf8')
    await fs.writeFile(path.join(cacheDir, 's-4.json'), '{"stale":true}', 'utf8')
    const api = await startApi(ctx, store)

    try {
      // GET list, POST list
      let res = await api.get()
      assert.equal(res.status, 200)
      assert.equal(res.data.ok, true)
      assert.deepEqual(res.data.entries, [])
      res = await api.post({ action: 'list' })
      assert.equal(res.status, 200)
      assert.deepEqual(res.data.entries, [])

      // trust fence: mismatched origin + cross-site fetch metadata are rejected
      res = await api.post({ action: 'list' }, { origin: 'http://evil.example' })
      assert.equal(res.status, 403)
      assert.equal(res.data.code, 'forbidden')
      res = await api.post({ action: 'list' }, { 'sec-fetch-site': 'cross-site' })
      assert.equal(res.status, 403)

      // trash s-1 (idle)
      res = await api.post({ action: 'trash', sessionId: 's-1', title: '用户标题' })
      assert.equal(res.status, 200)
      assert.equal(res.data.ok, true)
      assert.equal(res.data.sessionId, 's-1')
      assert.ok(res.data.entryId)
      assert.equal(res.data.title, '用户标题')
      assert.equal(state.removed.length, 1)
      assert.equal(state.removed[0], 's-1')
      assert.equal(state.archived.includes('s-1'), false)
      assert.equal(state.unarchived.includes('s-1'), false)
      assert.ok(state.refreshed > 0)
      await assert.rejects(fs.stat(s1.dir), { code: 'ENOENT' })

      // running session is rejected and left on disk
      res = await api.post({ action: 'trash', sessionId: 's-2' })
      assert.equal(res.status, 409)
      assert.equal(res.data.code, 'session-running')
      await fs.stat(s2.dir)
      res = await api.post({ action: 'delete', sessionId: 's-2' })
      assert.equal(res.status, 409)
      await fs.stat(s2.dir)

      // invalid session id
      res = await api.post({ action: 'trash', sessionId: '../s-1' })
      assert.equal(res.status, 400)
      assert.equal(res.data.code, 'bad-session')
      res = await api.post({ action: 'delete', sessionId: 'a/b' })
      assert.equal(res.status, 400)

      // unknown / wrong method / bad JSON / GET mutation
      res = await api.post({ action: 'nope' })
      assert.equal(res.status, 400)
      assert.equal(res.data.code, 'bad-action')
      res = await api.raw('PUT', { action: 'list' })
      assert.equal(res.status, 405)
      res = await api.post('{not json')
      assert.equal(res.status, 400)
      assert.equal(res.data.code, 'bad-json')
      res = await api.get('?action=trash')
      assert.equal(res.status, 405)

      // list trash entries
      res = await api.post({ action: 'list' })
      assert.equal(res.data.entries.length, 1)
      const entryId = res.data.entries[0].entryId
      assert.equal(res.data.entries[0].title, '用户标题')
      assert.equal(res.data.entries[0].restorable, true)

      // restore emits api-session/added with a complete summary
      res = await api.post({ action: 'restore', entryId })
      assert.equal(res.status, 200)
      assert.equal(res.data.ok, true)
      assert.equal(res.data.sessionId, 's-1')
      assert.equal(state.added.length, 1)
      const added = state.added[0]
      assert.equal(added.sessionId, 's-1')
      assert.equal(added.updatedAt, 1_700_000_000_000)
      assert.equal(added.agentAvailable, false)
      assert.equal(added.formatStatus, 'current')
      assert.equal(added.running, false)
      assert.equal(added.blank, false)
      assert.equal(added.cwd, CWD)
      assert.equal(added.parentSessionId, 'p-1')
      assert.equal(added.origin, 'subagent')
      assert.deepEqual(added.projections, {
        kind: 'cached',
        asOfSeq: 0,
        values: { title: '用户标题' },
      })
      await fs.stat(s1.dir)
      assert.ok(state.unarchived.includes('s-1'))

      // restore missing entry -> 404
      res = await api.post({ action: 'restore', entryId: '1700000000000-0-s-missing' })
      assert.equal(res.status, 404)

      // direct delete s-3: an explicitly blank session is archived first and
      // stays archived so a stale New Session cannot reuse the removed id
      res = await api.post({ action: 'delete', sessionId: 's-3', blank: true })
      assert.equal(res.status, 200)
      assert.equal(res.data.ok, true)
      assert.ok(res.data.bytes > 0)
      await assert.rejects(fs.stat(s3.dir), { code: 'ENOENT' })
      await assert.rejects(fs.stat(path.join(cacheDir, 's-3.json')), { code: 'ENOENT' })
      assert.equal(state.removed.at(-1), 's-3')
      assert.ok(state.archived.includes('s-3'))
      assert.equal(state.unarchived.includes('s-3'), false)

      // live blank detection also archives before removal and never unarchives
      res = await api.post({ action: 'delete', sessionId: 's-5' })
      assert.equal(res.status, 200)
      await assert.rejects(fs.stat(s5.dir), { code: 'ENOENT' })
      assert.ok(state.archived.includes('s-5'))
      assert.equal(state.unarchived.includes('s-5'), false)

      // archived session s-4 stays archived while in the trash; restore unarchives it
      state.unarchived.length = 0
      res = await api.post({ action: 'trash', sessionId: 's-4' })
      assert.equal(res.status, 200)
      assert.equal(state.unarchived.includes('s-4'), false)
      const s4Entry = res.data.entryId
      res = await api.post({ action: 'restore', entryId: s4Entry })
      assert.equal(res.status, 200)
      assert.ok(state.unarchived.includes('s-4'))
      await fs.stat(s4.dir)
      const unarchivedBeforeRetrash = state.unarchived.length
      res = await api.post({ action: 'trash', sessionId: 's-4' })
      assert.equal(res.status, 200)
      assert.equal(state.unarchived.length, unarchivedBeforeRetrash)

      // purge missing -> 404; purge single and all
      res = await api.post({ action: 'purge', entryId: '1700000000000-0-s-nope' })
      assert.equal(res.status, 404)
      assert.equal(res.data.code, 'not-found')
      res = await api.post({ action: 'list' })
      assert.ok(res.data.entries.length >= 1)
      res = await api.post({ action: 'purge', all: true })
      assert.equal(res.status, 200)
      assert.equal(res.data.failed.length, 0)
      assert.ok(res.data.purged.length >= 1)
      res = await api.post({ action: 'list' })
      assert.deepEqual(res.data.entries, [])
      await assert.rejects(fs.stat(path.join(cacheDir, 's-4.json')), { code: 'ENOENT' })
    } finally {
      await api.close()
    }
  } finally {
    await fs.rm(home.home, { recursive: true, force: true })
  }
})

test('apply(ctx) registers the exact /dsh-session-delete route', async () => {
  const { apply } = await import('../lib/host-api.js')
  const registered = []
  const disposers = []
  let effectRan = false
  const services = new Map()
  const ctx = {
    get(name) {
      return services.get(name) ?? null
    },
    emit() {},
    inject(deps, callback) {
      assert.deepEqual(deps, ['webServer'])
      const child = {
        webServer: {
          register(route) {
            registered.push(route)
            const dispose = () => {
              const index = registered.indexOf(route)
              if (index >= 0) registered.splice(index, 1)
            }
            disposers.push(dispose)
            return dispose
          },
        },
        effect(fn) {
          effectRan = true
          return fn()
        },
      }
      callback(child)
    },
  }
  apply(ctx)
  assert.equal(effectRan, true)
  assert.equal(registered.length, 1)
  assert.equal(registered[0].kind, 'exact')
  assert.equal(registered[0].path, '/dsh-session-delete')
  assert.equal(typeof registered[0].handler, 'function')
  // dispose the registration
  disposers[0]()
  assert.equal(registered.length, 0)
})

test('trashed sessions are filtered out of sessionQuery.listSessions until restored', async () => {
  const home = await makeHome()
  try {
    const store = createTrashStore({ dshHome: home.home })
    const visible = await makeSession(home, 's-visible', { title: '可见会话' })
    const hidden = await makeSession(home, 's-trashed', { title: '待删除会话' })
    const query = {
      async listSessions() {
        // Simulate DSH's live-preferred corpus: both sessions are still live in
        // the host even though one of them already moved to the recycle bin.
        return [{ header: visible.header }, { header: hidden.header }]
      },
    }
    const ctx = {
      get(name) {
        if (name === 'sessionQuery') return query
        if (name === 'workspaceRegistry') {
          return {
            archivedSessionIds: [],
            async archiveSession() {},
            async unarchiveSession() {},
          }
        }
        if (name === 'agents') return { get: () => ({ status: 'idle' }) }
        if (name === 'sessions') return { async refresh() {} }
        return null
      },
      emit() {},
    }

    const moved = await store.moveToTrash('s-trashed', {
      title: '待删除会话',
      cwd: CWD,
      header: hidden.header,
    })
    const api = await startApi(ctx, store)
    try {
      // Any request installs the lazy filter on the real sessionQuery service.
      const response = await api.post({ action: 'list' })
      assert.equal(response.status, 200)
      assert.deepEqual(
        (await query.listSessions()).map((record) => record.header.id),
        ['s-visible'],
      )

      await store.restoreEntry(moved.entryId)
      assert.deepEqual(
        (await query.listSessions()).map((record) => record.header.id),
        ['s-visible', 's-trashed'],
      )
    } finally {
      await api.close()
    }
  } finally {
    await fs.rm(home.home, { recursive: true, force: true })
  }
})

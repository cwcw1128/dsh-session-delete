/**
 * Minimal session-log reader used by the recycle bin.
 *
 * DSH's JSONL persistence stores one session directory per session. The log
 * file name contains a format version (currently `session.v4.jsonl.zstd`);
 * the first event with `type === 'session'` is the session header.
 *
 * We only need the header here, so decoding is intentionally tolerant:
 * zstd frame streams are decoded with Node's built-in zstd support (Node 24
 * handles concatenated frames), with a plain-JSONL fallback and a frame-by-
 * frame fallback for older runtimes.
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import zlib from 'node:zlib'

const ZSTD_MAGIC = Buffer.from([0x28, 0xb5, 0x2f, 0xfd])
const LOG_FILE_RE = /^session\..+\.jsonl(\.zstd)?$/

/** Split a buffer on zstd frame magic. Used only as a fallback path. */
function splitZstdFrames(buf) {
  const starts = []
  for (let i = 0; i <= buf.length - 4; i++) {
    if (
      buf[i] === ZSTD_MAGIC[0] &&
      buf[i + 1] === ZSTD_MAGIC[1] &&
      buf[i + 2] === ZSTD_MAGIC[2] &&
      buf[i + 3] === ZSTD_MAGIC[3]
    ) {
      starts.push(i)
      i += 3
    }
  }
  return starts.map((start, index) =>
    buf.subarray(start, index + 1 < starts.length ? starts[index + 1] : buf.length),
  )
}

/** Decode a session log buffer into non-empty JSON lines. */
export function decodeSessionLog(buf) {
  if (!buf || buf.length === 0) return []
  if (!buf.includes(ZSTD_MAGIC)) {
    return buf.toString('utf8').split('\n').filter((line) => line.trim() !== '')
  }

  try {
    const text = zlib.zstdDecompressSync(buf).toString('utf8')
    return text.split('\n').filter((line) => line.trim() !== '')
  } catch {
    // Fall through to per-frame decoding for runtimes that do not tolerate
    // concatenated frames in one call.
  }

  const lines = []
  for (const frame of splitZstdFrames(buf)) {
    try {
      const text = zlib.zstdDecompressSync(frame).toString('utf8')
      for (const line of text.split('\n')) {
        if (line.trim() !== '') lines.push(line)
      }
    } catch {
      // Ignore a corrupt frame; the header is normally in the first frame.
    }
  }
  return lines
}

/**
 * Read the `session` header event from a session directory.
 * Returns null when the directory has no readable log/header.
 */
export async function readSessionHeader(sessionDir) {
  let names
  try {
    names = await fs.readdir(sessionDir)
  } catch {
    return null
  }

  const logs = names.filter((name) => LOG_FILE_RE.test(name))
  if (logs.length === 0) return null

  // Prefer the current versioned log, but tolerate any matching log.
  logs.sort((a, b) => b.localeCompare(a))
  for (const name of logs) {
    let buf
    try {
      buf = await fs.readFile(path.join(sessionDir, name))
    } catch {
      continue
    }
    for (const line of decodeSessionLog(buf)) {
      let event
      try {
        event = JSON.parse(line)
      } catch {
        continue
      }
      if (event && typeof event === 'object' && event.type === 'session') {
        return event
      }
    }
  }
  return null
}

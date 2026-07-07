import { createHash } from 'node:crypto'
import { mkdir, appendFile } from 'node:fs/promises'
import path from 'node:path'

const apiBase = (process.env.MONITOR_API_BASE || 'https://www.aha-idea.com').replace(/\/$/, '')
const workspaceId = process.env.AI_WORKSPACE_ID || ''
const token = process.env.LYCHEE_TOKEN || ''
const intervalSeconds = Math.max(10, Number(process.env.MONITOR_INTERVAL_SECONDS || 60))
const durationMinutes = Math.max(1, Number(process.env.MONITOR_DURATION_MINUTES || 120))
const probePreview = process.env.MONITOR_PROBE_PREVIEW !== '0'
const startedAtMs = Date.now()
const endsAtMs = startedAtMs + durationMinutes * 60_000
const timestamp = new Date(startedAtMs).toISOString().replace(/[:.]/g, '-')
const logFile = process.env.MONITOR_LOG_FILE
  || path.resolve('logs', `ai-workspace-refresh-${workspaceId || 'unknown'}-${timestamp}.tst`)

if (!workspaceId) throw new Error('AI_WORKSPACE_ID is required')
if (!token) throw new Error('LYCHEE_TOKEN is required')

function hashText(value) {
  return createHash('sha256').update(String(value ?? '')).digest('hex').slice(0, 16)
}

function compactText(value, max = 160) {
  const text = String(value ?? '').replace(/\s+/g, ' ').trim()
  return text.length > max ? `${text.slice(0, max)}...` : text
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function writeLog(entry) {
  await mkdir(path.dirname(logFile), { recursive: true })
  await appendFile(logFile, `${JSON.stringify({ loggedAt: new Date().toISOString(), ...entry })}\n`, 'utf8')
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 12_000) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, { ...options, signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

async function apiFetchJson(pathname, options = {}) {
  const response = await fetchWithTimeout(`${apiBase}${pathname}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
      ...(options.body ? { 'Content-Type': 'application/json; charset=utf-8' } : {}),
      ...(options.headers || {}),
    },
  })
  const text = await response.text()
  let body = null
  try {
    body = text ? JSON.parse(text) : null
  } catch {
    body = text
  }
  if (!response.ok) {
    throw new Error(`${options.method || 'GET'} ${pathname} ${response.status}: ${compactText(typeof body === 'string' ? body : JSON.stringify(body), 300)}`)
  }
  return body
}

function summarizeDetail(detail) {
  const events = Array.isArray(detail?.events) ? detail.events : []
  const files = Array.isArray(detail?.files) ? detail.files : []
  const lastEvent = events.at(-1) || null
  const typeCounts = events.reduce((counts, event) => {
    const type = typeof event?.type === 'string' ? event.type : 'unknown'
    counts[type] = (counts[type] || 0) + 1
    return counts
  }, {})
  const fileSignatureSource = files
    .map((file) => [
      file?.path || '',
      file?.type || '',
      typeof file?.size === 'number' ? file.size : '',
      file?.updated_at || '',
    ].join('|'))
    .sort()
    .join('\n')
  return {
    projectStatus: detail?.project?.status || '',
    projectUpdatedAt: detail?.project?.updated_at || '',
    running: Boolean(detail?.running),
    eventCount: events.length,
    lastEvent: lastEvent ? {
      id: lastEvent.id || '',
      type: lastEvent.type || '',
      at: lastEvent.at || '',
      textHash: hashText(lastEvent.text || lastEvent.label || ''),
      text: compactText(lastEvent.text || lastEvent.label || ''),
    } : null,
    typeCounts,
    fileCount: files.length,
    filesHash: hashText(fileSignatureSource),
    files: files.slice(0, 40).map((file) => ({
      path: file.path,
      type: file.type,
      size: file.size,
      updated_at: file.updated_at,
    })),
    lastMessageHash: hashText(detail?.project?.last_message || ''),
    lastMessage: compactText(detail?.project?.last_message || ''),
  }
}

async function probePreviewHtml() {
  const tokenDetail = await apiFetchJson(`/api/ai-workspaces/${encodeURIComponent(workspaceId)}/preview-token`, {
    method: 'POST',
  })
  const previewUrl = new URL(tokenDetail.preview_url, apiBase).href
  const response = await fetchWithTimeout(previewUrl, {
    headers: { Accept: 'text/html,application/xhtml+xml' },
  }, 15_000)
  const body = await response.text()
  const title = body.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/\s+/g, ' ').trim() || ''
  return {
    tokenExpiresInSeconds: tokenDetail.expires_in_seconds,
    tokenExpiresAt: tokenDetail.expires_at,
    previewStatus: response.status,
    previewContentType: response.headers.get('content-type') || '',
    previewLength: body.length,
    previewHash: hashText(body),
    previewTitle: compactText(title, 120),
  }
}

function readSseBlock(block) {
  let eventName = 'message'
  let eventId = ''
  const data = []
  for (const line of block.split(/\r?\n/)) {
    if (line.startsWith('id:')) eventId = line.slice(3).trim()
    if (line.startsWith('event:')) eventName = line.slice(6).trim() || eventName
    if (line.startsWith('data:')) data.push(line.slice(5).trimStart())
  }
  return { eventName, eventId, data: data.join('\n').trim() }
}

async function readCurrentLastEventId() {
  const detail = await apiFetchJson(`/api/ai-workspaces/${encodeURIComponent(workspaceId)}`)
  const events = Array.isArray(detail?.events) ? detail.events : []
  return events.at(-1)?.id || ''
}

async function monitorStream() {
  let lastEventId = await readCurrentLastEventId().catch(() => '')
  let reconnectDelayMs = 1500
  while (Date.now() < endsAtMs) {
    try {
      const streamUrl = new URL(`${apiBase}/api/ai-workspaces/${encodeURIComponent(workspaceId)}/stream`)
      if (lastEventId) streamUrl.searchParams.set('last_event_id', lastEventId)
      await writeLog({ kind: 'stream_status', status: 'connecting', lastEventId })
      const response = await fetch(streamUrl, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'text/event-stream',
        },
      })
      await writeLog({ kind: 'stream_status', status: 'open', httpStatus: response.status, contentType: response.headers.get('content-type') || '' })
      if (!response.ok || !response.body) throw new Error(`stream ${response.status}`)
      reconnectDelayMs = 1500
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      while (Date.now() < endsAtMs) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const blocks = buffer.split(/\r?\n\r?\n/)
        buffer = blocks.pop() || ''
        for (const block of blocks) {
          const parsed = readSseBlock(block)
          if (!parsed.data && parsed.eventName === 'heartbeat') continue
          if (parsed.eventName === 'heartbeat') {
            await writeLog({ kind: 'stream_heartbeat', eventId: parsed.eventId })
            continue
          }
          if (parsed.eventName === 'stream_reset') {
            await writeLog({ kind: 'stream_reset', eventId: parsed.eventId })
            continue
          }
          let event = null
          try {
            event = parsed.data ? JSON.parse(parsed.data) : null
          } catch {
            event = { text: parsed.data }
          }
          lastEventId = parsed.eventId || event?.id || lastEventId
          await writeLog({
            kind: 'stream_event',
            eventName: parsed.eventName,
            eventId: parsed.eventId,
            type: event?.type || parsed.eventName,
            eventAt: event?.at || '',
            id: event?.id || '',
            textHash: hashText(event?.text || event?.label || parsed.data || ''),
            text: compactText(event?.text || event?.label || parsed.data || ''),
          })
        }
      }
      await writeLog({ kind: 'stream_status', status: 'closed' })
    } catch (error) {
      await writeLog({ kind: 'stream_error', message: error instanceof Error ? error.message : String(error) })
      await sleep(reconnectDelayMs)
      reconnectDelayMs = Math.min(30_000, reconnectDelayMs * 2)
    }
  }
}

async function pollOnce() {
  const detail = await apiFetchJson(`/api/ai-workspaces/${encodeURIComponent(workspaceId)}`)
  const summary = summarizeDetail(detail)
  const preview = probePreview ? await probePreviewHtml().catch((error) => ({
    previewError: error instanceof Error ? error.message : String(error),
  })) : null
  await writeLog({ kind: 'poll', workspaceId, ...summary, preview })
}

async function main() {
  await writeLog({
    kind: 'monitor_start',
    workspaceId,
    apiBase,
    intervalSeconds,
    durationMinutes,
    probePreview,
    logFile,
  })
  const streamPromise = monitorStream()
  let pollIndex = 0
  while (Date.now() < endsAtMs) {
    pollIndex += 1
    try {
      await pollOnce()
      await writeLog({ kind: 'poll_complete', pollIndex })
    } catch (error) {
      await writeLog({ kind: 'poll_error', pollIndex, message: error instanceof Error ? error.message : String(error) })
    }
    await sleep(Math.min(intervalSeconds * 1000, Math.max(0, endsAtMs - Date.now())))
  }
  await streamPromise
  await writeLog({ kind: 'monitor_complete', workspaceId, elapsedMs: Date.now() - startedAtMs })
}

main().catch(async (error) => {
  await writeLog({ kind: 'monitor_fatal', message: error instanceof Error ? error.message : String(error) })
  throw error
})

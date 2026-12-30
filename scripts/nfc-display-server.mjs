// Concurrent browser-facing HTTP/SSE server for Windows' single-worker PHP backend.
// Uses Node built-ins only. Every display request is authenticated by Laravel.
import http from 'node:http'
import https from 'node:https'
import { pipeline } from 'node:stream'
import { setTimeout as delay } from 'node:timers/promises'
import { pathToFileURL } from 'node:url'

const hopHeaders = new Set(['connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization', 'te', 'trailer', 'transfer-encoding', 'upgrade'])
function headersFor(request) {
  return Object.fromEntries(Object.entries(request.headers).filter(([name]) => !hopHeaders.has(name) && name !== 'accept-encoding' && name !== 'content-length'))
}
function responseHeaders(headers) {
  return Object.fromEntries(Object.entries(headers).filter(([name]) => !hopHeaders.has(name)))
}

export function createDisplayServer({ upstream = 'http://127.0.0.1:8000', intervalMs = 250, streamSeconds = 1200 } = {}) {
  const base = new URL(upstream)
  if (!['http:', 'https:'].includes(base.protocol) || base.username || base.password || base.search || base.hash || base.pathname !== '/') throw new Error('Upstream must be an HTTP(S) server origin')
  const transport = base.protocol === 'https:' ? https : http
  const clients = new Set()

  function upstreamRequest(request, path, signal) {
    return new Promise((resolve, reject) => {
      const headers = { ...headersFor(request), accept: 'application/json' }
      const outgoing = transport.request(new URL(path, base), { method: 'GET', headers, signal }, incoming => {
        const chunks = []; let size = 0
        incoming.on('data', chunk => { size += chunk.length; if (size > 2_000_000) incoming.destroy(new Error('Feed exceeds size limit')); else chunks.push(chunk) })
        incoming.on('error', reject)
        incoming.on('end', () => resolve({ status: incoming.statusCode, headers: incoming.headers, body: Buffer.concat(chunks) }))
      })
      outgoing.setTimeout(8000, () => outgoing.destroy(new Error('Backend timed out')))
      outgoing.on('error', reject); outgoing.end()
    })
  }

  async function stream(request, response, url) {
    const abort = new AbortController()
    const disconnect = () => abort.abort()
    response.on('close', disconnect)
    clients.add(response)
    let after = url.searchParams.get('after') || '0'
    const last = request.headers['last-event-id']
    if (/^\d+$/.test(last || '') && Number.isSafeInteger(Number(last)) && Number(last) > Number(after)) after = last
    const reader = url.searchParams.get('reader_id')
    const emit = (name, payload, id) => {
      if (response.destroyed) return
      const frame = `${id === undefined ? '' : `id: ${id}\n`}event: ${name}\ndata: ${JSON.stringify(payload)}\n\n`
      // Drop slow clients rather than retaining unbounded personal data in memory.
      if (!response.write(frame) && response.writableLength > 256_000) response.destroy()
    }
    const end = Date.now() + streamSeconds * 1000
    let heartbeat = Date.now(), opened = false
    try {
      do {
        const query = new URLSearchParams({ after: String(after) })
        if (reader) query.set('reader_id', reader)
        const result = await upstreamRequest(request, `/api/nfc/display?${query}`, abort.signal)
        if (abort.signal.aborted) break
        if (result.status !== 200) {
          if (!opened) {
            response.writeHead(result.status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
            response.end(result.body)
          } else response.end()
          return
        }
        const batch = JSON.parse(result.body.toString())
        if (!Array.isArray(batch.events) || !Number.isSafeInteger(batch.cursor)) throw new Error('Invalid display feed')
        if (!opened) {
          response.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-store, private', 'X-Accel-Buffering': 'no', ...(result.headers['set-cookie'] ? { 'Set-Cookie': result.headers['set-cookie'] } : {}) })
          response.setTimeout(0); response.flushHeaders(); response.write('retry: 1000\n\n')
          emit('ready', { cursor: Number(after) }); opened = true
        }
        if (batch.reset) emit('reset', batch, batch.cursor)
        else for (const event of batch.events) emit('change', event, event.id)
        after = batch.cursor
        if (Date.now() - heartbeat >= 5000) { emit('heartbeat', { cursor: after }, after); heartbeat = Date.now() }
        if (batch.has_more) continue
        if (Date.now() >= end) break
        await delay(intervalMs, undefined, { signal: abort.signal })
      } while (!abort.signal.aborted && Date.now() < end)
      if (!response.destroyed && opened) { emit('reconnect', { cursor: Number(after) }, after); response.end() }
    } catch {
      if (!response.destroyed) {
        if (!response.headersSent) response.writeHead(502, { 'Content-Type': 'application/json' })
        response.end(response.headersSent && opened ? '' : '{"message":"Biometric server is unavailable."}')
      }
    } finally {
      clients.delete(response); response.off('close', disconnect); abort.abort()
    }
  }

  const server = http.createServer((request, response) => {
    const url = new URL(request.url, 'http://display.local')
    if (request.method === 'GET' && url.pathname === '/api/nfc/display/stream') { stream(request, response, url); return }
    const headers = headersFor(request)
    if (request.headers['content-length']) headers['content-length'] = request.headers['content-length']
    const outgoing = transport.request(new URL(url.pathname + url.search, base), { method: request.method, headers }, incoming => {
      const headers = responseHeaders(incoming.headers)
      // Tell the browser to open this server's concurrent SSE endpoint.
      if (request.method === 'GET' && url.pathname === '/api/nfc/display' && incoming.statusCode === 200) {
        const chunks = []; let size = 0
        incoming.on('data', chunk => { size += chunk.length; if (size > 2_000_000) incoming.destroy(new Error('Feed exceeds size limit')); else chunks.push(chunk) })
        incoming.on('end', () => {
          if (response.destroyed) return
          try {
            const data = JSON.parse(Buffer.concat(chunks).toString()); data.transport = 'sse'
            const body = JSON.stringify(data)
            delete headers['content-encoding']; delete headers.etag
            response.writeHead(200, { ...headers, 'content-length': Buffer.byteLength(body), 'cache-control': 'no-store, private' }); response.end(body)
          } catch { response.writeHead(502); response.end('Invalid display response') }
        })
        incoming.on('error', () => response.destroy())
      } else {
        response.writeHead(incoming.statusCode, headers)
        pipeline(incoming, response, () => {})
      }
    })
    outgoing.setTimeout(30000, () => outgoing.destroy(new Error('Backend timed out')))
    outgoing.on('error', () => { if (!response.destroyed) { if (!response.headersSent) response.writeHead(502, { 'Content-Type': 'application/json' }); response.end('{"message":"Biometric server is unavailable."}') } })
    request.on('aborted', () => outgoing.destroy())
    response.on('close', () => { if (!response.writableFinished) outgoing.destroy() })
    pipeline(request, outgoing, () => {})
  })
  server.closeStreams = () => { for (const response of clients) response.destroy() }
  return server
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const getArg = (name, fallback) => { const index = process.argv.indexOf(name); return index >= 0 ? process.argv[index + 1] : fallback }
  const port = Number(getArg('--port', process.env.NFC_DISPLAY_PORT || '8003'))
  const host = getArg('--host', '0.0.0.0')
  const upstream = getArg('--upstream', process.env.NFC_DISPLAY_UPSTREAM || 'http://127.0.0.1:8000')
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid port')
  const server = createDisplayServer({ upstream })
  server.on('error', error => { console.error(`Display server could not start (${error.code || 'error'}). Choose an unused port.`); process.exitCode = 1 })
  server.listen(port, host, () => {
    console.log(`NFC display with SSE: http://127.0.0.1:${port}/main/nfc/display`)
    console.log(`Other computers: http://THIS-PC-IP:${port}/main/nfc/display`)
    console.log(`Keep the biometric PHP server running at ${upstream}. Press Ctrl+C to stop this display server.`)
  })
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => { server.closeStreams(); server.close(() => process.exit(0)) })
}

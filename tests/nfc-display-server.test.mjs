import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { createDisplayServer } from '../scripts/nfc-display-server.mjs'

async function setup(options = {}) {
  const state = { revoked: false, requests: [], events: [] }
  const backend = http.createServer(async (req, res) => {
    state.requests.push({ url: req.url, cookie: req.headers.cookie, host: req.headers.host })
    if (req.url === '/health') { res.end('healthy'); return }
    if (req.url === '/echo') { const chunks = []; for await (const chunk of req) chunks.push(chunk); res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ body: Buffer.concat(chunks).toString(), cookie: req.headers.cookie })); return }
    res.setHeader('Content-Type', 'application/json')
    if (req.headers.cookie !== 'session=valid' || state.revoked) { res.writeHead(401); res.end('{"message":"Unauthenticated."}'); return }
    const url = new URL(req.url, 'http://local')
    const after = Number(url.searchParams.get('after') || 0)
    const reader = url.searchParams.get('reader_id')
    res.setHeader('Set-Cookie', ['session=valid; Path=/; HttpOnly'])
    res.end(JSON.stringify({ cursor: state.events.at(-1)?.id || 0, events: state.events.filter(event => event.id > after && (!reader || event.scan.reader_id === reader)), readers: [], transport: 'polling', has_more: false }))
  })
  await new Promise(resolve => backend.listen(0, '127.0.0.1', resolve))
  const relay = createDisplayServer({ upstream: `http://127.0.0.1:${backend.address().port}`, intervalMs: 20, ...options })
  await new Promise(resolve => relay.listen(0, '127.0.0.1', resolve))
  return { state, url: `http://127.0.0.1:${relay.address().port}`, async close() { relay.closeStreams(); await Promise.all([relay, backend].map(server => new Promise(resolve => { server.close(resolve); server.closeAllConnections() }))) } }
}
const headers = { Cookie: 'session=valid' }

test('front server advertises SSE and retains Laravel authentication/cookies', async () => {
  const f = await setup()
  try {
    const response = await fetch(f.url + '/api/nfc/display', { headers })
    assert.equal(response.status, 200)
    assert.equal((await response.json()).transport, 'sse')
    assert.match(response.headers.get('set-cookie'), /HttpOnly/)
    assert.equal((await fetch(f.url + '/api/nfc/display')).status, 401)
    assert.equal((await fetch(f.url + '/api/nfc/display/stream?after=0')).status, 401)
    assert.equal(f.state.requests[0].cookie, 'session=valid')
  } finally { await f.close() }
})

test('a persistent SSE connection receives new events without blocking normal API requests', async () => {
  const f = await setup()
  const abort = new AbortController()
  try {
    const response = await fetch(f.url + '/api/nfc/display/stream?after=0', { headers, signal: abort.signal })
    assert.match(response.headers.get('content-type'), /text\/event-stream/)
    const reader = response.body.getReader(), decoder = new TextDecoder()
    let content = decoder.decode((await reader.read()).value)
    assert.match(content, /event: ready/)
    assert.equal(await (await fetch(f.url + '/health')).text(), 'healthy')
    f.state.events.push({ id: 1, kind: 'scan', scan: { id: 'one', reader_id: 'front-desk', user: { name: 'Test Person' } } })
    while (!content.includes('Test Person')) content += decoder.decode((await reader.read()).value)
    assert.match(content, /id: 1\nevent: change/)
    f.state.events.push({ id: 2, kind: 'sms', scan: { id: 'one', reader_id: 'front-desk', sms_status: 'submitted' } })
    while (!content.includes('submitted')) content += decoder.decode((await reader.read()).value)
    assert.match(content, /"kind":"sms"/)
    assert.ok(f.state.requests.filter(row => row.url.startsWith('/api/nfc/display')).length >= 2)
    abort.abort()
  } finally { abort.abort(); await f.close() }
})

test('SSE honors the reconnect cursor and reader selection', async () => {
  const f = await setup({ streamSeconds: 0 })
  try {
    f.state.events.push({ id: 1, kind: 'scan', scan: { reader_id: 'front-desk', marker: 'old' } }, { id: 2, kind: 'scan', scan: { reader_id: 'side', marker: 'other-reader' } }, { id: 3, kind: 'scan', scan: { reader_id: 'front-desk', marker: 'new' } })
    const response = await fetch(f.url + '/api/nfc/display/stream?after=0&reader_id=front-desk', { headers: { ...headers, 'Last-Event-ID': '2' } })
    const text = await response.text()
    assert.match(text, /"marker":"new"/)
    assert.doesNotMatch(text, /"marker":"old"|other-reader/)
    assert.match(text, /event: reconnect/)
    assert.match(f.state.requests[0].url, /after=2&reader_id=front-desk/)
  } finally { await f.close() }
})

test('normal POST bodies and session cookies still reach Laravel unchanged', async () => {
  const f = await setup()
  try {
    const response = await fetch(f.url + '/echo', { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: '{"setting":true}' })
    assert.deepEqual(await response.json(), { body: '{"setting":true}', cookie: 'session=valid' })
  } finally { await f.close() }
})

test('an expired session closes the stream instead of continuing to show protected events', async () => {
  const f = await setup()
  const abort = new AbortController()
  try {
    const response = await fetch(f.url + '/api/nfc/display/stream', { headers, signal: abort.signal })
    const reader = response.body.getReader()
    await reader.read()
    f.state.revoked = true
    let done = false
    while (!done) done = (await reader.read()).done
    assert.equal((await fetch(f.url + '/api/nfc/display', { headers })).status, 401)
  } finally { abort.abort(); await f.close() }
})

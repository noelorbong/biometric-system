import test from 'node:test'
import assert from 'node:assert/strict'
import { createDisplayConnection, mergeDisplayEvents, displayPhotoUrl } from '../resources/js/utils/nfcDisplayFeed.js'

const flush = () => new Promise(resolve => setImmediate(resolve))
const event = (id, kind = 'scan', scanId = `scan-${id}`) => ({ id, kind, scan: { id: scanId, user: { name: `Person ${id}` }, sms_status: 'pending' } })
function fixture(responses) {
  const timers = new Map(), sources = [], batches = [], states = [], calls = []
  let serial = 0
  const connection = createDisplayConnection({
    http: { get(url, options) { calls.push({ url, options }); const next = responses.shift(); return typeof next === 'function' ? next() : Promise.resolve({ data: next }) } },
    makeSource(url) {
      const listeners = new Map()
      const source = { url, closed: false, addEventListener(name, callback) { listeners.set(name, callback) }, close() { this.closed = true }, emit(name, data) { listeners.get(name)?.({ data: JSON.stringify(data) }) } }
      sources.push(source); return source
    },
    onBatch(events, options) { batches.push({ events, ...options }) }, onState(...args) { states.push(args) }, onReaders() {},
    schedule(callback, delay) { const id = ++serial; timers.set(id, { callback, delay }); return id }, cancel(id) { timers.delete(id) },
  })
  return { connection, sources, batches, states, calls, timers, async tick(delay) { const entry = [...timers].find(([, task]) => task.delay === delay); assert.ok(entry, `Missing timer ${delay}`); timers.delete(entry[0]); entry[1].callback(); await flush() } }
}

test('SSE resumes from cursor and falls back to non-overlapping polling on failure', async () => {
  const f = fixture([{ cursor: 1, events: [event(1)], transport: 'sse' }, { cursor: 3, events: [event(3)], transport: 'sse' }])
  f.connection.start('front-desk'); await flush()
  assert.match(f.sources[0].url, /after=1&reader_id=front-desk/)
  f.sources[0].emit('ready', { cursor: 1 })
  f.sources[0].emit('change', event(2, 'sms', 'scan-1'))
  const count = f.batches.length
  f.sources[0].emit('change', event(2, 'sms', 'scan-1'))
  assert.equal(f.batches.length, count, 'Replayed SSE event should be ignored')
  f.sources[0].onerror(); assert.equal(f.sources[0].closed, true)
  await f.tick(0)
  assert.equal(f.calls[1].options.params.after, 2)
  assert.deepEqual(f.states.at(-1), ['live', 'polling'])
  assert.equal(f.sources.length, 1)
  f.connection.stop(); assert.equal(f.timers.size, 0)
})

test('healthy stream rotation reconnects from the latest cursor without clearing the display', async () => {
  const f = fixture([{ cursor: 1, events: [event(1)], transport: 'sse' }])
  f.connection.start(); await flush()
  f.sources[0].emit('heartbeat', { cursor: 5 })
  f.sources[0].emit('reconnect', { cursor: 5 })
  const batches = f.batches.length
  await f.tick(100)
  assert.match(f.sources[1].url, /after=5/)
  assert.equal(f.batches.length, batches)
  f.connection.stop()
})

test('single-worker servers use polling without opening an SSE request', async () => {
  const f = fixture([{ cursor: 0, events: [], transport: 'polling' }])
  f.connection.start(); await flush()
  assert.equal(f.sources.length, 0)
  assert.deepEqual(f.states.at(-1), ['live', 'polling'])
  assert.ok([...f.timers.values()].some(task => task.delay === 1000))
  f.connection.stop()
})

test('reader switching ignores an older in-flight response', async () => {
  let resolveOld
  const f = fixture([() => new Promise(resolve => { resolveOld = resolve }), { cursor: 2, events: [event(2)], transport: 'polling' }])
  f.connection.start('old'); f.connection.start('new'); await flush()
  resolveOld({ data: { cursor: 1, events: [event(1)], transport: 'sse' } }); await flush()
  assert.equal(f.batches.at(-1).events[0].id, 2)
  assert.equal(f.sources.length, 0)
  assert.equal(f.calls[1].options.params.reader_id, 'new')
  f.connection.stop()
})

test('expired sessions clear names and stop reconnecting', async () => {
  const f = fixture([() => Promise.reject({ response: { status: 401 } })])
  f.connection.start(); await flush()
  assert.deepEqual(f.states.at(-1), ['unauthorized', ''])
  assert.deepEqual(f.batches.at(-1), { events: [], reset: true })
  assert.equal(f.timers.size, 0)
})

test('SMS updates change status without moving an older person onto the main display', () => {
  const scans = mergeDisplayEvents([], [event(1), event(2)])
  const result = mergeDisplayEvents(scans, [{ ...event(3, 'sms', 'scan-1'), scan: { id: 'scan-1', sms_status: 'submitted' } }])
  assert.equal(result[0].id, 'scan-2')
  assert.equal(result[1].sms_status, 'submitted')
  assert.equal(result[1].user.name, 'Person 1')
})

test('photos stored with localhost URLs resolve to the server being viewed remotely', () => {
  assert.equal(displayPhotoUrl('http://localhost:8000/uploads/photo.jpg', 'https://display.example'), 'https://display.example/uploads/photo.jpg')
  assert.equal(displayPhotoUrl('/uploads/photo.jpg', 'http://192.168.1.2:8000'), 'http://192.168.1.2:8000/uploads/photo.jpg')
  assert.equal(displayPhotoUrl('javascript:alert(1)', 'https://display.example'), '')
})

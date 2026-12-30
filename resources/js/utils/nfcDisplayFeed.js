// One connection per display; fallback polling never overlaps an open SSE stream.
export function createDisplayConnection({ http, makeSource, onBatch, onState, onReaders, getPollInterval = () => 1000, schedule = setTimeout, cancel = clearTimeout }) {
  const pollDelay = () => Math.min(60000, Math.max(1000, Number(getPollInterval()) || 1000))
  let generation = 0, source = null, timer = null, watchdog = null, controller = null
  let cursor, reader = '', lastStreamAttempt = 0, running = false
  const clearTimer = () => { if (timer !== null) cancel(timer); timer = null }
  const closeSource = () => {
    if (watchdog !== null) cancel(watchdog)
    watchdog = null
    if (source) source.close()
    source = null
  }
  function later(callback, delay) { clearTimer(); timer = schedule(callback, delay) }
  function apply(data, initial = false) {
    cursor = data.reset || initial ? data.cursor : Math.max(cursor || 0, data.cursor || 0)
    onBatch(data.events || [], { reset: initial || !!data.reset })
    if (data.readers) onReaders(data.readers)
  }
  function fallback(epoch) {
    if (!running || epoch !== generation) return
    closeSource()
    onState('connecting', 'polling')
    later(() => poll(epoch), 0)
  }
  function openStream(epoch) {
    clearTimer(); closeSource(); lastStreamAttempt = Date.now()
    const query = new URLSearchParams({ after: String(cursor || 0) })
    if (reader) query.set('reader_id', reader)
    try { source = makeSource(`/api/nfc/display/stream?${query}`) }
    catch { fallback(epoch); return }
    const current = source
    const active = () => running && epoch === generation && source === current
    const touch = () => {
      if (watchdog !== null) cancel(watchdog)
      watchdog = schedule(() => fallback(epoch), 12000)
    }
    touch()
    current.addEventListener('ready', () => { if (active()) { onState('live', 'sse'); touch() } })
    current.addEventListener('change', event => {
      if (!active()) return
      try {
        const update = JSON.parse(event.data)
        if (update.id <= (cursor || 0)) return
        cursor = update.id
        onBatch([update], { reset: false }); onState('live', 'sse'); touch()
      } catch { fallback(epoch) }
    })
    current.addEventListener('reset', event => {
      if (!active()) return
      try { apply({ ...JSON.parse(event.data), reset: true }); touch() } catch { fallback(epoch) }
    })
    current.addEventListener('heartbeat', event => {
      if (!active()) return
      try { cursor = Math.max(cursor || 0, JSON.parse(event.data).cursor || 0); touch() } catch { fallback(epoch) }
    })
    current.addEventListener('reconnect', event => {
      if (!active()) return
      try { cursor = Math.max(cursor || 0, JSON.parse(event.data).cursor || 0) } catch { /* Resume from last received event. */ }
      closeSource(); later(() => { if (epoch === generation && running) openStream(epoch) }, 100)
    })
    current.onerror = () => { if (active()) fallback(epoch) }
  }
  async function poll(epoch) {
    if (!running || epoch !== generation) return
    const initial = cursor === undefined
    controller = new AbortController()
    try {
      const { data } = await http.get('/api/nfc/display', { params: { ...(initial ? {} : { after: cursor }), ...(reader ? { reader_id: reader } : {}) }, signal: controller.signal })
      if (epoch !== generation || !running) return
      apply(data, initial)
      if (data.has_more) { later(() => poll(epoch), 0); return }
      if (data.transport === 'sse' && makeSource && (initial || Date.now() - lastStreamAttempt >= 30000)) {
        openStream(epoch)
      } else {
        onState('live', 'polling'); later(() => poll(epoch), pollDelay())
      }
    } catch (error) {
      if (epoch !== generation || !running) return
      const status = error.response?.status
      if (status === 401 || status === 403) {
        onBatch([], { reset: true }); onState('unauthorized', ''); running = false
      } else {
        onState(status === 422 ? 'invalid-reader' : 'offline', 'polling')
        later(() => poll(epoch), Math.max(2000, pollDelay()))
      }
    }
  }
  function stop() {
    running = false; generation++; clearTimer(); closeSource()
    controller?.abort(); controller = null
  }
  return {
    start(selectedReader = '') {
      stop(); running = true; reader = selectedReader; cursor = undefined; lastStreamAttempt = 0
      onBatch([], { reset: true }); onState('connecting', '')
      poll(generation)
    },
    stop,
  }
}

export function mergeDisplayEvents(existing, events) {
  let result = [...existing]
  for (const event of events) {
    const index = result.findIndex(row => row.id === event.scan.id)
    if (event.kind === 'sms') {
      if (index >= 0) result[index] = { ...result[index], sms_status: event.scan.sms_status }
    } else {
      result = [event.scan, ...result.filter(row => row.id !== event.scan.id)].slice(0, 20)
    }
  }
  return result
}

export function displayPhotoUrl(value, origin = window.location.origin) {
  try {
    const url = new URL(value, origin)
    if (!['http:', 'https:'].includes(url.protocol)) return ''
    if (['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) return new URL(url.pathname + url.search, origin).href
    return url.href
  } catch { return '' }
}

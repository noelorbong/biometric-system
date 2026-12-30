<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import axios from 'axios'
import Swal from 'sweetalert2'
import 'sweetalert2/src/sweetalert2.scss'
import { createDisplayConnection, mergeDisplayEvents, displayPhotoUrl } from '@/utils/nfcDisplayFeed'

const screen = ref(null), readers = ref([]), scans = ref([])
const liveEnabled = ref(true), pollSeconds = ref(1)
try {
  const saved = JSON.parse(localStorage.getItem('nfc-display-preferences') || '{}')
  liveEnabled.value = saved.enabled !== false
  pollSeconds.value = Math.min(60, Math.max(1, Number(saved.pollSeconds) || 1))
} catch { /* Use defaults when storage is unavailable. */ }
function startFeed() {
  if (liveEnabled.value) feed.start(reader.value)
  else { feed.stop(); state.value = 'paused'; transport.value = '' }
}
async function displaySettings() {
  const result = await Swal.fire({
    title: 'Live display settings',
    html: `<div style="text-align:left;font-size:13px"><label style="display:flex;gap:10px;align-items:center"><input id="nfc-live-enabled" type="checkbox" role="switch" ${liveEnabled.value ? 'checked' : ''}> Enable live updates</label><label for="nfc-poll-seconds" style="display:block;margin-top:20px">Polling interval (seconds)</label><input id="nfc-poll-seconds" class="swal2-input" type="number" min="1" max="60" step="1" value="${pollSeconds.value}" style="width:100%;margin:8px 0"><p>Choose 1–60 seconds. Applies when the display uses polling; streaming updates arrive immediately. Turning live updates off pauses both.</p><p style="margin-top:12px">Preferences are saved in this browser.</p></div>`,
    showCancelButton: true, confirmButtonText: 'Save settings', confirmButtonColor: '#0f766e',
    target: document.fullscreenElement || document.body,
    preConfirm: () => {
      const seconds = Number(document.getElementById('nfc-poll-seconds').value)
      if (!Number.isInteger(seconds) || seconds < 1 || seconds > 60) { Swal.showValidationMessage('Enter a whole number from 1 to 60 seconds.'); return false }
      const preferences = { enabled: document.getElementById('nfc-live-enabled').checked, pollSeconds: seconds }
      try { localStorage.setItem('nfc-display-preferences', JSON.stringify(preferences)) }
      catch { Swal.showValidationMessage('Unable to save preferences in this browser.'); return false }
      return preferences
    },
  })
  if (!result.isConfirmed) return
  liveEnabled.value = result.value.enabled; pollSeconds.value = result.value.pollSeconds
  startFeed()
}
const reader = ref(new URLSearchParams(window.location.search).get('reader_id') || '')
const state = ref('connecting'), transport = ref(''), fullscreen = ref(false), photoIndex = ref(0), photoMissing = ref(false), fullscreenError = ref('')
const current = computed(() => scans.value[0] || null)
const photos = computed(() => (current.value?.user?.photo_urls || []).map(value => displayPhotoUrl(value)).filter(Boolean))
const photo = computed(() => photos.value[photoIndex.value] || '')
const stateLabel = computed(() => ({ paused: 'Paused', live: 'Live', connecting: 'Connecting', offline: 'Disconnected · reconnecting', unauthorized: 'Sign in as an administrator to use this display', 'invalid-reader': 'Choose an available reader' }[state.value] || state.value))
const resultLabel = value => ({ accepted: 'Accepted', duplicate: 'Already scanned', unknown_card: 'Unknown card', disabled: 'Card or user disabled' }[value] || value)
const smsLabel = value => ({ skipped: 'Not requested', pending: 'Pending', sending: 'Sending', retrying: 'Retrying', queued: 'Queued', submitted: 'Submitted', failed: 'Failed', unknown: 'Needs review' }[value] || value)
const person = computed(() => current.value?.user?.name || (current.value?.result === 'unknown_card' ? 'Unregistered card' : 'Card unavailable'))
const clock = value => value ? new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'medium' }) : ''
const feed = createDisplayConnection({
  getPollInterval: () => pollSeconds.value * 1000,
  http: axios,
  makeSource: typeof window.EventSource === 'function' ? url => new window.EventSource(url, { withCredentials: true }) : null,
  onBatch(events, { reset }) { scans.value = mergeDisplayEvents(reset ? [] : scans.value, events) },
  onReaders(value) { readers.value = value },
  onState(status, mode) { state.value = status; transport.value = mode },
})
watch(() => current.value?.id, () => { photoIndex.value = 0; photoMissing.value = false })
watch(reader, value => {
  const url = new URL(window.location.href)
  value ? url.searchParams.set('reader_id', value) : url.searchParams.delete('reader_id')
  window.history.replaceState(window.history.state, '', url)
  startFeed()
})
function nextPhoto() { if (photoIndex.value + 1 < photos.value.length) photoIndex.value++; else photoMissing.value = true }
async function toggleFullscreen() {
  fullscreenError.value = ''
  try { if (document.fullscreenElement) await document.exitFullscreen(); else await screen.value.requestFullscreen() }
  catch { fullscreenError.value = 'Fullscreen is unavailable in this browser. You can use its fullscreen command.' }
}
function onFullscreen() { fullscreen.value = !!document.fullscreenElement }
onMounted(() => { document.addEventListener('fullscreenchange', onFullscreen); startFeed() })
onBeforeUnmount(() => { feed.stop(); document.removeEventListener('fullscreenchange', onFullscreen) })
</script>

<template>
  <main ref="screen" class="nfc-display" :class="{ 'is-fullscreen': fullscreen }">
    <header class="display-toolbar">
      <div><p class="eyebrow">NFC LIVE DISPLAY</p><h1>Card scan monitor</h1></div>
      <div class="toolbar-controls">
        <button type="button" @click="displaySettings">Display settings</button>
        <span class="connection" :class="state" role="status"><i></i>{{ stateLabel }}<small v-if="transport">{{ transport === 'sse' ? 'SSE' : 'Polling ? ' + pollSeconds + 's' }}</small></span>
        <label class="reader-filter">Reader<select v-model="reader" aria-label="Reader"><option value="">All readers</option><option v-for="item in readers" :key="item.id" :value="item.id">{{ item.name }}{{ item.enabled ? '' : ' (disabled)' }}</option></select></label>
        <button type="button" @click="toggleFullscreen">{{ fullscreen ? 'Exit fullscreen' : 'Fullscreen' }}</button>
        <router-link class="settings-link" to="/main/nfc">NFC settings</router-link>
      </div>
    </header>
    <p v-if="fullscreenError" class="display-notice" role="status">{{ fullscreenError }}</p>
    <div class="display-content">
      <section class="scan-stage" aria-live="polite" aria-atomic="true">
        <template v-if="current">
          <span class="reader-tag">{{ current.reader_name }}</span>
          <div class="profile-frame">
            <img v-if="photo && !photoMissing" :src="photo" :alt="`${person} profile photo`" @error="nextPhoto" />
            <div v-else class="profile-placeholder" aria-label="No profile photo"><svg viewBox="0 0 80 80" fill="none" aria-hidden="true"><circle cx="40" cy="27" r="13" /><path d="M15 69c0-15 11-25 25-25s25 10 25 25" /></svg></div>
          </div>
          <h2 class="person-name">{{ person }}</h2>
          <span class="scan-result" :class="current.result">{{ resultLabel(current.result) }}</span>
          <p class="scan-time">{{ clock(current.scanned_at) }}</p>
          <div class="sms-indicator" :class="current.sms_status"><span>SMS</span><strong>{{ smsLabel(current.sms_status) }}</strong></div>
          <p v-if="current.sms_status === 'submitted'" class="delivery-note">Submitted to the modem. Phone delivery is not confirmed.</p>
        </template>
        <div v-else class="waiting"><div class="waiting-icon">⌁</div><h2>Tap your ID card</h2><p>{{ state === 'unauthorized' ? 'Sign in to continue.' : 'Waiting for a scan' }}</p></div>
      </section>
      <aside class="recent-scans"><div class="history-heading"><h2>Recent scans</h2><span>{{ scans.length }}</span></div>
        <p v-if="!scans.length" class="history-empty">Scans will appear here as cards are tapped.</p>
        <ol><li v-for="row in scans" :key="row.id" :class="{ selected: row.id === current?.id }"><div class="history-avatar">{{ (row.user?.name || '?').charAt(0) }}</div><div class="history-copy"><strong>{{ row.user?.name || resultLabel(row.result) }}</strong><span>{{ row.reader_name }} · {{ new Date(row.scanned_at).toLocaleTimeString() }}</span><small>{{ resultLabel(row.result) }} · SMS {{ smsLabel(row.sms_status) }}</small></div></li></ol>
      </aside>
    </div>
  </main>
</template>

<style scoped>
.nfc-display{--surface:#fff;--ink:#102b3c;--muted:#64748b;--line:#dce8ec;--soft:#f3f8fa;background:var(--soft);color:var(--ink);min-height:calc(100vh - 160px);border:1px solid var(--line);border-radius:14px;overflow:hidden;font-family:inherit}.display-toolbar{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:20px;background:var(--surface);padding:20px 24px;border-bottom:1px solid var(--line)}.eyebrow{font-size:10px;font-weight:800;letter-spacing:2px;color:#0f766e;margin-bottom:5px}h1{font-size:20px;font-weight:700}.toolbar-controls{display:flex;align-items:center;flex-wrap:wrap;gap:14px}.connection{display:flex;align-items:center;gap:7px;color:var(--muted);font-size:12px;max-width:280px}.connection i{width:7px;height:7px;border-radius:50%;background:#eab308;flex-shrink:0}.connection.live i{background:#10b981}.connection.offline i,.connection.unauthorized i{background:#ef4444}.connection small{padding:2px 5px;background:var(--soft);border-radius:4px;font-size:10px}.reader-filter{display:flex;align-items:center;gap:7px;font-size:12px;color:var(--muted)}select,button,.settings-link{border:1px solid var(--line);border-radius:7px;background:var(--surface);color:var(--ink);padding:8px 10px;font-size:12px}button:hover,.settings-link:hover{border-color:#0f766e;color:#0f766e}select{max-width:200px}.display-content{display:grid;grid-template-columns:minmax(0,1fr) 300px;min-height:620px}.scan-stage{display:flex;flex-direction:column;align-items:center;justify-content:center;padding:44px 24px;text-align:center;gap:16px}.reader-tag{font-size:11px;color:var(--muted);border:1px solid var(--line);border-radius:20px;padding:6px 14px;background:var(--surface)}.profile-frame{width:184px;height:184px;margin:8px 0;background:var(--surface);border:1px solid var(--line);border-radius:22px;overflow:hidden;box-shadow:0 12px 40px #102b3c09;display:flex;align-items:center;justify-content:center}.profile-frame img{width:100%;height:100%;object-fit:contain}.profile-placeholder{width:80px;height:80px;color:#94a3b8}.profile-placeholder svg{width:100%;height:100%;stroke:currentColor;stroke-width:2}.person-name{font-size:clamp(24px,3vw,44px);line-height:1.2;font-weight:650;overflow-wrap:anywhere;max-width:100%}.scan-result{padding:7px 16px;border-radius:20px;background:#e2e8f0;color:#475569;font-size:13px;font-weight:600}.scan-result.accepted{background:#d1fae5;color:#065f46}.scan-result.duplicate{background:#fef3c7;color:#92400e}.scan-result.disabled,.scan-result.unknown_card{background:#fee2e2;color:#991b1b}.scan-time{color:var(--muted);font-size:13px}.sms-indicator{display:flex;gap:14px;align-items:center;border:1px solid var(--line);border-radius:10px;background:var(--surface);padding:12px 24px;font-size:13px}.sms-indicator>span{font-size:11px;color:var(--muted)}.sms-indicator.submitted strong{color:#0f766e}.sms-indicator.failed strong,.sms-indicator.unknown strong{color:#b91c1c}.delivery-note{max-width:280px;font-size:11px;color:var(--muted)}.recent-scans{border-left:1px solid var(--line);background:var(--surface);padding:20px 0;min-width:0}.history-heading{display:flex;align-items:center;justify-content:space-between;padding:0 20px 16px}.history-heading h2{font-size:13px;font-weight:700}.history-heading>span{font-size:11px;color:var(--muted)}.recent-scans ol{max-height:600px;overflow:auto;list-style:none;padding:0;margin:0}.recent-scans li{display:flex;align-items:center;gap:10px;padding:14px 20px;border-top:1px solid var(--line)}.recent-scans li.selected{background:#f0fdfa;border-left:3px solid #0f766e;padding-left:17px}.history-avatar{width:32px;height:32px;border-radius:9px;background:#e0f2f1;color:#0f766e;display:flex;align-items:center;justify-content:center;font-weight:700;flex-shrink:0}.history-copy{display:flex;flex-direction:column;gap:4px;min-width:0}.history-copy strong{font-size:12px;overflow-wrap:anywhere}.history-copy span,.history-copy small{font-size:10px;color:var(--muted)}.history-empty{padding:0 20px;color:var(--muted);font-size:12px}.waiting{text-align:center}.waiting-icon{font-size:80px;color:#0f766e;margin-bottom:16px}.waiting h2{font-size:32px;font-weight:600}.waiting p{color:var(--muted);font-size:14px;margin-top:12px}.display-notice{padding:12px 24px;font-size:12px}.nfc-display:fullscreen{height:100vh;border:0;border-radius:0;overflow:auto}.is-fullscreen .display-content{min-height:calc(100vh - 96px)}.is-fullscreen .recent-scans ol{max-height:calc(100vh - 180px)}.dark .nfc-display{--surface:#101f2c;--ink:#e2e8f0;--muted:#94a3b8;--line:#29414f;--soft:#0c1822}.dark .recent-scans li.selected{background:#123a37}.dark .history-avatar{background:#164e47;color:#99f6e4}@media(max-width:1000px){.display-content{grid-template-columns:minmax(0,1fr) 250px}.display-toolbar{padding:16px}.toolbar-controls{gap:10px}}@media(max-width:700px){.display-content{grid-template-columns:minmax(0,1fr)}.scan-stage{min-height:520px;padding:30px 16px}.recent-scans{border-left:0;border-top:1px solid var(--line)}.toolbar-controls{width:100%;gap:8px}.connection{flex-basis:100%;max-width:none}.profile-frame{width:160px;height:160px}.recent-scans ol{max-height:300px}.settings-link{margin-left:auto}.person-name{font-size:28px}}
</style>

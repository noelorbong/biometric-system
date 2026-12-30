<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import axios from 'axios'
import Swal from 'sweetalert2'
import 'sweetalert2/src/sweetalert2.scss'
import { useRouter } from 'vue-router'
const router = useRouter()

const settings = ref({ sms_enabled: false, cooldown_seconds: 30, message_template: '{name} scanned their ID at {time}.' })
const scans = ref([]), readers = ref([])
const error = ref(''), notice = ref(''), token = ref('')
const busy = ref(false), page = ref(1), scansLast = ref(1)
const reader = ref({ id: '', name: '', enabled: true, rotate_token: false })
let timer
async function load(initial = false) {
  try {
    const { data } = await axios.get('/api/nfc/overview', { params: { scans_page: page.value } })
    scans.value = data.scans.data; readers.value = data.readers
    scansLast.value = data.scans.last_page
    if (initial) settings.value = { ...data.settings, sms_enabled: !!data.settings.sms_enabled }
  } catch (e) { error.value = e.response?.data?.message || 'Unable to load NFC data.' }
}
async function save(action, body) {
  if (busy.value) return
  busy.value = true; error.value = ''; notice.value = ''
  try {
    const payload = { ...body }
    const confirmation = await Swal.fire({
      icon: 'question',
      title: action === 'settings' ? 'Save notification settings?' : 'Save reader?',
      text: action === 'settings'
        ? 'Apply these SMS notification settings to NFC card scans?'
        : payload.rotate_token ? 'Generate a replacement reader token? The current token will stop working.' : 'Apply these settings to this NFC reader?',
      showCancelButton: true,
      confirmButtonText: 'Yes, save',
      cancelButtonText: 'Cancel',
      confirmButtonColor: '#0f766e',
      focusCancel: true,
    })
    if (!confirmation.isConfirmed) return
    const { data } = await axios.post(`/api/nfc/${action}`, payload)
    if (data.token) token.value = data.token
    await load()
    await Swal.fire({
      icon: 'success',
      title: action === 'settings' ? 'Notification settings saved' : 'Reader saved',
      text: data.token ? 'Copy the new reader token shown on this page into your reader configuration.' : 'Your changes have been saved.',
      confirmButtonColor: '#0f766e',
    })
  } catch (e) {
    error.value = Object.values(e.response?.data?.errors || {}).flat().join(' ') || e.response?.data?.message || 'Unable to save.'
    await Swal.fire({ icon: 'error', title: 'Unable to save', text: error.value, confirmButtonColor: '#0f766e' })
  }
  finally { busy.value = false }
}
function enroll(row) {
  router.push({ name: 'User', query: { nfc_uid: row.uid } })
}
onMounted(async () => { await load(true); timer = setInterval(() => { if (!busy.value && !document.hidden) load() }, 5000) })
onBeforeUnmount(() => clearInterval(timer))
</script>

<template>
  <main class="nfc-page">
    <header class="admin-page-header"><div class="page-title"><h1>NFC cards and scans</h1><span><strong>{{ readers.length }}</strong> readers</span></div><div class="header-actions"><button @click="router.push({ name: 'User' })">Manage user cards</button><button @click="load()">Refresh</button></div></header><p class="page-description">Manage NFC readers and scan notifications. Enroll cards from Users &gt; Machine Action &gt; Enroll NFC Card.</p>
    <p v-if="error" role="alert" class="error">{{ error }}</p><p v-if="notice" role="status">{{ notice }}</p>
    <section>
      <h2>Notification settings</h2>
      <form @submit.prevent="save('settings', settings)">
        <label><input type="checkbox" v-model="settings.sms_enabled"> Send SMS on accepted card scans</label>
        <label>Duplicate scan cooldown (seconds)<input type="number" min="0" max="3600" v-model.number="settings.cooldown_seconds" required></label>
        <label class="template-field">Message template<textarea rows="2" v-model="settings.message_template" maxlength="160" required></textarea></label>
        <p>Available fields: {name}, {time}, {reader}. Expanded text must fit one SMS segment. Scan timestamps use the server's configured timezone.</p>
        <button :disabled="busy">Save settings</button>
      </form>
    </section>

    <section>
      <h2>Readers</h2><p>Create a reader to generate its API token. Configure the Python app with that reader ID and token.</p>
      <form @submit.prevent="save('reader', reader)">
        <label>Reader ID<input v-model="reader.id" pattern="[a-z0-9][a-z0-9_-]{0,39}" placeholder="front-desk" required></label>
        <label>Name<input v-model="reader.name" required maxlength="100"></label>
        <label><input type="checkbox" v-model="reader.enabled"> Reader enabled</label>
        <label><input type="checkbox" v-model="reader.rotate_token"> Generate a replacement token</label>
        <button :disabled="busy">Save reader</button>
      </form>
      <div v-if="token" role="status"><p>Copy this token into your reader configuration now. It is shown only once.</p><input aria-label="New reader token" :value="token" readonly @focus="$event.target.select()"><button @click="token = ''">Dismiss token</button></div>
      <ul><li v-for="row in readers" :key="row.id"><button @click="reader = { ...row, enabled: !!row.enabled, rotate_token: false }">{{ row.name }} ({{ row.id }})</button> — {{ row.enabled ? 'Enabled' : 'Disabled' }} · Last scan: {{ row.last_seen_at || 'Never' }}</li></ul>
    </section>
    <section>
      <h2>Scan history</h2><p>Scans do not change attendance. SMS “submitted” does not confirm phone delivery. “Unknown” requires review and is not automatically resent.</p>
      <div class="table-wrap"><table><thead><tr><th>Scan time (UTC)</th><th>Reader</th><th>UID</th><th>User</th><th>Result</th><th>SMS</th><th>Actions</th></tr></thead><tbody><tr v-for="row in scans" :key="row.id"><td>{{ row.scanned_at }}</td><td>{{ row.reader_id }}</td><td>{{ row.uid }}</td><td>{{ row.name || '—' }}</td><td>{{ row.result }}</td><td :title="row.sms_error || ''">{{ row.sms_status || 'skipped' }}<small v-if="row.sms_error">{{ row.sms_error }}</small></td><td><button v-if="row.result === 'unknown_card'" @click="enroll(row)">Enroll</button></td></tr><tr v-if="!scans.length"><td colspan="7" class="empty-state">No scans recorded yet.</td></tr></tbody></table></div>
      <div class="inline"><button :disabled="page <= 1" @click="page--; load()">Previous scans</button><span>Page {{ page }} / {{ scansLast }}</span><button :disabled="page >= scansLast" @click="page++; load()">Next scans</button></div>
    </section>
  </main>
</template>

<style scoped>
.nfc-page { --line:#e2e8f0; --surface:#fff; --text:#1e293b; --muted:#64748b; --soft:#f8fafc; color:var(--text); font-size:12px; }
header { display:flex; align-items:center; justify-content:space-between; gap:12px; margin:-16px -16px 12px; padding:7px 8px; min-height:44px; border-bottom:1px solid #334155; }
.page-title,.header-actions { display:flex; align-items:center; gap:8px; }.page-title h1 { font-size:16px; font-weight:600; color:white; }.page-title span { font-size:10px; color:#cbd5e1; }.page-title strong { color:#2dd4bf; }
button { display:inline-flex; align-items:center; justify-content:center; min-height:28px; padding:4px 9px; border:1px solid #cbd5e1; border-radius:0; font-size:11px; font-weight:600; background:var(--surface); color:var(--text); }
button:hover:not(:disabled) { border-color:#0f766e; background:#f0fdfa; color:#115e59; }button:disabled { opacity:.45; cursor:not-allowed; }
.header-actions button,form>button { border-color:#67e8f94d; background:linear-gradient(135deg,#0891b2,#0f766e); color:white; }.header-actions button:hover,form>button:hover:not(:disabled) { background:#115e59; color:white; }
.page-description { margin-bottom:12px; color:var(--muted); font-size:11px; }
section { margin:12px 0; padding:16px; border:1px solid var(--line); background:var(--surface); border-radius:0; }
h2 { font-size:14px; font-weight:600; padding-bottom:10px; margin-bottom:12px; border-bottom:1px solid var(--line); }
p { margin:8px 0; line-height:1.6; color:var(--muted); }form { display:flex; align-items:flex-end; flex-wrap:wrap; gap:14px; }label { display:flex; flex-direction:column; gap:6px; font-size:12px; font-weight:500; }label:has([type=checkbox]) { flex-direction:row; align-items:center; min-height:30px; }input[type=checkbox] { accent-color:#0f766e; border-color:#94a3b8; width:14px; height:14px; }
input:not([type=checkbox]),select,textarea { border:1px solid #cbd5e1; border-radius:0; padding:7px 9px; background:var(--surface); color:var(--text); font-size:12px; max-width:100%; min-width:180px; }textarea { width:100%; resize:vertical; min-height:60px; }.template-field { flex:1; min-width:260px; }form p { width:100%; margin:0; font-size:11px; }input:focus,textarea:focus,select:focus { outline:2px solid #0891b250; outline-offset:1px; border-color:#0891b2; }
.error { padding:8px 12px; background:#fef2f2; color:#b91c1c; border:1px solid #fecaca; }[role=status] { padding:10px; border:1px solid #99f6e4; background:#f0fdfa; color:#115e59; margin:12px 0; }
ul { margin-top:14px; }li { display:flex; align-items:center; flex-wrap:wrap; gap:8px; padding:8px 0; border-top:1px solid var(--line); font-size:11px; color:var(--muted); }
.table-wrap { overflow:auto; margin:12px -16px; }table { width:100%; text-align:left; white-space:nowrap; border-collapse:collapse; font-size:11px; }thead { background:linear-gradient(135deg,#0f172a,#1e293b 40%,#0f766e); color:white; }th { padding:11px 12px; font-weight:600; border-right:1px solid #ffffff20; }td { padding:10px 12px; border:1px solid var(--line); }tbody tr:nth-child(even) { background:var(--soft); }tbody tr:hover { background:#0f766e08; }small { display:block; max-width:260px; white-space:normal; color:#b91c1c; }.empty-state { padding:30px; text-align:center; color:var(--muted); }.inline { display:flex; justify-content:space-between; align-items:center; gap:8px; padding-top:6px; font-size:11px; }
.dark .nfc-page { --line:#334155; --surface:#101828; --text:#e2e8f0; --muted:#94a3b8; --soft:#1e293b; }.dark input:not([type=checkbox]),.dark textarea { border-color:#475569; }.dark [role=status] { background:#134e4a; color:#ccfbf1; border-color:#0f766e; }
@media(min-width:768px) { header { margin:-24px -24px 12px; } }@media(max-width:640px) { header { flex-wrap:wrap; }.header-actions { margin-left:auto; }section { padding:12px; }form { align-items:stretch; flex-direction:column; }label,.template-field { width:100%; min-width:0; }input:not([type=checkbox]),textarea { width:100%; min-width:0; }.table-wrap { margin-right:-12px; margin-left:-12px; } }
</style>

<script setup>
import { computed, nextTick, onMounted, onBeforeUnmount, ref, watch } from 'vue'
import axios from 'axios'
import { useAuthStore } from '@/store/AuthStore'
import { SendIcon, PencilIcon, InfoCircleIcon, RefreshIcon, ChatIcon, GearIcon } from '@/icons'
import { buildConversations, mergeMessages, phoneKey } from '@/utils/smsConversations'

const auth = useAuthStore()
const settingsOpen = ref(false), settingsUrl = ref(''), settingsToken = ref(''), settingsError = ref(''), tokenConfigured = ref(false), savingSettings = ref(false)
async function openSettings() {
  try {
    const { data } = await axios.get('/api/sms/settings')
    settingsUrl.value = data.url; tokenConfigured.value = data.token_configured
    settingsToken.value = ''; settingsError.value = ''; settingsOpen.value = true
  } catch (err) { error.value = errorText(err) }
}
async function saveSettings() {
  savingSettings.value = true
  try {
    await axios.post('/api/sms/settings', { url: settingsUrl.value, token: settingsToken.value || null })
    settingsToken.value = ''; settingsOpen.value = false
    incoming.value = []; outgoing.value = []; cursor.value = 0; olderOffset.value = 100
    await refresh()
  } catch (err) { settingsError.value = errorText(err) }
  finally { savingSettings.value = false }
}
const incoming = ref([])
const outgoing = ref([])
const modems = ref([])
const cursor = ref(0)
const olderOffset = ref(100)
const moreIncoming = ref(false)
const moreOutgoing = ref(false)
const busy = ref(false)
const loadingOlder = ref(false)
const sending = ref(false)
const error = ref('')
const sendError = ref('')
const notice = ref('')
const search = ref('')
const filter = ref('all')
const selectedKey = ref('')
const composing = ref(false)
const showDetails = ref(false)
const to = ref('')
const message = ref('')
const modemId = ref('auto')
const timeline = ref(null)
const drafts = new Map()
const storageKey = `sms-pending-${auth.user?.id}`
const readKey = `sms-read-${auth.user?.id}`
const pending = ref(null)
const readSequences = ref({})
try { pending.value = JSON.parse(sessionStorage.getItem(storageKey) || 'null') } catch { /* Storage unavailable. */ }
try { readSequences.value = JSON.parse(localStorage.getItem(readKey) || '{}') || {} } catch { /* Storage unavailable. */ }
if (pending.value) restorePending()

const conversations = computed(() => buildConversations(incoming.value, outgoing.value, readSequences.value))
const visibleConversations = computed(() => conversations.value.filter(chat =>
  (filter.value !== 'unread' || chat.unread > 0 || chat.key === selectedKey.value) &&
  (chat.phone.includes(search.value.trim()) || chat.messages.some(row => (row.message || '').toLowerCase().includes(search.value.toLowerCase().trim()))),
))
const activeChat = computed(() => conversations.value.find(chat => chat.key === selectedKey.value))
const activeMessages = computed(() => composing.value ? [] : activeChat.value?.messages || [])
const unreadCount = computed(() => conversations.value.reduce((sum, chat) => sum + chat.unread, 0))
const conversationOpen = computed(() => composing.value || !!selectedKey.value)
const pendingElsewhere = computed(() => !!pending.value && phoneKey(pending.value.to) !== selectedKey.value)
const canReply = computed(() => composing.value || /^\+[1-9][0-9]{6,14}$/.test(to.value))
const selectedModem = computed(() => modems.value.find(modem => modem.id === modemId.value))
const lastIncoming = computed(() => [...activeMessages.value].reverse().find(row => row.direction === 'incoming'))
const gatewayOnline = computed(() => !error.value && modems.value.some(modem => modem.health?.worker_alive))

const errorText = err => Object.values(err.response?.data?.errors || {}).flat().join(' ') || err.response?.data?.message || 'Unable to reach the server. Please try again.'
const time = value => value ? new Date(value).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : ''
const date = value => value ? new Date(value).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }) : ''
const previewTime = value => {
  if (!value) return ''
  return new Date(value).toDateString() === new Date().toDateString() ? time(value) : new Date(value).toLocaleDateString([], { month: 'short', day: 'numeric' })
}
const avatar = phone => phone ? phone.replace(/\D/g, '').slice(-2) || '?' : '?'
const avatarColor = phone => ['violet', 'blue', 'rose', 'teal', 'amber'][Array.from(phone || '').reduce((sum, char) => sum + char.charCodeAt(0), 0) % 5]
const startsDay = index => index === 0 || date(activeMessages.value[index].timestamp) !== date(activeMessages.value[index - 1].timestamp)

function requestId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 15) | 64
  bytes[8] = (bytes[8] & 63) | 128
  const hex = Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}
function markRead() {
  if (document.hidden || !activeChat.value || composing.value) return
  const { key, sequence } = activeChat.value
  if (sequence <= Number(readSequences.value[key] || 0)) return
  readSequences.value = { ...readSequences.value, [key]: sequence }
  try { localStorage.setItem(readKey, JSON.stringify(readSequences.value)) } catch { /* Keep in-memory state. */ }
}
function saveDraft() {
  if (!pending.value) drafts.set(composing.value ? 'new' : selectedKey.value, { message: message.value, modemId: modemId.value, to: to.value })
}
function selectChat(chat) {
  if (sending.value) return
  saveDraft()
  composing.value = false
  selectedKey.value = chat.key
  to.value = chat.phone
  const draft = drafts.get(chat.key)
  message.value = draft?.message || ''
  modemId.value = draft?.modemId || [...chat.messages].reverse().find(row => row.direction === 'incoming')?.modem_id || 'auto'
  sendError.value = ''
  notice.value = ''
  if (pending.value && phoneKey(pending.value.to) === chat.key) restorePending()
  markRead()
  scrollToBottom()
}
function newChat() {
  if (sending.value) return
  if (pending.value) { restorePending(); return }
  saveDraft()
  selectedKey.value = ''
  composing.value = true
  to.value = drafts.get('new')?.to || ''
  message.value = drafts.get('new')?.message || ''
  modemId.value = drafts.get('new')?.modemId || 'auto'
  notice.value = ''
  sendError.value = ''
  nextTick(() => document.getElementById('sms-to')?.focus())
}
function restorePending() {
  selectedKey.value = phoneKey(pending.value.to)
  composing.value = false
  to.value = pending.value.to
  message.value = pending.value.message
  modemId.value = pending.value.modem_id
}
async function scrollToBottom() {
  await nextTick()
  if (timeline.value) timeline.value.scrollTop = timeline.value.scrollHeight
}
async function refresh() {
  if (busy.value) return
  busy.value = true
  const nearBottom = !timeline.value || timeline.value.scrollHeight - timeline.value.scrollTop - timeline.value.clientHeight < 100
  try {
    const results = await Promise.allSettled([
      axios.get('/api/sms/incoming', { params: { after: cursor.value, limit: 100 } }),
      axios.get('/api/sms/messages', { params: { offset: 0, limit: 100 } }),
      axios.get('/api/sms/modems'),
    ])
    const [inbox, sent, devices] = results
    if (inbox.status === 'fulfilled') {
      incoming.value = mergeMessages(incoming.value, inbox.value.data.messages)
      cursor.value = inbox.value.data.next_after
      moreIncoming.value = inbox.value.data.messages.length === 100
    }
    if (sent.status === 'fulfilled') {
      outgoing.value = mergeMessages(outgoing.value, sent.value.data)
      if (olderOffset.value === 100) moreOutgoing.value = sent.value.data.length === 100
    }
    if (devices.status === 'fulfilled') modems.value = devices.value.data
    error.value = [...new Set(results.filter(result => result.status === 'rejected').map(result => errorText(result.reason)))].join(' ')
    markRead()
    if (nearBottom) await scrollToBottom()
  } finally { busy.value = false }
}
async function loadOlder() {
  if (loadingOlder.value || busy.value) return
  loadingOlder.value = true
  try {
    const { data } = await axios.get('/api/sms/messages', { params: { offset: olderOffset.value, limit: 100 } })
    outgoing.value = mergeMessages(outgoing.value, data)
    olderOffset.value += 100
    moreOutgoing.value = data.length === 100
  } catch (err) { error.value = errorText(err) }
  finally { loadingOlder.value = false }
}
async function send() {
  if (sending.value || pendingElsewhere.value || !message.value.trim()) return
  sending.value = true
  sendError.value = ''
  notice.value = ''
  try {
    if (!pending.value) {
      const payload = { to: to.value.trim(), message: message.value, modem_id: modemId.value, idempotency_key: requestId() }
      sessionStorage.setItem(storageKey, JSON.stringify(payload))
      pending.value = payload
      selectedKey.value = phoneKey(payload.to)
      composing.value = false
    }
    const { data } = await axios.post('/api/sms/send', pending.value)
    outgoing.value = mergeMessages(outgoing.value, [data])
    sessionStorage.removeItem(storageKey)
    pending.value = null
    drafts.delete(selectedKey.value)
    drafts.delete('new')
    message.value = ''
    notice.value = 'Message accepted by the gateway.'
    await scrollToBottom()
    await refresh()
  } catch (err) {
    sendError.value = errorText(err)
    if (err.response?.status === 422) {
      sessionStorage.removeItem(storageKey)
      pending.value = null
      if (!activeChat.value) composing.value = true
    }
  } finally { sending.value = false }
}
function composerKeydown(event) {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault()
    event.target.form?.requestSubmit()
  }
}
watch(() => activeChat.value?.sequence, markRead)
let timer
const onVisible = () => { if (!document.hidden) { markRead(); refresh() } }
onMounted(() => {
  refresh()
  timer = window.setInterval(() => { if (!document.hidden) refresh() }, 10000)
  document.addEventListener('visibilitychange', onVisible)
})
onBeforeUnmount(() => {
  window.clearInterval(timer)
  document.removeEventListener('visibilitychange', onVisible)
})
</script>

<template>
  <div class="messaging-app" :class="{ 'has-conversation': conversationOpen }">
    <section class="messages-toolbar" aria-label="Messaging toolbar">
      <div class="toolbar-title"><h1>Messages</h1><span><strong>{{ conversations.length }}</strong> chats</span><span><strong>{{ unreadCount }}</strong> unread</span></div>
      <div class="toolbar-controls">
        <label class="toolbar-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.5 4.5"/></svg><input v-model="search" type="search" aria-label="Search chats" placeholder="Search number or message" /></label>
        <button type="button" class="toolbar-button toolbar-primary" aria-label="New message" :disabled="sending" @click="newChat"><PencilIcon /> New message</button>
        <button type="button" class="toolbar-button" aria-label="Refresh messages" :disabled="busy" @click="refresh"><RefreshIcon :class="{ spinning: busy }" /> Refresh</button>
        <button type="button" class="toolbar-button" aria-label="Gateway settings" @click="openSettings"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="m9 3-.6 2.4-2.1 1.2L4 6 2 9.5l1.8 1.7v2L2 15l2 3.5 2.3-.6 2.1 1.2L9 21h4l.6-2.4 2.1-1.2 2.3.6 2-3.5-1.8-1.7v-2L20 9l-2-3.5-2.3.6-2.1-1.2L13 3Z"/><circle cx="11" cy="12" r="3"/></svg> Settings</button>
      </div>
    </section>
    <aside class="chat-sidebar" aria-label="Conversations">
      <div v-if="settingsOpen" class="settings-overlay">
        <form class="settings-dialog" role="dialog" aria-modal="true" aria-label="Gateway settings" @submit.prevent="saveSettings">
          <h2>SMS gateway settings</h2>
          <label for="gateway-url">API base URL</label><input id="gateway-url" v-model="settingsUrl" type="url" required placeholder="http://127.0.0.1:8001" />
          <label for="gateway-token">API token</label><input id="gateway-token" v-model="settingsToken" type="password" autocomplete="new-password" minlength="32" :required="!tokenConfigured" :placeholder="tokenConfigured ? 'Leave blank to keep saved token' : 'Enter token'" />
          <p>Use the base URL without /api. The token is encrypted on the server.</p><p v-if="settingsError" role="alert">{{ settingsError }}</p>
          <div class="settings-actions"><button type="button" :disabled="savingSettings" @click="settingsOpen = false; settingsToken = ''">Cancel</button><button class="primary-button" :disabled="savingSettings">{{ savingSettings ? 'Saving…' : 'Save settings' }}</button></div>
        </form>
      </div>
      <div class="sidebar-top">
        <div class="sidebar-heading">
          <div class="heading-title"><h1>Chats</h1><span class="sms-tag">SMS</span></div>
          <div class="heading-actions">
            <button class="icon-button muted-button" type="button" aria-label="Gateway settings" title="Gateway settings" @click="openSettings"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="m9 3-.6 2.4-2.1 1.2L4 6l-2 3.5 1.8 1.7v2L2 15l2 3.5 2.3-.6 2.1 1.2L9 21h4l.6-2.4 2.1-1.2 2.3.6 2-3.5-1.8-1.7v-2L20 9l-2-3.5-2.3.6-2.1-1.2L13 3Z"/><circle cx="11" cy="12" r="3"/></svg></button>
            <button class="icon-button muted-button" type="button" :disabled="busy" title="Refresh messages" aria-label="Refresh messages" @click="refresh"><RefreshIcon :class="{ spinning: busy }" /></button>
            <button class="icon-button muted-button" type="button" :disabled="sending" title="New message" aria-label="New message" @click="newChat"><PencilIcon /></button>
          </div>
        </div>
        <label class="chat-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4.5 4.5" /></svg><input v-model="search" type="search" aria-label="Search chats" placeholder="Search messages or numbers" /></label>
        <div class="chat-filters" role="group" aria-label="Filter conversations"><button type="button" :class="{ active: filter === 'all' }" :aria-pressed="filter === 'all'" @click="filter = 'all'">All</button><button type="button" :class="{ active: filter === 'unread' }" :aria-pressed="filter === 'unread'" @click="filter = 'unread'">Unread <span v-if="unreadCount" class="filter-count">{{ unreadCount }}</span></button></div>
      </div>
      <p v-if="error" class="sidebar-error" role="alert">{{ error }}</p>
      <div class="conversation-list" :aria-busy="busy">
        <button v-for="chat in visibleConversations" :key="chat.key" class="conversation-item" :class="{ selected: !composing && selectedKey === chat.key, unread: chat.unread }" type="button" :disabled="sending" :aria-current="!composing && selectedKey === chat.key ? 'true' : undefined" @click="selectChat(chat)">
          <span class="contact-avatar" :class="avatarColor(chat.phone)">{{ avatar(chat.phone) }}</span>
          <span class="conversation-copy"><span class="conversation-topline"><span class="contact-name">{{ chat.phone || 'Unknown sender' }}</span><time>{{ previewTime(chat.latest.timestamp) }}</time></span><span class="conversation-preview"><span>{{ chat.latest.direction === 'outgoing' ? 'You: ' : '' }}{{ chat.latest.message || 'Unsupported message' }}</span><span v-if="chat.unread" class="unread-dot" :aria-label="`${chat.unread} unread messages`"></span></span></span>
        </button>
        <div v-if="!visibleConversations.length" class="list-empty"><ChatIcon /><p>{{ busy && !conversations.length ? 'Loading your chats...' : search ? 'No matching conversations' : filter === 'unread' ? 'You are all caught up' : 'Your conversations start here' }}</p><button v-if="!search && filter === 'all'" type="button" class="text-button" @click="newChat">Write a message</button></div>
        <div v-if="moreIncoming || moreOutgoing" class="history-actions"><button v-if="moreIncoming" type="button" class="text-button" :disabled="busy" @click="refresh">Load more incoming messages</button><button v-if="moreOutgoing" type="button" class="text-button" :disabled="loadingOlder || busy" @click="loadOlder">{{ loadingOlder ? 'Loading...' : 'Load older outgoing messages' }}</button></div>
      </div>
      <div class="sidebar-footer"><span class="connection-dot" :class="{ connected: gatewayOnline }"></span><span>{{ gatewayOnline ? 'Gateway connected' : 'Waiting for gateway' }}</span><span class="poll-label">Auto refresh  |  10s</span></div>
    </aside>

    <main class="chat-main">
      <div v-if="error" class="error-banner" role="alert">{{ error }}</div>
      <template v-if="conversationOpen">
        <header class="conversation-header">
          <button class="icon-button mobile-back" type="button" aria-label="Back to chats" @click="saveDraft(); selectedKey = ''; composing = false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg></button>
          <span class="contact-avatar header-avatar" :class="composing ? 'violet' : avatarColor(to)"><PencilIcon v-if="composing" /><template v-else>{{ avatar(to) }}</template></span>
          <div class="header-copy"><h2>{{ composing ? 'New message' : to || 'Unknown sender' }}</h2><p>{{ composing ? 'Start a conversation by SMS' : 'SMS conversation' }}</p></div>
          <button class="icon-button accent-button" type="button" :aria-expanded="showDetails" aria-label="Conversation details" title="Conversation details" @click="showDetails = !showDetails"><InfoCircleIcon /></button>
        </header>
        <div v-if="showDetails" class="details-bar"><p>Single SMS: up to 160 GSM-7 units or 70 UCS-2 characters. Some symbols count twice; most emoji are unsupported. "Submitted" does not confirm phone delivery.</p><p v-if="lastIncoming">Last received on {{ lastIncoming.modem_id }}. Incoming times show when the gateway stored the SMS.</p><p>Read markers are saved in this browser. Received messages remain on modem storage.</p></div>
        <div v-if="composing" class="recipient-bar"><label for="sms-to">To:</label><input id="sms-to" v-model="to" form="sms-compose" type="tel" pattern="\+[1-9][0-9]{6,14}" placeholder="Phone number, e.g. +639171234567" required :disabled="!!pending || sending" /></div>
        <div ref="timeline" class="message-timeline" role="log" aria-label="Conversation messages" aria-live="polite" aria-relevant="additions text">
          <div v-if="!activeMessages.length" class="conversation-intro"><span class="contact-avatar large-avatar" :class="avatarColor(to)"><ChatIcon /></span><h3>{{ composing ? 'Say hello.' : to || 'New conversation' }}</h3><p>{{ composing ? 'Send a message to get the conversation started.' : 'Your messages with this number will appear here.' }}</p><span class="intro-pill">SMS messaging</span></div>
          <template v-for="(row, index) in activeMessages" :key="`${row.direction}:${row.id}`">
            <div v-if="startsDay(index)" class="day-divider"><span>{{ date(row.timestamp) }}</span></div>
            <div class="message-row" :class="{ outgoing: row.direction === 'outgoing' }">
              <span v-if="row.direction === 'incoming'" class="contact-avatar bubble-avatar" :class="avatarColor(to)" aria-hidden="true">{{ avatar(to) }}</span>
              <div class="message-content"><div class="message-bubble">{{ row.message || 'This message could not be decoded.' }}</div><div class="message-meta"><time :title="new Date(row.timestamp).toLocaleString()">{{ time(row.timestamp) }}</time><template v-if="row.direction === 'outgoing'"><span class="meta-dot"> | </span><span :class="{ 'status-error': ['failed', 'unknown'].includes(row.status) }">{{ row.status }}</span><span v-if="row.status === 'submitted'" class="submitted-check" title="Submitted to modem; phone delivery unconfirmed">&#10003;</span></template><span class="meta-dot"> | </span><span>{{ row.direction === 'incoming' ? row.modem_id : row.sender || row.target }}</span></div><p v-if="row.last_error || row.decode_error" class="message-error">{{ row.last_error || row.decode_error }}</p><details v-if="row.decode_error" class="raw-message"><summary>View raw message</summary><p>{{ row.raw_pdu }}</p></details></div>
            </div>
          </template>
        </div>
        <div v-if="pendingElsewhere" class="pending-notice">An earlier message is waiting for confirmation. <button type="button" class="text-button" @click="restorePending">Return to saved message</button></div>
        <form v-else id="sms-compose" class="composer" @submit.prevent="send">
          <p v-if="pending" class="pending-notice">Confirmation is pending. Retry this saved message safely using the same request.</p>
          <p v-if="sendError" class="send-error" role="alert">{{ sendError }}</p>
          <p v-if="notice" class="send-notice" role="status">{{ notice }}</p>
          <div class="composer-options"><label for="sms-modem">Send from</label><select id="sms-modem" v-model="modemId" :disabled="!!pending || sending"><option value="auto">Automatic selection</option><option v-for="modem in modems" :key="modem.id" :value="modem.id" :disabled="!modem.enabled">{{ modem.name || modem.id }}{{ !modem.enabled ? ' (disabled)' : !modem.health?.worker_alive ? ' (offline)' : '' }}</option></select><span v-if="selectedModem?.phone_number" class="modem-number">{{ selectedModem.phone_number }}</span><span class="character-count">{{ message.length }}/160</span></div>
          <div class="composer-row"><div class="composer-input-wrap"><textarea id="sms-text" v-model="message" rows="1" maxlength="160" aria-label="Message" :placeholder="canReply ? 'Aa  |  Type a message' : 'Cannot reply to an unknown or unsupported sender'" :disabled="!!pending || sending || !canReply" required @keydown="composerKeydown"></textarea></div><button class="send-button" type="submit" :disabled="sending || !message.trim() || !canReply" :aria-label="sending ? 'Submitting message' : pending ? 'Retry saved message' : 'Send message'" :title="pending ? 'Retry saved message' : 'Send message'"><span v-if="sending" class="send-spinner"></span><RefreshIcon v-else-if="pending" /><SendIcon v-else /></button></div>
          <p class="composer-hint">Enter to send  |  Shift + Enter for a new line</p>
        </form>
      </template>
      <div v-else class="welcome-state"><div class="welcome-illustration"><span class="welcome-orbit orbit-one"></span><span class="welcome-orbit orbit-two"></span><span class="welcome-icon"><ChatIcon /></span><span class="welcome-small-bubble">hello</span></div><h2>A little message.<br />A real connection.</h2><p>Keep your conversations in one place.<br />Choose a chat or start something new.</p><button class="primary-button" type="button" @click="newChat"><PencilIcon /> New message</button><span class="welcome-caption">Your SMS workspace</span></div>
    </main>
  </div>
</template>

<style scoped src="./messages.css"></style>

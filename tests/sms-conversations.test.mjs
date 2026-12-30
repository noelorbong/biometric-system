import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildConversations, mergeMessages } from '../resources/js/utils/smsConversations.js'

const received = (id, sequence, sender, received_at) => ({ id, sequence, sender, received_at, modem_id: 'primary', message: 'Reply' })
const sent = (id, to, created_at, status = 'queued') => ({ id, to, created_at, status, target: 'auto', message: 'Hello' })

test('combines both directions by phone and orders the conversation chronologically', () => {
  const chats = buildConversations([
    received('in2', 2, '+639171234567', '2026-11-26T11:00:00Z'),
    received('in1', 1, '+639171234567', '2026-11-26T09:00:00Z'),
  ], [sent('out1', '+63 917 123 4567', '2026-11-26T10:00:00Z')])
  assert.equal(chats.length, 1)
  assert.deepEqual(chats[0].messages.map(row => row.id), ['in1', 'out1', 'in2'])
  assert.equal(chats[0].messages[1].direction, 'outgoing')
  assert.equal(chats[0].sequence, 2)
})

test('latest activity orders chats; reads apply only to incoming messages in their chat', () => {
  const chats = buildConversations([
    received('in1', 1, '+639171234567', '2026-11-26T09:00:00Z'),
    received('in2', 3, '+639171234567', '2026-11-26T10:00:00Z'),
    received('in3', 2, '+639181234567', '2026-11-26T09:30:00Z'),
  ], [sent('out1', '+639191234567', '2026-11-26T11:00:00Z')], { '+639171234567': 1 })
  assert.deepEqual(chats.map(chat => chat.phone), ['+639191234567', '+639171234567', '+639181234567'])
  assert.deepEqual(chats.map(chat => chat.unread), [0, 1, 1])
})

test('polling updates statuses without losing loaded history or duplicating messages', () => {
  const old = [sent('old', '+639171234567', '2026-11-25T09:00:00Z'), sent('new', '+639171234567', '2026-11-26T09:00:00Z')]
  const merged = mergeMessages(old, [sent('new', '+639171234567', '2026-11-26T09:00:00Z', 'submitted')])
  assert.equal(merged.length, 2)
  assert.equal(merged.find(row => row.id === 'new').status, 'submitted')
  assert.equal(buildConversations([], [...merged, merged[0]])[0].messages.length, 2)
})

test('unsupported messages with unknown senders stay separate and retain diagnostics', () => {
  const rows = [received('bad1', 1, null, '2026-11-26T09:00:00Z'), received('bad2', 2, null, '2026-11-26T10:00:00Z')]
  rows[0].decode_error = 'Unsupported PDU'
  rows[0].raw_pdu = '0040'
  const chats = buildConversations(rows, [])
  assert.equal(chats.length, 2)
  assert.equal(chats.find(chat => chat.key === 'unknown:bad1').messages[0].raw_pdu, '0040')
})

export function phoneKey(value) {
  return String(value || '').replace(/[\s().-]/g, '')
}

export function mergeMessages(existing, updates) {
  return [...new Map([...existing, ...updates].map(row => [row.id, row])).values()]
}

export function buildConversations(incoming, outgoing, readSequences = {}) {
  const groups = new Map()
  const add = (row, direction) => {
    const phone = direction === 'incoming' ? row.sender : row.to
    const key = phoneKey(phone) || `unknown:${row.id}`
    if (!groups.has(key)) groups.set(key, { key, phone: phone || '', messages: [], unread: 0, sequence: 0 })
    const chat = groups.get(key)
    chat.messages.push({ ...row, direction, timestamp: direction === 'incoming' ? row.received_at : row.created_at })
    if (direction === 'incoming') {
      chat.sequence = Math.max(chat.sequence, Number(row.sequence) || 0)
      if (Number(row.sequence) > Number(readSequences[key] || 0)) chat.unread++
    }
  }
  mergeMessages([], incoming).forEach(row => add(row, 'incoming'))
  mergeMessages([], outgoing).forEach(row => add(row, 'outgoing'))
  for (const chat of groups.values()) {
    chat.messages.sort((a, b) => (Date.parse(a.timestamp) || 0) - (Date.parse(b.timestamp) || 0) || a.id.localeCompare(b.id))
    chat.latest = chat.messages.at(-1)
  }
  return [...groups.values()].sort((a, b) => (Date.parse(b.latest.timestamp) || 0) - (Date.parse(a.latest.timestamp) || 0) || a.key.localeCompare(b.key))
}

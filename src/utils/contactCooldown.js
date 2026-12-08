const STORAGE_KEY = 'makan-contact-last-ticket-raise-v1'
export const CONTACT_COOLDOWN_MS = 48 * 60 * 60 * 1000

function readStore() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {}
  } catch {
    return {}
  }
}

function writeStore(store) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
}

export function getLocalLastTicketRaise(userId) {
  if (!userId) return null
  const value = readStore()[String(userId)]
  return value || null
}

export function setLocalLastTicketRaise(userId, iso) {
  if (!userId || !iso) return
  const store = readStore()
  store[String(userId)] = iso
  writeStore(store)
}

export function getRemainingMs(lastTicketRaiseIso) {
  if (!lastTicketRaiseIso) return 0
  const last = new Date(lastTicketRaiseIso).getTime()
  if (Number.isNaN(last)) return 0
  return Math.max(0, last + CONTACT_COOLDOWN_MS - Date.now())
}

export function formatRemaining(ms) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000))
  const hours = Math.floor(totalSec / 3600)
  const minutes = Math.floor((totalSec % 3600) / 60)
  const seconds = totalSec % 60
  return {
    hours: String(hours).padStart(2, '0'),
    minutes: String(minutes).padStart(2, '0'),
    seconds: String(seconds).padStart(2, '0'),
    label: `${hours}h ${String(minutes).padStart(2, '0')}m ${String(seconds).padStart(2, '0')}s`,
  }
}

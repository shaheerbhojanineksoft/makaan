/**
 * Favourites store — syncs with makaan-webapi `/favorites`.
 * Local cache keeps heart icons snappy; APIs are source of truth when signed in.
 */

import { useSyncExternalStore } from 'react'
import { webApi } from './api'
import { getAccessToken, getSession } from './session'

const STORAGE_KEY = 'makan-favorites-v1'
const listeners = new Set()

export const FAVORITE_KINDS = {
  property: 'property',
  plot: 'plot',
  project: 'project',
  agent: 'agent',
}

const LISTING_KINDS = new Set([
  FAVORITE_KINDS.property,
  FAVORITE_KINDS.plot,
  FAVORITE_KINDS.project,
])

function readRaw() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writeRaw(items) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
  listeners.forEach((listener) => listener())
}

function getSnapshot() {
  return localStorage.getItem(STORAGE_KEY) || '[]'
}

function getServerSnapshot() {
  return '[]'
}

function subscribe(listener) {
  listeners.add(listener)
  const onStorage = (event) => {
    if (event.key === STORAGE_KEY || event.key === null) listener()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

function decodeJwtPayload(token) {
  try {
    const jwt = String(token || '')
      .trim()
      .replace(/^bearer\s+/i, '')
    const parts = jwt.split('.')
    if (parts.length < 2) return null
    const json = atob(parts[1].replace(/-/g, '+').replace(/_/g, '/'))
    return JSON.parse(json)
  } catch {
    return null
  }
}

/**
 * Returns a usable user JWT, or '' if the session cannot call favourites APIs.
 */
export function getUserFavoritesToken() {
  const session = getSession()
  if (session.role !== 'user') return ''
  const token = String(getAccessToken() || '').trim()
  if (!token) return ''

  const payload = decodeJwtPayload(token)
  if (!payload || payload.type !== 'user' || !payload.sub) return ''
  if (payload.exp && payload.exp * 1000 <= Date.now()) return ''
  return token.replace(/^bearer\s+/i, '').trim()
}

function canUseFavoritesApi() {
  return Boolean(getUserFavoritesToken())
}

function upsertLocal(kind, id) {
  const current = getFavorites()
  if (current.some((item) => item.kind === kind && item.id === id)) return
  writeRaw([
    ...current,
    { kind, id, savedAt: new Date().toISOString() },
  ])
}

function removeLocal(kind, id) {
  writeRaw(
    getFavorites().filter((item) => !(item.kind === kind && item.id === id)),
  )
}

/** @returns {{ kind: string, id: string, savedAt: string }[]} */
export function getFavorites() {
  return readRaw().filter((item) => item && item.kind && item.id)
}

export function isFavorite(kind, id) {
  return getFavorites().some((item) => item.kind === kind && item.id === id)
}

export function setFavoritesFromApi(items = []) {
  const normalized = (Array.isArray(items) ? items : [])
    .map((item) => ({
      kind: String(item.kind || '').trim(),
      id: String(item.id || item.targetId || '').trim(),
      savedAt: item.savedAt || item.createdOn || new Date().toISOString(),
    }))
    .filter((item) => item.kind && item.id)
  writeRaw(normalized)
  return normalized
}

function authErrorMessage(err) {
  if (err?.status === 401 || err?.status === 403) {
    return 'Please sign in again as a user to save favourites.'
  }
  return err?.message || 'Could not update favourite.'
}

function favoritesAuthError() {
  const session = getSession()
  if (session.role !== 'user') {
    return 'Sign in as a User to save favourites.'
  }
  if (!getAccessToken()) {
    return 'Please sign in again as a user to save favourites.'
  }
  const payload = decodeJwtPayload(getAccessToken())
  if (payload?.type && payload.type !== 'user') {
    return 'Favourites are only available on User accounts. Sign out and sign in as User.'
  }
  if (payload?.exp && payload.exp * 1000 <= Date.now()) {
    return 'Your session expired. Please sign in again as a user.'
  }
  return 'Please sign in again as a user to save favourites.'
}

/** Pull favourite ids from API into local cache (for heart icons). */
export async function syncFavoritesFromApi() {
  const token = getUserFavoritesToken()
  if (!token) return getFavorites()
  try {
    const data = await webApi('/favorites?type=ids', {
      auth: true,
      accessToken: token,
    })
    return setFavoritesFromApi(data?.items || [])
  } catch (err) {
    // Stale/expired session should not break the page
    if (err?.status === 401 || err?.status === 403) return getFavorites()
    throw err
  }
}

export async function addFavorite(kind, id) {
  const targetId = String(id || '').trim()
  if (!kind || !targetId) return false

  const token = getUserFavoritesToken()
  if (!token) {
    const error = new Error(favoritesAuthError())
    error.status = 401
    throw error
  }

  upsertLocal(kind, targetId)

  try {
    await webApi('/favorites', {
      method: 'POST',
      auth: true,
      accessToken: token,
      body: JSON.stringify({ kind, id: targetId }),
    })
    return true
  } catch (err) {
    if (err?.status === 409) return true
    removeLocal(kind, targetId)
    const error = new Error(authErrorMessage(err))
    error.status = err?.status
    throw error
  }
}

export async function removeFavorite(kind, id) {
  const targetId = String(id || '').trim()
  if (!kind || !targetId) return false

  const token = getUserFavoritesToken()
  if (!token) {
    const error = new Error(favoritesAuthError())
    error.status = 401
    throw error
  }

  const existed = isFavorite(kind, targetId)
  removeLocal(kind, targetId)

  try {
    await webApi('/favorites/remove', {
      method: 'POST',
      auth: true,
      accessToken: token,
      body: JSON.stringify({ kind, id: targetId }),
    })
    return true
  } catch (err) {
    if (err?.status === 404) return true
    if (existed) upsertLocal(kind, targetId)
    const error = new Error(authErrorMessage(err))
    error.status = err?.status
    throw error
  }
}

export async function toggleFavorite(kind, id) {
  if (isFavorite(kind, id)) {
    await removeFavorite(kind, id)
    return false
  }
  await addFavorite(kind, id)
  return true
}

/** Favourites screen: hydrated listings or agencies. */
export async function fetchFavoritesByType(type = 'listings') {
  const token = getUserFavoritesToken()
  if (!token) {
    return { type, count: 0, items: [] }
  }
  const safeType = type === 'agencies' ? 'agencies' : 'listings'
  return webApi(`/favorites?type=${safeType}`, {
    auth: true,
    accessToken: token,
  })
}

export function getFavoriteListingEntries() {
  return getFavorites().filter((item) => LISTING_KINDS.has(item.kind))
}

export function getFavoriteAgencyEntries() {
  return getFavorites().filter((item) => item.kind === FAVORITE_KINDS.agent)
}

/** Live favourites list for React components. */
export function useFavorites() {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
  try {
    const parsed = JSON.parse(snapshot)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function useIsFavorite(kind, id) {
  const favorites = useFavorites()
  return favorites.some((item) => item.kind === kind && item.id === id)
}

/**
 * Small display preferences (3D on/off, quality).
 *
 * These are kept in localStorage because they must be known instantly on page load
 * (before IndexedDB is ready). Your actual study data lives in IndexedDB (see db.ts, Phase 2).
 */
import { useSyncExternalStore } from 'react'

export type Quality = 'auto' | 'low' | 'high'

export interface Prefs {
  background3d: boolean
  quality: Quality
}

const KEY = 'smarthelp.prefs'
const DEFAULTS: Prefs = { background3d: true, quality: 'auto' }

let current: Prefs = load()
const listeners = new Set<() => void>()

function load(): Prefs {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? { ...DEFAULTS, ...JSON.parse(raw) } : DEFAULTS
  } catch {
    return DEFAULTS
  }
}

export function getPrefs(): Prefs {
  return current
}

export function setPrefs(patch: Partial<Prefs>) {
  current = { ...current, ...patch }
  try {
    localStorage.setItem(KEY, JSON.stringify(current))
  } catch {
    /* storage full or blocked – keep the in-memory value */
  }
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** React hook: re-renders when preferences change. */
export function usePrefs(): Prefs {
  return useSyncExternalStore(subscribe, getPrefs, getPrefs)
}

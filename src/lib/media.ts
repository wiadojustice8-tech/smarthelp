import { useSyncExternalStore } from 'react'

/** React hook for a CSS media query, e.g. useMediaQuery('(prefers-reduced-motion: reduce)'). */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mql = window.matchMedia(query)
      mql.addEventListener('change', cb)
      return () => mql.removeEventListener('change', cb)
    },
    () => window.matchMedia(query).matches,
    () => false,
  )
}

export const useReducedMotion = () => useMediaQuery('(prefers-reduced-motion: reduce)')

/** Rough "is this a phone / low-power device?" check, used to pick 3D quality. */
export function isLowPowerDevice(): boolean {
  const coarse = window.matchMedia('(pointer: coarse)').matches
  const small = window.innerWidth < 768
  const fewCores = (navigator.hardwareConcurrency ?? 8) <= 4
  return coarse || small || fewCores
}

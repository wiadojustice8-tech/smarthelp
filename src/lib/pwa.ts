/**
 * Offline support + "Install app".
 *
 * - Registers the service worker that saves SmartHelp for offline use.
 * - When a new version is deployed, shows a toast with a Reload button.
 * - Remembers Chrome/Edge/Android's install prompt so Settings can show an "Install" button.
 *   (iPhone has no such prompt – you use Share → Add to Home Screen.)
 */
import { useSyncExternalStore } from 'react'
import { registerSW } from 'virtual:pwa-register'
import { toast } from '../components/ui/toastStore'

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let installEvent: InstallPromptEvent | null = null
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export function startPwa() {
  if (import.meta.env.DEV) return // no service worker while developing
  const update = registerSW({
    onNeedRefresh() {
      toast('A new version of SmartHelp is ready.', { label: 'Reload', run: () => update(true) }, 60_000)
    },
    onOfflineReady() {
      toast('SmartHelp is saved on this device – it now works offline.')
    },
  })
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    installEvent = e as InstallPromptEvent
    emit()
  })
  window.addEventListener('appinstalled', () => {
    installEvent = null
    emit()
  })
}

/** True if the browser offered an install prompt we can show. */
export function useCanInstall() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => installEvent !== null,
  )
}

export async function promptInstall() {
  if (!installEvent) return
  await installEvent.prompt()
  await installEvent.userChoice
  installEvent = null
  emit()
}

/** Running as an installed app (from the home screen)? */
export const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true

export const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

/**
 * Page background: always-on soft CSS glows, plus the optional 3D scene on top.
 * The 3D part is skipped when: switched off in Settings, WebGL is missing, or it crashes.
 */
import { Component, lazy, Suspense, useMemo, type ReactNode } from 'react'
import { usePrefs } from '../../lib/prefs'
import { isLowPowerDevice, useReducedMotion } from '../../lib/media'

const Scene3D = lazy(() => import('./Scene3D'))

function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

/** If the 3D scene throws (old GPU, lost context…), quietly show the plain background. */
class SilentBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

export default function Background() {
  const prefs = usePrefs()
  const reducedMotion = useReducedMotion()
  const webgl = useMemo(() => hasWebGL(), [])
  const low = prefs.quality === 'low' || (prefs.quality === 'auto' && isLowPowerDevice())

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {/* Soft gradient glows (cheap, always visible) */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_#14123a_0%,_#070712_60%)]" />
      <div className="absolute -top-40 -left-32 h-[34rem] w-[34rem] rounded-full bg-royal/25 blur-[120px]" />
      <div className="absolute -right-40 top-1/3 h-[30rem] w-[30rem] rounded-full bg-gold/15 blur-[120px]" />
      <div className="absolute -bottom-48 left-1/4 h-[28rem] w-[28rem] rounded-full bg-royal/20 blur-[120px]" />

      {prefs.background3d && webgl && (
        <SilentBoundary>
          <Suspense fallback={null}>
            <div className="absolute inset-0">
              <Scene3D low={low} reducedMotion={reducedMotion} />
            </div>
          </Suspense>
        </SilentBoundary>
      )}

      {/* Vignette keeps text readable over the scene */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_transparent_35%,_rgb(7_7_18/0.75)_100%)]" />
    </div>
  )
}

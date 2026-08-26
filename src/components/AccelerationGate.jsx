import { useState, useEffect, useMemo, useRef } from 'react'
import { detectBrowser } from '../utils/gpuAcceleration'
import { asset } from '../utils/assets'
import { IS_MOBILE_VIEWPORT } from '../utils/viewport'

// Per-browser settings breadcrumb + copy path. `path` is the internal settings URL — never
// navigable from a webpage (verified: even a real, physically-dispatched click calling
// `location.href` on it is silently swallowed by Chrome, same rule for every other browser's own
// internal pages) — so it's offered as a copy-to-clipboard convenience instead of a link. Safari
// has no user-facing hardware-acceleration setting at all, so it gets an honest fallback note
// instead of invented steps (no `steps`/`path` for it). Desktop only — see MOBILE_MESSAGE below
// for why mobile never uses this map at all.
const BROWSER_SETTINGS = {
  chrome: {
    label: 'Chrome',
    path: 'chrome://settings/system',
    steps: ['Chrome Settings', 'System', 'Use Graphics Acceleration', 'Relaunch Chrome'],
  },
  edge: {
    label: 'Edge',
    path: 'edge://settings/system',
    steps: ['Edge Settings', 'System and performance', 'Use Graphics Acceleration', 'Relaunch Edge'],
  },
  brave: {
    label: 'Brave',
    path: 'brave://settings/system',
    steps: ['Brave Settings', 'System', 'Use Graphics Acceleration', 'Relaunch Brave'],
  },
  opera: {
    label: 'Opera',
    path: 'opera://settings',
    steps: ['Opera Settings', 'Advanced', 'System', 'Use Graphics Acceleration', 'Relaunch Opera'],
  },
  firefox: {
    label: 'Firefox',
    path: 'about:preferences#general',
    // The "Use hardware acceleration when available" checkbox is hidden by default — it only
    // appears once "Use recommended performance settings" is unchecked, so that step can't be
    // skipped in the breadcrumb without leaving the actual toggle unreachable.
    steps: [
      'Firefox Settings',
      'General',
      'Performance',
      'Uncheck "Use recommended performance settings"',
      'Use Hardware Acceleration',
      'Relaunch Firefox',
    ],
  },
  safari: {
    label: 'Safari',
    path: null,
    steps: null,
    // No "turn on and relaunch" headline here — Safari has no such setting to turn on at all,
    // so that copy would be actively misleading rather than just generic.
    title: "This website uses GPU-accelerated graphics, which isn't available in this browser right now",
    note: 'Try updating macOS, or open this link in Chrome or Firefox.',
  },
  unknown: {
    label: 'your browser',
    path: null,
    steps: null,
    note: 'Look for a "hardware acceleration" or "graphics acceleration" option in your browser\'s settings (usually under System or Performance), turn it on, then restart the browser.',
  },
}

// No mobile browser (Chrome for Android, Safari iOS, Samsung Internet, ...) exposes a user-facing
// "graphics acceleration" setting at all — that's a desktop browser-chrome concept only, so there
// is no per-browser breadcrumb or settings path to offer here, unlike BROWSER_SETTINGS above.
// Figma: "Graphic accerelation on mobile Portrait/Landscape" (nodes 325:522, 325:545) — both
// frames render identically once the Figma-authoring rotate-90 trick (used to reuse one component
// in the landscape frame) is unwound; see the CSS orientation handling on .accel-gate-window.
const MOBILE_MESSAGE = 'This website uses browser graphics acceleration, which is not available on this device. Try opening on a laptop.'

// A plain right-chevron breadcrumb separator — hand-drawn because it's a universal, brand-neutral
// glyph (not a logo/illustration with real vector data to preserve), and the Figma MCP connector
// is currently blocked on view-only access to the source file for this exact icon.
function ChevronIcon() {
  return (
    <svg className="accel-gate-chevron" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M7.5 4.5 13 10l-5.5 5.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

// The window-chrome-framed looping preview clip — identical on desktop and mobile, only its size
// differs (via CSS, see .accel-gate-window). Shared so the two branches below don't duplicate it.
function VideoWindow({ videoRef }) {
  return (
    <div className="accel-gate-window">
      <div className="accel-gate-dots">
        <span className="accel-gate-dot accel-gate-dot-red" />
        <span className="accel-gate-dot accel-gate-dot-yellow" />
        <span className="accel-gate-dot accel-gate-dot-green" />
      </div>
      <video
        ref={videoRef}
        className="accel-gate-video"
        src={asset('gpu-fallback-preview.mp4')}
        loop
        muted
        playsInline
      />
    </div>
  )
}

// Full-screen replacement for the 3D scene when detectGpuAcceleration() finds a software renderer —
// see main.jsx. Never mounts the Canvas at all, matching this project's "preserve load time, never
// render something the device can't handle" stance (config/quality.js). Figma: "When graphic
// accerelation off- Desktop" (node 319:461) — notice + video + settings breadcrumb + "Copy path"
// are all shown immediately (no click-to-reveal step, per revision 2026-08-26); the breadcrumb
// itself is detected/rendered per-browser, which is this project's own addition on top of the
// Chrome-only breadcrumb in the Figma frame, since no browser lets a webpage jump straight to its
// own settings (see the comment on BROWSER_SETTINGS above). Branches on IS_MOBILE_VIEWPORT (same
// flag App.jsx/viewport.js use everywhere else) for the much simpler mobile version — no
// breadcrumb, no button, since there's no settings path to give on a phone at all.
export default function AccelerationGate() {
  const browserKey = useMemo(() => detectBrowser(), [])
  const settings = BROWSER_SETTINGS[browserKey] || BROWSER_SETTINGS.unknown
  const [copied, setCopied] = useState(false)
  const videoRef = useRef(null)

  useEffect(() => {
    if (typeof window.gtag === 'function') window.gtag('event', 'acceleration_fallback')
  }, [])

  // The declarative `autoPlay` attribute doesn't reliably kick in once React manages the
  // element's `src` (confirmed on this exact build: the video loaded fine, readyState 4, but sat
  // paused until `.play()` was called explicitly) — so autoplay is driven imperatively instead.
  // `.catch` swallows the rare case a browser still blocks it despite `muted`; the poster/black
  // frame is an acceptable fallback for a decorative preview clip.
  useEffect(() => {
    videoRef.current?.play().catch(() => {})
  }, [])

  const handleCopy = async () => {
    if (!settings.path) return
    // Fires on the tap itself, not gated on the clipboard write succeeding — the count should
    // reflect intent to copy, not clipboard-API mechanics (which can silently refuse on some
    // browsers/contexts even though the tap and the user's intent were both real).
    if (typeof window.gtag === 'function') window.gtag('event', 'accerlation_fallback_copy_path')
    try {
      await navigator.clipboard.writeText(settings.path)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch (e) {
      // Clipboard API can refuse (permissions, insecure context) — the breadcrumb text alone still works.
    }
  }

  if (IS_MOBILE_VIEWPORT) {
    return (
      <div className="accel-gate is-mobile" role="alert">
        <VideoWindow videoRef={videoRef} />
        <p className="accel-gate-title is-mobile">{MOBILE_MESSAGE}</p>
      </div>
    )
  }

  return (
    <div className="accel-gate" role="alert">
      <VideoWindow videoRef={videoRef} />
      <div className="accel-gate-text">
        <p className="accel-gate-title">
          {settings.title || 'This website uses browser graphics acceleration, turn on and relaunch'}
        </p>
        {settings.steps ? (
          <div className="accel-gate-breadcrumb">
            {settings.steps.map((step, i) => (
              <span className="accel-gate-breadcrumb-item" key={step}>
                {i > 0 && <ChevronIcon />}
                <span>{step}</span>
              </span>
            ))}
          </div>
        ) : (
          <p className="accel-gate-note">{settings.note}</p>
        )}
      </div>
      {settings.path && (
        <button type="button" className="accel-gate-cta" onClick={handleCopy}>
          {copied ? 'Copied!' : 'Copy path'}
        </button>
      )}
    </div>
  )
}

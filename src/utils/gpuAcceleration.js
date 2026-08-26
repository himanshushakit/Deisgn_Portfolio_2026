// Detects whether the browser is actually rendering WebGL on the GPU, vs. falling back to a
// software rasterizer (which happens when a user disables "hardware/graphics acceleration" in
// their browser's own settings, or the browser can't reach a GPU driver at all — e.g. inside some
// VMs/remote desktops). Software-rendering this scene's postprocessing (N8AO, bloom, transmission)
// is what produces the "pitch black, never finishes loading" report from real users — see
// Context/open-issues-and-followups.md. `detectQualityTier` in config/quality.js already matches
// some of these renderer strings (swiftshader/llvmpipe) to pick a cheaper render tier, but that
// still tries to run the full scene; this check exists to skip the scene entirely and show a
// dedicated "turn your GPU back on" screen instead. Deliberately does NOT reuse the mobile-GPU
// patterns from that regex (mali/adreno/powervr/etc.) — those are real (if weak) mobile GPUs and
// must keep rendering on the LOW tier, not hit this gate.
const SOFTWARE_RENDERER_PATTERN =
  /(swiftshader|llvmpipe|software rasterizer|microsoft basic render driver|mesa softpipe|apple software renderer|vmware|virtualbox|basic render driver)/i

export function detectGpuAcceleration() {
  if (typeof document === 'undefined') return { accelerated: true, renderer: '' }
  try {
    // Debug override, same convention as ?hq=1/?lq=1 in config/quality.js: ?accel=0 previews the
    // fallback screen on a normal machine without actually disabling real hardware acceleration
    // and relaunching the browser; ?accel=1 forces the scene on even on a detected software renderer.
    if (typeof window !== 'undefined' && window.location) {
      const s = window.location.search || ''
      if (/[?&]accel=0/.test(s)) return { accelerated: false, renderer: 'debug-override' }
      if (/[?&]accel=1/.test(s)) return { accelerated: true, renderer: 'debug-override' }
    }
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl')
    // No WebGL context at all (disabled outright, or genuinely unsupported hardware/browser).
    if (!gl) return { accelerated: false, renderer: '' }
    const dbg = gl.getExtension('WEBGL_debug_renderer_info')
    const renderer = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : ''
    const accelerated = renderer ? !SOFTWARE_RENDERER_PATTERN.test(renderer) : true
    return { accelerated, renderer }
  } catch (e) {
    // Fail OPEN: never block a real user from the site over a detection error.
    return { accelerated: true, renderer: '' }
  }
}

// Coarse browser family detection, used only to pick which settings-page instructions to show —
// the exact same class of user-agent sniffing every "please enable camera access" prompt on the
// web already relies on for this purpose. Chromium-based browsers all expose the same
// chrome://settings/system-style "Use graphics acceleration when available" toggle at their own
// scheme; Firefox's equivalent lives under about:preferences General > Performance. Safari has no
// user-facing hardware-acceleration toggle at all, so it gets a generic fallback message instead
// of invented steps.
export function detectBrowser() {
  if (typeof navigator === 'undefined') return 'unknown'
  const ua = navigator.userAgent || ''
  const isBrave = typeof navigator.brave !== 'undefined'
  if (isBrave) return 'brave'
  if (/Edg\//.test(ua)) return 'edge'
  if (/OPR\//.test(ua)) return 'opera'
  if (/Firefox\//.test(ua)) return 'firefox'
  if (/Chrome\//.test(ua) && !/Chromium/.test(ua)) return 'chrome'
  if (/Safari\//.test(ua) && !/Chrome|Chromium|Edg|OPR/.test(ua)) return 'safari'
  return 'unknown'
}

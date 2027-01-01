// adapted from bilalgursen/liquid-glass (MIT), with press lighting from Glass-HQ/liquid-glass (MIT)
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))

export type Spring = { x: number; v: number }
export function stepSpring(
  s: Spring,
  target: number,
  { omega, zeta }: { omega: number; zeta: number },
  dt: number,
) {
  const d = s.x - target
  if (zeta > 0.9995) {
    const b = s.v + omega * d
    const e = Math.exp(-omega * dt)
    s.x = target + (d + b * dt) * e
    s.v = (s.v - omega * b * dt) * e
  } else {
    const wd = omega * Math.sqrt(1 - zeta * zeta)
    const b = (s.v + zeta * omega * d) / wd
    const e = Math.exp(-zeta * omega * dt)
    const cos = Math.cos(wd * dt)
    const sin = Math.sin(wd * dt)
    const x = (d * cos + b * sin) * e
    s.x = target + x
    s.v = e * wd * (b * cos - d * sin) - zeta * omega * x
  }
  const scale = Math.max(1, Math.abs(target))
  const settled =
    Math.abs(s.x - target) < 5e-4 * scale && Math.abs(s.v) < 0.005 * scale
  if (settled) {
    s.x = target
    s.v = 0
  }
  return !settled
}

export const LIGHT = {
  on: true,
  strength: 0.3,
  strengthDark: 0.16,
  press: 1,
  size: 0.9,
  sizeMin: 36,
  sizeMax: 180,
  rise: 0.24,
  riseBounce: 0.2,
  fade: 0.42,
}

export const SPRINGS = {
  press: { omega: 16, zeta: 0.6 },
  hoverX: { omega: 17, zeta: 0.42 },
  hoverY: { omega: 12, zeta: 0.34 },
  dropletOut: { omega: 5, zeta: 0.72 },
  dropletIn: { omega: 13, zeta: 0.7 },
  budBody: { omega: 9, zeta: 0.6 },
  budOut: { omega: 10.8, zeta: 0.75 },
  budIn: { omega: 31.46, zeta: 1 },
  slide: { omega: 14, zeta: 0.75 },
  drag: { omega: 40, zeta: 0.999 },
} as const

export const HANDED_ON = new WeakSet<Event>()

const SOFTWARE_GPU =
  /swiftshader|llvmpipe|software|basic render|mesa offscreen/i
const INTEGRATED_LOW_GPU =
  /intel.*(?:hd|uhd|gma)|mali-t|mali-g5|adreno\s*[345]\d\d/i

let cachedLowPower: boolean | null = null

function detectRenderer(gl: WebGL2RenderingContext): string {
  try {
    const ext = gl.getExtension("WEBGL_debug_renderer_info")
    const raw = ext
      ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
      : gl.getParameter(gl.RENDERER)
    return typeof raw === "string" ? raw : ""
  } catch {
    return ""
  }
}

export function isSoftwareWebGL(gl: WebGL2RenderingContext): boolean {
  return SOFTWARE_GPU.test(detectRenderer(gl))
}

export function isLowPowerGlass(gl?: WebGL2RenderingContext | null): boolean {
  if (cachedLowPower !== null) return cachedLowPower
  if (typeof navigator === "undefined") return false
  const cores = navigator.hardwareConcurrency || 8
  const mem = (navigator as { deviceMemory?: number }).deviceMemory ?? 8
  const saveData =
    (navigator as { connection?: { saveData?: boolean } }).connection
      ?.saveData === true
  const gpu = gl ? detectRenderer(gl) : ""
  const low = cores <= 4 || mem <= 4 || saveData || INTEGRATED_LOW_GPU.test(gpu)
  if (gl) cachedLowPower = low
  return low
}

const deviceDpr = () =>
  typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1

export function glassDpr(
  gl?: WebGL2RenderingContext | null,
  size?: { width: number; height: number },
): number {
  const native = deviceDpr()
  const lowPower = isLowPowerGlass(gl)
  const baseline = lowPower ? 1 : 1.5
  if (!size || native <= baseline) return Math.min(native, baseline)

  const detailPixelBudget = (lowPower ? 128 : 256) * 1024
  const area = Math.max(1, size.width * size.height)
  return Math.min(
    native,
    Math.max(baseline, Math.sqrt(detailPixelBudget / area)),
  )
}

export function watchGlassDpr(refresh: () => void, { viewport = false } = {}) {
  let dpr = deviceDpr()
  const resolution = () => window.matchMedia(`(resolution: ${dpr}dppx)`)
  let query = resolution()
  const update = (event: Event) => {
    const next = deviceDpr()
    if (next !== dpr) {
      query.removeEventListener("change", update)
      dpr = next
      query = resolution()
      query.addEventListener("change", update)
    } else if (!viewport || event.type !== "resize") return
    refresh()
  }
  query.addEventListener("change", update)
  window.addEventListener("resize", update, { passive: true })
  return () => {
    query.removeEventListener("change", update)
    window.removeEventListener("resize", update)
  }
}

export function glassEffectDpr(width: number, height: number) {
  return Math.min(
    window.devicePixelRatio || 1,
    isLowPowerGlass() ? 1 : 2,
    Math.sqrt(9_000_000 / (width * height)),
  )
}

export function glassContext(canvas: HTMLCanvasElement, alpha = true) {
  const gl = canvas.getContext("webgl2", {
    alpha,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "low-power",
    failIfMajorPerformanceCaveat: true,
  })
  return gl && !isSoftwareWebGL(gl) ? gl : null
}

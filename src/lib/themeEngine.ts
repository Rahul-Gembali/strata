export interface ThemeWave {
  x: number
  y: number
  r: number
  maxR: number
  toDark: boolean
  alpha: number
}

const LIGHT = {
  bg: [250, 250, 250],
  surface: [255, 255, 255],
  surfaceElev: [241, 241, 243],
  ink: [10, 10, 11],
  border: [228, 228, 231],
  borderStrong: [212, 212, 216],
}

const DARK = {
  bg: [9, 9, 11],
  surface: [17, 17, 19],
  surfaceElev: [24, 24, 27],
  ink: [244, 244, 245],
  border: [39, 39, 43],
  borderStrong: [54, 54, 60],
}

function lerpRGB(a: number[], b: number[], t: number): string {
  const r = Math.round(a[0] + (b[0] - a[0]) * t)
  const g = Math.round(a[1] + (b[1] - a[1]) * t)
  const bl = Math.round(a[2] + (b[2] - a[2]) * t)
  return `rgb(${r},${g},${bl})`
}

type Listener = (isDark: boolean) => void

class KinetikThemeController {
  t = 1
  vel = 0
  target = 1
  waves: ThemeWave[] = []
  private lastAppliedT = -1
  private listeners = new Set<Listener>()
  private rafStarted = false

  constructor() {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem('strata_theme_mode')
      if (saved === 'light') {
        this.t = 0
        this.target = 0
      } else {
        this.t = 1
        this.target = 1
      }
      this.applyCSS(this.t)
      this.startLoop()
    }
  }

  getIsDark(): boolean {
    return this.target >= 0.5
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  private applyCSS(t: number) {
    if (typeof document === 'undefined') return
    const ct = Math.max(0, Math.min(1, t))
    const root = document.documentElement
    const bg = lerpRGB(LIGHT.bg, DARK.bg, ct)
    const surface = lerpRGB(LIGHT.surface, DARK.surface, ct)
    const elev = lerpRGB(LIGHT.surfaceElev, DARK.surfaceElev, ct)
    const ink = lerpRGB(LIGHT.ink, DARK.ink, ct)
    const border = lerpRGB(LIGHT.border, DARK.border, ct)
    const borderStrong = lerpRGB(LIGHT.borderStrong, DARK.borderStrong, ct)

    root.style.setProperty('--bg-canvas', bg)
    root.style.setProperty('--bg-surface', surface)
    root.style.setProperty('--bg-elevated', elev)
    root.style.setProperty('--text-primary', ink)
    root.style.setProperty('--border-hairline', border)
    root.style.setProperty('--border-strong', borderStrong)
    root.style.setProperty('--background', bg)
    root.style.setProperty('--foreground', ink)
    root.style.setProperty('--card', surface)
    root.style.setProperty('--card-foreground', ink)
    root.style.setProperty('--popover', surface)
    root.style.setProperty('--popover-foreground', ink)
    root.style.setProperty('--secondary', elev)
    root.style.setProperty('--secondary-foreground', ink)
    root.style.setProperty('--muted', elev)
    root.style.setProperty('--accent', elev)
    root.style.setProperty('--border', border)

    const isLight = ct < 0.5
    root.classList.toggle('dark', !isLight)
    root.classList.toggle('light-mode', isLight)
    root.style.colorScheme = isLight ? 'light' : 'dark'
  }

  private startLoop() {
    if (this.rafStarted || typeof window === 'undefined') return
    this.rafStarted = true
    let last = performance.now()

    const tick = (now: number) => {
      const frameDt = Math.min(0.033, Math.max(0.001, (now - last) / 1000))
      last = now
      const dt = frameDt / 4

      for (let s = 0; s < 4; s += 1) {
        const force = -120 * (this.t - this.target) - 22 * this.vel
        this.vel += force * dt
        this.t += this.vel * dt
        if (Math.abs(this.t - this.target) < 0.0005 && Math.abs(this.vel) < 0.002) {
          this.t = this.target
          this.vel = 0
        }
        for (let i = this.waves.length - 1; i >= 0; i -= 1) {
          const w = this.waves[i]
          w.r += (w.maxR - w.r) * Math.min(1, dt * 4.2) + 220 * dt
          w.alpha -= dt * 1.35
          if (w.alpha <= 0) this.waves.splice(i, 1)
        }
      }

      if (Math.abs(this.t - this.lastAppliedT) > 0.0003) {
        this.applyCSS(this.t)
        this.lastAppliedT = this.t
      }
      window.requestAnimationFrame(tick)
    }

    window.requestAnimationFrame(tick)
  }

  toggle(originX?: number, originY?: number): boolean {
    return this.setDark(this.target < 0.5, originX, originY)
  }

  setDark(nextDark: boolean, originX?: number, originY?: number): boolean {
    const nextTarget = nextDark ? 1 : 0
    if (this.target === nextTarget) return nextDark
    this.target = nextTarget

    if (typeof window !== 'undefined') {
      window.localStorage.setItem('strata_theme_mode', nextDark ? 'dark' : 'light')
      const ox = originX ?? window.innerWidth * 0.85
      const oy = originY ?? 28
      const maxR =
        Math.hypot(
          Math.max(ox, window.innerWidth - ox),
          Math.max(oy, window.innerHeight - oy),
        ) * 1.15
      this.waves.push({ x: ox, y: oy, r: 18, maxR, toDark: nextDark, alpha: 1 })
    }

    this.listeners.forEach((fn) => fn(nextDark))
    return nextDark
  }
}

export const themeEngine = new KinetikThemeController()

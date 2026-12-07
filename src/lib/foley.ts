class FoleyAudio {
  private ctx: AudioContext | null = null
  private unlocked = false
  private enabled = true

  unlock() {
    this.unlocked = true
    if (typeof window === 'undefined') return
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (AC) this.ctx = new AC()
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {})
    }
  }

  isEnabled(): boolean {
    return this.enabled
  }

  toggle(): boolean {
    this.enabled = !this.enabled
    if (this.enabled) {
      this.unlock()
      this.click(960, 0.06, 0.018)
    }
    return this.enabled
  }

  private ready(): AudioContext | null {
    if (!this.enabled || !this.unlocked || !this.ctx) return null
    return this.ctx
  }

  click(freq = 1100, gainVal = 0.05, dur = 0.018) {
    const ctx = this.ready()
    if (!ctx) return
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(freq, now)
    osc.frequency.exponentialRampToValueAtTime(Math.max(120, freq * 0.3), now + dur)
    g.gain.setValueAtTime(gainVal, now)
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur)
    osc.connect(g)
    g.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + dur)
  }

  latch(high = true) {
    const ctx = this.ready()
    if (!ctx) return
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(high ? 235 : 175, now)
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.065)
    g.gain.setValueAtTime(0.11, now)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.065)
    osc.connect(g)
    g.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.065)
    this.click(high ? 1680 : 1120, 0.05, 0.015)
  }

  pop() {
    const ctx = this.ready()
    if (!ctx) return
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(145, now)
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.045)
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.11)
    g.gain.setValueAtTime(0.09, now)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11)
    osc.connect(g)
    g.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.11)
  }

  stamp() {
    const ctx = this.ready()
    if (!ctx) return
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(190, now)
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.075)
    g.gain.setValueAtTime(0.14, now)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.075)
    osc.connect(g)
    g.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.075)
    this.click(2100, 0.06, 0.014)
  }

  boing(pitch = 1) {
    const ctx = this.ready()
    if (!ctx) return
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(110 * pitch, now)
    osc.frequency.exponentialRampToValueAtTime(220 * pitch, now + 0.065)
    osc.frequency.exponentialRampToValueAtTime(130 * pitch, now + 0.16)
    g.gain.setValueAtTime(0.08, now)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.17)
    osc.connect(g)
    g.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.18)
  }

  whoosh() {
    const ctx = this.ready()
    if (!ctx) return
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(280, now)
    osc.frequency.exponentialRampToValueAtTime(90, now + 0.1)
    g.gain.setValueAtTime(0.05, now)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.1)
    osc.connect(g)
    g.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.11)
  }
}

export const foley = new FoleyAudio()

let globalFoleyBound = false

export function initGlobalFoley() {
  if (globalFoleyBound || typeof window === 'undefined') return
  globalFoleyBound = true

  window.addEventListener(
    'pointerdown',
    (e) => {
      foley.unlock()
      const target = e.target as HTMLElement | null
      if (!target) return
      const interactive = target.closest(
        'button, a[href], [role="button"], [role="tab"], [role="switch"], label',
      ) as HTMLElement | null
      if (!interactive) return
      if ((interactive as HTMLButtonElement).disabled) return
      if (interactive.dataset.foley === 'custom' || interactive.closest('[data-foley="custom"]')) {
        return
      }
      foley.click(1080, 0.045, 0.015)
    },
    { capture: true, passive: true },
  )
}

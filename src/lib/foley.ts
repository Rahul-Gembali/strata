class FoleyAudio {
  private ctx: AudioContext | null = null
  private unlocked = false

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

  private ready(): AudioContext | null {
    if (!this.unlocked || !this.ctx) return null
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
}

export const foley = new FoleyAudio()

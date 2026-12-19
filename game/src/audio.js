// Generated sound only: a puttering engine, ring chimes, cargo thump,
// stall warble and a landing bell. No audio files, nothing to download.

export class FlightAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
  }

  ensure() {
    if (this.ctx || typeof AudioContext === 'undefined') return;
    try {
      this.ctx = new AudioContext();
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      this.engineOsc.connect(filter).connect(this.engineGain).connect(this.ctx.destination);
      this.engineOsc.start();
    } catch {
      this.ctx = null;
    }
  }

  setEngine(throttle, speedKt, flying) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const on = flying && !this.muted;
    this.engineGain.gain.setTargetAtTime(on ? 0.028 + throttle * 0.05 : 0, t, 0.12);
    this.engineOsc.frequency.setTargetAtTime(52 + throttle * 74 + speedKt * 0.16, t, 0.1);
  }

  tone(freq, seconds, type = 'sine', volume = 0.12, when = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  }

  ring() { this.tone(880, 0.35); this.tone(1318, 0.45, 'sine', 0.1, 0.07); }
  cargo() { this.tone(196, 0.25, 'triangle', 0.16); this.tone(587, 0.3, 'sine', 0.1, 0.1); }
  stall() { this.tone(740, 0.16, 'square', 0.045); this.tone(740, 0.16, 'square', 0.045, 0.2); }
  thump() { this.tone(82, 0.4, 'triangle', 0.22); }
  bell() { this.tone(1046, 0.7); this.tone(1568, 0.9, 'sine', 0.09, 0.12); }
  crash() { this.tone(64, 0.8, 'sawtooth', 0.2); this.tone(48, 1.0, 'triangle', 0.2, 0.08); }
  click() { this.tone(660, 0.07, 'triangle', 0.07); }

  toggleMute() {
    this.muted = !this.muted;
    if (this.engineGain) this.engineGain.gain.value = 0;
    return this.muted;
  }
}

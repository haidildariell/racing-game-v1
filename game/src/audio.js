// Synthesised sound only: WebAudio oscillators + filtered noise, no audio
// files and no network. Engine hum follows speed, skid noise while drifting,
// countdown beeps and a lap chime. Everything is guarded so a missing or
// blocked AudioContext never breaks the game.

export class Sound {
  constructor() {
    this.ctx = null;
    this.engineOsc = null;
    this.engineGain = null;
    this.skidSrc = null;
    this.skidGain = null;
    this.muted = false;
    this._unlocked = false;
  }

  unlock() {
    if (this._unlocked) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this._unlocked = true;
      // Engine: two detuned saws through a lowpass, gain tied to throttle.
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 55;
      const osc2 = this.ctx.createOscillator();
      osc2.type = 'square';
      osc2.frequency.value = 28;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 900;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(lp); osc2.connect(lp);
      lp.connect(this.engineGain); this.engineGain.connect(this.ctx.destination);
      this.engineOsc.start(); osc2.start();
      this._osc2 = osc2;
      // Skid: looping white-noise buffer through a bandpass.
      const len = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.skidSrc = this.ctx.createBufferSource();
      this.skidSrc.buffer = buf; this.skidSrc.loop = true;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = 1100; bp.Q.value = 0.8;
      this.skidGain = this.ctx.createGain();
      this.skidGain.gain.value = 0;
      this.skidSrc.connect(bp); bp.connect(this.skidGain); this.skidGain.connect(this.ctx.destination);
      this.skidSrc.start();
    } catch { this.ctx = null; }
  }

  // Per-frame update from the player car state.
  update(speed01, drifting, racing) {
    if (!this.ctx || this.muted) return;
    try {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      const t = this.ctx.currentTime;
      const target = racing ? 0.035 + speed01 * 0.05 : 0;
      this.engineGain.gain.setTargetAtTime(target, t, 0.08);
      const f = 55 + speed01 * 165;
      this.engineOsc.frequency.setTargetAtTime(f, t, 0.06);
      this._osc2.frequency.setTargetAtTime(f * 0.5, t, 0.06);
      this.skidGain.gain.setTargetAtTime(drifting && racing ? 0.06 : 0, t, 0.05);
    } catch { /* audio is cosmetic */ }
  }

  beep(freq = 660, dur = 0.12, vol = 0.12) {
    if (!this.ctx || this.muted) return;
    try {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine'; o.frequency.value = freq;
      g.gain.setValueAtTime(vol, this.ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
      o.connect(g); g.connect(this.ctx.destination);
      o.start(); o.stop(this.ctx.currentTime + dur);
    } catch { /* ignore */ }
  }

  lapChime() { this.beep(880, 0.14, 0.14); setTimeout(() => this.beep(1318, 0.2, 0.12), 130); }
  toggleMute() { this.muted = !this.muted; if (this.engineGain) this.engineGain.gain.value = 0; return this.muted; }
}

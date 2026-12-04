// Farlight Survey — tiny synthesized sound effects from oscillators: a scan's rising
// sweep, a discovery's two-note chime, an artifact's arpeggio, a hazard's low buzz.
// No audio files, nothing loads; the context wakes on the player's first gesture.

export class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  /** Create/resume the context; call from a key or click handler. */
  wake() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  tone(freqA, freqB, seconds, type = 'sine', gain = 0.05, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqA, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqB), t0 + seconds);
    amp.gain.setValueAtTime(0, t0);
    amp.gain.linearRampToValueAtTime(gain, t0 + 0.015);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(amp).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.05);
  }

  click() { this.tone(660, 520, 0.07, 'triangle', 0.03); }
  scan() { this.tone(340, 920, 0.45, 'sine', 0.045); }
  survey() { this.tone(523, 523, 0.12, 'triangle', 0.05); this.tone(784, 784, 0.22, 'triangle', 0.05, 0.1); }
  artifact() { this.tone(523, 523, 0.1, 'triangle', 0.05); this.tone(659, 659, 0.1, 'triangle', 0.05, 0.09); this.tone(880, 880, 0.26, 'triangle', 0.05, 0.18); }
  hazard() { this.tone(160, 70, 0.4, 'sawtooth', 0.05); }
  siphon() { this.tone(220, 440, 0.3, 'sine', 0.04); }
  pulse() { this.tone(180, 60, 0.5, 'sine', 0.05); }
  win() { this.tone(392, 392, 0.14, 'triangle', 0.05); this.tone(523, 523, 0.14, 'triangle', 0.05, 0.12); this.tone(659, 659, 0.14, 'triangle', 0.05, 0.24); this.tone(784, 784, 0.4, 'triangle', 0.055, 0.36); }
  lose() { this.tone(320, 60, 0.9, 'sawtooth', 0.045); }
}

/** Lightweight Web Audio cues. Spatial pooling comes with the full audio pass. */
export class AudioManager {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }

  resume() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) this.ctx = new Ctx();
    }
    this.ctx?.resume?.();
  }

  cue(freq = 180, dur = 0.08, gainValue = 0.04) {
    if (!this.enabled) return;
    this.resume();
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.frequency.value = freq;
    osc.type = freq < 120 ? 'sawtooth' : 'square';
    gain.gain.value = gainValue;
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + dur);
    osc.stop(this.ctx.currentTime + dur);
  }

  gunshot() {
    this.cue(90, 0.12, 0.07);
    this.cue(240, 0.05, 0.03);
  }
}

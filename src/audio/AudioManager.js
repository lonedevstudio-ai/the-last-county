import { SpatialAudio } from './SpatialAudio.js';

/** Lightweight Web Audio cues plus pooled spatial world voices. */
export class AudioManager {
  constructor() {
    this.enabled = true;
    this.ctx = null;
    this.spatial = new SpatialAudio(this);
    this._ambient = 0;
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

  updateWorld(dt, listener, zombies, weather, moving) {
    if (!this.enabled) return;
    this._ambient += dt;
    if (moving && this._ambient > 0.38) {
      this.cue(70, 0.04, 0.015);
    }
    if (this._ambient < 1.6) return;
    this._ambient = 0;
    if (weather?.raining) this.cue(420, 0.2, 0.012);
    if (weather?.state === 'storm') this.cue(50, 0.35, 0.03);
    if (weather?.state === 'clear' || weather?.state === 'overcast') this.spatial.playAt(listener, listener.x + 12, listener.z - 8, 1800, 0.08, 0.02);
    if (weather?.state === 'wind' || weather?.state === 'storm') this.cue(180, 0.25, 0.012);
    this.spatial.playAt(listener, listener.x - 10, listener.z + 6, 70, 0.2, 0.012);
    let groans = 0;
    for (const z of zombies || []) {
      if (z.state === 'dead' || groans >= 3) continue;
      const d = Math.hypot(z.x - listener.x, z.z - listener.z);
      if (d < 28) {
        this.spatial.playAt(listener, z.x, z.z, 90 + (z.id % 5) * 8, 0.28, 0.035);
        groans += 1;
      }
    }
  }
}

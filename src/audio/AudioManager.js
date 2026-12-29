import { SpatialAudio } from './SpatialAudio.js';

/** Spatial ambience, footsteps, weather and threat-direction zombie audio. */
export class AudioManager {
  constructor() {
    this.enabled = true;
    this.ctx = null;
    this.spatial = new SpatialAudio(this);
    this._ambient = 0;
    this._step = 0;
    this.threat = null;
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
    this._step += dt;
    if (moving && this._step > 0.38) {
      this.cue(70, 0.04, 0.015);
      this._step = 0;
    }
    if (this._ambient < 1.35) return;
    this._ambient = 0;
    if (weather?.raining) this.spatial.playAt(listener, listener.x + 4, listener.z - 3, 420, 0.22, 0.014);
    if (weather?.state === 'storm') this.cue(50, 0.35, 0.03);
    if (weather?.state === 'clear' || weather?.state === 'overcast') {
      this.spatial.playAt(listener, listener.x + 14, listener.z - 9, 1800, 0.08, 0.02);
    }
    if (weather?.state === 'wind' || weather?.state === 'storm') {
      this.spatial.playAt(listener, listener.x - 8, listener.z + 5, 180, 0.28, 0.014);
    }
    this.spatial.playAt(listener, listener.x - 11, listener.z + 7, 62, 0.22, 0.012);
    this.spatial.playAt(listener, listener.x + 18, listener.z + 12, 48, 0.3, 0.01);

    let best = null;
    let bestD = 36;
    let groans = 0;
    for (const z of zombies || []) {
      if (z.state === 'dead') continue;
      const d = Math.hypot(z.x - listener.x, z.z - listener.z);
      if (d < bestD && (z.state === 'pursuing' || z.state === 'attacking' || z.state === 'investigating')) {
        best = z;
        bestD = d;
      }
      if (d < 28 && groans < 3) {
        this.spatial.playAt(listener, z.x, z.z, 90 + (z.id % 5) * 8, 0.28, 0.035);
        if (z.state === 'wandering' || z.state === 'pursuing') {
          this.spatial.playAt(listener, z.x, z.z, 55, 0.08, 0.018);
        }
        groans += 1;
      }
    }
    this.threat = best ? { x: best.x, z: best.z, dist: bestD, state: best.state } : null;
    if (best) this.spatial.playAt(listener, best.x, best.z, 78, 0.32, 0.045);
  }
}

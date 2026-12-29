import { QUEST_TARGET_FPS } from '../config.js';

/** FPS, frame time, draw calls and triangle diagnostics for desktop and VR. */
export class PerformanceManager {
  constructor() {
    this.frames = 0;
    this.fps = 0;
    this.frameMs = 0;
    this.accum = 0;
    this.last = performance.now();
    this.draws = 0;
    this.triangles = 0;
    this.samples = [];
    this.maxSamples = 180;
  }

  beginFrame(now) {
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.frameMs = dt * 1000;
    this.accum += dt;
    this.frames += 1;
    if (this.accum >= 0.4) {
      this.fps = this.frames / this.accum;
      this.frames = 0;
      this.accum = 0;
    }
    return dt;
  }

  captureRenderer(renderer) {
    this.draws = renderer.info.render.calls;
    this.triangles = renderer.info.render.triangles;
    this.samples.push({
      t: performance.now(),
      fps: this.fps,
      frameMs: this.frameMs,
      draws: this.draws,
      triangles: this.triangles
    });
    if (this.samples.length > this.maxSamples) this.samples.shift();
  }

  snapshot(extra = {}) {
    return {
      fps: this.fps,
      frameMs: this.frameMs,
      draws: this.draws,
      triangles: this.triangles,
      targetFps: QUEST_TARGET_FPS,
      ...extra
    };
  }

  averageFps() {
    if (!this.samples.length) return this.fps;
    let sum = 0;
    let n = 0;
    for (const s of this.samples) {
      if (s.fps > 0) {
        sum += s.fps;
        n += 1;
      }
    }
    return n ? sum / n : this.fps;
  }
}

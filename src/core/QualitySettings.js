import { CROWD_BUDGET, WORLD } from '../config.js';

const KEY = 'tlc-quality-v1';

const DEFAULTS = {
  resolution: 1,
  zombieCap: 40,
  viewDistance: 2,
  vegetation: 1,
  shadows: 0,
  textures: 1,
  weather: 1,
  animation: 1,
  adaptive: true
};

/** Adjustable Quest quality plus a light adaptive scaler. */
export class QualitySettings {
  constructor() {
    this.values = { ...DEFAULTS, ...this.load() };
    this._cool = 0;
  }

  load() {
    try {
      return JSON.parse(localStorage.getItem(KEY) || '{}');
    } catch {
      return {};
    }
  }

  save() {
    localStorage.setItem(KEY, JSON.stringify(this.values));
  }

  set(key, value) {
    if (!(key in DEFAULTS)) return;
    this.values[key] = value;
    this.save();
  }

  apply(game) {
    const v = this.values;
    const renderer = game.renderer;
    const scale = Math.max(0.6, Math.min(1.25, Number(v.resolution) || 1));
    renderer.setPixelRatio(scale);
    if (!renderer.xr.isPresenting) {
      renderer.setSize(window.innerWidth, window.innerHeight, false);
    }
    renderer.shadowMap.enabled = Number(v.shadows) > 0;
    game.camera.far = 220 + Number(v.viewDistance) * 180;
    game.camera.updateProjectionMatrix();
    WORLD.loadRadius = Math.max(1, Math.min(3, Number(v.viewDistance) || 2));
    WORLD.unloadRadius = WORLD.loadRadius + 1;
    CROWD_BUDGET.maxLod0 = Number(v.animation) < 0.7 ? 4 : Number(v.animation) < 1 ? 6 : 8;
    if (game.zombies) game.zombies.qualityCap = Math.max(10, Math.min(60, Number(v.zombieCap) || 40));
    if (game.world?.chunks) game.world.chunks.vegetation = Number(v.vegetation);
    if (game.world?.weather) game.world.weather.quality = Number(v.weather);
    if (game.world) game.world.textureQuality = Number(v.textures);
  }

  adapt(game, fps, dt) {
    if (!this.values.adaptive) return;
    this._cool -= dt;
    if (this._cool > 0) return;
    this._cool = 2.5;
    if (fps > 0 && fps < 50 && this.values.resolution > 0.7) {
      this.values.resolution = Math.max(0.7, this.values.resolution - 0.1);
      this.apply(game);
    } else if (fps > 68 && this.values.resolution < 1) {
      this.values.resolution = Math.min(1, this.values.resolution + 0.05);
      this.apply(game);
    }
  }
}

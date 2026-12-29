import { SETTINGS_KEY } from '../config.js';

const DEFAULT_HAND = { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0 };

export class HandCalibration {
  constructor() {
    this.left = { ...DEFAULT_HAND };
    this.right = { ...DEFAULT_HAND };
    this.height = 1.7;
    this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (data.left) Object.assign(this.left, data.left);
      if (data.right) Object.assign(this.right, data.right);
      if (typeof data.height === 'number') this.height = data.height;
    } catch {
      /* keep defaults */
    }
  }

  save(extra = {}) {
    const payload = {
      left: this.left,
      right: this.right,
      height: this.height,
      ...extra
    };
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(payload));
  }

  hand(side) {
    return side === 'left' ? this.left : this.right;
  }
}

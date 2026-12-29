import * as THREE from 'three';

/** Dawn, morning, daylight, sunset and night with adjustable day length. */
export class DayNightCycle {
  constructor(scene) {
    this.scene = scene;
    this.timeOfDay = 0.32;
    this.dayLength = 720;
    this.sun = null;
    this.hemi = null;
    this.phase = 'morning';
  }

  bindLights(hemi, sun) {
    this.hemi = hemi;
    this.sun = sun;
  }

  update(dt) {
    this.timeOfDay = (this.timeOfDay + dt / this.dayLength) % 1;
    const t = this.timeOfDay;
    if (t < 0.2) this.phase = 'dawn';
    else if (t < 0.35) this.phase = 'morning';
    else if (t < 0.7) this.phase = 'daylight';
    else if (t < 0.82) this.phase = 'sunset';
    else this.phase = 'night';

    const daylight = t < 0.2 ? t / 0.2
      : t < 0.7 ? 1
      : t < 0.82 ? 1 - (t - 0.7) / 0.12
      : 0.12;
    const night = 1 - daylight;
    if (this.sun) {
      const ang = t * Math.PI * 2 - Math.PI / 2;
      this.sun.position.set(Math.cos(ang) * 40, Math.max(4, Math.sin(ang) * 36), 12);
      this.sun.intensity = 0.18 + daylight * 0.9;
      this.sun.color.set(t > 0.7 && t < 0.82 ? 0xe0a070 : 0xe4dcc8);
    }
    if (this.hemi) this.hemi.intensity = 0.28 + daylight * 0.8;
    const sky = new THREE.Color().setRGB(
      0.18 + daylight * 0.3,
      0.2 + daylight * 0.3,
      0.22 + daylight * 0.24 + night * 0.04
    );
    this.scene.background = sky;
    if (this.scene.fog) this.scene.fog.color.copy(sky);
    return this.phase;
  }

  clockLabel() {
    const mins = Math.floor(this.timeOfDay * 24 * 60);
    const h = String(Math.floor(mins / 60)).padStart(2, '0');
    const m = String(mins % 60).padStart(2, '0');
    return `${h}:${m}`;
  }
}

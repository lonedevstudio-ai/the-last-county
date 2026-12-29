import * as THREE from 'three';

const STATES = ['clear', 'overcast', 'rain', 'heavy', 'fog', 'storm', 'wind'];

/** Lightweight weather: sky, fog, rain particles, wind. */
export class Weather {
  constructor(scene) {
    this.scene = scene;
    this.state = 'overcast';
    this.timer = 0;
    this.wind = 0.2;
    this.quality = 1;
    this.rain = null;
    this.drops = null;
    if (scene) this.makeRain(scene);
  }

  makeRain(scene) {
    const count = 700;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 40;
      pos[i * 3 + 1] = Math.random() * 16;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 40;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.drops = geo;
    this.rain = new THREE.Points(geo, new THREE.PointsMaterial({
      color: 0x9aa4a8,
      size: 0.06,
      transparent: true,
      opacity: 0.55
    }));
    this.rain.visible = false;
    scene.add(this.rain);
  }

  setState(state) {
    if (STATES.includes(state)) this.state = state;
  }

  get raining() {
    return this.state === 'rain' || this.state === 'heavy' || this.state === 'storm';
  }

  update(dt, player) {
    this.timer += dt;
    if (this.timer > 80) {
      this.timer = 0;
      this.state = STATES[(STATES.indexOf(this.state) + 1) % STATES.length];
    }
    this.wind = this.state === 'wind' || this.state === 'storm' ? 0.8 : 0.25;
    const raining = this.raining;
    if (this.rain) {
      this.rain.visible = raining && this.quality > 0.2;
      if (player) this.rain.position.set(player.x, 0, player.z);
      if (raining && this.drops) {
        const pos = this.drops.attributes.position;
        const fall = this.state === 'heavy' || this.state === 'storm' ? 18 : 11;
        for (let i = 0; i < pos.count; i++) {
          let y = pos.getY(i) - fall * dt;
          if (y < 0) y = 14 + Math.random() * 3;
          pos.setY(i, y);
          pos.setX(i, pos.getX(i) + this.wind * dt * 4);
        }
        pos.needsUpdate = true;
      }
    }
    if (this.scene.fog) {
      if (this.state === 'fog') {
        this.scene.fog.near = 8;
        this.scene.fog.far = 42;
      } else if (this.state === 'storm' || this.state === 'heavy') {
        this.scene.fog.near = 16;
        this.scene.fog.far = 70;
      }
    }
  }
}

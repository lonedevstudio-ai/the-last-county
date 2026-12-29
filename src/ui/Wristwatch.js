import * as THREE from 'three';

/** Left-wrist condition display. Raise the wrist, or press T, to read it. */
export class Wristwatch {
  constructor() {
    this.visible = false;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 512;
    this.canvas.height = 384;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.13, 0.098),
      new THREE.MeshBasicMaterial({ map: this.texture, side: THREE.DoubleSide })
    );
    this.mesh.position.set(0.0, 0.055, 0.03);
    this.mesh.rotation.set(-0.85, 0, 0);
    this.mesh.visible = false;
    this.panel = document.getElementById('watch-panel');
  }

  attach(parent) {
    parent.add(this.mesh);
    if (!this.panel) {
      this.panel = document.createElement('aside');
      this.panel.id = 'watch-panel';
      this.panel.className = 'watch-panel hidden';
      document.getElementById('app').appendChild(this.panel);
    }
  }

  setVisible(on) {
    this.visible = on;
    this.mesh.visible = on;
    if (this.panel) this.panel.classList.toggle('hidden', !on);
  }

  faceCamera(camera) {
    if (!this.visible || !camera) return;
    this.mesh.lookAt(camera.getWorldPosition(this._cam || (this._cam = new THREE.Vector3())));
  }

  update(survival, infection, injuries, clock = '') {
    if (!this.visible) return;
    const ctx = this.canvas.getContext('2d');
    ctx.fillStyle = '#12140f';
    ctx.fillRect(0, 0, 512, 384);
    ctx.fillStyle = '#c4b48a';
    ctx.font = '28px sans-serif';
    ctx.fillText('CONDITION', 24, 40);
    ctx.fillStyle = '#e6e1d4';
    ctx.font = '24px monospace';
    const rows = [
      `Health   ${pct(survival.health)}`,
      `Stamina  ${pct(survival.stamina)}`,
      `Hunger   ${pct(survival.hunger)}`,
      `Thirst   ${pct(survival.thirst)}`,
      `Fatigue  ${pct(survival.fatigue)}`,
      `Infect   ${infection.stage}`,
      `L arm    ${pct(1 - injuries.left.severity)}`,
      `R arm    ${pct(1 - injuries.right.severity)}`,
      `Time     ${clock || '--:--'}`
    ];
    rows.forEach((line, i) => ctx.fillText(line, 24, 82 + i * 34));
    this.texture.needsUpdate = true;
    if (this.panel) {
      this.panel.innerHTML = rows.map((line) => `<div>${line}</div>`).join('');
    }
  }
}

function pct(v) {
  return `${Math.round(v * 100)}%`;
}

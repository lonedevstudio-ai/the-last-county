import * as THREE from 'three';

/** Left-wrist condition display. Raise or press T / watch button to read it. */
export class Wristwatch {
  constructor() {
    this.visible = false;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 512;
    this.canvas.height = 320;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.09, 0.056),
      new THREE.MeshBasicMaterial({ map: this.texture })
    );
    this.mesh.position.set(-0.02, 0.04, 0.03);
    this.mesh.rotation.x = -0.7;
    this.mesh.visible = false;
  }

  attach(parent) {
    parent.add(this.mesh);
  }

  setVisible(on) {
    this.visible = on;
    this.mesh.visible = on;
  }

  update(survival, infection, injuries) {
    if (!this.visible) return;
    const ctx = this.canvas.getContext('2d');
    ctx.fillStyle = '#12140f';
    ctx.fillRect(0, 0, 512, 320);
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
      `R arm    ${pct(1 - injuries.right.severity)}`
    ];
    rows.forEach((line, i) => ctx.fillText(line, 24, 82 + i * 28));
    this.texture.needsUpdate = true;
  }
}

function pct(v) {
  return `${Math.round(v * 100)}%`;
}

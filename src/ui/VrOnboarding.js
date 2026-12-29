import * as THREE from 'three';
import { BUILD_VERSION } from '../version.js';

/** World-space controls card shown at the start of a VR session. */
export class VrOnboarding {
  constructor() {
    this.group = new THREE.Group();
    this.group.visible = false;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1024;
    this.canvas.height = 640;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.9, 0.56),
      new THREE.MeshBasicMaterial({ map: this.texture, side: THREE.DoubleSide })
    );
    this.group.add(this.mesh);
    this.until = 0;
    this.draw();
  }

  attach(camera) {
    camera.add(this.group);
    this.group.position.set(0, -0.08, -1.15);
  }

  draw() {
    const ctx = this.canvas.getContext('2d');
    ctx.fillStyle = '#12140f';
    ctx.fillRect(0, 0, 1024, 640);
    ctx.fillStyle = '#c4b48a';
    ctx.font = '42px serif';
    ctx.fillText('THE LAST COUNTY', 40, 64);
    ctx.font = '26px sans-serif';
    ctx.fillStyle = '#e6e1d4';
    const lines = [
      'You wake in an abandoned house. Rain outside.',
      'Left stick  walk     Right stick  turn',
      'Left stick click  sprint     Right stick click  crouch',
      'Grip  grab     Trigger  use / eat / open',
      'Y  pause and menu     B  cycle build piece',
      'Raise your left wrist to read the watch',
      `Build ${BUILD_VERSION}`
    ];
    lines.forEach((line, i) => ctx.fillText(line, 40, 130 + i * 62));
    this.texture.needsUpdate = true;
  }

  show(seconds = 14) {
    this.group.visible = true;
    this.until = performance.now() + seconds * 1000;
  }

  hide() {
    this.group.visible = false;
  }

  update() {
    if (this.group.visible && performance.now() > this.until) this.hide();
  }
}

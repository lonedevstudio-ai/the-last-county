import * as THREE from 'three';

/** Optional movement vignette parented to the headset camera. */
export class ComfortVignette {
  constructor() {
    this.enabled = false;
    this.mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.16, 0.52, 24),
      new THREE.MeshBasicMaterial({
        color: 0x050604,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthTest: false,
        depthWrite: false
      })
    );
    this.mesh.position.set(0, 0, -0.28);
    this.mesh.renderOrder = 10;
    this.mesh.visible = false;
    this.level = 0;
  }

  attach(camera) {
    camera.add(this.mesh);
  }

  setEnabled(on) {
    this.enabled = !!on;
    if (!this.enabled) {
      this.level = 0;
      this.mesh.visible = false;
      this.mesh.material.opacity = 0;
    }
  }

  update(dt, moving, turning) {
    const target = this.enabled && (moving || turning) ? 0.7 : 0;
    this.level += (target - this.level) * Math.min(1, dt * 8);
    this.mesh.material.opacity = this.level;
    this.mesh.visible = this.level > 0.02;
  }
}

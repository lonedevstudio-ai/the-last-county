import * as THREE from 'three';

/** Hinged door that opens and closes. Collision is ignored while open. */
export class Door {
  constructor(parent, x, y, z, rotY, width = 0.92, height = 2.05) {
    this.open = false;
    this.angle = 0;
    this.target = 0;
    this.width = width;
    this.hinge = new THREE.Group();
    this.hinge.position.set(x, y, z);
    this.hinge.rotation.y = rotY;
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(width, height, 0.06),
      new THREE.MeshLambertMaterial({ color: 0x4a3424 })
    );
    mesh.position.set(width * 0.5, height * 0.5, 0);
    this.hinge.add(mesh);
    parent.add(this.hinge);
    this.mesh = mesh;
  }

  toggle() {
    this.open = !this.open;
    this.target = this.open ? -1.45 : 0;
    return this.open;
  }

  update(dt) {
    this.angle += (this.target - this.angle) * Math.min(1, dt * 8);
    this.hinge.rotation.y = this.hinge.rotation.y; // keep placement
    this.mesh.rotation.y = this.angle;
  }

  worldPosition(out) {
    return this.mesh.getWorldPosition(out);
  }
}

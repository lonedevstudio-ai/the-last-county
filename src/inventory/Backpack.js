import * as THREE from 'three';

/** Shoulder backpack: grab, bring forward, open, store, close, drop. */
export class Backpack {
  constructor(rig, scene) {
    this.rig = rig;
    this.scene = scene;
    this.capacity = 12;
    this.contents = [];
    this.open = false;
    this.heldBy = -1;
    this.mesh = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.36, 0.16),
      new THREE.MeshLambertMaterial({ color: 0x3d4036 })
    );
    this.lid = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.04, 0.16),
      new THREE.MeshLambertMaterial({ color: 0x2c2f28 })
    );
    this.lid.position.set(0, 0.2, 0);
    this.mesh.add(body, this.lid);
    this.mesh.position.set(0, 1.22, -0.18);
    rig.add(this.mesh);
    this.mesh.userData.backpack = this;
    this._world = new THREE.Vector3();
  }

  volumeUsed() {
    return this.contents.reduce((sum, item) => sum + item.volume, 0);
  }

  worldPosition(out = this._world) {
    return this.mesh.getWorldPosition(out);
  }

  grab(handIndex) {
    this.heldBy = handIndex;
    this.scene.attach(this.mesh);
  }

  follow(handPos) {
    if (this.heldBy < 0) return;
    this.mesh.position.copy(handPos);
  }

  toggleOpen() {
    this.open = !this.open;
    this.lid.rotation.x = this.open ? -1.1 : 0;
    return this.open;
  }

  tryStore(item) {
    if (!this.open) return false;
    if (this.volumeUsed() + item.volume > this.capacity) return false;
    if (item.mesh.position.distanceTo(this.worldPosition()) > 0.38) return false;
    item.stored = true;
    item.slot = 'backpack';
    item.mesh.visible = false;
    item.mesh.userData.heldBy = -1;
    this.contents.push(item);
    return true;
  }

  releaseToWorld(item, position) {
    const idx = this.contents.indexOf(item);
    if (idx < 0) return;
    this.contents.splice(idx, 1);
    item.stored = false;
    item.slot = null;
    item.mesh.visible = true;
    item.mesh.position.copy(position);
    this.scene.add(item.mesh);
  }

  drop(velocity) {
    if (this.heldBy < 0) return;
    this.heldBy = -1;
    this.scene.attach(this.mesh);
    this.mesh.userData.dropVel = velocity.clone();
  }

  returnToShoulder() {
    this.heldBy = -1;
    this.rig.attach(this.mesh);
    this.mesh.position.set(0, 1.22, -0.18);
    this.mesh.rotation.set(0, 0, 0);
  }

  update(dt) {
    if (this.heldBy >= 0) return;
    if (this.mesh.parent === this.rig) return;
    const v = this.mesh.userData.dropVel;
    if (!v) return;
    v.y -= 9.81 * dt;
    this.mesh.position.addScaledVector(v, dt);
    if (this.mesh.position.y < 0.2) {
      this.mesh.position.y = 0.2;
      v.set(0, 0, 0);
    }
  }
}

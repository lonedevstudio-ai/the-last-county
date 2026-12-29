import * as THREE from 'three';

const SLOT_OFFSETS = {
  leftShoulder: [-0.22, 1.38, 0.02],
  rightShoulder: [0.22, 1.38, 0.02],
  leftHip: [-0.18, 0.95, 0.04],
  rightHip: [0.18, 0.95, 0.04],
  chest: [0, 1.22, 0.14],
  medical: [0.12, 1.12, 0.12],
  ammo: [-0.12, 0.92, 0.08]
};

export class EquipmentSlots {
  constructor(rig) {
    this.rig = rig;
    this.slots = {
      back: null,
      leftShoulder: null,
      rightShoulder: null,
      leftHip: null,
      rightHip: null,
      chest: null,
      medical: null,
      ammo: null
    };
    this.anchors = {};
    this._world = new THREE.Vector3();
    for (const [name, offset] of Object.entries(SLOT_OFFSETS)) {
      const anchor = new THREE.Object3D();
      anchor.position.set(offset[0], offset[1], offset[2]);
      rig.add(anchor);
      this.anchors[name] = anchor;
    }
  }

  worldPosition(name, out = this._world) {
    return this.anchors[name].getWorldPosition(out);
  }

  tryAttach(item, maxDist = 0.28) {
    let best = null;
    let bestD = maxDist;
    for (const name of Object.keys(this.anchors)) {
      if (this.slots[name]) continue;
      const d = item.mesh.position.distanceTo(this.worldPosition(name));
      if (d < bestD) {
        best = name;
        bestD = d;
      }
    }
    if (!best) return false;
    this.slots[best] = item;
    item.slot = best;
    item.stored = true;
    item.mesh.userData.heldBy = -1;
    item.mesh.userData.velocity.set(0, 0, 0);
    this.anchors[best].attach(item.mesh);
    item.mesh.position.set(0, 0, 0);
    item.mesh.rotation.set(0, 0, 0);
    return true;
  }

  detach(item) {
    if (!item.slot || !this.slots[item.slot]) return;
    this.slots[item.slot] = null;
    item.slot = null;
    item.stored = false;
    const root = this.rig.parent || this.rig;
    root.attach(item.mesh);
  }

  update() {
    for (const [name, item] of Object.entries(this.slots)) {
      if (!item) continue;
      if (item.mesh.parent !== this.anchors[name]) this.anchors[name].attach(item.mesh);
    }
  }
}

import * as THREE from 'three';

const REGIONS = {
  gloves: { y: 0.95, r: 0.42 },
  sleeves: { y: 1.12, r: 0.4 },
  guards: { y: 1.08, r: 0.4 },
  jacket: { y: 1.22, r: 0.38 },
  belt: { y: 0.95, r: 0.36 }
};

/** Wearable arm protection. Equip and remove by placing or grabbing at the body. */
export class ProtectiveEquipment {
  constructor(rig) {
    this.rig = rig || null;
    this.slots = {
      gloves: null,
      sleeves: null,
      guards: null,
      jacket: null,
      belt: null
    };
    this.visuals = {};
    this._pos = new THREE.Vector3();
  }

  attachRig(rig) {
    this.rig = rig;
    if (!rig) return;
    const make = (color, y, sx, sy, sz) => {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(sx, sy, sz),
        new THREE.MeshLambertMaterial({ color, transparent: true, opacity: 0.92 })
      );
      mesh.position.set(0, y, 0.02);
      mesh.visible = false;
      rig.add(mesh);
      return mesh;
    };
    this.visuals.jacket = make(0x3a342c, 1.18, 0.42, 0.38, 0.22);
    this.visuals.belt = make(0x2c2820, 0.96, 0.36, 0.06, 0.2);
    this.visuals.guards = make(0x4a463c, 1.08, 0.5, 0.1, 0.12);
    this.visuals.sleeves = make(0x3a4038, 1.14, 0.52, 0.12, 0.12);
    this.visuals.gloves = make(0x3a332c, 0.92, 0.5, 0.08, 0.1);
  }

  coverage(side) {
    let value = 0;
    if (this.slots.gloves) value += 0.14 * durabilityOf(this.slots.gloves);
    if (this.slots.sleeves) value += 0.2 * durabilityOf(this.slots.sleeves);
    if (this.slots.guards) value += 0.3 * durabilityOf(this.slots.guards);
    if (this.slots.jacket) value += 0.12 * durabilityOf(this.slots.jacket);
    if (this.slots.belt) value += 0.04;
    return Math.min(0.78, value);
  }

  resolveHit(side, severity) {
    const cover = this.coverage(side);
    const blocked = Math.random() < cover * 0.72;
    this.wearAll(blocked ? 0.035 : 0.018);
    if (blocked) {
      return { wounded: false, severity: severity * 0.25, blocked: true, cover };
    }
    return { wounded: true, severity: severity * (1 - cover), blocked: false, cover };
  }

  mitigate(side, severity) {
    return this.resolveHit(side, severity).severity;
  }

  wearAll(amount) {
    for (const key of Object.keys(this.slots)) {
      const item = this.slots[key];
      if (!item) continue;
      item.durability = (item.durability ?? 1) - amount;
      if (item.durability <= 0) {
        item.stored = false;
        item.slot = null;
        item.mesh.visible = true;
        this.slots[key] = null;
      }
    }
    this.refreshVisuals();
  }

  tryEquip(item, bodyPos) {
    const slot = item?.type;
    if (!REGIONS[slot] || this.slots[slot]) return false;
    const region = REGIONS[slot];
    const target = this._pos.copy(bodyPos);
    target.y = region.y;
    if (item.mesh.position.distanceTo(target) > region.r && item.mesh.position.distanceTo(bodyPos) > 0.55) return false;
    this.slots[slot] = item;
    item.stored = true;
    item.slot = slot;
    item.mesh.visible = false;
    item.mesh.userData.heldBy = -1;
    this.refreshVisuals();
    return true;
  }

  tryUnequip(handPos, bodyPos) {
    for (const [slot, item] of Object.entries(this.slots)) {
      if (!item) continue;
      const region = REGIONS[slot];
      const target = this._pos.copy(bodyPos);
      target.y = region.y;
      if (handPos.distanceTo(target) < region.r) {
        this.slots[slot] = null;
        item.stored = false;
        item.slot = null;
        item.mesh.visible = true;
        item.mesh.position.copy(handPos);
        this.refreshVisuals();
        return item;
      }
    }
    return null;
  }

  refreshVisuals() {
    for (const [slot, mesh] of Object.entries(this.visuals)) {
      if (mesh) mesh.visible = !!this.slots[slot];
    }
  }

  unequip(slot) {
    const item = this.slots[slot];
    if (!item) return null;
    this.slots[slot] = null;
    item.stored = false;
    item.slot = null;
    item.mesh.visible = true;
    this.refreshVisuals();
    return item;
  }
}

function durabilityOf(item) {
  return Math.max(0.15, item.durability ?? 1);
}

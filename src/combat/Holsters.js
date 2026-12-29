import * as THREE from 'three';

const HOLSTERS = {
  pistol: { slot: 'rightHip', radius: 0.28 },
  magazine: { slot: 'ammo', radius: 0.24 },
  ammo: { slot: 'ammo', radius: 0.24 },
  knife: { slot: 'leftHip', radius: 0.26 },
  bat: { slot: 'leftShoulder', radius: 0.32 },
  axe: { slot: 'leftShoulder', radius: 0.32 },
  crowbar: { slot: 'leftHip', radius: 0.28 },
  hammer: { slot: 'leftHip', radius: 0.26 },
  pipe: { slot: 'leftShoulder', radius: 0.3 },
  rifle: { slot: 'leftShoulder', radius: 0.34 },
  shovel: { slot: 'leftShoulder', radius: 0.32 }
};

/**
 * Body holsters. Release a weapon near the matching hip, chest or shoulder
 * to stow it; grip at that spot to draw. Uses the existing equipment anchors.
 */
export class Holsters {
  constructor() {
    this._pos = new THREE.Vector3();
    this._anchor = new THREE.Vector3();
  }

  profile(item) {
    return item ? HOLSTERS[item.type] || null : null;
  }

  tryStow(item, slots) {
    const profile = this.profile(item);
    if (!profile || !slots || item.stored) return false;
    if (slots.slots[profile.slot]) return false;
    slots.worldPosition(profile.slot, this._anchor);
    if (item.mesh.position.distanceTo(this._anchor) > profile.radius) return false;
    slots.slots[profile.slot] = item;
    item.slot = profile.slot;
    item.stored = true;
    item.holstered = true;
    item.mesh.userData.heldBy = -1;
    item.mesh.userData.velocity.set(0, 0, 0);
    slots.anchors[profile.slot].attach(item.mesh);
    item.mesh.position.set(0, 0, 0);
    item.mesh.rotation.set(profile.slot.includes('Hip') ? 0.4 : 0, 0, 0);
    return true;
  }

  tryDraw(handIndex, handPos, grab, slots) {
    if (!slots || grab.held[handIndex]) return null;
    let best = null;
    let bestD = 0.3;
    for (const [name, item] of Object.entries(slots.slots)) {
      if (!item || !item.holstered) continue;
      slots.worldPosition(name, this._anchor);
      const d = handPos.distanceTo(this._anchor);
      if (d < bestD) {
        best = item;
        bestD = d;
      }
    }
    if (!best) return null;
    slots.detach(best);
    best.holstered = false;
    best.mesh.userData.heldBy = handIndex;
    grab.held[handIndex] = best.mesh;
    if (best.mesh.parent !== grab.scene) grab.scene.attach(best.mesh);
    best.mesh.position.copy(handPos);
    return best;
  }
}

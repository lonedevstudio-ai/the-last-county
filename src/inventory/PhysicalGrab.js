import * as THREE from 'three';
import { PLAYER } from '../config.js';

const TWO_HAND = new Set(['plank', 'timber', 'crate', 'bat', 'pipe', 'shovel', 'axe', 'chair', 'rifle']);

/**
 * Grip-to-grab physical props. Released items keep hand velocity and fall
 * under gravity. A second grip on a long weapon becomes a support hold.
 */
export class PhysicalGrab {
  constructor(scene) {
    this.scene = scene;
    this.inventory = null;
    this.armor = null;
    this.props = [];
    this.held = [null, null];
    this.support = null;
    this.prevHand = [new THREE.Vector3(), new THREE.Vector3()];
    this.handVel = [new THREE.Vector3(), new THREE.Vector3()];
    this._pos = new THREE.Vector3();
    this._quat = new THREE.Quaternion();
    this._other = new THREE.Vector3();
    this.gravity = -9.81;
    this.gripScale = [1, 1];
  }

  addProp(mesh, radius = 0.16) {
    mesh.userData.grabbable = true;
    mesh.userData.radius = radius;
    mesh.userData.velocity = new THREE.Vector3();
    mesh.userData.heldBy = -1;
    this.props.push(mesh);
    this.scene.add(mesh);
    return mesh;
  }

  spawnTestProps() {
    /* Starter props are created by Inventory.spawnStarterItems in Phase 4. */
  }

  update(dt, input, player, presenting) {
    for (let i = 0; i < 2; i++) {
      player.handWorldPosition(i, presenting, this._pos);
      this.handVel[i].copy(this._pos).sub(this.prevHand[i]).divideScalar(Math.max(dt, 1 / 120));
      this.prevHand[i].copy(this._pos);

      const grip = i === 0 ? input.left.grip : input.right.grip;
      const gripNeed = 0.65 / Math.max(0.45, this.gripScale?.[i] ?? 1);
      if (grip > gripNeed) {
        if (!this.held[i] && !(this.support && this.support.hand === i)) {
          this.tryGrab(i, this._pos, player, presenting);
        }
        if (this.held[i]) {
          if (this.held[i].userData.embedded) continue;
          if (this.held[i].parent !== this.scene) this.scene.attach(this.held[i]);
          this.held[i].position.copy(this._pos);
          if (player.handWorldQuaternion) {
            player.handWorldQuaternion(i, presenting, this._quat);
            this.held[i].quaternion.copy(this._quat);
          }
          this.held[i].userData.velocity.set(0, 0, 0);
        } else if (this.support && this.support.hand === i) {
          this.alignTwoHand(player, presenting);
        }
      } else if (this.held[i]) {
        this.release(i);
      } else if (this.support && this.support.hand === i) {
        this.support = null;
      }
    }

    if (this.support && this.held[this.support.primary]) this.alignTwoHand(player, presenting);

    for (const prop of this.props) {
      if (prop.userData.heldBy >= 0) continue;
      if (prop.userData.item && prop.userData.item.stored) continue;
      const v = prop.userData.velocity;
      v.y += this.gravity * dt;
      prop.position.addScaledVector(v, dt);
      const floor = prop.userData.radius * 0.5;
      if (prop.position.y < floor) {
        prop.position.y = floor;
        if (v.y < 0) v.y *= -0.25;
        v.x *= 0.8;
        v.z *= 0.8;
        if (Math.abs(v.y) < 0.4) v.y = 0;
      }
    }
  }

  alignTwoHand(player, presenting) {
    const primary = this.support.primary;
    const mesh = this.held[primary];
    if (!mesh) return;
    player.handWorldPosition(primary, presenting, this._pos);
    player.handWorldPosition(this.support.hand, presenting, this._other);
    mesh.position.copy(this._pos).lerp(this._other, 0.35);
    mesh.lookAt(this._other);
  }

  tryGrab(handIndex, handPos, player, presenting) {
    const other = handIndex === 0 ? 1 : 0;
    const otherHeld = this.held[other];
    if (otherHeld && TWO_HAND.has(otherHeld.userData.item?.type) && handPos.distanceTo(otherHeld.position) < 0.52) {
      this.support = { hand: handIndex, primary: other, mesh: otherHeld };
      return;
    }

    if (this.armor && this.inventory && !this.held[0] && !this.held[1]) {
      const removed = this.armor.tryUnequip(handPos, this.inventory.rig.position);
      if (removed) {
        removed.mesh.userData.heldBy = handIndex;
        this.held[handIndex] = removed.mesh;
        if (removed.mesh.parent !== this.scene) this.scene.attach(removed.mesh);
        return;
      }
    }

    if (this.holsters && this.inventory?.slots) {
      const drawn = this.holsters.tryDraw(handIndex, handPos, this, this.inventory.slots);
      if (drawn) return;
    }

    let best = null;
    let bestD = PLAYER.grabRadius + 0.2;
    for (const prop of this.props) {
      if (prop.userData.heldBy >= 0) continue;
      if (prop.userData.embedded) continue;
      if (prop.userData.item && prop.userData.item.stored) continue;
      prop.getWorldPosition(this._pos);
      const d = this._pos.distanceTo(handPos);
      if (d < bestD + prop.userData.radius) {
        best = prop;
        bestD = d;
      }
    }
    if (!best) return;
    if (best.userData.item && best.userData.item.slot && this.inventory) {
      this.inventory.slots.detach(best.userData.item);
    }
    best.userData.heldBy = handIndex;
    this.held[handIndex] = best;
  }

  release(handIndex) {
    const prop = this.held[handIndex];
    if (!prop) return;
    if (this.support && this.support.primary === handIndex) {
      const next = this.support.hand;
      this.held[handIndex] = null;
      this.held[next] = prop;
      prop.userData.heldBy = next;
      this.support = null;
      return;
    }
    prop.userData.heldBy = -1;
    const stored = this.inventory && this.inventory.onRelease(prop, this._pos);
    if (!stored) prop.userData.velocity.copy(this.handVel[handIndex]).clampLength(0, 6);
    this.held[handIndex] = null;
    if (this.support && this.support.mesh === prop) this.support = null;
  }
}

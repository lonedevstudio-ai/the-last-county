import * as THREE from 'three';
import { PLAYER } from '../config.js';

/**
 * Grip-to-grab physical props. Released items keep hand velocity and fall
 * under gravity. Full backpack/slot inventory is Phase 4.
 */
export class PhysicalGrab {
  constructor(scene) {
    this.scene = scene;
    this.inventory = null;
    this.props = [];
    this.held = [null, null];
    this.prevHand = [new THREE.Vector3(), new THREE.Vector3()];
    this.handVel = [new THREE.Vector3(), new THREE.Vector3()];
    this._pos = new THREE.Vector3();
    this.gravity = -9.81;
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
      if (grip > 0.65) {
        if (!this.held[i]) this.tryGrab(i, this._pos);
        if (this.held[i]) {
          if (this.held[i].parent !== this.scene) this.scene.attach(this.held[i]);
          this.held[i].position.copy(this._pos);
          this.held[i].userData.velocity.set(0, 0, 0);
        }
      } else if (this.held[i]) {
        this.release(i);
      }
    }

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

  tryGrab(handIndex, handPos) {
    let best = null;
    let bestD = PLAYER.grabRadius + 0.2;
    for (const prop of this.props) {
      if (prop.userData.heldBy >= 0) continue;
      if (prop.userData.item && prop.userData.item.stored && prop.userData.item.slot === 'backpack') continue;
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
    prop.userData.heldBy = -1;
    const stored = this.inventory && this.inventory.onRelease(prop, this._pos);
    if (!stored) prop.userData.velocity.copy(this.handVel[handIndex]).clampLength(0, 6);
    this.held[handIndex] = null;
  }
}

import * as THREE from 'three';
import { PLAYER } from '../config.js';

/**
 * Grip-to-grab physical props. Released items keep hand velocity and fall
 * under gravity. Full backpack/slot inventory is Phase 4.
 */
export class PhysicalGrab {
  constructor(scene) {
    this.scene = scene;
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
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.32, 0.32),
      new THREE.MeshLambertMaterial({ color: 0x6b5436 })
    );
    crate.position.set(0.6, 0.16, 6.4);
    this.addProp(crate, 0.22);

    const brick = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.1, 0.1),
      new THREE.MeshLambertMaterial({ color: 0x7a3b2c })
    );
    brick.position.set(-0.5, 0.05, 6.5);
    this.addProp(brick, 0.14);

    const can = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 0.14, 10),
      new THREE.MeshLambertMaterial({ color: 0x6a7068 })
    );
    can.position.set(0.15, 0.07, 6.1);
    this.addProp(can, 0.1);

    const plank = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.04, 0.12),
      new THREE.MeshLambertMaterial({ color: 0x8a7350 })
    );
    plank.position.set(-0.1, 0.02, 5.7);
    this.addProp(plank, 0.28);

    const bottle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.04, 0.22, 8),
      new THREE.MeshLambertMaterial({ color: 0x3d5a48 })
    );
    bottle.position.set(0.9, 0.11, 6.0);
    this.addProp(bottle, 0.1);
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
          this.held[i].position.copy(this._pos);
          this.held[i].userData.velocity.set(0, 0, 0);
        }
      } else if (this.held[i]) {
        this.release(i);
      }
    }

    for (const prop of this.props) {
      if (prop.userData.heldBy >= 0) continue;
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
      const d = prop.position.distanceTo(handPos);
      if (d < bestD + prop.userData.radius) {
        best = prop;
        bestD = d;
      }
    }
    if (!best) return;
    best.userData.heldBy = handIndex;
    this.held[handIndex] = best;
  }

  release(handIndex) {
    const prop = this.held[handIndex];
    if (!prop) return;
    prop.userData.heldBy = -1;
    prop.userData.velocity.copy(this.handVel[handIndex]).clampLength(0, 6);
    this.held[handIndex] = null;
  }
}

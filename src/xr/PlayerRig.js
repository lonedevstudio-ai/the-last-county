import * as THREE from 'three';
import { PLAYER } from '../config.js';
import { createHandMesh, FingerAnimation } from './FingerAnimation.js';
import { HandIK } from './HandIK.js';

/**
 * Player origin, headset/desktop camera, tracked hands, arms and calibration.
 */
export class PlayerRig {
  constructor(scene, camera, renderer) {
    this.scene = scene;
    this.camera = camera;
    this.renderer = renderer;
    this.rig = new THREE.Group();
    this.rig.position.set(0, 0, 6.5);
    scene.add(this.rig);

    this.head = new THREE.Group();
    this.rig.add(this.head);
    this.head.add(camera);
    camera.position.set(0, 0, 0);

    this.controllers = [];
    this.grips = [];
    this.hands = [];
    this.fingers = [];
    this.iks = [];
    this.desktopHands = [];
    this.gripFor = [null, null];

    for (let i = 0; i < 2; i++) {
      const controller = renderer.xr.getController(i);
      const grip = renderer.xr.getControllerGrip(i);
      this.rig.add(controller);
      this.rig.add(grip);
      this.controllers.push(controller);
      this.grips.push(grip);
      grip.visible = true;

      const side = i === 0 ? 'left' : 'right';
      const hand = createHandMesh(side);
      hand.visible = true;
      grip.add(hand);
      this.hands.push(hand);
      this.fingers.push(new FingerAnimation(hand, side));
      controller.addEventListener('connected', (event) => {
        const slot = event.data?.handedness === 'right' ? 1 : 0;
        this.gripFor[slot] = grip;
        hand.visible = true;
      });

      const ik = new HandIK(side, PLAYER.armUpper, PLAYER.armLower);
      this.rig.add(ik.group);
      this.iks.push(ik);

      const fake = new THREE.Group();
      fake.add(createHandMesh(side));
      this.head.add(fake);
      this.desktopHands.push(fake);
    }

    this.desktopHands[0].position.set(-0.22, -0.28, -0.45);
    this.desktopHands[1].position.set(0.22, -0.28, -0.45);
    this.desktopFingers = [
      new FingerAnimation(this.desktopHands[0].children[0], 'left'),
      new FingerAnimation(this.desktopHands[1].children[0], 'right')
    ];

    this._shoulder = new THREE.Vector3();
    this._hand = new THREE.Vector3();
    this.wraps = [];
    for (const side of [-1, 1]) {
      const wrap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.045, 0.16, 8),
        new THREE.MeshLambertMaterial({ color: 0xd8d0c0 })
      );
      wrap.visible = false;
      wrap.position.set(side * 0.22, 1.05, 0.04);
      this.rig.add(wrap);
      this.wraps.push(wrap);
    }
  }

  setBandages(left, right) {
    if (this.wraps[0]) this.wraps[0].visible = !!left;
    if (this.wraps[1]) this.wraps[1].visible = !!right;
  }

  collideHands(presenting, props) {
    for (let i = 0; i < 2; i++) {
      this.handWorldPosition(i, presenting, this._hand);
      for (const prop of props || []) {
        if (!prop || prop.userData.heldBy >= 0) continue;
        const d = this._hand.distanceTo(prop.position);
        const min = (prop.userData.radius || 0.16) + 0.05;
        if (d < min && d > 0.0001) {
          prop.position.addScaledVector(this._hand.clone().sub(prop.position).normalize(), -(min - d));
        }
      }
    }
  }

  applyCalibration(calibration) {
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 'left' : 'right';
      const c = calibration.hand(side);
      const hand = this.hands[i];
      hand.position.set(c.x, c.y, c.z);
      hand.rotation.set(c.pitch, c.yaw, c.roll);
    }
  }

  update(dt, input, locomotion, presenting) {
    const eye = this.rig.userData.eyeHeight || locomotion.height;
    if (!presenting) {
      this.camera.position.set(0, eye, 0);
      this.head.rotation.y = 0;
      this.rig.rotation.y = locomotion.yaw;
      this.desktopHands[0].visible = true;
      this.desktopHands[1].visible = true;
      this.desktopFingers[0].update(input.left, dt);
      this.desktopFingers[1].update(input.right, dt);
      this.solveDesktopArms(locomotion.yaw, eye);
    } else {
      this.desktopHands[0].visible = false;
      this.desktopHands[1].visible = false;
      this.rig.rotation.y = locomotion.yaw;
      for (let i = 0; i < 2; i++) {
        this.hands[i].visible = true;
        this.grips[i].visible = true;
        this.iks[i].group.visible = true;
      }
      this.fingers[0].update(input.left, dt);
      this.fingers[1].update(input.right, dt);
      this.solveXRArms(locomotion.yaw, eye);
    }
  }

  solveDesktopArms(yaw, eye) {
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1;
      this._shoulder.set(side * 0.18, eye - 0.22, 0.04);
      this._shoulder.applyAxisAngle(THREE.Object3D.DEFAULT_UP, yaw);
      this._shoulder.add(this.rig.position);
      this.desktopHands[i].getWorldPosition(this._hand);
      this.iks[i].solve(this._shoulder, this._hand, yaw);
    }
  }

  solveXRArms(yaw, eye) {
    this.camera.getWorldPosition(this._headPos || (this._headPos = new THREE.Vector3()));
    const shoulderY = (this._headPos.y || (this.rig.position.y + eye)) - 0.22;
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1;
      this._shoulder.set(side * 0.18, 0, 0.02);
      this._shoulder.applyAxisAngle(THREE.Object3D.DEFAULT_UP, yaw);
      this._shoulder.add(this.rig.position);
      this._shoulder.y = shoulderY;
      this.gripObject(i).getWorldPosition(this._hand);
      this.iks[i].solve(this._shoulder, this._hand, yaw);
    }
  }

  gripObject(index) {
    return this.gripFor[index] || this.grips[index];
  }

  handWorldPosition(index, presenting, out) {
    if (presenting) this.gripObject(index).getWorldPosition(out);
    else this.desktopHands[index].getWorldPosition(out);
    return out;
  }

  handWorldQuaternion(index, presenting, out) {
    if (presenting) this.gripObject(index).getWorldQuaternion(out);
    else this.desktopHands[index].getWorldQuaternion(out);
    return out;
  }
}

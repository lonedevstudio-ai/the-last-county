import * as THREE from 'three';

const _shoulder = new THREE.Vector3();
const _target = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _pole = new THREE.Vector3();
const _elbow = new THREE.Vector3();
const _up = new THREE.Vector3();

/** Two-bone arm IK with a downward/back elbow pole. */
export class HandIK {
  constructor(side, upperLen, lowerLen) {
    this.side = side;
    this.upperLen = upperLen;
    this.lowerLen = lowerLen;
    this.shoulder = new THREE.Object3D();
    this.upper = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.035, upperLen, 7),
      new THREE.MeshLambertMaterial({ color: 0x3f433c })
    );
    this.lower = new THREE.Mesh(
      new THREE.CylinderGeometry(0.034, 0.03, lowerLen, 7),
      new THREE.MeshLambertMaterial({ color: 0xb08970 })
    );
    this.upper.castShadow = false;
    this.group = new THREE.Group();
    this.group.add(this.upper, this.lower);
  }

  solve(shoulderWorld, handWorld, bodyYaw) {
    _shoulder.copy(shoulderWorld);
    _target.copy(handWorld);
    _dir.copy(_target).sub(_shoulder);
    let dist = _dir.length();
    const maxReach = this.upperLen + this.lowerLen - 0.01;
    const minReach = Math.abs(this.upperLen - this.lowerLen) + 0.02;
    dist = Math.max(minReach, Math.min(maxReach, dist));
    _dir.normalize();

    const a = this.upperLen;
    const b = this.lowerLen;
    const cosElbow = THREE.MathUtils.clamp((a * a + dist * dist - b * b) / (2 * a * dist), -1, 1);
    const elbowDist = a * cosElbow;
    const elbowHeight = Math.sqrt(Math.max(0, a * a - elbowDist * elbowDist));

    _pole.set(this.side === 'left' ? -0.55 : 0.55, -0.72, -0.18);
    _pole.applyAxisAngle(THREE.Object3D.DEFAULT_UP, bodyYaw);
    _up.copy(_dir).cross(_pole).normalize();
    if (_up.lengthSq() < 0.001) _up.set(0, 1, 0);
    _pole.copy(_up).cross(_dir).normalize();

    _elbow.copy(_shoulder).addScaledVector(_dir, elbowDist).addScaledVector(_pole, elbowHeight);
    placeBone(this.upper, _shoulder, _elbow);
    placeBone(this.lower, _elbow, _target);
  }
}

function placeBone(mesh, from, to) {
  _mid.copy(from).add(to).multiplyScalar(0.5);
  mesh.position.copy(_mid);
  mesh.lookAt(to);
  mesh.rotateX(Math.PI / 2);
  const len = from.distanceTo(to);
  mesh.scale.set(1, len / mesh.geometry.parameters.height, 1);
}

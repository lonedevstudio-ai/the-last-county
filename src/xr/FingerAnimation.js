import * as THREE from 'three';

/** Curl fingers from trigger, grip and thumbstick touch. Smooth interpolation. */
export class FingerAnimation {
  constructor(handRoot, side) {
    this.side = side;
    this.fingers = handRoot.userData.fingers;
    this.curl = { index: 0, grip: 0, thumb: 0 };
  }

  update(input, dt) {
    const k = 1 - Math.exp(-dt * 14);
    this.curl.index += ((input.index ?? input.trigger ?? 0) - this.curl.index) * k;
    this.curl.grip += ((input.grip || 0) - this.curl.grip) * k;
    const thumbTarget = input.thumbTouch ? 0.55 : 0.08 + (input.grip || 0) * 0.2;
    this.curl.thumb += (thumbTarget - this.curl.thumb) * k;

    this.apply('index', this.curl.index);
    this.apply('middle', this.curl.grip);
    this.apply('ring', this.curl.grip);
    this.apply('pinky', this.curl.grip);
    this.apply('thumb', this.curl.thumb);
  }

  apply(name, curl) {
    const joints = this.fingers[name];
    if (!joints) return;
    const sign = name === 'thumb' ? 0.7 : 1;
    joints[0].rotation.x = curl * 0.7 * sign;
    joints[1].rotation.x = curl * 0.9 * sign;
    joints[2].rotation.x = curl * 0.6 * sign;
  }
}

export function createHandMesh(side) {
  const root = new THREE.Group();
  root.name = `${side}-hand`;
  const skin = new THREE.MeshLambertMaterial({ color: 0xc4a088, emissive: 0x3a2418, emissiveIntensity: 0.35 });
  const sleeve = new THREE.MeshLambertMaterial({ color: 0x3a3d36, emissive: 0x141612, emissiveIntensity: 0.2 });
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.032, 0.11), skin);
  palm.position.set(0, 0, 0.02);
  root.add(palm);

  const fingers = {};
  const names = [
    ['index', 0.028],
    ['middle', 0.01],
    ['ring', -0.01],
    ['pinky', -0.028]
  ];
  for (const [name, x] of names) {
    fingers[name] = makeFinger(root, skin, x, 0.07, 0.028, 0.024, 0.02);
  }
  const thumbX = side === 'left' ? 0.045 : -0.045;
  fingers.thumb = makeFinger(root, skin, thumbX, 0.02, 0.026, 0.022, 0.018, true);

  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.08, 8), sleeve);
  cuff.rotation.x = Math.PI / 2;
  cuff.position.set(0, 0, -0.06);
  root.add(cuff);

  root.userData.fingers = fingers;
  return root;
}

function makeFinger(root, mat, x, z, a, b, c, thumb = false) {
  const j0 = new THREE.Group();
  j0.position.set(x, 0, z);
  if (thumb) j0.rotation.z = x > 0 ? -0.7 : 0.7;
  const s0 = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.014, a), mat);
  s0.position.z = a * 0.5;
  j0.add(s0);
  const j1 = new THREE.Group();
  j1.position.z = a;
  const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.013, b), mat);
  s1.position.z = b * 0.5;
  j1.add(s1);
  const j2 = new THREE.Group();
  j2.position.z = b;
  const s2 = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, c), mat);
  s2.position.z = c * 0.5;
  j2.add(s2);
  j1.add(j2);
  j0.add(j1);
  root.add(j0);
  return [j0, j1, j2];
}

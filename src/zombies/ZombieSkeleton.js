import { BONE_COUNT } from '../config.js';

/** Shared shambler skeleton: 22 bones, Y-up, character facing +Z. */
export const BONE = {
  hips: 0,
  spine: 1,
  chest: 2,
  neck: 3,
  head: 4,
  jaw: 5,
  lClav: 6,
  lUpper: 7,
  lFore: 8,
  lHand: 9,
  rClav: 10,
  rUpper: 11,
  rFore: 12,
  rHand: 13,
  lThigh: 14,
  lShin: 15,
  lFoot: 16,
  rThigh: 17,
  rShin: 18,
  rFoot: 19,
  lToe: 20,
  rToe: 21
};

export const BONE_NAMES = [
  'hips', 'spine', 'chest', 'neck', 'head', 'jaw',
  'lClav', 'lUpper', 'lFore', 'lHand',
  'rClav', 'rUpper', 'rFore', 'rHand',
  'lThigh', 'lShin', 'lFoot', 'rThigh', 'rShin', 'rFoot',
  'lToe', 'rToe'
];

const PARENTS = [
  -1, 0, 1, 2, 3, 4,
  2, 6, 7, 8,
  2, 10, 11, 12,
  0, 14, 15, 0, 17, 18,
  16, 19
];

export function boneParent(i) {
  return PARENTS[i];
}

/**
 * Bind-pose local translations. Appearance scales limb lengths and widths
 * without changing bone count or hierarchy.
 */
export function createBindPose(appearance) {
  const h = appearance.height;
  const hipY = h * 0.53;
  const shoulder = appearance.shoulderWidth;
  const hipW = appearance.hipWidth;
  const arm = appearance.armLength;
  const leg = appearance.legLength;
  const locals = new Array(BONE_COUNT);

  const set = (i, x, y, z) => {
    locals[i] = { x, y, z };
  };

  set(BONE.hips, 0, hipY, 0);
  set(BONE.spine, 0, h * 0.08, 0);
  set(BONE.chest, 0, h * 0.1, 0);
  set(BONE.neck, 0, h * 0.055, 0.012);
  set(BONE.head, 0, h * 0.055, 0.01);
  set(BONE.jaw, 0, -h * 0.035, 0.03);
  set(BONE.lClav, shoulder * 0.28, h * 0.035, 0.01);
  set(BONE.lUpper, shoulder * 0.22, -h * 0.09, 0.01);
  set(BONE.lFore, 0.01, -arm * 0.46, 0.01);
  set(BONE.lHand, 0, -arm * 0.4, 0.01);
  set(BONE.rClav, -shoulder * 0.28, h * 0.035, 0.01);
  set(BONE.rUpper, -shoulder * 0.22, -h * 0.09, 0.01);
  set(BONE.rFore, -0.01, -arm * 0.46, 0.01);
  set(BONE.rHand, 0, -arm * 0.4, 0.01);
  set(BONE.lThigh, hipW * 0.45, -h * 0.04, 0);
  set(BONE.lShin, 0, -leg * 0.48, 0);
  set(BONE.lFoot, 0, -leg * 0.46, 0.02);
  set(BONE.rThigh, -hipW * 0.45, -h * 0.04, 0);
  set(BONE.rShin, 0, -leg * 0.48, 0);
  set(BONE.rFoot, 0, -leg * 0.46, 0.02);
  set(BONE.lToe, 0, -0.02, 0.09);
  set(BONE.rToe, 0, -0.02, 0.09);
  return locals;
}

export function computeWorldBind(locals) {
  const world = new Array(BONE_COUNT);
  for (let i = 0; i < BONE_COUNT; i++) {
    const p = PARENTS[i];
    const l = locals[i];
    if (p < 0) world[i] = { x: l.x, y: l.y, z: l.z };
    else world[i] = { x: world[p].x + l.x, y: world[p].y + l.y, z: world[p].z + l.z };
  }
  return world;
}

export { PARENTS, BONE_COUNT };

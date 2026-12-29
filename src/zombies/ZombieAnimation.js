import { BONE_COUNT } from '../config.js';
import { BONE } from './ZombieSkeleton.js';

export const ANIM = {
  idle: 'idle',
  slowShamble: 'slowShamble',
  fastShamble: 'fastShamble',
  leftSwipe: 'leftSwipe',
  rightSwipe: 'rightSwipe',
  stagger: 'stagger',
  knockdown: 'knockdown',
  recovery: 'recovery',
  death: 'death'
};

export const ANIM_LIST = Object.values(ANIM);

function emptyPose() {
  const pose = new Array(BONE_COUNT);
  for (let i = 0; i < BONE_COUNT; i++) pose[i] = { x: 0, y: 0, z: 0 };
  return pose;
}

function set(pose, bone, x, y, z) {
  pose[bone].x = x;
  pose[bone].y = y;
  pose[bone].z = z;
}

function add(pose, bone, x, y, z) {
  pose[bone].x += x;
  pose[bone].y += y;
  pose[bone].z += z;
}

/** Evaluate one clip into local Euler offsets (radians). */
export function evaluateClip(name, t, appearance, pose = emptyPose()) {
  for (let i = 0; i < BONE_COUNT; i++) {
    pose[i].x = 0;
    pose[i].y = 0;
    pose[i].z = 0;
  }
  const hunch = appearance.hunch;
  const timing = appearance.timing;
  const twitch = Math.sin(t * 17.3) * 0.015;

  if (name === ANIM.idle) {
    const breath = Math.sin(t * 1.6 * timing.idle) * 0.035;
    const sway = Math.sin(t * 0.7 * timing.idle) * 0.04;
    set(pose, BONE.hips, 0.02, sway * 0.3, sway);
    set(pose, BONE.spine, 0.08 + hunch * 0.4 + breath, sway * 0.4, 0);
    set(pose, BONE.chest, 0.06 + hunch * 0.3, -sway * 0.2, 0);
    set(pose, BONE.neck, 0.08, Math.sin(t * 0.9) * 0.08, twitch);
    set(pose, BONE.head, 0.05 + Math.sin(t * 1.3) * 0.04, Math.sin(t * 0.55) * 0.12, Math.sin(t * 2.1) * 0.03);
    set(pose, BONE.jaw, 0.08 + Math.max(0, Math.sin(t * 1.6)) * 0.05, 0, 0);
    set(pose, BONE.lUpper, 0.18, 0.05, 0.12);
    set(pose, BONE.rUpper, 0.16, -0.04, -0.1);
    set(pose, BONE.lFore, 0.42, 0, 0.06);
    set(pose, BONE.rFore, 0.38, 0, -0.05);
    if (Math.sin(t * 0.37) > 0.92) add(pose, BONE.lUpper, 0.12, 0, 0.08);
    return pose;
  }

  if (name === ANIM.slowShamble || name === ANIM.fastShamble) {
    const fast = name === ANIM.fastShamble;
    const speed = (fast ? 5.4 : 3.3) * (fast ? timing.fast : timing.walk);
    const phase = t * speed;
    const stride = fast ? 0.55 : 0.38;
    const arm = fast ? 0.45 : 0.28;
    const drag = fast ? 0.08 : 0.16;
    const l = Math.sin(phase);
    const r = Math.sin(phase + Math.PI);
    const uneven = Math.sin(phase * 0.5) * 0.06;
    set(pose, BONE.hips, 0.04, l * 0.08, l * 0.06 + uneven);
    set(pose, BONE.spine, 0.12 + hunch * (fast ? 0.7 : 0.5), -l * 0.08, 0);
    set(pose, BONE.chest, 0.08 + hunch * 0.4, l * 0.1, fast ? 0.04 : 0);
    set(pose, BONE.neck, 0.1, Math.sin(phase * 0.5) * 0.06, 0);
    set(pose, BONE.head, 0.08, Math.sin(phase * 0.35) * 0.1, 0);
    set(pose, BONE.lThigh, l * stride, 0, 0.04);
    set(pose, BONE.rThigh, r * stride, 0, -0.04);
    set(pose, BONE.lShin, Math.max(0, -l) * (stride + drag), 0, 0);
    set(pose, BONE.rShin, Math.max(0, -r) * (stride + drag), 0, 0);
    set(pose, BONE.lFoot, l * 0.12 - drag, 0, 0);
    set(pose, BONE.rFoot, r * 0.12 - drag, 0, 0);
    set(pose, BONE.lUpper, 0.2 + r * arm, 0.08, 0.28);
    set(pose, BONE.rUpper, 0.18 + l * arm, -0.08, -0.26);
    set(pose, BONE.lFore, 0.4 + Math.abs(r) * 0.1, 0, 0.08);
    set(pose, BONE.rFore, 0.38 + Math.abs(l) * 0.1, 0, -0.08);
    return pose;
  }

  if (name === ANIM.leftSwipe || name === ANIM.rightSwipe) {
    const left = name === ANIM.leftSwipe;
    const dur = left ? 1.05 * appearance.timing.attack : 1.18 * appearance.timing.attack;
    const u = Math.min(1, t / dur);
    const prep = u < 0.28 ? u / 0.28 : 1;
    const swing = u < 0.28 ? 0 : u < 0.62 ? (u - 0.28) / 0.34 : 1;
    const recover = u < 0.62 ? 0 : (u - 0.62) / 0.38;
    const side = left ? 1 : -1;
    set(pose, BONE.hips, 0.04, side * (0.12 * swing - 0.06 * recover), 0);
    set(pose, BONE.spine, 0.1 + hunch * 0.4, side * (0.18 * swing - 0.1 * recover), 0);
    set(pose, BONE.chest, 0.08, side * (0.22 * swing - 0.12 * recover), 0);
    if (left) {
      set(pose, BONE.lUpper, -0.4 * prep + 1.1 * swing - 0.5 * recover, 0.2, 0.9 * prep - 1.4 * swing + 0.6 * recover);
      set(pose, BONE.lFore, 0.8 * prep - 0.5 * swing + 0.3 * recover, 0, 0.1);
      set(pose, BONE.rUpper, 0.25, -0.1, -0.3);
    } else {
      set(pose, BONE.rUpper, -0.35 * prep + 1.05 * swing - 0.48 * recover, -0.18, -0.85 * prep + 1.35 * swing - 0.55 * recover);
      set(pose, BONE.rFore, 0.75 * prep - 0.48 * swing + 0.28 * recover, 0, -0.1);
      set(pose, BONE.lUpper, 0.25, 0.1, 0.3);
    }
    set(pose, BONE.head, 0.06, side * 0.1 * swing, 0);
    return pose;
  }

  if (name === ANIM.stagger) {
    const u = Math.min(1, t / 0.55);
    const kick = Math.sin(u * Math.PI);
    set(pose, BONE.hips, -0.12 * kick, 0.1 * kick, 0.08 * kick);
    set(pose, BONE.spine, -0.18 * kick, -0.12 * kick, 0);
    set(pose, BONE.chest, -0.1 * kick, 0, 0);
    set(pose, BONE.head, -0.2 * kick, 0.15 * kick, 0);
    set(pose, BONE.lUpper, 0.5 * kick, 0.2, 0.5);
    set(pose, BONE.rUpper, 0.45 * kick, -0.2, -0.5);
    return pose;
  }

  if (name === ANIM.knockdown) {
    const u = Math.min(1, t / 0.9);
    const e = u * u;
    set(pose, BONE.hips, 1.15 * e, 0.1 * e, 0.2 * e);
    set(pose, BONE.spine, 0.3 * e, 0, 0);
    set(pose, BONE.head, 0.2 * e, 0, 0);
    set(pose, BONE.lThigh, 0.4 * e, 0, 0.2 * e);
    set(pose, BONE.rThigh, 0.2 * e, 0, -0.15 * e);
    set(pose, BONE.lUpper, 0.6 * e, 0.3, 0.8 * e);
    set(pose, BONE.rUpper, 0.5 * e, -0.2, -0.7 * e);
    return pose;
  }

  if (name === ANIM.recovery) {
    const u = Math.min(1, t / 1.25);
    const e = 1 - u;
    set(pose, BONE.hips, 1.15 * e, 0.08 * e, 0.15 * e);
    set(pose, BONE.spine, 0.2 * e + 0.12 * u, 0, 0);
    set(pose, BONE.lThigh, 0.5 * e, 0, 0);
    set(pose, BONE.rThigh, 0.35 * e, 0, 0);
    set(pose, BONE.lUpper, 0.4, 0.1, 0.3);
    set(pose, BONE.rUpper, 0.35, -0.1, -0.28);
    return pose;
  }

  if (name === ANIM.death) {
    const u = Math.min(1, t / 1.1);
    const e = 1 - Math.pow(1 - u, 2);
    set(pose, BONE.hips, 1.35 * e, 0.2 * e, 0.35 * e);
    set(pose, BONE.spine, 0.25 * e, 0.1 * e, 0);
    set(pose, BONE.head, 0.3 * e, 0.2 * e, 0);
    set(pose, BONE.jaw, 0.25 * e, 0, 0);
    set(pose, BONE.lUpper, 0.8 * e, 0.4, 1.0 * e);
    set(pose, BONE.rUpper, 0.7 * e, -0.3, -0.9 * e);
    set(pose, BONE.lThigh, 0.3 * e, 0, 0.25 * e);
    set(pose, BONE.rThigh, 0.15 * e, 0, -0.2 * e);
    return pose;
  }

  return evaluateClip(ANIM.idle, t, appearance, pose);
}

export function clipDuration(name, appearance) {
  if (name === ANIM.leftSwipe) return 1.05 * appearance.timing.attack;
  if (name === ANIM.rightSwipe) return 1.18 * appearance.timing.attack;
  if (name === ANIM.stagger) return 0.55;
  if (name === ANIM.knockdown) return 0.9;
  if (name === ANIM.recovery) return 1.25;
  if (name === ANIM.death) return 1.1;
  return 0;
}

export function blendPoses(a, b, t, out) {
  const k = Math.max(0, Math.min(1, t));
  for (let i = 0; i < BONE_COUNT; i++) {
    out[i].x = a[i].x + (b[i].x - a[i].x) * k;
    out[i].y = a[i].y + (b[i].y - a[i].y) * k;
    out[i].z = a[i].z + (b[i].z - a[i].z) * k;
  }
  return out;
}

export function createPose() {
  return emptyPose();
}

/** Attack hit window: only the swing phase, once per clip (spec s10). */
export function attackHitActive(name, t, appearance) {
  if (name !== ANIM.leftSwipe && name !== ANIM.rightSwipe) return false;
  const dur = clipDuration(name, appearance);
  const u = t / dur;
  return u >= 0.32 && u <= 0.58;
}

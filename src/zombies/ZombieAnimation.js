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

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function smooth(t) {
  const u = clamp(t, 0, 1);
  return u * u * (3 - 2 * u);
}

/**
 * Bind pose hangs the arms down −Y and the shambler faces +Z.
 * Three.js XYZ Euler: negative X swings a hanging limb forward.
 */
function hangArms(pose, reach, swayL, swayR, outL = 0.16, outR = 0.16) {
  set(pose, BONE.lClav, 0.04, 0.06, 0.08);
  set(pose, BONE.rClav, 0.04, -0.06, -0.08);
  set(pose, BONE.lUpper, -reach + swayL, 0.08, outL);
  set(pose, BONE.rUpper, -reach + swayR, -0.08, -outR);
  set(pose, BONE.lFore, -0.42 - reach * 0.18, 0.04, 0.05);
  set(pose, BONE.rFore, -0.4 - reach * 0.18, -0.04, -0.05);
  set(pose, BONE.lHand, -0.12, 0.04, 0.08);
  set(pose, BONE.rHand, -0.1, -0.04, -0.08);
}

function applyAim(pose, aim) {
  if (!aim) return;
  const yaw = clamp(aim.yaw || 0, -0.7, 0.7);
  const pitch = clamp(aim.pitch || 0, -0.35, 0.4);
  add(pose, BONE.neck, pitch * 0.35, yaw * 0.4, 0);
  add(pose, BONE.head, pitch * 0.65, yaw * 0.6, 0);
  add(pose, BONE.chest, pitch * 0.12, yaw * 0.18, 0);
}

/** Whole-body pitch used by CrowdRenderer so falls read at VR distances. */
export function rootPitchFor(name, t, appearance) {
  if (name === ANIM.knockdown) {
    const u = smooth(Math.min(1, t / 0.9));
    return 1.42 * u;
  }
  if (name === ANIM.recovery) {
    const u = smooth(Math.min(1, t / 1.25));
    return 1.42 * (1 - u);
  }
  if (name === ANIM.death) {
    const u = 1 - Math.pow(1 - Math.min(1, t / 1.1), 2);
    return 1.48 * u;
  }
  if (name === ANIM.stagger) {
    const u = Math.min(1, t / 0.55);
    return -0.12 * Math.sin(u * Math.PI);
  }
  return 0;
}

/** Evaluate one clip into local Euler offsets (radians). */
export function evaluateClip(name, t, appearance, pose = emptyPose(), aim = null) {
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
    set(pose, BONE.hips, 0.03, sway * 0.3, sway);
    set(pose, BONE.spine, 0.1 + hunch * 0.45 + breath, sway * 0.4, 0);
    set(pose, BONE.chest, 0.08 + hunch * 0.35, -sway * 0.2, 0);
    set(pose, BONE.neck, 0.1, Math.sin(t * 0.9) * 0.08, twitch);
    set(pose, BONE.head, 0.06 + Math.sin(t * 1.3) * 0.04, Math.sin(t * 0.55) * 0.12, Math.sin(t * 2.1) * 0.03);
    set(pose, BONE.jaw, 0.08 + Math.max(0, Math.sin(t * 1.6)) * 0.05, 0, 0);
    hangArms(pose, 0.38, Math.sin(t * 1.1) * 0.04, Math.sin(t * 1.1 + 1.2) * 0.04, 0.14, 0.14);
    if (Math.sin(t * 0.37) > 0.92) add(pose, BONE.lUpper, -0.16, 0, 0.1);
    applyAim(pose, aim);
    return pose;
  }

  if (name === ANIM.slowShamble || name === ANIM.fastShamble) {
    const fast = name === ANIM.fastShamble;
    const speed = (fast ? 5.4 : 3.3) * (fast ? timing.fast : timing.walk);
    const phase = t * speed;
    const stride = fast ? 0.55 : 0.38;
    const drag = fast ? 0.08 : 0.16;
    const l = Math.sin(phase);
    const r = Math.sin(phase + Math.PI);
    const uneven = Math.sin(phase * 0.5) * 0.06;
    const reach = fast ? 0.92 : 0.7;
    set(pose, BONE.hips, 0.05, l * 0.08, l * 0.06 + uneven);
    set(pose, BONE.spine, 0.16 + hunch * (fast ? 0.75 : 0.55), -l * 0.08, 0);
    set(pose, BONE.chest, 0.12 + hunch * 0.45, l * 0.1, fast ? 0.05 : 0);
    set(pose, BONE.neck, 0.12, Math.sin(phase * 0.5) * 0.06, 0);
    set(pose, BONE.head, 0.1, Math.sin(phase * 0.35) * 0.1, 0);
    set(pose, BONE.jaw, 0.1 + Math.max(0, l) * 0.06, 0, 0);
    set(pose, BONE.lThigh, l * stride, 0, 0.04);
    set(pose, BONE.rThigh, r * stride, 0, -0.04);
    set(pose, BONE.lShin, Math.max(0, -l) * (stride + drag), 0, 0);
    set(pose, BONE.rShin, Math.max(0, -r) * (stride + drag), 0, 0);
    set(pose, BONE.lFoot, l * 0.12 - drag, 0, 0);
    set(pose, BONE.rFoot, r * 0.12 - drag, 0, 0);
    hangArms(
      pose,
      reach,
      r * (fast ? 0.16 : 0.1),
      l * (fast ? 0.16 : 0.1),
      fast ? 0.22 : 0.18,
      fast ? 0.22 : 0.18
    );
    add(pose, BONE.lFore, -Math.abs(r) * 0.08, 0, 0);
    add(pose, BONE.rFore, -Math.abs(l) * 0.08, 0, 0);
    applyAim(pose, aim);
    return pose;
  }

  if (name === ANIM.leftSwipe || name === ANIM.rightSwipe) {
    const left = name === ANIM.leftSwipe;
    const dur = left ? 1.05 * appearance.timing.attack : 1.18 * appearance.timing.attack;
    const u = Math.min(1, t / dur);
    const prep = u < 0.28 ? smooth(u / 0.28) : 1;
    const swing = u < 0.28 ? 0 : u < 0.62 ? smooth((u - 0.28) / 0.34) : 1;
    const recover = u < 0.62 ? 0 : smooth((u - 0.62) / 0.38);
    const side = left ? 1 : -1;
    const yawTrack = aim ? clamp(aim.yaw || 0, -0.55, 0.55) : 0;
    set(pose, BONE.hips, 0.06 + 0.08 * swing, side * (0.14 * swing - 0.06 * recover) + yawTrack * 0.2, 0);
    set(pose, BONE.spine, 0.14 + hunch * 0.45, side * (0.2 * swing - 0.1 * recover) + yawTrack * 0.35, 0);
    set(pose, BONE.chest, 0.16 + 0.1 * swing, side * (0.26 * swing - 0.12 * recover) + yawTrack * 0.45, 0);
    set(pose, BONE.neck, 0.08, yawTrack * 0.4, 0);
    hangArms(pose, 0.55, 0, 0, 0.2, 0.2);
    if (left) {
      set(pose, BONE.lClav, 0.08, 0.12 * prep, 0.1);
      set(pose, BONE.lUpper, -0.7 - 0.45 * prep + 0.08 * swing + 0.4 * recover, 0.2 + 0.95 * swing, 0.72 * prep - 1.55 * swing + 0.55 * recover);
      set(pose, BONE.lFore, -0.95 + 0.28 * swing + 0.25 * recover, 0.18 * swing, 0.08);
      set(pose, BONE.lHand, -0.2, 0.15 * swing, 0.1);
      set(pose, BONE.rUpper, -0.42, -0.08, -0.22);
      set(pose, BONE.rFore, -0.5, 0, -0.06);
    } else {
      set(pose, BONE.rClav, 0.08, -0.12 * prep, -0.1);
      set(pose, BONE.rUpper, -0.68 - 0.42 * prep + 0.08 * swing + 0.38 * recover, -0.18 - 0.92 * swing, -0.7 * prep + 1.5 * swing - 0.52 * recover);
      set(pose, BONE.rFore, -0.92 + 0.26 * swing + 0.24 * recover, -0.16 * swing, -0.08);
      set(pose, BONE.rHand, -0.18, -0.15 * swing, -0.1);
      set(pose, BONE.lUpper, -0.42, 0.08, 0.22);
      set(pose, BONE.lFore, -0.5, 0, 0.06);
    }
    set(pose, BONE.head, 0.08, side * 0.12 * swing + yawTrack * 0.5, 0);
    applyAim(pose, aim);
    return pose;
  }

  if (name === ANIM.stagger) {
    const u = Math.min(1, t / 0.55);
    const kick = Math.sin(u * Math.PI);
    set(pose, BONE.hips, -0.16 * kick, 0.12 * kick, 0.1 * kick);
    set(pose, BONE.spine, -0.22 * kick, -0.14 * kick, 0);
    set(pose, BONE.chest, -0.12 * kick, 0, 0);
    set(pose, BONE.head, -0.24 * kick, 0.16 * kick, 0);
    hangArms(pose, 0.2, 0, 0, 0.35, 0.35);
    add(pose, BONE.lUpper, 0.15 * kick, 0.1, 0.35 * kick);
    add(pose, BONE.rUpper, 0.12 * kick, -0.1, -0.32 * kick);
    applyAim(pose, aim);
    return pose;
  }

  if (name === ANIM.knockdown) {
    const u = smooth(Math.min(1, t / 0.9));
    set(pose, BONE.hips, 0.18 * u, 0.08 * u, 0.12 * u);
    set(pose, BONE.spine, 0.22 * u, 0, 0);
    set(pose, BONE.head, 0.18 * u, 0.1 * u, 0);
    set(pose, BONE.lThigh, 0.55 * u, 0, 0.18 * u);
    set(pose, BONE.rThigh, 0.28 * u, 0, -0.12 * u);
    set(pose, BONE.lShin, 0.7 * u, 0, 0);
    set(pose, BONE.rShin, 0.45 * u, 0, 0);
    hangArms(pose, 0.15, 0, 0, 0.55, 0.5);
    add(pose, BONE.lUpper, 0.2 * u, 0.2, 0.4 * u);
    add(pose, BONE.rUpper, 0.15 * u, -0.15, -0.35 * u);
    return pose;
  }

  if (name === ANIM.recovery) {
    const u = smooth(Math.min(1, t / 1.25));
    const e = 1 - u;
    const push = Math.sin(u * Math.PI);
    set(pose, BONE.hips, 0.2 * e, 0.06 * e, 0.1 * e);
    set(pose, BONE.spine, 0.28 * e + 0.14 * u, 0, 0);
    set(pose, BONE.chest, 0.1 * e + 0.08 * u, 0, 0);
    set(pose, BONE.head, 0.12 * e, 0, 0);
    set(pose, BONE.lThigh, 0.85 * e + 0.2 * push, 0, 0.08);
    set(pose, BONE.rThigh, 0.55 * e, 0, -0.06);
    set(pose, BONE.lShin, 0.9 * e, 0, 0);
    set(pose, BONE.rShin, 0.6 * e, 0, 0);
    hangArms(pose, 0.25 + 0.35 * u, 0, 0, 0.28, 0.26);
    add(pose, BONE.lUpper, -0.35 * push, 0, 0.1);
    add(pose, BONE.rUpper, -0.3 * push, 0, -0.1);
    add(pose, BONE.lFore, -0.4 * push, 0, 0);
    add(pose, BONE.rFore, -0.35 * push, 0, 0);
    applyAim(pose, aim);
    return pose;
  }

  if (name === ANIM.death) {
    const u = 1 - Math.pow(1 - Math.min(1, t / 1.1), 2);
    set(pose, BONE.hips, 0.12 * u, 0.16 * u, 0.22 * u);
    set(pose, BONE.spine, 0.18 * u, 0.08 * u, 0);
    set(pose, BONE.head, 0.28 * u, 0.18 * u, 0.06 * u);
    set(pose, BONE.jaw, 0.28 * u, 0, 0);
    set(pose, BONE.lThigh, 0.22 * u, 0, 0.2 * u);
    set(pose, BONE.rThigh, 0.1 * u, 0, -0.16 * u);
    hangArms(pose, 0.05, 0, 0, 0.7, 0.65);
    add(pose, BONE.lUpper, 0.25 * u, 0.25, 0.45 * u);
    add(pose, BONE.rUpper, 0.2 * u, -0.2, -0.4 * u);
    return pose;
  }

  return evaluateClip(ANIM.idle, t, appearance, pose, aim);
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

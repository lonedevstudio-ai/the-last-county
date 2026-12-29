import * as THREE from 'three';
import { BONE_COUNT } from '../config.js';
import { BONE, createBindPose, computeWorldBind } from './ZombieSkeleton.js';

const LOD_SEGS = [
  { radial: 20, rings: 9, headW: 28, headH: 22, finger: 3, face: true },
  { radial: 9, rings: 4, headW: 12, headH: 9, finger: 2, face: true },
  { radial: 6, rings: 2, headW: 8, headH: 6, finger: 0, face: false }
];

class MeshAccum {
  constructor() {
    this.positions = [];
    this.normals = [];
    this.uvs = [];
    this.colors = [];
    this.skinIndex = [];
    this.skinWeight = [];
    this.indices = [];
  }

  vert(x, y, z, nx, ny, nz, u, v, color, bone, bone2 = bone, w = 1) {
    this.positions.push(x, y, z);
    this.normals.push(nx, ny, nz);
    this.uvs.push(u, v);
    this.colors.push(color[0], color[1], color[2]);
    this.skinIndex.push(bone, bone2, 0, 0);
    this.skinWeight.push(w, 1 - w, 0, 0);
    return this.positions.length / 3 - 1;
  }

  tri(a, b, c) {
    this.indices.push(a, b, c);
  }

  toGeometry() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.skinIndex, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.skinWeight, 4));
    geo.setIndex(this.indices);
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    return geo;
  }

  triangleCount() {
    return this.indices.length / 3;
  }
}

function hash3(x, y, z) {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

function surface(color, x, y, z, appearance) {
  const n = hash3(x * 9.2, y * 7.4, z * 8.1);
  const k = 0.9 + n * 0.16;
  let c = [color[0] * k, color[1] * k, color[2] * k];
  if (hash3(x * 2.7, y * 2.1, z * 3.3) > 0.74) {
    c = [c[0] * 0.8, c[1] * 0.76, c[2] * 0.7];
  }
  for (const spot of appearance.stains || []) {
    const d = Math.hypot(x - spot[0], y - spot[1], z - spot[2]);
    if (d < spot[3]) {
      const t = (1 - d / spot[3]) * 0.85;
      c = [c[0] * (1 - t) + 0.26 * t, c[1] * (1 - t) + 0.045 * t, c[2] * (1 - t) + 0.035 * t];
    }
  }
  return c;
}

function basis(dx, dy, dz) {
  const len = Math.hypot(dx, dy, dz) || 1;
  const ax = dx / len;
  const ay = dy / len;
  const az = dz / len;
  let px = Math.abs(ay) < 0.9 ? az : 1;
  let py = 0;
  let pz = Math.abs(ay) < 0.9 ? -ax : 0;
  const pl = Math.hypot(px, py, pz) || 1;
  px /= pl; py /= pl; pz /= pl;
  return { px, py, pz, qx: ay * pz - az * py, qy: az * px - ax * pz, qz: ax * py - ay * px };
}

function addLoft(acc, rings, segs, appearance) {
  const grid = [];
  for (let iy = 0; iy < rings.length; iy++) {
    const ring = rings[iy];
    const row = [];
    for (let ix = 0; ix <= segs; ix++) {
      const a = (ix / segs) * Math.PI * 2;
      const nx = Math.cos(a);
      const nz = Math.sin(a);
      const x = ring.x + nx * ring.rx;
      const y = ring.y;
      const z = ring.z + nz * ring.rz;
      const ny = ring.ny || 0;
      row.push(acc.vert(x, y, z, nx, ny, nz, ix / segs, iy / (rings.length - 1), surface(ring.color, x, y, z, appearance), ring.bone, ring.bone2 || ring.bone, ring.w == null ? 1 : ring.w));
    }
    grid.push(row);
  }
  for (let iy = 0; iy < rings.length - 1; iy++) {
    for (let ix = 0; ix < segs; ix++) {
      const a = grid[iy][ix];
      const b = grid[iy][ix + 1];
      const c = grid[iy + 1][ix + 1];
      const d = grid[iy + 1][ix];
      acc.tri(a, d, c);
      acc.tri(a, c, b);
    }
  }
}

function addLimb(acc, a, b, r0, r1, segs, rings, color, bone, boneEnd, appearance) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dz = b.z - a.z;
  const axes = basis(dx, dy, dz);
  const loft = [];
  for (let iy = 0; iy <= rings; iy++) {
    const t = iy / rings;
    const taper = r0 + (r1 - r0) * t;
    const muscle = 1 + Math.sin(t * Math.PI) * 0.08;
    loft.push({
      x: a.x + dx * t,
      y: a.y + dy * t,
      z: a.z + dz * t,
      rx: taper * muscle,
      rz: taper * muscle * 0.92,
      color,
      bone: t < 0.5 ? bone : boneEnd,
      bone2: t < 0.5 ? boneEnd : bone,
      w: t < 0.25 ? 1 : t > 0.75 ? 0 : 1 - (t - 0.25) / 0.5,
      axes
    });
  }
  const grid = [];
  for (let iy = 0; iy < loft.length; iy++) {
    const ring = loft[iy];
    const row = [];
    for (let ix = 0; ix <= segs; ix++) {
      const ang = (ix / segs) * Math.PI * 2;
      const nx = Math.cos(ang) * axes.px + Math.sin(ang) * axes.qx;
      const ny = Math.cos(ang) * axes.py + Math.sin(ang) * axes.qy;
      const nz = Math.cos(ang) * axes.pz + Math.sin(ang) * axes.qz;
      const x = ring.x + nx * ring.rx;
      const y = ring.y + ny * ring.rx;
      const z = ring.z + nz * ring.rz;
      row.push(acc.vert(x, y, z, nx, ny, nz, ix / segs, iy / rings, surface(color, x, y, z, appearance), ring.bone, ring.bone2, ring.w));
    }
    grid.push(row);
  }
  for (let iy = 0; iy < rings; iy++) {
    for (let ix = 0; ix < segs; ix++) {
      acc.tri(grid[iy][ix], grid[iy + 1][ix], grid[iy + 1][ix + 1]);
      acc.tri(grid[iy][ix], grid[iy + 1][ix + 1], grid[iy][ix + 1]);
    }
  }
}

function addEllipsoid(acc, cx, cy, cz, rx, ry, rz, wSeg, hSeg, color, bone, appearance) {
  const grid = [];
  for (let iy = 0; iy <= hSeg; iy++) {
    const v = iy / hSeg;
    const phi = v * Math.PI;
    const row = [];
    for (let ix = 0; ix <= wSeg; ix++) {
      const u = ix / wSeg;
      const th = u * Math.PI * 2;
      const nx = Math.sin(phi) * Math.cos(th);
      const ny = Math.cos(phi);
      const nz = Math.sin(phi) * Math.sin(th);
      const x = cx + nx * rx;
      const y = cy + ny * ry;
      const z = cz + nz * rz;
      row.push(acc.vert(x, y, z, nx, ny, nz, u, v, surface(color, x, y, z, appearance), bone));
    }
    grid.push(row);
  }
  for (let iy = 0; iy < hSeg; iy++) {
    for (let ix = 0; ix < wSeg; ix++) {
      acc.tri(grid[iy][ix], grid[iy + 1][ix], grid[iy + 1][ix + 1]);
      acc.tri(grid[iy][ix], grid[iy + 1][ix + 1], grid[iy][ix + 1]);
    }
  }
}

function addHeadMesh(acc, appearance, world, segs) {
  const hs = appearance.headScale;
  const head = world[BONE.head];
  const jaw = world[BONE.jaw];
  const cx = head.x;
  const cy = head.y + 0.05 * hs;
  const cz = head.z + 0.008;
  const rx = 0.078 * hs;
  const ry = 0.102 * hs;
  const rz = 0.086 * hs;
  const grid = [];
  for (let iy = 0; iy <= segs.headH; iy++) {
    const v = iy / segs.headH;
    const phi = v * Math.PI;
    const row = [];
    for (let ix = 0; ix <= segs.headW; ix++) {
      const u = ix / segs.headW;
      const th = u * Math.PI * 2;
      let nx = Math.sin(phi) * Math.cos(th);
      let ny = Math.cos(phi);
      let nz = Math.sin(phi) * Math.sin(th);
      let x = cx + nx * rx;
      let y = cy + ny * ry;
      let z = cz + nz * rz;
      if (segs.face && nz > 0.15) {
        const brow = Math.exp(-((ny - 0.22) ** 2) / 0.025) * nz;
        z += brow * 0.01 * hs;
        const sock = Math.exp(-(((Math.abs(nx) - 0.3) ** 2) + ((ny - 0.08) ** 2)) / 0.018);
        z -= sock * 0.012 * hs;
        const nose = Math.exp(-(nx * nx) / 0.018) * Math.exp(-((ny + 0.04) ** 2) / 0.03) * nz;
        z += nose * 0.024 * hs;
        if (ny < -0.42) y -= 0.01 * hs;
      }
      if (ny < -0.15) {
        x *= 0.98;
      }
      row.push(acc.vert(x, y, z, nx, ny, nz, u, v, surface(appearance.skin, x, y, z, appearance), BONE.head));
    }
    grid.push(row);
  }
  for (let iy = 0; iy < segs.headH; iy++) {
    for (let ix = 0; ix < segs.headW; ix++) {
      acc.tri(grid[iy][ix], grid[iy + 1][ix], grid[iy + 1][ix + 1]);
      acc.tri(grid[iy][ix], grid[iy + 1][ix + 1], grid[iy][ix + 1]);
    }
  }

  addEllipsoid(acc, jaw.x, jaw.y - 0.004, jaw.z + 0.02, 0.058 * hs, 0.034 * hs, 0.05 * hs, 12, 8, appearance.skinAlt, BONE.jaw, appearance);

  if (!segs.face) return;
  for (const side of [-1, 1]) {
    addEllipsoid(acc, cx + 0.022 * hs * side, cy + 0.018, cz + 0.068 * hs, 0.011, 0.007, 0.006, 10, 8, [0.78, 0.76, 0.7], BONE.head, appearance);
    addEllipsoid(acc, cx + 0.022 * hs * side, cy + 0.018, cz + 0.073 * hs, 0.005, 0.005, 0.004, 8, 6, [0.07, 0.06, 0.05], BONE.head, appearance);
    addEllipsoid(acc, cx + 0.022 * hs * side, cy + 0.03, cz + 0.066 * hs, 0.016, 0.004, 0.007, 8, 5, appearance.skinAlt, BONE.head, appearance);
    addEllipsoid(acc, cx + 0.074 * hs * side, cy + 0.002, cz - 0.004, 0.01, 0.02, 0.012, 8, 6, appearance.skinAlt, BONE.head, appearance);
  }
  addEllipsoid(acc, cx, cy - 0.008, cz + 0.078 * hs, 0.01, 0.014, 0.016, 10, 8, appearance.skinAlt, BONE.head, appearance);
  addEllipsoid(acc, cx, cy - 0.042, cz + 0.07 * hs, 0.02, 0.005, 0.008, 10, 6, [0.3, 0.14, 0.12], BONE.jaw, appearance);
  addEllipsoid(acc, cx, cy - 0.05, cz + 0.068 * hs, 0.018, 0.004, 0.007, 10, 6, [0.24, 0.11, 0.1], BONE.jaw, appearance);
}

function addHair(acc, appearance, world, segs) {
  const hs = appearance.headScale;
  const head = world[BONE.head];
  const cy = head.y + 0.09 * hs;
  if (appearance.hairStyle === 'hood') {
    addEllipsoid(acc, head.x, head.y + 0.07 * hs, head.z - 0.02, 0.11 * hs, 0.12 * hs, 0.11 * hs, segs.headW, segs.headH, appearance.cloth, BONE.head, appearance);
  } else if (appearance.hairStyle === 'hardhat') {
    addEllipsoid(acc, head.x, head.y + 0.128 * hs, head.z - 0.006, 0.086 * hs, 0.042 * hs, 0.09 * hs, segs.headW, Math.max(8, segs.headH - 8), [0.86, 0.78, 0.18], BONE.head, appearance);
    addEllipsoid(acc, head.x, head.y + 0.108 * hs, head.z + 0.004, 0.1 * hs, 0.01 * hs, 0.104 * hs, segs.headW, 6, [0.8, 0.72, 0.14], BONE.head, appearance);
  } else if (appearance.hairStyle === 'receding') {
    addLimb(acc, { x: head.x, y: cy, z: head.z - 0.02 }, { x: head.x, y: cy + 0.03, z: head.z - 0.02 }, 0.07 * hs, 0.05 * hs, segs.radial, 2, appearance.hair, BONE.head, BONE.head, appearance);
  } else if (appearance.hairStyle === 'thin') {
    addLimb(acc, { x: head.x, y: cy + 0.01, z: head.z - 0.015 }, { x: head.x, y: cy + 0.025, z: head.z - 0.015 }, 0.06 * hs, 0.045 * hs, segs.radial, 2, appearance.hair, BONE.head, BONE.head, appearance);
  } else {
    addLimb(acc, { x: head.x, y: cy - 0.01, z: head.z - 0.01 }, { x: head.x, y: cy + 0.035, z: head.z - 0.01 }, 0.082 * hs, 0.05 * hs, segs.radial, 3, appearance.hair, BONE.head, BONE.head, appearance);
  }
}

function addHand(acc, hand, side, appearance, lod, bone) {
  addLimb(acc, { x: hand.x, y: hand.y + 0.012, z: hand.z }, { x: hand.x, y: hand.y - 0.038, z: hand.z + 0.014 }, 0.03, 0.032, lod === 0 ? 10 : 7, 4, appearance.skinAlt, bone, bone, appearance);
  if (lod > 1) return;
  const joints = lod === 0 ? 3 : 2;
  const segs = lod === 0 ? 7 : 5;
  for (let f = 0; f < 4; f++) {
    const fx = hand.x + (f - 1.5) * 0.015;
    const len = 0.026 * joints + (f === 1 || f === 2 ? 0.008 : 0);
    addLimb(acc, { x: fx, y: hand.y - 0.038, z: hand.z + 0.022 }, { x: fx + (f - 1.5) * 0.003, y: hand.y - 0.038 - len, z: hand.z + 0.034 }, 0.008, 0.0058, segs, joints + 1, appearance.skinAlt, bone, bone, appearance);
  }
  addLimb(acc, { x: hand.x + 0.028 * side, y: hand.y - 0.008, z: hand.z + 0.012 }, { x: hand.x + 0.046 * side, y: hand.y - 0.042, z: hand.z + 0.03 }, 0.009, 0.0065, segs, joints + 1, appearance.skinAlt, bone, bone, appearance);
}

function torsoRings(appearance, world, cloth, cloth2) {
  const h = appearance.height;
  const belly = appearance.belly;
  const tw = appearance.torsoWidth;
  const td = appearance.torsoDepth;
  const hw = appearance.hipWidth;
  return [
    { x: 0, y: world[BONE.hips].y - 0.06, z: belly * 0.2, rx: hw * 0.5, rz: td * 0.62, color: cloth2, bone: BONE.hips },
    { x: 0, y: world[BONE.hips].y + 0.02, z: belly * 0.35, rx: hw * 0.52, rz: td * 0.68, color: cloth2, bone: BONE.hips },
    { x: 0, y: world[BONE.spine].y, z: belly, rx: tw * 0.46, rz: td * 0.7, color: cloth, bone: BONE.spine, bone2: BONE.hips, w: 0.65 },
    { x: 0, y: world[BONE.chest].y - 0.02, z: belly * 0.4 + appearance.hunch * 0.02, rx: tw * 0.52, rz: td * 0.64, color: cloth, bone: BONE.chest, bone2: BONE.spine, w: 0.7 },
    { x: 0, y: world[BONE.chest].y + 0.06, z: appearance.hunch * 0.03, rx: tw * 0.5, rz: td * 0.55, color: cloth, bone: BONE.chest },
    { x: 0, y: world[BONE.neck].y - 0.01, z: 0.01, rx: tw * 0.22, rz: td * 0.32, color: appearance.skinAlt, bone: BONE.neck, bone2: BONE.chest, w: 0.6 }
  ];
}

function buildAppearanceGeometry(appearance, lod) {
  const acc = new MeshAccum();
  const segs = LOD_SEGS[lod];
  const locals = createBindPose(appearance);
  const world = computeWorldBind(locals);
  const p = (i) => world[i];
  const sleeved = ['formal', 'hoodie', 'jumper', 'hi-vis'].includes(appearance.clothing);

  addLoft(acc, torsoRings(appearance, world, appearance.cloth, appearance.cloth2), segs.radial, appearance);
  if (lod < 2) {
    const outer = torsoRings(appearance, world, appearance.cloth, appearance.cloth2).map((r) => ({
      ...r,
      rx: r.rx * 1.06,
      rz: r.rz * 1.08
    }));
    addLoft(acc, outer, segs.radial, appearance);
  }

  addLimb(acc, p(BONE.neck), { x: p(BONE.head).x, y: p(BONE.head).y + 0.01, z: p(BONE.head).z }, appearance.limb * 0.7, appearance.limb * 0.74, segs.radial, segs.rings, appearance.skinAlt, BONE.neck, BONE.head, appearance);
  addHeadMesh(acc, appearance, world, segs);
  addHair(acc, appearance, world, segs);

  const armR = appearance.limb;
  addLimb(acc, p(BONE.lUpper), p(BONE.lFore), armR * 1.12, armR * 0.98, segs.radial, segs.rings, appearance.cloth, BONE.lUpper, BONE.lFore, appearance);
  addLimb(acc, p(BONE.rUpper), p(BONE.rFore), armR * 1.12, armR * 0.98, segs.radial, segs.rings, appearance.cloth, BONE.rUpper, BONE.rFore, appearance);
  addLimb(acc, p(BONE.lFore), p(BONE.lHand), armR * 0.95, armR * 0.78, segs.radial, segs.rings, sleeved ? appearance.cloth : appearance.skin, BONE.lFore, BONE.lHand, appearance);
  addLimb(acc, p(BONE.rFore), p(BONE.rHand), armR * 0.95, armR * 0.78, segs.radial, segs.rings, sleeved ? appearance.cloth : appearance.skin, BONE.rFore, BONE.rHand, appearance);
  addHand(acc, p(BONE.lHand), 1, appearance, lod, BONE.lHand);
  addHand(acc, p(BONE.rHand), -1, appearance, lod, BONE.rHand);

  const legR = appearance.limb * 1.22;
  addLimb(acc, p(BONE.lThigh), p(BONE.lShin), legR * 1.12, legR * 0.95, segs.radial, segs.rings, appearance.cloth2, BONE.lThigh, BONE.lShin, appearance);
  addLimb(acc, p(BONE.rThigh), p(BONE.rShin), legR * 1.12, legR * 0.95, segs.radial, segs.rings, appearance.cloth2, BONE.rThigh, BONE.rShin, appearance);
  addLimb(acc, p(BONE.lShin), p(BONE.lFoot), legR * 0.92, legR * 0.78, segs.radial, segs.rings, appearance.cloth2, BONE.lShin, BONE.lFoot, appearance);
  addLimb(acc, p(BONE.rShin), p(BONE.rFoot), legR * 0.92, legR * 0.78, segs.radial, segs.rings, appearance.cloth2, BONE.rShin, BONE.rFoot, appearance);
  addLimb(acc, p(BONE.lFoot), { x: p(BONE.lToe).x, y: p(BONE.lToe).y, z: p(BONE.lToe).z + 0.04 }, legR * 0.7, legR * 0.55, segs.radial, 3, appearance.accent, BONE.lFoot, BONE.lToe, appearance);
  addLimb(acc, p(BONE.rFoot), { x: p(BONE.rToe).x, y: p(BONE.rToe).y, z: p(BONE.rToe).z + 0.04 }, legR * 0.7, legR * 0.55, segs.radial, 3, appearance.accent, BONE.rFoot, BONE.rToe, appearance);

  if (appearance.clothing === 'formal' && lod < 2) {
    addLimb(acc, { x: 0, y: p(BONE.chest).y + 0.04, z: appearance.torsoDepth * 0.62 }, { x: 0, y: p(BONE.spine).y - 0.02, z: appearance.torsoDepth * 0.58 }, 0.016, 0.012, 6, 3, appearance.accent, BONE.chest, BONE.spine, appearance);
  }
  if (appearance.clothing === 'hi-vis' && lod < 2) {
    addLimb(acc, { x: 0, y: p(BONE.chest).y + 0.03, z: appearance.torsoDepth * 0.7 }, { x: 0, y: p(BONE.chest).y + 0.01, z: appearance.torsoDepth * 0.7 }, appearance.torsoWidth * 0.48, appearance.torsoWidth * 0.48, segs.radial, 1, [0.9, 0.9, 0.84], BONE.chest, BONE.chest, appearance);
  }

  return { geometry: acc.toGeometry(), triangles: acc.triangleCount(), locals, world };
}

export class ZombieModel {
  constructor() {
    this.cache = new Map();
    this.triangleReport = [];
  }

  getGeometry(appearanceIndex, appearance, lod) {
    const key = `${appearanceIndex}:${lod}`;
    if (this.cache.has(key)) return this.cache.get(key);
    const built = buildAppearanceGeometry(appearance, lod);
    this.cache.set(key, built);
    this.triangleReport.push({
      appearance: appearance.id,
      lod,
      triangles: built.triangles
    });
    return built;
  }

  report() {
    return this.triangleReport.slice();
  }
}

export { BONE_COUNT };

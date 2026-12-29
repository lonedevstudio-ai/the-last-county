import * as THREE from 'three';
import { BONE_COUNT } from '../config.js';
import { BONE, createBindPose, computeWorldBind } from './ZombieSkeleton.js';

const LOD_SEGS = [
  { radial: 8, height: 3, sphereW: 10, sphereH: 8, finger: true },
  { radial: 6, height: 2, sphereW: 8, sphereH: 6, finger: false },
  { radial: 4, height: 1, sphereW: 6, sphereH: 4, finger: false }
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
    geo.computeBoundingSphere();
    return geo;
  }

  triangleCount() {
    return this.indices.length / 3;
  }
}

function addBox(acc, cx, cy, cz, sx, sy, sz, color, bone, bone2, w) {
  const hx = sx * 0.5;
  const hy = sy * 0.5;
  const hz = sz * 0.5;
  const faces = [
    { n: [0, 0, 1], v: [[-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]] },
    { n: [0, 0, -1], v: [[hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz]] },
    { n: [0, 1, 0], v: [[-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz], [-hx, hy, -hz]] },
    { n: [0, -1, 0], v: [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz]] },
    { n: [1, 0, 0], v: [[hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz]] },
    { n: [-1, 0, 0], v: [[-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz]] }
  ];
  for (const f of faces) {
    const i0 = acc.vert(cx + f.v[0][0], cy + f.v[0][1], cz + f.v[0][2], f.n[0], f.n[1], f.n[2], 0, 0, color, bone, bone2, w);
    const i1 = acc.vert(cx + f.v[1][0], cy + f.v[1][1], cz + f.v[1][2], f.n[0], f.n[1], f.n[2], 1, 0, color, bone, bone2, w);
    const i2 = acc.vert(cx + f.v[2][0], cy + f.v[2][1], cz + f.v[2][2], f.n[0], f.n[1], f.n[2], 1, 1, color, bone, bone2, w);
    const i3 = acc.vert(cx + f.v[3][0], cy + f.v[3][1], cz + f.v[3][2], f.n[0], f.n[1], f.n[2], 0, 1, color, bone, bone2, w);
    acc.tri(i0, i1, i2);
    acc.tri(i0, i2, i3);
  }
}

function addCylinder(acc, x0, y0, z0, x1, y1, z1, r0, r1, segs, rings, color, bone, boneEnd) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dy, dz) || 1;
  const ax = dx / len;
  const ay = dy / len;
  const az = dz / len;
  let px = 0;
  let py = 0;
  let pz = 1;
  if (Math.abs(ay) < 0.9) {
    px = az;
    py = 0;
    pz = -ax;
  } else {
    px = 1;
    py = 0;
    pz = 0;
  }
  const pl = Math.hypot(px, py, pz) || 1;
  px /= pl;
  py /= pl;
  pz /= pl;
  const qx = ay * pz - az * py;
  const qy = az * px - ax * pz;
  const qz = ax * py - ay * px;

  const grid = [];
  for (let iy = 0; iy <= rings; iy++) {
    const t = iy / rings;
    const cx = x0 + dx * t;
    const cy = y0 + dy * t;
    const cz = z0 + dz * t;
    const r = r0 + (r1 - r0) * t;
    const boneA = t < 0.5 ? bone : boneEnd;
    const boneB = t < 0.5 ? boneEnd : bone;
    const w = t < 0.35 ? 1 : t > 0.65 ? 0 : 1 - (t - 0.35) / 0.3;
    const row = [];
    for (let ix = 0; ix <= segs; ix++) {
      const a = (ix / segs) * Math.PI * 2;
      const nx = Math.cos(a) * px + Math.sin(a) * qx;
      const ny = Math.cos(a) * py + Math.sin(a) * qy;
      const nz = Math.cos(a) * pz + Math.sin(a) * qz;
      row.push(acc.vert(cx + nx * r, cy + ny * r, cz + nz * r, nx, ny, nz, ix / segs, t, color, boneA, boneB, boneA === bone ? w : 1 - w));
    }
    grid.push(row);
  }
  for (let iy = 0; iy < rings; iy++) {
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

function addEllipsoid(acc, cx, cy, cz, rx, ry, rz, wSeg, hSeg, color, bone) {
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
      row.push(acc.vert(cx + nx * rx, cy + ny * ry, cz + nz * rz, nx, ny, nz, u, v, color, bone));
    }
    grid.push(row);
  }
  for (let iy = 0; iy < hSeg; iy++) {
    for (let ix = 0; ix < wSeg; ix++) {
      const a = grid[iy][ix];
      const b = grid[iy][ix + 1];
      const c = grid[iy + 1][ix + 1];
      const d = grid[iy + 1][ix];
      acc.tri(a, d, c);
      acc.tri(a, c, b);
    }
  }
}

function shade(color, k) {
  return [color[0] * k, color[1] * k, color[2] * k];
}

function buildAppearanceGeometry(appearance, lod) {
  const acc = new MeshAccum();
  const segs = LOD_SEGS[lod];
  const locals = createBindPose(appearance);
  const world = computeWorldBind(locals);
  const skin = appearance.skin;
  const skinD = appearance.skinAlt;
  const cloth = appearance.cloth;
  const cloth2 = appearance.cloth2;
  const accent = appearance.accent;
  const hair = appearance.hair;
  const limb = appearance.limb;
  const hunch = appearance.hunch;

  const p = (i) => world[i];

  addEllipsoid(acc, p(BONE.hips).x, p(BONE.hips).y, p(BONE.hips).z + appearance.belly * 0.3, appearance.hipWidth * 0.55, appearance.height * 0.07, appearance.torsoDepth * 0.7, segs.sphereW, segs.sphereH, cloth2, BONE.hips);
  addEllipsoid(acc, p(BONE.spine).x, p(BONE.spine).y, p(BONE.spine).z + appearance.belly, appearance.torsoWidth * 0.52, appearance.height * 0.08, appearance.torsoDepth * 0.62, segs.sphereW, segs.sphereH, cloth, BONE.spine);
  addEllipsoid(acc, p(BONE.chest).x, p(BONE.chest).y + hunch * 0.02, p(BONE.chest).z + hunch * 0.04, appearance.torsoWidth * 0.55, appearance.height * 0.09, appearance.torsoDepth * 0.58, segs.sphereW, segs.sphereH, cloth, BONE.chest);

  addCylinder(acc, p(BONE.neck).x, p(BONE.neck).y - 0.02, p(BONE.neck).z, p(BONE.head).x, p(BONE.head).y, p(BONE.head).z, limb * 0.7, limb * 0.75, segs.radial, segs.height, skinD, BONE.neck, BONE.head);

  const hs = appearance.headScale;
  addEllipsoid(acc, p(BONE.head).x, p(BONE.head).y + 0.04 * hs, p(BONE.head).z + 0.01, 0.09 * hs, 0.11 * hs, 0.095 * hs, segs.sphereW, segs.sphereH, skin, BONE.head);
  addEllipsoid(acc, p(BONE.jaw).x, p(BONE.jaw).y, p(BONE.jaw).z + 0.02, 0.07 * hs, 0.04 * hs, 0.06 * hs, Math.max(6, segs.sphereW - 2), Math.max(4, segs.sphereH - 2), skinD, BONE.jaw);

  if (lod === 0) {
    addEllipsoid(acc, p(BONE.head).x - 0.035 * hs, p(BONE.head).y + 0.05 * hs, p(BONE.head).z + 0.08 * hs, 0.016, 0.012, 0.01, 6, 4, [0.12, 0.1, 0.09], BONE.head);
    addEllipsoid(acc, p(BONE.head).x + 0.035 * hs, p(BONE.head).y + 0.05 * hs, p(BONE.head).z + 0.08 * hs, 0.016, 0.012, 0.01, 6, 4, [0.12, 0.1, 0.09], BONE.head);
    addBox(acc, p(BONE.head).x, p(BONE.head).y + 0.03 * hs, p(BONE.head).z + 0.1 * hs, 0.02, 0.03, 0.03, skinD, BONE.head, BONE.head, 1);
    addBox(acc, p(BONE.jaw).x, p(BONE.jaw).y + 0.01, p(BONE.jaw).z + 0.05, 0.05, 0.012, 0.02, shade(skinD, 0.7), BONE.jaw, BONE.jaw, 1);
    addEllipsoid(acc, p(BONE.head).x - 0.09 * hs, p(BONE.head).y + 0.04 * hs, p(BONE.head).z, 0.018, 0.03, 0.02, 6, 4, skinD, BONE.head);
    addEllipsoid(acc, p(BONE.head).x + 0.09 * hs, p(BONE.head).y + 0.04 * hs, p(BONE.head).z, 0.018, 0.03, 0.02, 6, 4, skinD, BONE.head);
  }

  if (appearance.hairStyle === 'hood') {
    addEllipsoid(acc, p(BONE.head).x, p(BONE.head).y + 0.05 * hs, p(BONE.head).z - 0.01, 0.12 * hs, 0.13 * hs, 0.12 * hs, segs.sphereW, segs.sphereH, cloth, BONE.head);
    addBox(acc, p(BONE.chest).x, p(BONE.chest).y + 0.02, p(BONE.chest).z - 0.02, appearance.torsoWidth * 1.05, appearance.height * 0.2, appearance.torsoDepth * 1.15, cloth, BONE.chest, BONE.spine, 0.7);
  } else if (appearance.hairStyle === 'beanie') {
    addEllipsoid(acc, p(BONE.head).x, p(BONE.head).y + 0.09 * hs, p(BONE.head).z, 0.095 * hs, 0.06 * hs, 0.095 * hs, segs.sphereW, segs.sphereH, accent, BONE.head);
  } else if (appearance.hairStyle === 'receding') {
    addEllipsoid(acc, p(BONE.head).x, p(BONE.head).y + 0.1 * hs, p(BONE.head).z - 0.02, 0.08 * hs, 0.04 * hs, 0.08 * hs, segs.sphereW, Math.max(4, segs.sphereH - 2), hair, BONE.head);
  } else if (appearance.hairStyle === 'thin') {
    addEllipsoid(acc, p(BONE.head).x, p(BONE.head).y + 0.11 * hs, p(BONE.head).z - 0.01, 0.07 * hs, 0.025 * hs, 0.07 * hs, segs.sphereW, 4, hair, BONE.head);
  } else {
    addEllipsoid(acc, p(BONE.head).x, p(BONE.head).y + 0.1 * hs, p(BONE.head).z - 0.01, 0.092 * hs, 0.05 * hs, 0.09 * hs, segs.sphereW, Math.max(4, segs.sphereH - 2), hair, BONE.head);
  }

  const armR = limb;
  addCylinder(acc, p(BONE.lUpper).x, p(BONE.lUpper).y, p(BONE.lUpper).z, p(BONE.lFore).x, p(BONE.lFore).y, p(BONE.lFore).z, armR * 1.15, armR, segs.radial, segs.height, cloth, BONE.lUpper, BONE.lFore);
  addCylinder(acc, p(BONE.lFore).x, p(BONE.lFore).y, p(BONE.lFore).z, p(BONE.lHand).x, p(BONE.lHand).y, p(BONE.lHand).z, armR, armR * 0.85, segs.radial, segs.height, appearance.clothing === 'formal' || appearance.clothing === 'hoodie' ? cloth : skin, BONE.lFore, BONE.lHand);
  addCylinder(acc, p(BONE.rUpper).x, p(BONE.rUpper).y, p(BONE.rUpper).z, p(BONE.rFore).x, p(BONE.rFore).y, p(BONE.rFore).z, armR * 1.15, armR, segs.radial, segs.height, cloth, BONE.rUpper, BONE.rFore);
  addCylinder(acc, p(BONE.rFore).x, p(BONE.rFore).y, p(BONE.rFore).z, p(BONE.rHand).x, p(BONE.rHand).y, p(BONE.rHand).z, armR, armR * 0.85, segs.radial, segs.height, appearance.clothing === 'formal' || appearance.clothing === 'hoodie' ? cloth : skin, BONE.rFore, BONE.rHand);

  addEllipsoid(acc, p(BONE.lHand).x, p(BONE.lHand).y - 0.03, p(BONE.lHand).z + 0.01, armR * 0.95, 0.045, armR * 0.7, segs.radial, Math.max(4, segs.height + 2), skinD, BONE.lHand);
  addEllipsoid(acc, p(BONE.rHand).x, p(BONE.rHand).y - 0.03, p(BONE.rHand).z + 0.01, armR * 0.95, 0.045, armR * 0.7, segs.radial, Math.max(4, segs.height + 2), skinD, BONE.rHand);

  if (segs.finger) {
    for (const side of [-1, 1]) {
      const bone = side < 0 ? BONE.rHand : BONE.lHand;
      const hx = p(bone).x;
      const hy = p(bone).y - 0.05;
      const hz = p(bone).z + 0.02;
      for (let f = 0; f < 4; f++) {
        const fx = hx + (f - 1.5) * 0.016 * side;
        addCylinder(acc, fx, hy, hz, fx, hy - 0.055, hz + 0.01, 0.008, 0.006, 4, 1, skin, bone, bone);
      }
      addCylinder(acc, hx + 0.03 * side, hy + 0.01, hz, hx + 0.045 * side, hy - 0.02, hz + 0.02, 0.009, 0.007, 4, 1, skin, bone, bone);
    }
  }

  const legR = limb * 1.25;
  addCylinder(acc, p(BONE.lThigh).x, p(BONE.lThigh).y, p(BONE.lThigh).z, p(BONE.lShin).x, p(BONE.lShin).y, p(BONE.lShin).z, legR * 1.15, legR, segs.radial, segs.height, cloth2, BONE.lThigh, BONE.lShin);
  addCylinder(acc, p(BONE.lShin).x, p(BONE.lShin).y, p(BONE.lShin).z, p(BONE.lFoot).x, p(BONE.lFoot).y, p(BONE.lFoot).z, legR, legR * 0.85, segs.radial, segs.height, cloth2, BONE.lShin, BONE.lFoot);
  addCylinder(acc, p(BONE.rThigh).x, p(BONE.rThigh).y, p(BONE.rThigh).z, p(BONE.rShin).x, p(BONE.rShin).y, p(BONE.rShin).z, legR * 1.15, legR, segs.radial, segs.height, cloth2, BONE.rThigh, BONE.rShin);
  addCylinder(acc, p(BONE.rShin).x, p(BONE.rShin).y, p(BONE.rShin).z, p(BONE.rFoot).x, p(BONE.rFoot).y, p(BONE.rFoot).z, legR, legR * 0.85, segs.radial, segs.height, cloth2, BONE.rShin, BONE.rFoot);

  addBox(acc, p(BONE.lFoot).x, p(BONE.lFoot).y - 0.02, p(BONE.lFoot).z + 0.05, legR * 1.6, 0.05, 0.16, accent, BONE.lFoot, BONE.lToe, 0.7);
  addBox(acc, p(BONE.rFoot).x, p(BONE.rFoot).y - 0.02, p(BONE.rFoot).z + 0.05, legR * 1.6, 0.05, 0.16, accent, BONE.rFoot, BONE.rToe, 0.7);

  if (appearance.clothing === 'torn-shirt' && lod < 2) {
    addBox(acc, p(BONE.spine).x + 0.08, p(BONE.spine).y, p(BONE.spine).z + appearance.torsoDepth * 0.55, 0.08, 0.1, 0.02, skinD, BONE.spine, BONE.spine, 1);
    addBox(acc, p(BONE.chest).x - 0.06, p(BONE.chest).y - 0.04, p(BONE.chest).z + appearance.torsoDepth * 0.5, 0.07, 0.08, 0.02, shade(cloth, 0.7), BONE.chest, BONE.chest, 1);
  }
  if (appearance.clothing === 'hi-vis') {
    addBox(acc, p(BONE.chest).x, p(BONE.chest).y, p(BONE.chest).z, appearance.torsoWidth * 1.12, appearance.height * 0.2, appearance.torsoDepth * 1.2, cloth, BONE.chest, BONE.spine, 0.65);
    if (lod === 0) {
      addBox(acc, p(BONE.chest).x, p(BONE.chest).y + 0.02, p(BONE.chest).z + appearance.torsoDepth * 0.62, appearance.torsoWidth * 0.9, 0.03, 0.02, [0.85, 0.85, 0.8], BONE.chest, BONE.chest, 1);
      addBox(acc, p(BONE.hips).x, p(BONE.hips).y + 0.02, p(BONE.hips).z, appearance.hipWidth * 1.15, 0.05, appearance.torsoDepth * 1.05, accent, BONE.hips, BONE.hips, 1);
    }
  }
  if (appearance.clothing === 'formal') {
    addBox(acc, p(BONE.chest).x, p(BONE.chest).y - 0.02, p(BONE.chest).z + appearance.torsoDepth * 0.55, 0.04, 0.16, 0.015, accent, BONE.chest, BONE.spine, 0.6);
    addBox(acc, p(BONE.neck).x, p(BONE.neck).y, p(BONE.neck).z + 0.03, 0.1, 0.04, 0.04, cloth, BONE.neck, BONE.chest, 0.5);
  }
  if (appearance.clothing === 'jumper' && lod < 2) {
    addEllipsoid(acc, p(BONE.spine).x, p(BONE.spine).y - 0.02, p(BONE.spine).z + appearance.belly, appearance.torsoWidth * 0.58, appearance.height * 0.09, appearance.torsoDepth * 0.7, segs.sphereW, segs.sphereH, shade(cloth, 0.9), BONE.spine);
  }
  if (appearance.clothing === 'ragged' && lod < 2) {
    addBox(acc, p(BONE.chest).x + 0.05, p(BONE.chest).y - 0.05, p(BONE.chest).z + 0.08, 0.06, 0.12, 0.02, skinD, BONE.chest, BONE.chest, 1);
    addBox(acc, p(BONE.lUpper).x, p(BONE.lUpper).y - 0.08, p(BONE.lUpper).z, armR * 2.1, 0.08, armR * 2.1, shade(cloth, 0.8), BONE.lUpper, BONE.lUpper, 1);
  }

  if (lod === 0) {
    addCylinder(acc, p(BONE.lClav).x, p(BONE.lClav).y, p(BONE.lClav).z, p(BONE.lUpper).x, p(BONE.lUpper).y, p(BONE.lUpper).z, armR * 1.2, armR * 1.15, segs.radial, 1, cloth, BONE.lClav, BONE.lUpper);
    addCylinder(acc, p(BONE.rClav).x, p(BONE.rClav).y, p(BONE.rClav).z, p(BONE.rUpper).x, p(BONE.rUpper).y, p(BONE.rUpper).z, armR * 1.2, armR * 1.15, segs.radial, 1, cloth, BONE.rClav, BONE.rUpper);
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

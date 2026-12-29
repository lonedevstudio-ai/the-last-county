import * as THREE from 'three';
import { Door } from './Door.js';
import { terrainHeight } from './Noise.js';

const MATS = {
  brick: new THREE.MeshLambertMaterial({ color: 0x7a4336 }),
  render: new THREE.MeshLambertMaterial({ color: 0xb3ab9c }),
  roof: new THREE.MeshLambertMaterial({ color: 0x3f3a34 }),
  slate: new THREE.MeshLambertMaterial({ color: 0x3a4046 }),
  wood: new THREE.MeshLambertMaterial({ color: 0x5a4634 }),
  floor: new THREE.MeshLambertMaterial({ color: 0x6a5a48 }),
  glass: new THREE.MeshLambertMaterial({ color: 0x4d5c5a }),
  interior: new THREE.MeshLambertMaterial({ color: 0x8a8174 })
};

function wall(parent, x, y, z, w, h, d, mat) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

/** Enterable British house/shop/pub with a hinged front door and interior shell. */
export function createBuilding(spec, containers) {
  const root = new THREE.Group();
  const y0 = terrainHeight(spec.x, spec.z);
  root.position.set(spec.x, y0, spec.z);
  root.rotation.y = spec.rot || 0;

  const w = spec.w;
  const d = spec.d;
  const storeys = spec.storeys || 2;
  const h = storeys * 2.55;
  const wallMat = spec.type === 'terrace' || spec.type === 'pub' ? MATS.brick : MATS.render;
  const thick = 0.18;
  const doorW = 0.95;
  const doorH = 2.08;

  wall(root, 0, 0.06, 0, w - 0.1, 0.12, d - 0.1, MATS.floor);
  wall(root, 0, h * 0.5, -d * 0.5, w, h, thick, wallMat);
  wall(root, -w * 0.5, h * 0.5, 0, thick, h, d, wallMat);
  wall(root, w * 0.5, h * 0.5, 0, thick, h, d, wallMat);

  const side = (w - doorW) * 0.5;
  wall(root, -(doorW * 0.5 + side * 0.5), h * 0.5, d * 0.5, side, h, thick, wallMat);
  wall(root, doorW * 0.5 + side * 0.5, h * 0.5, d * 0.5, side, h, thick, wallMat);
  wall(root, 0, doorH + (h - doorH) * 0.5, d * 0.5, doorW, h - doorH, thick, wallMat);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.72, 1.5, 4), spec.type === 'shop' ? MATS.slate : MATS.roof);
  roof.position.set(0, h + 0.7, 0);
  roof.rotation.y = Math.PI / 4;
  root.add(roof);

  const windows = [];
  for (const sx of [-w * 0.28, w * 0.28]) {
    const glass = wall(root, sx, 1.55, d * 0.5 + 0.02, 0.7, 0.9, 0.04, MATS.glass);
    windows.push({ mesh: glass, boarded: false, houseId: spec.id });
    if (storeys > 1) {
      const upper = wall(root, sx, 3.7, d * 0.5 + 0.02, 0.7, 0.9, 0.04, MATS.glass);
      windows.push({ mesh: upper, boarded: false, houseId: spec.id });
    }
  }

  if (storeys > 1) {
    wall(root, 0, 2.55, 0, w - 0.4, 0.1, d - 0.4, MATS.floor);
  }

  wall(root, 0, 1.2, -d * 0.15, 0.08, 2.4, d * 0.55, MATS.interior);

  const door = new Door(root, -doorW * 0.5, 0.12, d * 0.5 + 0.02, 0, doorW, doorH);

  const kind = spec.loot || (spec.type === 'shop' ? 'shop' : spec.type === 'pub' ? 'pub' : 'residential');
  containers.add(root, { id: `${spec.id}-cupboard`, kind, x: -w * 0.28, y: 0.7, z: -d * 0.28, w: 0.7, h: 1.1, d: 0.38 });
  containers.add(root, { id: `${spec.id}-drawer`, kind, x: w * 0.26, y: 0.42, z: -d * 0.22, w: 0.55, h: 0.55, d: 0.4, color: 0x4a3a2c });

  const colliders = [
    { x: spec.x, z: spec.z, w, d, rot: spec.rot || 0, door }
  ];

  return { root, door, colliders, spec, y0, windows };
}

export function createProp(type, x, z) {
  const y = terrainHeight(x, z);
  const g = new THREE.Group();
  g.position.set(x, y, z);
  if (type === 'phonebox') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.3, 0.9), new THREE.MeshLambertMaterial({ color: 0x8d1d1d }));
    body.position.y = 1.15;
    g.add(body);
  } else if (type === 'postbox') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.25, 10), new THREE.MeshLambertMaterial({ color: 0x9a1c1c }));
    body.position.y = 0.62;
    g.add(body);
  } else if (type === 'busstop') {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6), new THREE.MeshLambertMaterial({ color: 0x444444 }));
    pole.position.y = 1.2;
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.35, 0.04), new THREE.MeshLambertMaterial({ color: 0xd8d2c4 }));
    sign.position.set(0, 2.15, 0);
    g.add(pole, sign);
  } else if (type === 'sign') {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.1, 6), new THREE.MeshLambertMaterial({ color: 0x555555 }));
    pole.position.y = 1.05;
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.35, 0.05), new THREE.MeshLambertMaterial({ color: 0x1f4d32 }));
    board.position.y = 1.9;
    g.add(pole, board);
  } else if (type === 'bench') {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.4), MATS.wood);
    seat.position.y = 0.42;
    g.add(seat);
  } else if (type === 'car') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.55, 3.6), new THREE.MeshLambertMaterial({ color: 0x3a4038 }));
    body.position.y = 0.5;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.5, 1.6), new THREE.MeshLambertMaterial({ color: 0x2c3330 }));
    cabin.position.set(0, 0.95, -0.2);
    g.add(body, cabin);
  } else if (type === 'hedge') {
    const bush = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.1, 0.55), new THREE.MeshLambertMaterial({ color: 0x3a4a30 }));
    bush.position.y = 0.55;
    g.add(bush);
  } else if (type === 'fence') {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.9, 0.08), MATS.wood);
    rail.position.y = 0.5;
    g.add(rail);
  } else if (type === 'gate') {
    const gate = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.15, 0.08), MATS.wood);
    gate.position.y = 0.58;
    g.add(gate);
  } else if (type === 'story') {
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.28, 0.3), new THREE.MeshLambertMaterial({ color: 0x5a5344 }));
    bag.position.y = 0.16;
    g.add(bag);
  }
  return g;
}

export function resolveBuildingCollision(x, z, buildings, radius = 0.32) {
  let nx = x;
  let nz = z;
  for (const b of buildings) {
    const dx = nx - b.x;
    const dz = nz - b.z;
    const c = Math.cos(-b.rot);
    const s = Math.sin(-b.rot);
    let lx = dx * c - dz * s;
    let lz = dx * s + dz * c;
    const hw = b.w * 0.5 + radius;
    const hd = b.d * 0.5 + radius;
    if (Math.abs(lx) > hw || Math.abs(lz) > hd) continue;
    const inside = Math.abs(lx) < b.w * 0.5 - 0.28 && Math.abs(lz) < b.d * 0.5 - 0.28;
    const doorOpen = b.door && b.door.open;
    const inDoor = Math.abs(lx) < 0.55 && lz > b.d * 0.5 - 0.7;
    if (inside || (doorOpen && inDoor)) continue;
    const penX = hw - Math.abs(lx);
    const penZ = hd - Math.abs(lz);
    if (penX < penZ) lx += Math.sign(lx || 1) * penX;
    else lz += Math.sign(lz || 1) * penZ;
    const wc = Math.cos(b.rot);
    const ws = Math.sin(b.rot);
    nx = b.x + lx * wc - lz * ws;
    nz = b.z + lx * ws + lz * wc;
  }
  return { x: nx, z: nz };
}

import * as THREE from 'three';
import { WORLD } from '../config.js';
import { terrainHeight } from './Noise.js';
import { chunkKey, worldToChunk } from './VillageLayout.js';
import { countyBuildings, countyProps, countyTrees, roadPieces } from './CountyLayout.js';
import { createBuilding, createProp } from './BuildingFactory.js';
import { texturedMaterial } from './TextureAtlas.js';

/** 100 m chunk streaming around the player. Distant chunks unload. */
export class ChunkManager {
  constructor(scene, containers) {
    this.scene = scene;
    this.containers = containers;
    this.chunkSize = WORLD.chunkSize;
    this.active = new Map();
    this.queue = [];
    this.buildings = [];
    this.doors = [];
    this.windows = [];
    this.enabled = true;
    this.root = new THREE.Group();
    scene.add(this.root);
    this.village = countyBuildings();
    this.props = countyProps();
    this.trees = countyTrees();
    this.roads = roadPieces();
    this.vegetation = 1;
    this.furniture = [];
  }

  setEnabled(on) {
    this.enabled = on;
    this.root.visible = on;
    if (!on) this.clear();
  }

  clear() {
    for (const chunk of this.active.values()) this.unload(chunk);
    this.active.clear();
    this.queue.length = 0;
    this.buildings = [];
    this.doors = [];
    this.windows = [];
    this.furniture = [];
  }

  pruneFurniture() {
    this.furniture = this.furniture.filter((mesh) => mesh.parent);
  }

  update(playerX, playerZ) {
    if (!this.enabled) return;
    const [pcx, pcz] = worldToChunk(playerX, playerZ);
    const needed = new Set();
    for (let z = pcz - WORLD.loadRadius; z <= pcz + WORLD.loadRadius; z++) {
      for (let x = pcx - WORLD.loadRadius; x <= pcx + WORLD.loadRadius; x++) {
        const key = chunkKey(x, z);
        needed.add(key);
        if (!this.active.has(key) && !this.queue.includes(key)) this.queue.push(key);
      }
    }
    this.queue = this.queue.filter((key) => needed.has(key));
    let loaded = 0;
    while (this.queue.length && loaded < 3) {
      const key = this.queue.shift();
      if (!this.active.has(key)) {
        this.load(key);
        loaded += 1;
      }
    }
    for (const [key, chunk] of this.active) {
      const dx = Math.abs(chunk.cx - pcx);
      const dz = Math.abs(chunk.cz - pcz);
      if (dx > WORLD.unloadRadius || dz > WORLD.unloadRadius) {
        this.unload(chunk);
        this.active.delete(key);
      }
    }
  }

  load(key) {
    const [cx, cz] = key.split(',').map(Number);
    const group = new THREE.Group();
    const size = this.chunkSize;
    const geo = new THREE.PlaneGeometry(size, size, 8, 8);
    const pos = geo.attributes.position;
    const ox = cx * size + size * 0.5;
    const oz = cz * size + size * 0.5;
    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const ly = pos.getY(i);
      pos.setZ(i, terrainHeight(ox + lx, oz - ly));
    }
    geo.computeVertexNormals();
    const ground = new THREE.Mesh(geo, texturedMaterial('grass', 8, 8));
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(ox, 0, oz);
    group.add(ground);

    for (const piece of this.roads) {
      const mx = (piece.ax + piece.bx) * 0.5;
      const mz = (piece.az + piece.bz) * 0.5;
      const [rx, rz] = worldToChunk(mx, mz);
      if (rx !== cx || rz !== cz) continue;
      group.add(makeRoad(piece));
    }

    const chunkDoors = [];
    const chunkWindows = [];
    for (const spec of this.village) {
      const [bx, bz] = worldToChunk(spec.x, spec.z);
      if (bx !== cx || bz !== cz) continue;
      const built = createBuilding(spec, this.containers);
      group.add(built.root);
      this.buildings.push(...built.colliders);
      this.doors.push(built.door);
      this.windows.push(...(built.windows || []));
      chunkDoors.push(built.door);
      chunkWindows.push(...(built.windows || []));
      if (built.root.userData.furniture) this.furniture.push(built.root.userData.furniture);
    }
    for (const prop of this.props) {
      const [px, pz] = worldToChunk(prop.x, prop.z);
      if (px !== cx || pz !== cz) continue;
      group.add(createProp(prop.type, prop.x, prop.z));
    }
    const veg = this.vegetation ?? 1;
    for (const tree of this.trees) {
      const [tx, tz] = worldToChunk(tree.x, tree.z);
      if (tx !== cx || tz !== cz) continue;
      if (veg < 0.4 && (tree.x + tree.z) % 2 > 0.5) continue;
      group.add(makeTree(tree.x, tree.z, tree.s));
    }
    if ((cx + cz) % 2 === 0) {
      group.add(makeMarking(ox, oz));
    }

    this.root.add(group);
    this.active.set(key, { key, cx, cz, group, doors: chunkDoors, windows: chunkWindows });
  }

  unload(chunk) {
    this.root.remove(chunk.group);
    chunk.group.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
    });
    this.buildings = this.buildings.filter((b) => {
      const [cx, cz] = worldToChunk(b.x, b.z);
      return this.active.has(chunkKey(cx, cz)) && chunkKey(cx, cz) !== chunk.key;
    });
    const goneDoors = new Set(chunk.doors || []);
    const goneWindows = new Set(chunk.windows || []);
    this.doors = this.doors.filter((door) => !goneDoors.has(door));
    this.windows = this.windows.filter((win) => !goneWindows.has(win));
    this.pruneFurniture();
    this.containers.containers = this.containers.containers.filter((record) => {
      let node = record.mesh;
      while (node) {
        if (node === chunk.group) return false;
        node = node.parent;
      }
      return true;
    });
  }

  stats() {
    return { loaded: this.active.size, queued: this.queue.length, doors: this.doors.length, buildings: this.village.length };
  }
}

function makeTree(x, z, scale) {
  const g = new THREE.Group();
  const y = terrainHeight(x, z);
  g.position.set(x, y, z);
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12 * scale, 0.16 * scale, 1.6 * scale, 6),
    new THREE.MeshLambertMaterial({ color: 0x4a3a2c })
  );
  trunk.position.y = 0.8 * scale;
  const crown = new THREE.Mesh(
    new THREE.ConeGeometry(1.1 * scale, 2.4 * scale, 7),
    new THREE.MeshLambertMaterial({ color: 0x2f3d2a })
  );
  crown.position.y = 2.3 * scale;
  g.add(trunk, crown);
  return g;
}

function makeRoad(piece) {
  const dx = piece.bx - piece.ax;
  const dz = piece.bz - piece.az;
  const len = Math.hypot(dx, dz) + 0.4;
  const mx = (piece.ax + piece.bx) * 0.5;
  const mz = (piece.az + piece.bz) * 0.5;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(piece.width, len),
    texturedMaterial('tarmac', 1, Math.max(1, len / 6))
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.rotateY(Math.atan2(dx, dz));
  mesh.position.set(mx, terrainHeight(mx, mz) + 0.045, mz);
  mesh.userData.road = piece.road;
  return mesh;
}

function makeMarking(x, z) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.12, 8),
    new THREE.MeshLambertMaterial({ color: 0xc8c2a8 })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, 0.05, z);
  return mesh;
}

import * as THREE from 'three';
import { WORLD } from '../config.js';
import { terrainHeight } from './Noise.js';
import { chunkKey, worldToChunk, villageBuildings, villageProps } from './VillageLayout.js';
import { createBuilding, createProp } from './BuildingFactory.js';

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
    this.enabled = false;
    this.root = new THREE.Group();
    scene.add(this.root);
    this.village = villageBuildings();
    this.props = villageProps();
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
    if (this.queue.length) {
      const key = this.queue.shift();
      if (!this.active.has(key)) this.load(key);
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
    const ground = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: 0x4d5644 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(ox, 0, oz);
    group.add(ground);

    if (cx === 0 && cz === 0 || cx === 0 && cz === -1) {
      const road = new THREE.Mesh(
        new THREE.PlaneGeometry(6.2, size),
        new THREE.MeshLambertMaterial({ color: 0x3a3c38 })
      );
      road.rotation.x = -Math.PI / 2;
      road.position.set(0, 0.04, oz);
      group.add(road);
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
    }
    for (const prop of this.props) {
      const [px, pz] = worldToChunk(prop.x, prop.z);
      if (px !== cx || pz !== cz) continue;
      group.add(createProp(prop.type, prop.x, prop.z));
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
  }

  stats() {
    return { loaded: this.active.size, queued: this.queue.length, doors: this.doors.length };
  }
}

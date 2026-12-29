import * as THREE from 'three';

const DEFS = {
  crate: { mass: 4.2, volume: 3, color: 0x6b5436, size: [0.32, 0.32, 0.32], radius: 0.22 },
  brick: { mass: 2.4, volume: 1, color: 0x7a3b2c, size: [0.22, 0.1, 0.1], radius: 0.14 },
  can: { mass: 0.4, volume: 1, color: 0x6a7068, size: [0.1, 0.14, 0.1], radius: 0.1, food: 0.16 },
  plank: { mass: 1.6, volume: 2, color: 0x8a7350, size: [0.7, 0.04, 0.12], radius: 0.28 },
  timber: { mass: 3.4, volume: 3, color: 0x6a5438, size: [0.9, 0.1, 0.1], radius: 0.32 },
  bottle: { mass: 0.6, volume: 1, color: 0x3d5a48, size: [0.08, 0.22, 0.08], radius: 0.1, drink: 0.22 },
  water: { mass: 0.7, volume: 1, color: 0x4a6a78, size: [0.08, 0.2, 0.08], radius: 0.1, drink: 0.3 },
  ration: { mass: 0.5, volume: 1, color: 0x6d5a38, size: [0.12, 0.06, 0.16], radius: 0.1, food: 0.22 },
  meal: { mass: 0.45, volume: 1, color: 0x7a5a32, size: [0.14, 0.05, 0.14], radius: 0.1, food: 0.34 },
  greens: { mass: 0.25, volume: 1, color: 0x5a7a32, size: [0.12, 0.08, 0.12], radius: 0.1, food: 0.14 },
  bat: { mass: 1.1, volume: 2, color: 0x6b4a2a, size: [0.08, 0.08, 0.78], radius: 0.3 },
  hammer: { mass: 0.9, volume: 1, color: 0x55585c, size: [0.08, 0.08, 0.36], radius: 0.2 },
  pipe: { mass: 1.4, volume: 2, color: 0x6a7068, size: [0.05, 0.05, 0.7], radius: 0.28 },
  crowbar: { mass: 1.3, volume: 2, color: 0x6a3030, size: [0.04, 0.04, 0.62], radius: 0.26 },
  shovel: { mass: 1.8, volume: 2, color: 0x5a5348, size: [0.08, 0.04, 0.9], radius: 0.32 },
  axe: { mass: 1.6, volume: 2, color: 0x4a4038, size: [0.1, 0.04, 0.7], radius: 0.28 },
  pan: { mass: 1.0, volume: 1, color: 0x3a3a3a, size: [0.28, 0.06, 0.28], radius: 0.18 },
  pistol: { mass: 0.8, volume: 1, color: 0x2c2e2c, size: [0.05, 0.12, 0.22], radius: 0.14 },
  rifle: { mass: 3.1, volume: 3, color: 0x2a2c28, size: [0.06, 0.12, 0.92], radius: 0.34 },
  knife: { mass: 0.28, volume: 1, color: 0x8a8e92, size: [0.03, 0.02, 0.28], radius: 0.12 },
  magazine: { mass: 0.18, volume: 1, color: 0x3a3c38, size: [0.04, 0.1, 0.06], radius: 0.08, ammo: 6 },
  ammo: { mass: 0.22, volume: 1, color: 0x5a4a28, size: [0.1, 0.05, 0.08], radius: 0.09, ammo: 6 },
  saw: { mass: 0.7, volume: 1, color: 0x8a8a82, size: [0.04, 0.08, 0.5], radius: 0.22 },
  screwdriver: { mass: 0.3, volume: 1, color: 0x884422, size: [0.03, 0.03, 0.24], radius: 0.12 },
  drill: { mass: 1.2, volume: 1, color: 0x335544, size: [0.08, 0.16, 0.22], radius: 0.16 },
  gloves: { mass: 0.2, volume: 1, color: 0x3a332c, size: [0.12, 0.06, 0.16], radius: 0.12 },
  sleeves: { mass: 0.3, volume: 1, color: 0x3a4038, size: [0.14, 0.08, 0.28], radius: 0.14 },
  guards: { mass: 0.5, volume: 1, color: 0x4a463c, size: [0.12, 0.08, 0.22], radius: 0.14 },
  jacket: { mass: 1.1, volume: 2, color: 0x3a342c, size: [0.4, 0.12, 0.5], radius: 0.24 },
  belt: { mass: 0.4, volume: 1, color: 0x2c2820, size: [0.3, 0.06, 0.12], radius: 0.16 },
  seeds: { mass: 0.1, volume: 1, color: 0x6a7a3a, size: [0.08, 0.04, 0.1], radius: 0.08 },
  nails: { mass: 0.35, volume: 1, color: 0x8a8680, size: [0.08, 0.05, 0.08], radius: 0.08 },
  screws: { mass: 0.3, volume: 1, color: 0x6a6e72, size: [0.07, 0.04, 0.07], radius: 0.08 },
  cloth: { mass: 0.15, volume: 1, color: 0xc4b8a0, size: [0.16, 0.03, 0.12], radius: 0.1 },
  antiseptic: { mass: 0.2, volume: 1, color: 0x6a8a78, size: [0.06, 0.12, 0.06], radius: 0.08 },
  bandage: { mass: 0.12, volume: 1, color: 0xd8d0c0, size: [0.1, 0.04, 0.1], radius: 0.08 },
  fuel: { mass: 1.4, volume: 2, color: 0x6a3a22, size: [0.16, 0.22, 0.12], radius: 0.14 },
  torch: { mass: 0.35, volume: 1, color: 0x3a3428, size: [0.05, 0.05, 0.22], radius: 0.12 },
  splint: { mass: 0.4, volume: 1, color: 0x8a7350, size: [0.08, 0.04, 0.28], radius: 0.14 },
  antiviral: { mass: 0.15, volume: 1, color: 0x6a8aaa, size: [0.05, 0.1, 0.05], radius: 0.08 },
  chair: { mass: 3.2, volume: 3, color: 0x5a4634, size: [0.4, 0.7, 0.4], radius: 0.28 },
  cabinet: { mass: 4.8, volume: 4, color: 0x4a3a2c, size: [0.7, 0.9, 0.4], radius: 0.32 }
};

const CYLINDER = new Set(['can', 'bottle', 'water', 'pipe', 'bat', 'hammer', 'antiseptic', 'torch']);

export class ItemManager {
  constructor() {
    this.items = new Map();
    this.nextId = 1;
  }

  create(type, position) {
    const def = DEFS[type];
    if (!def) throw new Error(`Unknown item ${type}`);
    const geo = CYLINDER.has(type)
      ? new THREE.CylinderGeometry(def.size[0] * 0.5, def.size[0] * 0.45, def.size[2], 8)
      : new THREE.BoxGeometry(def.size[0], def.size[1], def.size[2]);
    const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: def.color }));
    mesh.position.set(position.x, position.y, position.z);
    const item = {
      id: `item-${this.nextId++}`,
      type,
      mass: def.mass,
      volume: def.volume,
      radius: def.radius,
      mesh,
      stored: false,
      slot: null,
      durability: 1,
      food: def.food || 0,
      drink: def.drink || 0,
      ammo: def.ammo || 0,
      spoiled: false,
      age: 0
    };
    mesh.userData.item = item;
    this.items.set(item.id, item);
    return item;
  }

  serialize() {
    return [...this.items.values()].map((item) => ({
      id: item.id,
      type: item.type,
      stored: item.stored,
      slot: item.slot,
      durability: item.durability,
      spoiled: item.spoiled,
      x: item.mesh.position.x,
      y: item.mesh.position.y,
      z: item.mesh.position.z
    }));
  }
}

export { DEFS as ITEM_DEFS };

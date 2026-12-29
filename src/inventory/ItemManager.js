import * as THREE from 'three';

const DEFS = {
  crate: { mass: 4.2, volume: 3, color: 0x6b5436, size: [0.32, 0.32, 0.32], radius: 0.22 },
  brick: { mass: 2.4, volume: 1, color: 0x7a3b2c, size: [0.22, 0.1, 0.1], radius: 0.14 },
  can: { mass: 0.4, volume: 1, color: 0x6a7068, size: [0.1, 0.14, 0.1], radius: 0.1 },
  plank: { mass: 1.6, volume: 2, color: 0x8a7350, size: [0.7, 0.04, 0.12], radius: 0.28 },
  bottle: { mass: 0.6, volume: 1, color: 0x3d5a48, size: [0.08, 0.22, 0.08], radius: 0.1 },
  ration: { mass: 0.5, volume: 1, color: 0x6d5a38, size: [0.12, 0.06, 0.16], radius: 0.1 },
  bat: { mass: 1.1, volume: 2, color: 0x6b4a2a, size: [0.08, 0.08, 0.78], radius: 0.3 },
  hammer: { mass: 0.9, volume: 1, color: 0x55585c, size: [0.08, 0.08, 0.36], radius: 0.2 },
  pipe: { mass: 1.4, volume: 2, color: 0x6a7068, size: [0.05, 0.05, 0.7], radius: 0.28 }
};

export class ItemManager {
  constructor() {
    this.items = new Map();
    this.nextId = 1;
  }

  create(type, position) {
    const def = DEFS[type];
    if (!def) throw new Error(`Unknown item ${type}`);
    const geo = type === 'can' || type === 'bottle' || type === 'pipe' || type === 'bat' || type === 'hammer'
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
      durability: 1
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
      x: item.mesh.position.x,
      y: item.mesh.position.y,
      z: item.mesh.position.z
    }));
  }
}

export { DEFS as ITEM_DEFS };

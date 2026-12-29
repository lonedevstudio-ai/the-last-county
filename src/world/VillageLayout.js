import { WORLD } from '../config.js';

/** Small fictional British village used by the Phase 5 prototype. */
export function villageBuildings() {
  const list = [];
  for (let i = 0; i < 6; i++) {
    list.push({
      id: `terrace-${i}`,
      type: 'terrace',
      x: -18,
      z: -28 + i * 7.2,
      rot: Math.PI / 2,
      w: 6.4,
      d: 7.2,
      storeys: 2
    });
  }
  list.push(
    { id: 'semi-a', type: 'semi', x: 16, z: -18, rot: -Math.PI / 2, w: 8.4, d: 8.2, storeys: 2 },
    { id: 'semi-b', type: 'semi', x: 16, z: -6, rot: -Math.PI / 2, w: 8.4, d: 8.2, storeys: 2 },
    { id: 'cottage', type: 'detached', x: 18, z: 14, rot: -Math.PI / 2, w: 9.2, d: 8.6, storeys: 2 },
    { id: 'pub', type: 'pub', x: -16, z: 18, rot: Math.PI / 2, w: 12, d: 9, storeys: 2 },
    { id: 'shop', type: 'shop', x: 15, z: 28, rot: -Math.PI / 2, w: 9, d: 8, storeys: 1 },
    { id: 'farmhouse', type: 'detached', x: -42, z: 46, rot: 0.2, w: 10, d: 8.5, storeys: 2 }
  );
  return list;
}

export function villageProps() {
  return [
    { type: 'phonebox', x: 4.2, z: 2 },
    { type: 'postbox', x: -4.4, z: 8 },
    { type: 'busstop', x: 4.6, z: 22 },
    { type: 'sign', x: 3.8, z: -32 },
    { type: 'bench', x: -3.6, z: 16 }
  ];
}

export function chunkKey(cx, cz) {
  return `${cx},${cz}`;
}

export function worldToChunk(x, z) {
  return [Math.floor(x / WORLD.chunkSize), Math.floor(z / WORLD.chunkSize)];
}

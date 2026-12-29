import { WORLD } from '../config.js';
import { villageBuildings, villageProps } from './VillageLayout.js';

/** Deterministic 2 km county: town, villages, farms, woodland, industry. */
export function countySettlements() {
  return [
    { id: 'harrow-end', kind: 'village', x: 0, z: 0, radius: 90 },
    { id: 'wold-newton', kind: 'village', x: -420, z: 360, radius: 80 },
    { id: 'ashford', kind: 'town', x: 240, z: -180, radius: 140 },
    { id: 'north-farm', kind: 'farm', x: -180, z: -420, radius: 50 },
    { id: 'east-farm', kind: 'farm', x: 520, z: 80, radius: 50 },
    { id: 'south-farm', kind: 'farm', x: 80, z: 540, radius: 50 },
    { id: 'west-farm', kind: 'farm', x: -560, z: -80, radius: 50 },
    { id: 'industry', kind: 'industrial', x: 480, z: 420, radius: 70 }
  ];
}

/** Connected county roads. Each polyline joins the named places in order. */
export function countyRoads() {
  return [
    { id: 'west-harrow-ashford-east', width: 6.4, points: [[-560, -80], [-280, -36], [0, 0], [120, -88], [240, -180], [390, -40], [520, 80]] },
    { id: 'harrow-wold', width: 5.6, points: [[0, 0], [-160, 150], [-300, 260], [-420, 360]] },
    { id: 'harrow-north-farm', width: 5.2, points: [[0, 0], [-70, -190], [-180, -420]] },
    { id: 'harrow-south-farm', width: 5.2, points: [[0, 0], [36, 240], [80, 540]] },
    { id: 'ashford-industry', width: 5.6, points: [[240, -180], [360, 90], [480, 420]] },
    { id: 'harrow-high-street', width: 6.2, points: [[0, -46], [0, 42]] }
  ];
}

export function roadPieces(step = 18) {
  const pieces = [];
  for (const road of countyRoads()) {
    for (let i = 0; i < road.points.length - 1; i++) {
      const [ax, az] = road.points[i];
      const [bx, bz] = road.points[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      const count = Math.max(1, Math.ceil(len / step));
      for (let s = 0; s < count; s++) {
        const t0 = s / count;
        const t1 = (s + 1) / count;
        pieces.push({
          road: road.id,
          width: road.width,
          ax: ax + (bx - ax) * t0,
          az: az + (bz - az) * t0,
          bx: ax + (bx - ax) * t1,
          bz: az + (bz - az) * t1
        });
      }
    }
  }
  return pieces;
}

export function distanceToRoads(x, z) {
  let best = Infinity;
  for (const piece of roadPieces()) {
    const dx = piece.bx - piece.ax;
    const dz = piece.bz - piece.az;
    const len2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - piece.ax) * dx + (z - piece.az) * dz) / len2));
    const px = piece.ax + dx * t;
    const pz = piece.az + dz * t;
    best = Math.min(best, Math.hypot(x - px, z - pz));
  }
  return best;
}

export function countyWoods() {
  return [
    { id: 'harrow-wood', x: -220, z: 180, radius: 70 },
    { id: 'ash-copse', x: 360, z: -360, radius: 80 },
    { id: 'wold-forest', x: -620, z: 520, radius: 90 }
  ];
}

export function countyBuildings() {
  const list = villageBuildings().map((b) => ({ ...b, region: 'harrow-end', loot: lootKind(b.type) }));

  for (let i = 0; i < 8; i++) {
    list.push(house(`wold-terrace-${i}`, 'terrace', -438, 328 + i * 7.1, Math.PI / 2, 6.2, 7.0, 2, 'wold-newton'));
  }
  list.push(
    house('wold-semi', 'semi', -392, 392, -Math.PI / 2, 8.2, 8.0, 2, 'wold-newton'),
    house('wold-cottage', 'detached', -400, 300, 0.2, 9.0, 8.2, 2, 'wold-newton'),
    house('wold-pub', 'pub', -450, 410, Math.PI / 2, 11, 8.5, 2, 'wold-newton', 'pub'),
    house('wold-shop', 'shop', -388, 340, -Math.PI / 2, 8.4, 7.4, 1, 'wold-newton', 'shop')
  );

  for (let i = 0; i < 10; i++) {
    list.push(house(`ash-terrace-a-${i}`, 'terrace', 210, -230 + i * 7.0, Math.PI / 2, 6.4, 7.0, 2, 'ashford'));
  }
  for (let i = 0; i < 8; i++) {
    list.push(house(`ash-terrace-b-${i}`, 'terrace', 268, -220 + i * 7.0, -Math.PI / 2, 6.4, 7.0, 2, 'ashford'));
  }
  for (let i = 0; i < 6; i++) {
    list.push(house(`ash-semi-${i}`, 'semi', 180 + (i % 3) * 18, -80 - Math.floor(i / 3) * 16, 0, 8.2, 8.0, 2, 'ashford'));
  }
  for (let i = 0; i < 8; i++) {
    list.push(house(`ash-detached-${i}`, 'detached', 150 + (i % 4) * 14, -40 - Math.floor(i / 4) * 14, 0.1, 9.0, 8.0, 2, 'ashford'));
  }
  for (let i = 0; i < 4; i++) {
    list.push(house(`wold-semi-${i}`, 'semi', -400, 300 + i * 12, -Math.PI / 2, 8.0, 7.8, 2, 'wold-newton'));
  }
  list.push(
    house('ash-super-a', 'shop', 300, -160, -Math.PI / 2, 14, 10, 1, 'ashford', 'supermarket'),
    house('ash-super-b', 'shop', 300, -130, -Math.PI / 2, 13, 10, 1, 'ashford', 'supermarket'),
    house('ash-police', 'detached', 200, -120, Math.PI / 2, 10, 8, 2, 'ashford', 'police'),
    house('ash-clinic', 'detached', 200, -90, Math.PI / 2, 11, 9, 2, 'ashford', 'hospital'),
    house('ash-pharmacy', 'shop', 318, -190, -Math.PI / 2, 8, 7, 1, 'ashford', 'pharmacy'),
    house('ash-hardware', 'shop', 318, -100, -Math.PI / 2, 9, 8, 1, 'ashford', 'hardware'),
    house('ash-pub', 'pub', 188, -200, Math.PI / 2, 12, 9, 2, 'ashford', 'pub'),
    house('ash-garage', 'shop', 330, -70, 0, 10, 8, 1, 'ashford', 'garage'),
    house('ash-petrol', 'shop', 160, -250, 0.1, 8, 6, 1, 'ashford', 'garage')
  );

  const farms = [
    ['north-farm', -180, -420],
    ['east-farm', 520, 80],
    ['south-farm', 80, 540],
    ['west-farm', -560, -80]
  ];
  for (const [id, x, z] of farms) {
    list.push(
      house(`${id}-house`, 'detached', x, z, 0.15, 10, 8.4, 2, id, 'residential'),
      house(`${id}-barn`, 'shop', x + 16, z + 4, 0.1, 12, 8, 1, id, 'farm'),
      house(`${id}-shed`, 'shop', x - 12, z + 10, -0.2, 7, 5, 1, id, 'farm')
    );
  }

  list.push(
    house('ind-warehouse-a', 'shop', 460, 400, 0, 16, 12, 1, 'industry', 'hardware'),
    house('ind-warehouse-b', 'shop', 490, 430, 0.2, 14, 11, 1, 'industry', 'garage'),
    house('ind-office', 'detached', 450, 450, -0.1, 9, 7, 2, 'industry', 'residential'),
    house('camp-hut', 'detached', -240, 200, 0.4, 6, 5, 1, 'harrow-wood', 'campsite'),
    house('petrol-north', 'shop', 40, -300, 0, 8, 6, 1, 'ashford', 'garage')
  );

  return list;
}

export function countyProps() {
  const props = villageProps().map((p) => ({ ...p, region: 'harrow-end' }));
  const extra = [
    { type: 'phonebox', x: 236, z: -168 },
    { type: 'postbox', x: 252, z: -150 },
    { type: 'busstop', x: 228, z: -140 },
    { type: 'sign', x: 20, z: -80 },
    { type: 'sign', x: -40, z: 40 },
    { type: 'bench', x: 244, z: -175 },
    { type: 'car', x: 8, z: -12 },
    { type: 'car', x: -6, z: 18 },
    { type: 'car', x: 246, z: -155 },
    { type: 'car', x: 255, z: -188 },
    { type: 'car', x: -430, z: 350 },
    { type: 'hedge', x: -22, z: -20 },
    { type: 'hedge', x: 22, z: -8 },
    { type: 'fence', x: -30, z: 10 },
    { type: 'gate', x: -170, z: -400 },
    { type: 'story', x: 4, z: 6, note: 'A pram left on the pavement.' },
    { type: 'story', x: 242, z: -148, note: 'Sandbags split beside the town hall steps.' },
    { type: 'story', x: -176, z: -412, note: 'A tractor sits with the cab door open.' },
    { type: 'stonewall', x: -12, z: -6 },
    { type: 'stonewall', x: 14, z: 24 },
    { type: 'path', x: -8, z: 30 },
    { type: 'ditch', x: 6, z: -50 },
    { type: 'garden', x: -24, z: -18 },
    { type: 'garden', x: 20, z: -22 },
    { type: 'roundabout', x: 240, z: -180 },
    { type: 'phonebox', x: -424, z: 348 },
    { type: 'postbox', x: -410, z: 356 },
    { type: 'busstop', x: -416, z: 370 }
  ];
  return props.concat(extra);
}

export function countyTrees() {
  const trees = [];
  for (const wood of countyWoods()) {
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const r = 12 + (i * 17) % wood.radius;
      trees.push({
        x: wood.x + Math.cos(a) * r,
        z: wood.z + Math.sin(a) * r * 0.8,
        s: 0.8 + (i % 5) * 0.12
      });
    }
  }
  return trees;
}

export function inCounty(x, z) {
  const h = WORLD.size * 0.5;
  return x >= -h && x <= h && z >= -h && z <= h;
}

function house(id, type, x, z, rot, w, d, storeys, region, loot) {
  return { id, type, x, z, rot, w, d, storeys, region, loot: loot || lootKind(type) };
}

function lootKind(type) {
  if (type === 'shop') return 'shop';
  if (type === 'pub') return 'pub';
  return 'residential';
}

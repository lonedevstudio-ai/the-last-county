import * as THREE from 'three';

const SAVE_KEY = 'tlc-fortify-v2';

const SIZES = {
  barricade: [1.15, 0.14, 0.08],
  windowboard: [0.78, 0.92, 0.06],
  doorbrace: [0.92, 0.16, 0.08],
  foundation: [2.2, 0.16, 2.2],
  floor: [2.0, 0.1, 2.0],
  wall: [2.0, 2.2, 0.16],
  roof: [2.2, 0.12, 2.2],
  door: [0.92, 2.05, 0.07],
  window: [0.78, 0.9, 0.06],
  fence: [1.8, 1.1, 0.08],
  gate: [1.4, 1.15, 0.08],
  storage: [1.4, 1.5, 1.2],
  workbench: [1.2, 0.9, 0.6],
  bed: [1.6, 0.28, 0.8],
  crate: [0.7, 0.7, 0.7]
};

const COLORS = {
  barricade: 0x7a6244,
  windowboard: 0x6e5840,
  doorbrace: 0x6a5038,
  foundation: 0x6a655c,
  floor: 0x6a5a48,
  wall: 0x7a4336,
  roof: 0x3f3a34,
  door: 0x4a3424,
  window: 0x4d5c5a,
  fence: 0x5a4634,
  gate: 0x4e3c2c,
  storage: 0x5a4a38,
  workbench: 0x5a4634,
  bed: 0x4a3a48,
  crate: 0x6b5436
};

const SOLID = new Set(['wall', 'fence', 'gate', 'door', 'storage', 'foundation', 'windowboard', 'doorbrace', 'barricade']);

/** Persistent fortification and construction pieces with static collision. */
export class Fortification {
  constructor(scene) {
    this.scene = scene;
    this.boards = [];
    this.claimed = [];
    this._loading = false;
    this.load();
  }

  place(position, yaw = 0, kind = 'barricade', extra = {}) {
    const size = SIZES[kind] || SIZES.barricade;
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(...size),
      new THREE.MeshLambertMaterial({ color: COLORS[kind] || 0x6d675c })
    );
    mesh.position.copy(position);
    mesh.rotation.y = yaw;
    this.scene.add(mesh);
    const board = {
      id: extra.id || `piece-${Date.now()}-${this.boards.length + 1}`,
      kind,
      x: position.x,
      y: position.y,
      z: position.z,
      yaw,
      hp: extra.hp ?? 3,
      maxHp: 3,
      open: false,
      houseId: extra.houseId || null,
      mesh
    };
    mesh.userData.piece = board;
    this.boards.push(board);
    if (!this._loading) this.save();
    return board;
  }

  nearest(position, maxD = 1.7, kinds = null) {
    let best = null;
    let bestD = maxD;
    for (const board of this.boards) {
      if (kinds && !kinds.includes(board.kind)) continue;
      const d = board.mesh.position.distanceTo(position);
      if (d < bestD) {
        best = board;
        bestD = d;
      }
    }
    return best;
  }

  snap(position, yaw, kind) {
    const out = position.clone();
    let best = null;
    let bestD = 1.35;
    for (const board of this.boards) {
      const d = Math.hypot(board.x - position.x, board.z - position.z);
      if (d < bestD) {
        best = board;
        bestD = d;
      }
    }
    if (!best) {
      out.x = Math.round(out.x * 2) / 2;
      out.z = Math.round(out.z * 2) / 2;
      return { position: out, yaw };
    }
    const dirs = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
    let snapYaw = yaw;
    let bestAlign = Infinity;
    for (const dir of dirs) {
      const diff = Math.abs(Math.atan2(Math.sin(yaw - (best.yaw + dir)), Math.cos(yaw - (best.yaw + dir))));
      if (diff < bestAlign) {
        bestAlign = diff;
        snapYaw = best.yaw + dir;
      }
    }
    const step = kind === 'wall' || kind === 'fence' || kind === 'gate' ? 2.0 : 2.1;
    out.x = best.x + Math.sin(snapYaw) * step;
    out.z = best.z + Math.cos(snapYaw) * step;
    if (kind === 'floor' || kind === 'foundation' || kind === 'roof') {
      out.x = best.x + Math.sin(best.yaw) * 0 + (Math.round((position.x - best.x) / 2) * 2);
      out.z = best.z + (Math.round((position.z - best.z) / 2) * 2);
    }
    if (kind === 'roof') out.y = 2.28;
    else if (kind === 'floor' || kind === 'foundation') out.y = kind === 'foundation' ? 0.08 : 0.12;
    else if (kind === 'fence' || kind === 'gate') out.y = 0.55;
    else if (kind === 'wall' || kind === 'door' || kind === 'storage') out.y = 1.1;
    return { position: out, yaw: snapYaw };
  }

  repair(board) {
    if (!board) return false;
    board.hp = Math.min(board.maxHp, board.hp + 1);
    board.mesh.material.color.set(COLORS[board.kind] || 0x7a6244);
    this.save();
    return true;
  }

  damage(board, amount = 1) {
    if (!board) return false;
    board.hp -= amount;
    board.mesh.material.color.set(0x4a3028);
    if (board.hp <= 0) this.dismantle(board, false);
    else this.save();
    return true;
  }

  dismantle(board, recover = true) {
    if (!board) return null;
    this.scene.remove(board.mesh);
    board.mesh.geometry?.dispose?.();
    this.boards = this.boards.filter((b) => b !== board);
    this.save();
    return recover ? board.kind : null;
  }

  toggleOpen(board) {
    if (!board || (board.kind !== 'door' && board.kind !== 'gate')) return false;
    board.open = !board.open;
    board.mesh.rotation.y = board.yaw + (board.open ? -1.2 : 0);
    this.save();
    return board.open;
  }

  claim(houseId) {
    if (!houseId) return false;
    if (!this.claimed.includes(houseId)) this.claimed.push(houseId);
    this.save();
    return true;
  }

  resolve(x, z, radius = 0.32) {
    let nx = x;
    let nz = z;
    for (const board of this.boards) {
      if (!SOLID.has(board.kind)) continue;
      if ((board.kind === 'door' || board.kind === 'gate') && board.open) continue;
      const size = SIZES[board.kind] || [1, 1, 0.2];
      const dx = nx - board.x;
      const dz = nz - board.z;
      const c = Math.cos(-board.yaw);
      const s = Math.sin(-board.yaw);
      let lx = dx * c - dz * s;
      let lz = dx * s + dz * c;
      const hw = size[0] * 0.5 + radius;
      const hd = Math.max(size[2], 0.12) * 0.5 + radius;
      if (Math.abs(lx) > hw || Math.abs(lz) > hd) continue;
      const penX = hw - Math.abs(lx);
      const penZ = hd - Math.abs(lz);
      if (penX < penZ) lx += Math.sign(lx || 1) * penX;
      else lz += Math.sign(lz || 1) * penZ;
      const wc = Math.cos(board.yaw);
      const ws = Math.sin(board.yaw);
      nx = board.x + lx * wc - lz * ws;
      nz = board.z + lx * ws + lz * wc;
    }
    return { x: nx, z: nz };
  }

  save() {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      claimed: this.claimed,
      boards: this.boards.map(({ id, kind, x, y, z, yaw, hp, open, houseId }) => ({ id, kind, x, y, z, yaw, hp, open, houseId }))
    }));
  }

  load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY) || localStorage.getItem('tlc-fortify-v1') || '{}';
      const data = JSON.parse(raw);
      this.claimed = Array.isArray(data.claimed) ? data.claimed : data.claimed ? [data.claimed] : [];
      this._loading = true;
      for (const item of data.boards || []) {
        const piece = this.place(new THREE.Vector3(item.x, item.y, item.z), item.yaw, item.kind || 'barricade', item);
        piece.hp = item.hp ?? 3;
        piece.open = !!item.open;
      }
      this._loading = false;
    } catch {
      this._loading = false;
    }
  }
}

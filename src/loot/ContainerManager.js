import * as THREE from 'three';
import { CONTAINER_SAVE_KEY } from '../config.js';
import { rollLoot, rollLootItems } from './LootTables.js';

/** Searchable cupboards, drawers and shop counters. Searched state persists. */
export class ContainerManager {
  constructor() {
    this.containers = [];
    this.saved = this.load();
  }

  add(parent, spec) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(spec.w || 0.7, spec.h || 0.9, spec.d || 0.4),
      new THREE.MeshLambertMaterial({ color: spec.color || 0x5a4634 })
    );
    mesh.position.set(spec.x, spec.y, spec.z);
    parent.add(mesh);
    const record = {
      id: spec.id,
      kind: spec.kind || 'residential',
      mesh,
      searched: !!this.saved[spec.id],
      loot: this.saved[spec.id]?.loot || this.saved[spec.id] || null,
      items: this.saved[spec.id]?.items || null,
      spawned: !!this.saved[spec.id]?.spawned
    };
    mesh.userData.container = record;
    this.containers.push(record);
    return record;
  }

  search(record) {
    if (!record.searched) {
      record.searched = true;
      record.items = rollLootItems(record.kind, record.id.length * 17);
      record.loot = record.items.map((item) => item.label).join(', ') || rollLoot(record.kind, record.id.length * 17);
      this.saved[record.id] = { loot: record.loot, items: record.items, spawned: false };
      this.persist();
    }
    record.mesh.material.color.set(0x3d3428);
    return record.loot;
  }

  replenish(dt) {
    this._replenish = (this._replenish || 0) + dt;
    if (this._replenish < 45) return;
    this._replenish = 0;
    for (const record of this.containers) {
      if (!record.searched) continue;
      if (record.kind === 'residential' || record.kind === 'farm') {
        record.searched = false;
        record.spawned = false;
        if (this.saved[record.id]) this.saved[record.id].spawned = false;
      }
    }
  }

  persist() {
    localStorage.setItem(CONTAINER_SAVE_KEY, JSON.stringify(this.saved));
  }

  load() {
    try {
      return JSON.parse(localStorage.getItem(CONTAINER_SAVE_KEY) || '{}');
    } catch {
      return {};
    }
  }
}

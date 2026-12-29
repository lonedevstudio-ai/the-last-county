import * as THREE from 'three';

const SAVE_KEY = 'tlc-fortify-v1';

/** Barricade doors/windows with held planks. Completed boards use static collision. */
export class Fortification {
  constructor(scene) {
    this.scene = scene;
    this.boards = [];
    this.load();
  }

  place(position, yaw = 0) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.12, 0.08),
      new THREE.MeshLambertMaterial({ color: 0x7a6244 })
    );
    mesh.position.copy(position);
    mesh.rotation.y = yaw;
    this.scene.add(mesh);
    const board = { id: `board-${this.boards.length + 1}`, x: position.x, y: position.y, z: position.z, yaw, mesh };
    this.boards.push(board);
    this.save();
    return board;
  }

  save() {
    localStorage.setItem(SAVE_KEY, JSON.stringify(this.boards.map(({ id, x, y, z, yaw }) => ({ id, x, y, z, yaw }))));
  }

  load() {
    try {
      const data = JSON.parse(localStorage.getItem(SAVE_KEY) || '[]');
      for (const item of data) this.place(new THREE.Vector3(item.x, item.y, item.z), item.yaw);
    } catch {
      /* ignore broken local data */
    }
  }
}

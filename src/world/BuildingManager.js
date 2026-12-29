import * as THREE from 'three';
import { COURTYARD } from '../config.js';

/** Brick courtyard walls and a few British-yard props for the test space. */
export class BuildingManager {
  constructor(scene) {
    this.scene = scene;
    const half = COURTYARD.size * 0.5;
    const h = COURTYARD.wallHeight;
    const brick = new THREE.MeshLambertMaterial({ color: 0x6a4034 });
    const coping = new THREE.MeshLambertMaterial({ color: 0x4a463c });
    const wallGeo = new THREE.BoxGeometry(COURTYARD.size, h, 0.4);
    const walls = [
      [0, h * 0.5, -half],
      [0, h * 0.5, half],
    ];
    for (const [x, y, z] of walls) {
      const wall = new THREE.Mesh(wallGeo, brick);
      wall.position.set(x, y, z);
      scene.add(wall);
    }
    const sideGeo = new THREE.BoxGeometry(0.4, h, COURTYARD.size);
    for (const x of [-half, half]) {
      const wall = new THREE.Mesh(sideGeo, brick);
      wall.position.set(x, h * 0.5, 0);
      scene.add(wall);
    }
    const cap = new THREE.Mesh(new THREE.BoxGeometry(COURTYARD.size + 0.4, 0.12, 0.5), coping);
    cap.position.set(0, h + 0.04, -half);
    scene.add(cap);

    const bin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.25, 0.7, 8),
      new THREE.MeshLambertMaterial({ color: 0x2c332c })
    );
    bin.position.set(-6, 0.35, -4);
    scene.add(bin);

    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 1.3, 10),
      new THREE.MeshLambertMaterial({ color: 0x8a1e1e })
    );
    post.position.set(5.5, 0.65, 3);
    scene.add(post);
  }
}

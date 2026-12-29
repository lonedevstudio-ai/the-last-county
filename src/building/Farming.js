import * as THREE from 'three';

/** Garden plots, rain barrel, water store, cooking, generator, lights and fridge. */
export class Farming {
  constructor(scene) {
    this.scene = scene;
    this.plots = [];
    this.barrel = { water: 0.35, mesh: null };
    this.tank = { water: 0.1, mesh: null };
    this.generator = { fuel: 0.15, on: false, mesh: null };
    this.stove = { mesh: null, cooking: null, timer: 0 };
    this.fridge = { mesh: null, powered: false };
    this.pantry = { mesh: null };
    this.light = null;
    this.group = new THREE.Group();
    if (scene) scene.add(this.group);
  }

  spawn(origin = { x: 6, z: 6 }) {
    for (let i = 0; i < 3; i++) {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 0.12, 1.1),
        new THREE.MeshLambertMaterial({ color: 0x3f4a32 })
      );
      mesh.position.set(origin.x + i * 1.3, 0.06, origin.z);
      this.group.add(mesh);
      this.plots.push({ mesh, crop: null, growth: 0 });
    }
    this.barrel.mesh = this.cyl(0x3d4a52, origin.x - 1.4, 0.4, origin.z, 0.38, 0.8);
    this.tank.mesh = this.cyl(0x4a5a52, origin.x - 2.3, 0.45, origin.z, 0.32, 0.9);
    this.generator.mesh = this.box(0x4a4e46, origin.x - 1.4, 0.22, origin.z + 1.2, 0.6, 0.45, 0.4);
    this.stove.mesh = this.box(0x3a322c, origin.x - 2.3, 0.28, origin.z + 1.2, 0.55, 0.5, 0.45);
    this.fridge.mesh = this.box(0x8a8e88, origin.x - 3.2, 0.7, origin.z + 1.1, 0.55, 1.35, 0.5);
    this.pantry.mesh = this.box(0x5a4634, origin.x - 3.2, 0.55, origin.z, 0.6, 1.05, 0.42);
    this.light = new THREE.PointLight(0xd8c8a0, 0, 9);
    this.light.position.set(origin.x - 1.4, 1.6, origin.z + 1.2);
    this.group.add(this.light);
  }

  box(color, x, y, z, w, h, d) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color }));
    mesh.position.set(x, y, z);
    this.group.add(mesh);
    return mesh;
  }

  cyl(color, x, y, z, r, h) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.92, h, 10), new THREE.MeshLambertMaterial({ color }));
    mesh.position.set(x, y, z);
    this.group.add(mesh);
    return mesh;
  }

  update(dt, raining) {
    if (raining) this.barrel.water = Math.min(1, this.barrel.water + dt * 0.03);
    else this.barrel.water = Math.min(1, this.barrel.water + dt * 0.002);
    for (const plot of this.plots) {
      if (!plot.crop) continue;
      plot.growth = Math.min(1, plot.growth + dt * 0.02);
      plot.mesh.material.color.set(plot.growth > 0.8 ? 0x6a8a3a : 0x4d6a32);
    }
    if (this.generator.on) {
      this.generator.fuel = Math.max(0, this.generator.fuel - dt * 0.012);
      if (this.generator.fuel <= 0) this.generator.on = false;
    }
    this.fridge.powered = this.generator.on;
    if (this.light) this.light.intensity = this.generator.on ? 1.15 : 0;
    if (this.stove.cooking) {
      this.stove.timer += dt;
      if (this.stove.timer > 4) {
        const item = this.stove.cooking;
        item.type = 'meal';
        item.food = 0.34;
        item.mesh.material.color.set(0x7a5a32);
        this.stove.cooking = null;
        this.stove.timer = 0;
      }
    }
  }

  plant(position, seedsItem) {
    const plot = this.nearestPlot(position);
    if (!plot || plot.crop || !seedsItem) return false;
    plot.crop = 'greens';
    plot.growth = 0.05;
    return true;
  }

  harvest(position) {
    const plot = this.nearestPlot(position);
    if (!plot || plot.growth < 0.8) return false;
    plot.crop = null;
    plot.growth = 0;
    plot.mesh.material.color.set(0x3f4a32);
    return true;
  }

  nearestPlot(position) {
    let best = null;
    let bestD = 1.35;
    for (const plot of this.plots) {
      const d = plot.mesh.position.distanceTo(position);
      if (d < bestD) {
        best = plot;
        bestD = d;
      }
    }
    return best;
  }

  near(mesh, position, dist = 1.35) {
    return mesh && position.distanceTo(mesh.position) < dist;
  }
}

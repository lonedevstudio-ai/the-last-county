import * as THREE from 'three';
import { Terrain } from './Terrain.js';
import { BuildingManager } from './BuildingManager.js';
import { Weather } from './Weather.js';
import { DayNightCycle } from './DayNightCycle.js';
import { ChunkManager } from './ChunkManager.js';
import { Navigation } from './Navigation.js';
import { ContainerManager } from '../loot/ContainerManager.js';
import { WorldInteract } from './WorldInteract.js';
import { terrainHeight } from './Noise.js';
import { resolveBuildingCollision } from './BuildingFactory.js';

/** Courtyard test plus streamed Harrow End village. */
export class WorldManager {
  constructor(scene) {
    this.scene = scene;
    this.mode = 'courtyard';
    this.containers = new ContainerManager();
    this.chunks = new ChunkManager(scene, this.containers);
    this.navigation = new Navigation();
    this.interact = new WorldInteract();
    this.courtyard = new THREE.Group();
    scene.add(this.courtyard);
    this.terrain = new Terrain(this.courtyard);
    this.buildings = new BuildingManager(this.courtyard);
    this.weather = new Weather(scene);
    this.dayNight = new DayNightCycle(scene);
    scene.background = new THREE.Color(0x7a8074);
    scene.fog = new THREE.Fog(0x7a8074, 22, 78);

    const hemi = new THREE.HemisphereLight(0xc5cbbd, 0x4a463c, 1.05);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xe4dcc8, 0.95);
    sun.position.set(8, 16, 6);
    scene.add(sun);
    this.sun = sun;
    this.chunks.setEnabled(true);
    this.dayNight.bindLights(hemi, sun);
    this.loot = null;
    this.inventory = null;
    this.mode = 'county';
    this.placeYard(-72, 16);
    this.setMode('county');
  }

  placeYard(x, z) {
    const y = terrainHeight(x, z);
    this.yard = { x, y, z };
    this.courtyard.position.set(x, y, z);
  }

  prime(x, z) {
    for (let i = 0; i < 18; i++) this.chunks.update(x, z);
  }

  setMode(mode) {
    this.mode = mode;
    const open = mode === 'village' || mode === 'county';
    this.courtyard.visible = !open;
    this.chunks.setEnabled(open);
    this.navigation.village = open;
    if (open) this.placeYard(-72, 16);
    else {
      this.yard = { x: 0, y: 0, z: 0 };
      this.courtyard.position.set(0, 0, 0);
    }
    this.scene.fog.near = open ? 40 : 22;
    this.scene.fog.far = open ? 180 : 78;
  }

  update(dt, player) {
    this.dayNight.update(dt);
    this.weather.update(dt, player);
    const open = this.mode === 'village' || this.mode === 'county';
    if (this.scene.fog && this.weather.state !== 'fog' && this.weather.state !== 'storm' && this.weather.state !== 'heavy') {
      this.scene.fog.near = open ? 40 : 22;
      this.scene.fog.far = open ? 180 : 78;
    }
    if (open && player) {
      this.chunks.update(player.x, player.z);
      this.navigation.buildings = this.chunks.buildings;
      for (const door of this.chunks.doors) door.update(dt);
      this.containers.replenish(dt);
      player.y = terrainHeight(player.x, player.z);
    }
  }

  resolvePlayer(x, z) {
    if (this.mode !== 'village' && this.mode !== 'county') return { x, z };
    return resolveBuildingCollision(x, z, this.chunks.buildings);
  }
}

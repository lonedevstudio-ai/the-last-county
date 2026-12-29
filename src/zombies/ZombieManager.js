import * as THREE from 'three';
import { MAX_ZOMBIES } from '../config.js';
import { terrainHeight } from '../world/Noise.js';
import { APPEARANCES, appearanceByIndex } from './ZombieAppearances.js';
import { ZombieModel } from './ZombieModel.js';
import { ZombieLOD } from './ZombieLOD.js';
import { CrowdRenderer } from './CrowdRenderer.js';
import { ZombieAI } from './ZombieAI.js';
import { ZombiePopulation } from './ZombiePopulation.js';
import { SpatialGrid } from '../core/SpatialGrid.js';
import {
  ANIM,
  ANIM_LIST,
  createPose,
  evaluateClip,
  blendPoses,
  clipDuration,
  rootPitchFor
} from './ZombieAnimation.js';

function makeZombie(index) {
  return {
    id: index,
    appearance: index % APPEARANCES.length,
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    rootPitch: 0,
    phase: Math.random() * Math.PI * 2,
    anim: ANIM.idle,
    desiredAnim: ANIM.idle,
    animTime: Math.random() * 4,
    blend: 1,
    pose: createPose(),
    poseA: createPose(),
    poseB: createPose(),
    previewAnim: null,
    mode: 'idle',
    appearanceTiming: 1,
    lastAnimFrame: -1,
    state: 'idle',
    health: 3,
    aimYaw: 0,
    aimPitch: 0
  };
}

export class ZombieManager {
  constructor(scene, navigation) {
    this.scene = scene;
    this.navigation = navigation;
    this.model = new ZombieModel();
    this.lod = new ZombieLOD();
    this.renderer = new CrowdRenderer(scene, this.model);
    this.ai = new ZombieAI(navigation);
    this.population = new ZombiePopulation();
    this.grid = new SpatialGrid(3);
    this.zombies = [];
    this.count = 0;
    this.lineup = false;
    this.animPreview = false;
    this.previewIndex = 0;
    this.frame = 0;
    this.cameraPos = new THREE.Vector3(0, 1.7, 8);
    this.lastHits = [];
    this.qualityCap = 40;
    this.worldPop = false;
    this.horde = null;
    this.fortification = null;
  }

  setHunt(enabled) {
    this.ai.hunt = !!enabled;
    this.lineup = false;
  }

  setCount(count, world = false) {
    const n = Math.max(0, Math.min(MAX_ZOMBIES, count | 0));
    this.worldPop = world;
    this.population.seed(n, world);
    this.zombies = [];
    for (let i = 0; i < n; i++) {
      const z = makeZombie(i);
      const appearance = appearanceByIndex(z.appearance);
      z.appearanceTiming = appearance.timing.walk;
      this.ai.resetCrowd(z, i);
      if (world && this.population.records[i]) {
        const rec = this.population.records[i];
        z.x = rec.x;
        z.z = rec.z;
        z.homeX = rec.x;
        z.homeZ = rec.z;
        z.state = rec.dormant ? 'dormant' : 'wandering';
      }
      this.placeOnGround(z);
      this.zombies.push(z);
    }
    this.count = n;
    this.lineup = false;
    return n;
  }

  placeOnGround(z) {
    z.y = this.worldPop ? terrainHeight(z.x, z.z) : 0;
  }

  showLineup() {
    this.setCount(6);
    this.lineup = true;
    this.ai.hunt = false;
    for (let i = 0; i < 6; i++) {
      const z = this.zombies[i];
      z.appearance = i;
      z.x = (i - 2.5) * 1.15;
      z.z = 0;
      z.yaw = 0;
      z.mode = 'idle';
      z.previewAnim = ANIM.idle;
      z.desiredAnim = ANIM.idle;
      this.placeOnGround(z);
    }
  }

  cycleAnimations() {
    this.animPreview = !this.animPreview;
    this.previewIndex = 0;
    if (!this.animPreview) {
      for (const z of this.zombies) z.previewAnim = null;
    }
  }

  rebuildGrid() {
    this.grid.clear();
    for (const z of this.zombies) this.grid.insert(z, z.x, z.z);
  }

  aimAt(zombie, view) {
    const dx = view.x - zombie.x;
    const dz = view.z - zombie.z;
    const facing = Math.atan2(dx, dz);
    let yaw = facing - zombie.yaw;
    while (yaw > Math.PI) yaw -= Math.PI * 2;
    while (yaw < -Math.PI) yaw += Math.PI * 2;
    const dist = Math.hypot(dx, dz) || 1;
    const pitch = Math.atan2((view.y || 1.6) - (zombie.y + 1.45), dist);
    zombie.aimYaw = yaw;
    zombie.aimPitch = pitch;
    return { yaw, pitch };
  }

  update(dt, time, camera, sense = null) {
    this.frame += 1;
    camera.getWorldPosition(this.cameraPos);
    camera.userData.lodX = this.cameraPos.x;
    camera.userData.lodZ = this.cameraPos.z;
    this.lastHits = [];
    this.ai.decaySounds(dt);

    if (this.animPreview && this.frame % 90 === 0) {
      this.previewIndex = (this.previewIndex + 1) % ANIM_LIST.length;
    }

    this.rebuildGrid();
    if (this.ai.hunt) this.population.update(dt, this.zombies, sense);
    if (this.horde) this.horde.update(dt, this.zombies, sense, this.fortification, this.ai.hunt);

    this.renderer.beginFrame();
    const triangleFor = (zombie, lod) => {
      const appearance = appearanceByIndex(zombie.appearance);
      return this.model.getGeometry(zombie.appearance, appearance, lod).triangles;
    };
    this.visibleTriangles = this.lineup
      ? this.zombies.reduce((sum, z) => sum + triangleFor(z, 0), 0)
      : this.lod.assign(this.zombies, camera, triangleFor);

    let boneRow = 0;
    for (const z of this.zombies) {
      const appearance = appearanceByIndex(z.appearance);
      const dx = z.x - this.cameraPos.x;
      const dz = z.z - this.cameraPos.z;
      const dist = Math.hypot(dx, dz);
      const stride = this.lod.animStride(dist);
      const geoLod = this.lineup ? 0 : (z.lod ?? 1);
      const aiStride = dist < 15 ? 1 : dist < 40 ? 2 : 4;
      this.placeOnGround(z);
      const aim = this.aimAt(z, this.cameraPos);

      if (this.animPreview) {
        const clip = ANIM_LIST[this.previewIndex];
        if (z.desiredAnim !== clip) {
          z.anim = z.desiredAnim;
          z.desiredAnim = clip;
          z.animTime = 0;
          z.blend = 0;
        }
        z.previewAnim = clip;
      } else if (!this.lineup) {
        if (this.ai.hunt && sense) {
          if ((this.frame + z.id) % aiStride === 0) {
            const hit = this.ai.updateHunt(z, dt * aiStride, time, sense);
            if (hit) this.lastHits.push(hit);
          }
          this.navigation.separate(z, this.grid);
        } else {
          this.ai.updateCrowd(z, dt, time);
        }
      }

      if (z.desiredAnim !== z.anim && z.blend >= 1) {
        z.anim = z.desiredAnim;
        z.animTime = 0;
        z.blend = 0;
      }

      if (z.holdAnimTime == null) z.animTime += dt;
      else z.animTime = z.holdAnimTime;
      z.blend = Math.min(1, z.blend + dt * 4);
      if (this.frame % stride === 0 || z.lastAnimFrame < 0) {
        evaluateClip(z.anim, z.animTime + z.phase, appearance, z.poseA, aim);
        evaluateClip(z.desiredAnim, z.animTime + z.phase, appearance, z.poseB, aim);
        blendPoses(z.poseA, z.poseB, z.blend, z.pose);
        const pitchA = rootPitchFor(z.anim, z.animTime, appearance);
        const pitchB = rootPitchFor(z.desiredAnim, z.animTime, appearance);
        z.rootPitch = pitchA + (pitchB - pitchA) * z.blend;
        const dur = clipDuration(z.desiredAnim, appearance);
        if (dur > 0 && z.animTime > dur && (z.desiredAnim === ANIM.death || z.desiredAnim === ANIM.knockdown)) {
          z.animTime = dur;
        }
        z.lastAnimFrame = this.frame;
      }

      const cap = this.qualityCap || 40;
      if (boneRow < cap) this.renderer.submit(z, geoLod, boneRow);
      boneRow += 1;
    }
    this.renderer.endFrame();
  }

  reactNearest(x, z, force = 1) {
    let best = null;
    let bestD = 2.2;
    for (const zombie of this.zombies) {
      const d = Math.hypot(zombie.x - x, zombie.z - z);
      if (d < bestD) {
        best = zombie;
        bestD = d;
      }
    }
    if (best) this.ai.react(best, force);
    return best;
  }

  stats() {
    const states = {};
    for (const z of this.zombies) states[z.state] = (states[z.state] || 0) + 1;
    return {
      zombies: this.count,
      lod: this.lod.label(this.renderer.lodCounts),
      triangleReport: this.model.report(),
      visibleTriangles: this.visibleTriangles || 0,
      hunt: this.ai.hunt,
      states
    };
  }
}

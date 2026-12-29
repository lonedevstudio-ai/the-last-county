import { MAX_ZOMBIES } from '../config.js';
import { APPEARANCES, appearanceByIndex } from './ZombieAppearances.js';
import { ZombieModel } from './ZombieModel.js';
import { ZombieLOD } from './ZombieLOD.js';
import { CrowdRenderer } from './CrowdRenderer.js';
import { ZombieAI } from './ZombieAI.js';
import { ZombiePopulation } from './ZombiePopulation.js';
import {
  ANIM,
  ANIM_LIST,
  createPose,
  evaluateClip,
  blendPoses,
  clipDuration
} from './ZombieAnimation.js';

function makeZombie(index) {
  return {
    id: index,
    appearance: index % APPEARANCES.length,
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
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
    lastAnimFrame: -1
  };
}

export class ZombieManager {
  constructor(scene) {
    this.scene = scene;
    this.model = new ZombieModel();
    this.lod = new ZombieLOD();
    this.renderer = new CrowdRenderer(scene, this.model);
    this.ai = new ZombieAI();
    this.population = new ZombiePopulation();
    this.zombies = [];
    this.count = 0;
    this.lineup = false;
    this.animPreview = false;
    this.previewIndex = 0;
    this.frame = 0;
    this.cameraPos = { x: 0, y: 1.7, z: 8 };
  }

  setCount(count) {
    const n = Math.max(0, Math.min(MAX_ZOMBIES, count | 0));
    this.population.seed(n);
    this.zombies = [];
    for (let i = 0; i < n; i++) {
      const z = makeZombie(i);
      const appearance = appearanceByIndex(z.appearance);
      z.appearanceTiming = appearance.timing.walk;
      this.ai.resetCrowd(z, i);
      this.zombies.push(z);
    }
    this.count = n;
    this.lineup = false;
    return n;
  }

  showLineup() {
    this.setCount(6);
    this.lineup = true;
    for (let i = 0; i < 6; i++) {
      const z = this.zombies[i];
      z.appearance = i;
      z.x = (i - 2.5) * 1.15;
      z.z = 0;
      z.yaw = Math.PI;
      z.mode = 'idle';
      z.previewAnim = ANIM.idle;
      z.desiredAnim = ANIM.idle;
    }
  }

  cycleAnimations() {
    this.animPreview = !this.animPreview;
    this.previewIndex = 0;
    if (!this.animPreview) {
      for (const z of this.zombies) z.previewAnim = null;
    }
  }

  update(dt, time, camera) {
    this.frame += 1;
    this.cameraPos.x = camera.position.x;
    this.cameraPos.y = camera.position.y;
    this.cameraPos.z = camera.position.z;

    if (this.animPreview && this.frame % 90 === 0) {
      this.previewIndex = (this.previewIndex + 1) % ANIM_LIST.length;
    }

    this.renderer.beginFrame();
    let boneRow = 0;
    for (const z of this.zombies) {
      const appearance = appearanceByIndex(z.appearance);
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
        this.ai.update(z, dt, time);
      }

      const dx = z.x - camera.position.x;
      const dz = z.z - camera.position.z;
      const dist = Math.hypot(dx, dz);
      const stride = this.lod.animStride(dist);
      const geoLod = this.lineup ? 0 : this.lod.geometryLod(dist);

      if (z.desiredAnim !== z.anim && z.blend >= 1) {
        z.anim = z.desiredAnim;
        z.animTime = 0;
        z.blend = 0;
      }

      z.animTime += dt;
      z.blend = Math.min(1, z.blend + dt * 4);
      if (this.frame % stride === 0 || z.lastAnimFrame < 0) {
        evaluateClip(z.anim, z.animTime + z.phase, appearance, z.poseA);
        evaluateClip(z.desiredAnim, z.animTime + z.phase, appearance, z.poseB);
        blendPoses(z.poseA, z.poseB, z.blend, z.pose);
        const dur = clipDuration(z.desiredAnim, appearance);
        if (dur > 0 && z.animTime > dur && (z.desiredAnim === ANIM.death || z.desiredAnim === ANIM.knockdown)) {
          z.animTime = dur;
        }
        z.lastAnimFrame = this.frame;
      }

      this.renderer.submit(z, geoLod, boneRow);
      boneRow += 1;
    }
    this.renderer.endFrame();
  }

  stats() {
    return {
      zombies: this.count,
      lod: this.lod.label(this.renderer.lodCounts),
      triangleReport: this.model.report()
    };
  }
}

import { LOD_DISTANCES, ANIM_LOD, CROWD_BUDGET } from '../config.js';

/**
 * Distance + screen-size LOD with hysteresis, a LOD0 cap, and a triangle budget.
 * Line-up inspection can still force close meshes.
 */
export class ZombieLOD {
  constructor() {
    this.close = LOD_DISTANCES.close;
    this.mid = LOD_DISTANCES.mid;
    this.far = LOD_DISTANCES.far;
    this.hysteresis = LOD_DISTANCES.hysteresis;
  }

  screenSize(distance) {
    return 1.7 / Math.max(distance, 0.6);
  }

  preferredLod(distance, previous) {
    const size = this.screenSize(distance);
    let lod;
    if (distance <= this.close && size >= CROWD_BUDGET.lod0Screen) lod = 0;
    else if (distance <= this.mid && size >= CROWD_BUDGET.lod1Screen) lod = 1;
    else lod = 2;

    if (previous == null) return lod;
    if (lod > previous) {
      const hold = previous === 0 ? this.close + this.hysteresis : this.mid + this.hysteresis;
      if (distance < hold) return previous;
    } else if (lod < previous) {
      const hold = lod === 0 ? this.close - this.hysteresis * 0.4 : this.mid - this.hysteresis * 0.4;
      if (distance > hold) return previous;
    }
    return lod;
  }

  assign(zombies, camera, triangleFor) {
    const ranked = zombies.map((z) => {
      const cx = camera.userData.lodX ?? camera.position.x;
      const cz = camera.userData.lodZ ?? camera.position.z;
      const dx = z.x - cx;
      const dz = z.z - cz;
      const dist = Math.hypot(dx, dz);
      const preferred = this.preferredLod(dist, z.lod);
      return { z, dist, preferred, size: this.screenSize(dist) };
    }).sort((a, b) => b.size - a.size || a.dist - b.dist);

    let lod0 = 0;
    let triangles = 0;
    for (const item of ranked) {
      let lod = item.preferred;
      if (lod === 0) {
        if (lod0 >= CROWD_BUDGET.maxLod0) lod = 1;
        else lod0 += 1;
      }
      const cost = triangleFor(item.z, lod);
      if (triangles + cost > CROWD_BUDGET.maxTriangles && lod < 2) {
        lod = lod === 0 ? 1 : 2;
      }
      if (triangles + triangleFor(item.z, lod) > CROWD_BUDGET.maxTriangles) lod = 2;
      item.z.lod = lod;
      item.z.lodDist = item.dist;
      triangles += triangleFor(item.z, lod);
    }
    if (triangles > CROWD_BUDGET.maxTriangles) {
      const demote = ranked.slice().sort((a, b) => b.dist - a.dist);
      for (const item of demote) {
        if (triangles <= CROWD_BUDGET.maxTriangles) break;
        if (item.z.lod >= 2) continue;
        const before = triangleFor(item.z, item.z.lod);
        item.z.lod += 1;
        triangles += triangleFor(item.z, item.z.lod) - before;
      }
    }
    return triangles;
  }

  animStride(distance) {
    if (distance <= this.close) return 1;
    if (distance <= this.mid) return ANIM_LOD.midStride;
    return ANIM_LOD.farStride;
  }

  label(counts) {
    return `${counts[0]}/${counts[1]}/${counts[2]}`;
  }
}

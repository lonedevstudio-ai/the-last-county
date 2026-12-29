import { LOD_DISTANCES, ANIM_LOD } from '../config.js';

/** Geometry and animation LOD using the spec s12 distance bands. */
export class ZombieLOD {
  constructor() {
    this.close = LOD_DISTANCES.close;
    this.mid = LOD_DISTANCES.mid;
    this.far = LOD_DISTANCES.far;
  }

  geometryLod(distance) {
    if (distance <= this.close) return 0;
    if (distance <= this.mid) return 1;
    return 2;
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

/** Uniform XZ grid for nearby queries (grabs, later AI and streaming). */
export class SpatialGrid {
  constructor(cellSize = 4) {
    this.cellSize = cellSize;
    this.cells = new Map();
  }

  key(ix, iz) {
    return `${ix},${iz}`;
  }

  cellOf(x, z) {
    return [Math.floor(x / this.cellSize), Math.floor(z / this.cellSize)];
  }

  clear() {
    this.cells.clear();
  }

  insert(item, x, z) {
    const [ix, iz] = this.cellOf(x, z);
    const k = this.key(ix, iz);
    let bucket = this.cells.get(k);
    if (!bucket) {
      bucket = [];
      this.cells.set(k, bucket);
    }
    bucket.push(item);
  }

  queryRadius(x, z, radius, out = []) {
    out.length = 0;
    const r = Math.ceil(radius / this.cellSize);
    const [cx, cz] = this.cellOf(x, z);
    const r2 = radius * radius;
    for (let iz = cz - r; iz <= cz + r; iz++) {
      for (let ix = cx - r; ix <= cx + r; ix++) {
        const bucket = this.cells.get(this.key(ix, iz));
        if (!bucket) continue;
        for (const item of bucket) {
          const dx = item.x - x;
          const dz = item.z - z;
          if (dx * dx + dz * dz <= r2) out.push(item);
        }
      }
    }
    return out;
  }
}

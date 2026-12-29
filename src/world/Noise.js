/** Deterministic value noise for terrain and village placement. */
export function hash2(x, z) {
  const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

export function smoothNoise(x, z) {
  const x0 = Math.floor(x);
  const z0 = Math.floor(z);
  const fx = x - x0;
  const fz = z - z0;
  const sx = fx * fx * (3 - 2 * fx);
  const sz = fz * fz * (3 - 2 * fz);
  const n00 = hash2(x0, z0);
  const n10 = hash2(x0 + 1, z0);
  const n01 = hash2(x0, z0 + 1);
  const n11 = hash2(x0 + 1, z0 + 1);
  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sz;
}

const FLATS = [
  [0, 0, 90],
  [-420, 360, 80],
  [240, -180, 140],
  [-180, -420, 50],
  [520, 80, 50],
  [80, 540, 50],
  [-560, -80, 50],
  [480, 420, 70]
];

export function terrainHeight(x, z) {
  let flatten = 0;
  for (const [sx, sz, radius] of FLATS) {
    flatten = Math.max(flatten, Math.max(0, 1 - Math.hypot(x - sx, z - sz) / radius));
  }
  const hills = (smoothNoise(x * 0.012, z * 0.012) - 0.5) * 4.2
    + (smoothNoise(x * 0.035, z * 0.035) - 0.5) * 1.1;
  return hills * (1 - flatten * 0.92);
}

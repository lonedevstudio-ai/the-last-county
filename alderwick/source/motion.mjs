// RatInABox 1.15.3, MIT, Tom M George (2022). See RATINABOX-LICENSE.txt.
// JS specialization of 2D Agent.update with speed_std=0 and no wall forces.
// The village graph constrains the resulting step to the current street.
export const FIELDS = 9,
  DT = 0.1,
  TAU = 0.32,
  SPEED_TAU = 0.7,
  STRENGTH = 4.2
// Each input/output row: x, y, vx, vy, angular speed, drift x, drift y, speed_mean, angular std.
export function stepMotion(data, normal) {
  const gain = (DT * STRENGTH) / SPEED_TAU
  for (let i = 0; i < data.length; i += FIELDS) {
    const w =
      data[i + 4] + ((0 - data[i + 4]) * DT) / TAU + data[i + 8] * Math.sqrt((2 * DT) / TAU) * normal()
    const a = w * DT,
      c = Math.cos(a),
      s = Math.sin(a)
    let u = data[i + 2],
      v = data[i + 3]
    if (!u && !v) u = 1e-8
    const scale = data[i + 7] / Math.sqrt(u * u + v * v)
    const x = (c * u - s * v) * scale,
      y = (s * u + c * v) * scale
    data[i + 4] = w
    data[i + 2] = x + gain * (data[i + 5] - x)
    data[i + 3] = y + gain * (data[i + 6] - y)
    data[i] += DT * data[i + 2]
    data[i + 1] += DT * data[i + 3]
  }
}

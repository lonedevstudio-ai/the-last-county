import { nodes, edges, exits, distance, CHURCH, SURVIVORS, N, ZOMBIES, randomSeed } from './layout.mjs'
import { stepMotion, FIELDS as F, DT } from './motion.mjs'
const L = nodes.length
export const paths = nodes.map((_, i) =>
  Float64Array.from(nodes, (_, j) => (i === j ? 0 : exits[i].includes(j) ? distance(i, j) : Infinity)),
)
for (let k = 0; k < L; k++)
  for (let i = 0; i < L; i++)
    for (let j = 0; j < L; j++) {
      paths[i][j] = Math.min(paths[i][j], paths[i][k] + paths[k][j])
    }
const supply = [1, 3, 6, 8, 11, 14, 16, 19, 21, 23, 25, 32, 37]
export const flags = { FORAGE: 0, FLEE: 1, ROAM: 2, HUNT: 3, SOUND: 4 }
// Positions for both sensing and motion are in map space, never headset space.
export class VillageSim {
  constructor(seed = 392, people = SURVIVORS) {
    this.people = people
    this.zombieSpeed = 1
    this.rand = randomSeed(seed)
    this.tick = 0
    this.noiseUntil = 0
    this.lure = CHURCH
    this.normal = () => Math.sqrt(-2 * Math.log(1 - this.rand())) * Math.cos(2 * Math.PI * this.rand())
    this.data = new Float64Array(F * N)
    // 2 m buckets for local avoidance. One link per agent, no all-pairs zombie scan.
    this.head = new Int16Array(96 * 64)
    this.next = new Int16Array(N)
    this.neighbors = new Uint16Array(N)
    this.separation = new Float32Array(N * 2)
    this.agents = Array.from({ length: N }, (_, i) => {
      const [a, b] = edges[(i * 13 + 4) % edges.length]
      const f = 0.18 + 0.64 * this.rand(),
        j = i * F
      this.data[j] = nodes[a][0] * (1 - f) + nodes[b][0] * f
      this.data[j + 1] = nodes[a][1] * (1 - f) + nodes[b][1] * f
      this.data[j + 2] = (nodes[b][0] - nodes[a][0]) / distance(a, b)
      this.data[j + 3] = (nodes[b][1] - nodes[a][1]) / distance(a, b)
      return {
        a,
        b,
        goal: -1,
        threat: -1,
        until: 0,
        mode: i < this.people ? 0 : 2,
        speed: 1,
        progress: f,
        disperse: 0,
      }
    })
    this.resize(ZOMBIES)
  }
  resize(count) {
    this.count = this.people + Math.max(1, Math.min(ZOMBIES, count | 0))
    this.active = this.data.subarray(0, this.count * F)
  }
  bell(node = CHURCH) {
    this.lure = node
    this.noiseUntil = this.tick + 180
  }
  // Snapshot the entire population before making decisions to avoid update-order bias.
  plan() {
    const d = this.data,
      all = this.agents
    for (let i = 0; i < this.count; i++) {
      const h = all[i],
        j = i * F,
        friendly = i < this.people
      if (h.busy) {
        d[j + 5] = d[j + 6] = d[j + 7] = d[j + 8] = 0
        continue
      }
      let best = friendly ? 16 * 16 : 21 * 21,
        near = -1
      for (let t = friendly ? this.people : 0, end = friendly ? this.count : this.people; t < end; t++) {
        if (all[t].safe) continue
        const x = d[t * F] - d[j],
          y = d[t * F + 1] - d[j + 1],
          r = x * x + y * y
        // A nearby noise or movement in their forward arc can alert a
        // zombie. Neither bypasses solid walls.
        if (!friendly && r > 36 && this.sight) {
          const u = d[j + 2],
            v = d[j + 3]
          if (x * u + y * v < 0.24 * Math.sqrt(r * (u * u + v * v))) continue
        }
        if (r < best && (!this.sight || this.sight(d[j], d[j + 1], d[t * F], d[t * F + 1]))) {
          near = t
          best = r
        }
      }
      const old = h.mode
      if (near >= 0) {
        h.threat = near
        h.until = this.tick + (friendly ? 32 : 55)
        const target = all[near]
        h.last = target.progress < 0.5 ? target.a : target.b
      }
      if (friendly) {
        if (this.tick < h.until) {
          h.mode = flags.FLEE
          h.goal = h.last
          h.speed = 4.1
        } else {
          h.mode = flags.FORAGE
          h.speed = 1.78
          if (old !== h.mode || h.goal === -1 || h.goal === h.a)
            h.goal = supply[Math.floor(this.rand() * supply.length)]
        }
      } else if (h.disperse > this.tick) {
        h.mode = flags.ROAM
        h.speed = 1.45
        if (h.goal === h.a) h.goal = Math.floor(this.rand() * L)
      } else if (this.noiseUntil > this.tick && (near < 0 || best > 36)) {
        h.mode = flags.SOUND
        h.goal = this.lure
        h.speed = 2.6
      } else if (this.tick < h.until) {
        h.mode = flags.HUNT
        h.goal = h.last
        h.speed = 2.85
      } else {
        h.mode = flags.ROAM
        h.speed = 0.93
        if (old !== h.mode || h.goal < 0 || h.goal === h.a) h.goal = Math.floor(this.rand() * L)
      }
      if (!friendly) h.speed *= this.zombieSpeed * (h.baseSpeed || 1)
      // Reverse mid-street if a threat or goal moves behind us.
      if (this.tick % 4 === 0 || old !== h.mode) {
        const length = distance(h.a, h.b)
        let viaA = paths[h.a][h.goal] + h.progress * length
        let viaB = paths[h.b][h.goal] + (1 - h.progress) * length
        if (near >= 0 && (h.mode === 1 || h.mode === 3)) {
          const ax = nodes[h.a],
            bx = nodes[h.b],
            tx = d[near * F],
            ty = d[near * F + 1]
          const along = ((tx - d[j]) * (bx[0] - ax[0]) + (ty - d[j + 1]) * (bx[1] - ax[1])) / length
          if (Math.abs(along) > 1.2 && Math.abs(along) > Math.sqrt(best) * 0.55) {
            viaA = along
            viaB = -along
          }
        }
        if (h.mode === 1 ? viaA > viaB + 1 : viaA + 1 < viaB) {
          const a = h.a
          h.a = h.b
          h.b = a
          h.progress = 1 - h.progress
        }
      }
      const dest = nodes[h.b],
        dx = dest[0] - d[j],
        dy = dest[1] - d[j + 1],
        s = h.speed / Math.max(0.05, Math.sqrt(dx * dx + dy * dy))
      d[j + 5] = dx * s
      d[j + 6] = dy * s
      d[j + 7] = h.speed
      d[j + 8] = friendly ? 1.25 : 2.5
    }
    return this.active
  }
  separate() {
    const d = this.data,
      head = this.head,
      next = this.next,
      force = this.separation,
      near = this.neighbors
    head.fill(-1)
    force.fill(0)
    near.fill(0)
    for (let i = 0; i < this.count; i++) {
      if (this.agents[i].busy) continue
      const x = d[i * F],
        y = d[i * F + 1],
        b = (x >> 1) + 96 * (y >> 1)
      for (let row = b - 96; row <= b + 96; row += 96)
        for (let k = row - 1; k <= row + 1; k++) {
          for (let j = head[k]; j >= 0; j = next[j]) {
            const dx = x - d[j * F],
              dy = y - d[j * F + 1],
              r2 = dx * dx + dy * dy
            if (r2 >= 4) continue
            near[i]++
            near[j]++
            if (r2 > 1.96) continue
            const r = Math.sqrt(r2) || 0.001,
              m = (0.34 * (1.4 - r)) / r
            force[i * 2] += m * dx
            force[i * 2 + 1] += m * dy
            force[j * 2] -= m * dx
            force[j * 2 + 1] -= m * dy
          }
        }
      next[i] = head[b]
      head[b] = i
    }
    for (let i = 0; i < this.count; i++) {
      const x = force[2 * i],
        y = force[2 * i + 1],
        a = this.agents[i]
      const m = Math.min(1, 0.22 / Math.max(0.001, Math.sqrt(x * x + y * y)))
      d[i * F] += m * x
      d[i * F + 1] += m * y
      if (i >= this.people && near[i] >= 4 && a.disperse <= this.tick && this.rand() < 0.14) {
        a.disperse = this.tick + 90 + Math.floor(this.rand() * 140)
        a.goal = Math.floor(this.rand() * L)
      }
    }
  }
  commit() {
    this.separate()
    const d = this.data
    for (let i = 0; i < this.count; i++) {
      if (this.agents[i].busy) continue
      const j = i * F,
        h = this.agents[i],
        a = nodes[h.a],
        b = nodes[h.b]
      const dx = b[0] - a[0],
        dy = b[1] - a[1],
        len = Math.sqrt(dx * dx + dy * dy)
      const t = (h.progress = Math.max(
        0,
        Math.min(1, ((d[j] - a[0]) * dx + (d[j + 1] - a[1]) * dy) / (len * len)),
      ))
      const x = a[0] + t * dx,
        y = a[1] + t * dy
      const off = Math.hypot(d[j] - x, d[j + 1] - y)
      if (off > 1.05) {
        d[j] = x + ((d[j] - x) * 1.05) / off
        d[j + 1] = y + ((d[j + 1] - y) * 1.05) / off
      }
      if ((1 - t) * len < 0.19 + h.speed * DT) {
        const prev = h.a
        h.a = h.b
        let next = prev,
          score = -Infinity
        for (const n of exits[h.a]) {
          const cost = paths[n][h.goal],
            span = distance(h.a, n)
          // Prefer streets that increase distance from danger. Avoid instant U-turns.
          const value =
            (h.mode === 1 ? cost - 0.45 * span : -(cost + span)) - (n === prev ? 3 : 0) + this.rand() * 0.5
          if (value > score) {
            next = n
            score = value
          }
        }
        h.b = next
        h.progress = 0
      }
    }
    this.tick++
  }
  advance() {
    this.plan()
    stepMotion(this.active, this.normal)
    this.commit()
  }
  snapshot(people, zombies) {
    let fleeing = 0,
      hunting = 0
    for (let i = 0; i < this.count; i++) {
      const j = i * F,
        k = i < this.people ? i * 4 : (i - this.people) * 4
      const out = i < this.people ? people : zombies
      out[k] = this.data[j]
      out[k + 1] = this.data[j + 1]
      out[k + 2] = Math.atan2(-this.data[j + 3], this.data[j + 2])
      const a = this.agents[i]
      const mode = (out[k + 3] = a.dead ? -1 : a.riseUntil ? 7 - (a.riseUntil - this.tick) / 30 : a.mode)
      if (mode === 1) fleeing++
      if (mode === 3) hunting++
    }
    this.fleeing = fleeing
    this.hunting = hunting
  }
}

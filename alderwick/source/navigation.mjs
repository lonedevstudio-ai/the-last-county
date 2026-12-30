// Village metres, matching layout.mjs and the painted board. A coarse graph
// keeps searches cheap. A separate half-metre mask checks each actual segment.
import { W, H, nodes, edges, river } from './layout.mjs'
const cols = W / 2,
  rows = H / 2,
  N = cols * rows
const x = (i) => 1 + 2 * (i % cols),
  y = (i) => 1 + 2 * Math.floor(i / cols)
const idx = (x, y) => Math.floor(x * 2) + Math.floor(y * 2) * W * 2
const sq = (x, y) => x * x + y * y
export const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
let cache
export function terrain(buildings, trees = []) {
  const key = JSON.stringify([buildings, trees])
  if (cache?.key === key) return cache
  const walls = new Uint16Array(4 * W * H),
    blocked = new Uint8Array(walls.length)
  for (let j = 0; j < H * 2; j++) {
    const py = (j + 0.5) / 2
    for (let i = 0; i < W * 2; i++) {
      const px = (i + 0.5) / 2
      if (Math.abs(px - river(py)) < 5.1 && Math.abs(py - 34) > 1.55 && Math.abs(py - 91) > 1.55)
        blocked[i + j * W * 2] = 1
    }
  }
  function box(b) {
    const c = Math.cos(b.angle),
      s = Math.sin(b.angle),
      r = Math.hypot(b.w, b.h) / 2 + 1
    for (let j = Math.floor((b.y - r) * 2); j <= (b.y + r) * 2; j++)
      for (let i = Math.floor((b.x - r) * 2); i <= (b.x + r) * 2; i++) {
        const dx = (i + 0.5) / 2 - b.x,
          dy = (j + 0.5) / 2 - b.y
        const u = Math.abs(dx * c + dy * s) - b.w * 0.5,
          v = Math.abs(-dx * s + dy * c) - b.h * 0.5
        if (u < 0.38 && v < 0.38) blocked[i + W * 2 * j] = 1
        if (u <= 0 && v <= 0) walls[i + W * 2 * j] = b.id + 1
      }
  }
  buildings.forEach(box)
  box({ id: 0, x: 74, y: 51, w: 4.4, h: 5, angle: 0 })
  for (const [a, b] of trees)
    for (let j = -2; j <= 2; j++)
      for (let i = -2; i <= 2; i++) {
        const u = Math.floor(a * 2) + i,
          v = Math.floor(b * 2) + j
        if (sq((u + 0.5) / 2 - a, (v + 0.5) / 2 - b) < 0.68 ** 2) blocked[u + W * 2 * v] = 1
      }
  function sight(ax, ay, bx, by, ignore = -1) {
    const n = Math.ceil(2.5 * Math.max(Math.abs(bx - ax), Math.abs(by - ay)))
    const dx = (bx - ax) / n,
      dy = (by - ay) / n
    for (let i = 1; i < n; i++) {
      const k = walls[idx(ax + i * dx, ay + i * dy)]
      if (k && k !== ignore + 1) return false
    }
    return true
  }
  function clear(ax, ay, bx, by, exit = false) {
    const n = Math.max(1, Math.ceil(4 * Math.max(Math.abs(bx - ax), Math.abs(by - ay))))
    const dx = (bx - ax) / n,
      dy = (by - ay) / n
    for (let i = 0; i <= n; i++) {
      if (!blocked[idx(ax + dx * i, ay + dy * i)]) exit = false
      else if (!exit) return false
    }
    return !exit
  }
  const road = new Uint8Array(N),
    valid = new Uint8Array(N),
    links = Array.from({ length: N }, () => [])
  const points = Array.from({ length: N }, (_, i) => [x(i), y(i)])
  for (let i = 0; i < N; i++) {
    const [a, b] = points[i]
    if (blocked[idx(a, b)]) continue
    valid[i] = 1
    for (const [u, v] of edges) {
      const [ax, ay] = nodes[u],
        dx = nodes[v][0] - ax,
        dy = nodes[v][1] - ay
      const t = Math.min(1, Math.max(0, ((a - ax) * dx + (b - ay) * dy) / sq(dx, dy)))
      if (sq(a - ax - t * dx, b - ay - t * dy) < 4) {
        road[i] = 1
        break
      }
    }
    for (const k of [i - 1, i - cols - 1, i - cols, i - cols + 1]) {
      if (!valid[k] || Math.abs(x(k) - a) > 2 || !clear(a, b, x(k), y(k))) continue
      links[i].push(k)
      links[k].push(i)
    }
  }
  function nearest(p) {
    const [a, b] = p,
      ix = Math.floor(a / 2),
      iy = Math.floor(b / 2)
    let winner = -1,
      best = Infinity
    for (let r = 1; r <= 8 && winner < 0; r++)
      for (let j = Math.max(iy - r, 0); j <= Math.min(iy + r, rows - 1); j++)
        for (let i = Math.max(ix - r, 0); i <= Math.min(ix + r, cols - 1); i++) {
          const k = i + j * cols,
            d = sq(x(k) - a, y(k) - b)
          if (!links[k].length || d >= best || !clear(a, b, x(k), y(k), true)) continue
          winner = k
          best = d
        }
    return winner
  }
  const doors = buildings.map((b) => {
    const s = Math.sin(b.angle),
      c = Math.cos(b.angle)
    const options = [-1, 1].map((sign) => [b.x - sign * s * (b.h / 2 + 1), b.y + sign * c * (b.h / 2 + 1)])
    const ok = options.filter((p) => !blocked[idx(...p)])
    return ok.length ? ok : [points[nearest([b.x, b.y])]]
  })
  // Reuse the priority queue and sparse scratch arrays across survivors.
  const cost = new Float64Array(N),
    parent = new Int32Array(N),
    risk = new Float32Array(N)
  const heap = [],
    scores = []
  function push(k, f) {
    let i = heap.length
    while (i) {
      const up = (i - 1) >> 1
      if (scores[up] <= f) break
      heap[i] = heap[up]
      scores[i] = scores[up]
      i = up
    }
    heap[i] = k
    scores[i] = f
  }
  function pop() {
    const first = heap[0],
      last = heap.pop(),
      score = scores.pop()
    if (heap.length) {
      let i = 0
      for (;;) {
        let child = 2 * i + 1
        if (child >= heap.length) break
        if (child + 1 < heap.length && scores[child + 1] < scores[child]) child++
        if (scores[child] >= score) break
        heap[i] = heap[child]
        scores[i] = scores[child]
        i = child
      }
      heap[i] = last
      scores[i] = score
    }
    return first
  }
  function danger(a, b, threats) {
    let penalty = 0
    for (const z of threats) {
      const d = sq(z.x - a, z.y - b)
      if (d > 23 * 23 || !sight(z.x, z.y, a, b)) continue
      const exposed =
        (!z.vx && !z.vy) || (a - z.x) * z.vx + (b - z.y) * z.vy >= 0.24 * Math.sqrt(d * sq(z.vx, z.vy))
      penalty +=
        d < 25
          ? 90
          : d < 64
            ? 34
            : d < 121
              ? 14
              : !exposed
                ? d < 196
                  ? 2
                  : 0.45
                : d < 225
                  ? 8
                  : d < 441
                    ? 4
                    : 0.8
    }
    return penalty
  }
  // For cover, search locally for somewhere that breaks sight. Otherwise
  // route to a physical goal, pricing exposure as well as travel distance.
  function plan(start, goal, threats, motor = false) {
    const from = nearest(start),
      to = goal ? nearest(goal) : -1
    if (from < 0 || (goal && to < 0)) return []
    if (goal && !threats.length && distance(start, goal) < 5 && clear(...start, ...goal)) return [goal]
    heap.length = scores.length = 0
    cost.fill(Infinity)
    risk.fill(-1)
    cost[from] = 0
    parent[from] = -1
    const weight = (k) => (risk[k] < 0 ? (risk[k] = danger(x(k), y(k), threats)) : risk[k])
    let end = -1,
      best = Infinity
    push(from, 0)
    while (heap.length) {
      const k = pop()
      if (cost[k] < 0) continue
      if (k === to) {
        end = k
        break
      }
      const a = x(k),
        b = y(k),
        g = cost[k]
      if (!goal) {
        const r2 = sq(a - start[0], b - start[1])
        if (r2 > 25 * 25) continue
        let nearest = 26
        for (const z of threats) nearest = Math.min(nearest, Math.sqrt(sq(a - z.x, b - z.y)))
        const score = weight(k) * 16 + g * 0.18 - 2.3 * nearest + (r2 < 49 ? 37 : 0)
        if (score < best) {
          best = score
          end = k
        }
        if (nearest > 14 && weight(k) === 0) break
      }
      cost[k] = -1
      for (const n of links[k]) {
        if (cost[n] < 0) continue
        const length = x(n) === a || y(n) === b ? 2 : Math.SQRT2 * 2
        const f = g + length * ((road[n] ? 1 : motor ? 3.6 : 1.32) + weight(n))
        if (cost[n] <= f) continue
        cost[n] = f
        parent[n] = k
        push(n, f + (goal ? Math.sqrt(sq(x(n) - x(to), y(n) - y(to))) : 0))
      }
    }
    if (end < 0) return []
    const path = []
    for (let k = end; k >= 0; k = parent[k]) path.push(points[k])
    path.reverse()
    if (goal) path.push(goal)
    // Remove redundant bends, but never straighten a deliberate detour.
    let p = start
    const out = []
    for (let i = 0; i < path.length; i++) {
      let top = i
      for (let j = Math.min(i + 4, path.length - 1); j > i; j--) {
        const b = path[j]
        if (!clear(...p, ...b)) continue
        if (
          threats.length &&
          danger((p[0] + b[0]) / 2, (p[1] + b[1]) / 2, threats) > danger(...path[i], threats)
        )
          continue
        top = j
        break
      }
      p = path[top]
      i = top
      if (distance(p, out.at(-1) || start) > 0.04) out.push(p)
    }
    return out
  }
  return (cache = { key, doors, plan, clear, sight, danger, blocked, idx, points, nearest, links })
}

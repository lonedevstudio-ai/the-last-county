// Coordinates are in village metres from the north-west corner.
// Cartography, bridge placement, pathfinding and the minimap use this same graph.
export const W = 192,
  H = 128,
  U = 0.003,
  CHURCH = 10
export const nodes = [
  [8, 49],
  [27, 41],
  [48, 37],
  [58, 18],
  [84, 22],
  [108, 14],
  [115, 34],
  [147, 34],
  [164, 20],
  [182, 31],
  [86, 60],
  [54, 62],
  [24, 72],
  [17, 102],
  [42, 105],
  [59, 89],
  [81, 91],
  [97, 111],
  [112, 91],
  [147, 91],
  [165, 74],
  [174, 104],
  [183, 59],
  [108, 62],
  [87, 39],
  [150, 55],
  [69, 60],
  [71, 39],
  [30, 18],
  [102, 38],
  [110, 75],
  [40, 66],
  [80, 114],
  [66, 90],
  [159, 110],
  [158, 44],
  [164, 57],
  [45, 86],
]
export const roads = [
  [0, 1, 2, 27, 24, 29, 6, 7, 35, 36, 22],
  [3, 2, 11, 15, 33, 16, 18, 19, 20, 36],
  [4, 24, 10, 16, 32],
  [12, 31, 11, 26, 10, 23, 30, 18, 17],
  [1, 12, 13, 14, 15],
  [14, 32, 17],
  [3, 4, 5, 6],
  [6, 29, 23],
  [7, 8, 9, 22],
  [7, 25, 36],
  [25, 19, 34, 21, 20],
  [20, 22],
  [27, 26, 33],
  [28, 1],
  [28, 3],
  [31, 37, 15],
  [37, 12],
]
// Duplicate spans are drawn and traversed only once.
export const edges = []
export const exits = nodes.map(() => [])
for (const path of roads)
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i]
    if (exits[a].includes(b)) continue
    edges.push([a, b])
    exits[a].push(b)
    exits[b].push(a)
  }
export function river(y) {
  return 131 + 3.9 * Math.sin(y * 0.088) + 2.6 * Math.sin(y * 0.169 + 0.4)
}
export function distance(a, b) {
  return Math.hypot(nodes[a][0] - nodes[b][0], nodes[a][1] - nodes[b][1])
}
export const SURVIVORS = 36,
  ZOMBIES = 300,
  N = SURVIVORS + ZOMBIES,
  TICK = 100
export function randomSeed(s) {
  const next = () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0
    return s / 4294967296
  }
  next.state = () => s >>> 0
  return next
}

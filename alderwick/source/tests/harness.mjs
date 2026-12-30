import { buildBoard } from '../board.mjs'
import { sectors } from '../economy.mjs'
import assert from 'node:assert/strict'
global.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => {} }) }) }
export const { buildings, trees } = buildBoard()
global.self = global
export let m, step, enabled
global.postMessage = (v) => (m = v)
global.setInterval = (fn) => {
  enabled = true
  step = fn
  return 1
}
global.clearInterval = () => {
  enabled = false
}
await import('../worker.mjs')
export const msg = (data) => onmessage({ data })
export const start = (save, level = 'Easy') => msg({ start: true, active: true, level, save, buildings, trees })
export const order = (id, op, more = {}) => msg({ command: { id, op, ...more } })
export const read = () => {
  msg({ save: true })
  return structuredClone(m.save)
}
export const advance = (n) => {
  for (let i = 0; i < n; i++) step()
}
export function fixture() {
  start()
  const v = read()
  for (const a of v.agents) a.cool = 1e8
  v.s.settings.family.growth = false
  return v
}
export function site(v, id, sector = -1, rank = 1, local = {}) {
  const q = v.s.sites[id]
  Object.assign(q, {
    owned: true,
    threat: 0,
    wall: 1,
    integrity: 150,
    sector,
    rank: sector < 0 ? 0 : rank,
    bench: sectors[sector]?.stations.map(() => rank) || [],
    local,
  })
  return q
}
export function until(fn, n = 3000) {
  for (let k = 0; k < n; k++) {
    if (fn()) return
    step()
  }
  assert(fn(), 'timeout ' + fn.toString() + ' ' + m.s.log.join('|'))
}

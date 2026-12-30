import * as T from '../three.mjs'
import { immersive } from '../xr.mjs'
import { controllers } from '../controls.mjs'
import { MapGrab, SurfaceIndex } from '../surface.mjs'
import { buildBoard } from '../board.mjs'
import assert from 'node:assert/strict'
const printed = []
global.document = {
  createElement: () => ({
    getContext: () =>
      new Proxy({}, { get: (o, k) => (k === 'fillText' ? (text) => printed.push(text) : () => {}) }),
  }),
}
const scene = new T.Scene(),
  board = buildBoard()
scene.add(board.root)
const g = {
  live: true,
  mode: '',
  xr: true,
  id: -1,
  watch: { v: [0, 0, 0, 0, 0, 0], side: 0 },
  time: '12:44',
  summary: '5 free',
}
let opened = 0,
  chosen = 0
const vr = immersive(scene, board, () => g, {
  open() {
    opened++
    g.mode = 'overview'
  },
  choose() {
    chosen++
  },
})
const grab = new MapGrab(board.root)
const ui = {
  frame: vr.frame,
  map: () => !g.mode,
  adjust() {
    g.mode = 'watch'
  },
  back() {
    g.mode = ''
  },
  vibrate: () => false,
}
const ctrl = controllers(
  scene,
  new T.PerspectiveCamera(),
  { xr: { getReferenceSpace: () => ({}) } },
  board.root,
  grab,
  new SurfaceIndex(board.root, board.colliders),
  () => {},
  ui,
)
const V = T.Vector3,
  Q = T.Quaternion
const sources = ['left', 'right'].map((handedness, i) => ({
  handedness,
  gamepad: { buttons: Array.from({ length: 6 }, () => ({ value: 0, pressed: false })) },
  gripSpace: { position: new V(i ? 1 : -1, 0, -0.3), orientation: new Q() },
}))
const frame = {
  session: { visibilityState: 'visible', inputSources: sources },
  getViewerPose: () => ({ transform: { position: new V(), orientation: new Q() } }),
  getPose: (transform) => ({ transform }),
}
let time = 0
function step() {
  ctrl.xr(frame, (time += 100), 0.1)
}
ctrl.start()
step()
const left = sources[0],
  right = sources[1]
left.gamepad.buttons[5].pressed = true
step()
assert.equal(g.mode, 'watch')
left.gamepad.buttons[5].pressed = false
right.gamepad.buttons[5].pressed = true
step()
assert.equal(g.mode, '')
right.gamepad.buttons[5].pressed = false
const mount = ctrl.hands[0].hand.root.children.at(-1)
const normal = new V(0, -1, 0).transformDirection(mount.matrixWorld)
left.gripSpace.orientation.setFromUnitVectors(normal, new V(0, 1, 0))
for (let i = 0; i < 10; i++) step()
assert.equal(opened, 0)
g.mode = 'overview'
step()
vr.draw('Settlement', 'Overview', [{ label: 'Stockpile', sub: 'Wood', style: 'primary' }], '')
const panel = scene.children.find((m) => m.geometry?.parameters.width === 0.4)
assert(panel.visible)
const dest = panel.localToWorld(
  new V(
    0,
    0.4 * (0.5 - (panel.userData.rects[0][0] + panel.userData.rects[0][1]) / 2 / panel.userData.height),
    0,
  ),
)
const tip = ctrl.hands[1].hand.indexTip(new V())
right.gripSpace.position.add(dest.sub(tip))
step()
assert.equal(chosen, 1)
step()
assert.equal(chosen, 1)
console.log('Y watch settings, B close, disabled wrist flip and fingertip menu selection passed')

import { daytime } from '../economy.mjs'
for (const t of [0, 5999, 6000, 7679, 7680, 10199, 10200]) {
  printed.length = 0
  g.time = daytime(t).label
  step()
  assert(printed.includes(g.time.slice(-5)))
  console.log('watch screen', g.time.slice(-5))
}

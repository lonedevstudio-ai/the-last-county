import * as T from './three.mjs'
import { makeHand } from './hands.mjs'
import { followGrip } from './surface.mjs'

const $ = (id) => document.getElementById(id),
  up = new T.Vector3(0, 1, 0)
const base = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -0.74)
export const offsets = [
  [5, -10, 35, -24, -9, 10],
  [-5, 10, 50, -24, 9, -10],
]
export function controllers(scene, camera, renderer, board, grab, index, bell, ui) {
  const hands = ['left', 'right'].map((side, i) => {
    const mount = new T.Group(),
      hand = makeHand(side)
    scene.add(mount)
    mount.add(hand.root)
    mount.visible = false
    const cursor = new T.Mesh(
      new T.SphereGeometry(0.007, 10, 6),
      new T.MeshBasicMaterial({ color: 0xffc16b }),
    )
    cursor.visible = false
    scene.add(cursor)
    return {
      mount,
      hand,
      cursor,
      point: new T.Vector3(),
      tip: new T.Vector3(i ? -0.014 : 0.014, -0.008, -0.052),
      grip: 0,
      aiming: false,
      source: null,
      buttons: [false, false],
      locked: false,
      tracked: false,
    }
  })
  const yaw = new T.Quaternion(),
    forward = new T.Vector3(),
    origin = new T.Vector3(),
    viewerQ = new T.Quaternion()
  let spawn = true
  function clear() {
    grab.clear()
    for (const h of hands) {
      h.mount.visible = false
      h.cursor.visible = false
      h.aiming = false
      h.down = false
      h.was = true
      h.source = null
      h.buttons.fill(false)
      h.locked = false
      h.tracked = false
    }
  }
  function start() {
    clear()
    spawn = true
  }
  function button(i, j) {
    if (!i && !j) {
      spawn = true
      grab.clear()
      hands.forEach((h) => (h.locked = true))
      ui.recenter()
    } else if (!i) ui.adjust()
    else if (j) ui.back()
    else bell()
  }
  const matrix = (i) => (hands[i].tracked ? hands[i].hand.root.matrixWorld : null)
  function xr(frame, now, dt) {
    const space = renderer.xr.getReferenceSpace(),
      view = frame.getViewerPose(space)
    if (!view || frame.session.visibilityState === 'hidden') {
      clear()
      ui.hidePointers?.()
      return
    }
    hands[0].tracked = hands[1].tracked = false
    for (const src of frame.session.inputSources) {
      const i = src.handedness === 'left' ? 0 : src.handedness === 'right' ? 1 : -1
      if (i < 0 || !src.gripSpace || !src.gamepad) continue
      const pose = frame.getPose(src.gripSpace, space)
      if (!pose) continue
      const h = hands[i],
        g = src.gamepad,
        b = g.buttons,
        m = h.mount
      if (h.source !== src) {
        grab.release(i)
        h.locked = (b[1]?.value || 0) > 0.32
        h.was = true
      }
      followGrip(m, pose.transform, dt, h.source !== src || dt > 0.08)
      h.tracked = m.visible = true
      h.source = src
      for (let j = 0; j < 2; j++) {
        const pressed = !!b[j + 4]?.pressed
        if (pressed && !h.buttons[j]) button(i, j)
        h.buttons[j] = pressed
      }
      h.grip = b[1]?.value || 0
      h.edge = !h.down && h.grip >= 0.55
      h.down = h.grip >= 0.55 || (h.down && h.grip >= 0.32)
      const thumb = !!(b[3]?.touched || b[3]?.pressed)
      h.aiming = h.down && thumb && !grab.slots[i].held
      // Trigger clicks are independent of the visible hand. The index always points.
      const trigger = b[0]?.value || 0
      h.trigger = trigger >= 0.55 || (h.was && trigger >= 0.32)
      h.click = h.trigger && !h.was
      h.was = h.trigger
      h.hand.pose(0, h.grip, thumb ? 1 : 0, offsets[i])
      h.hand.root.updateWorldMatrix(true, false)
    }
    if (spawn) {
      const t = view.transform,
        q = t.orientation
      viewerQ.set(q.x, q.y, q.z, q.w)
      forward.set(0, 0, -1).applyQuaternion(viewerQ)
      yaw.setFromAxisAngle(up, Math.atan2(-forward.x, -forward.z))
      board.position.set(0, -0.245, -0.435).applyQuaternion(yaw).add(origin.copy(t.position))
      board.quaternion.copy(yaw).multiply(base)
      board.scale.setScalar(1)
      spawn = false
    }
    for (let i = 0; i < 2; i++) {
      const h = hands[i]
      h.cursor.visible = false
      if (!h.tracked) {
        h.aiming = false
        h.down = false
        h.was = true
        h.source = null
        h.mount.visible = false
        grab.release(i)
        h.buttons.fill(false)
      } else if (h.grip < 0.32) {
        grab.release(i)
        h.locked = false
      }
    }
    grab.move(matrix(0), matrix(1))
    if (ui.map())
      for (let i = 0; i < 2; i++) {
        const h = hands[i]
        if (!h.tracked || h.locked || h.aiming) continue
        const slot = grab.slots[i],
          p = h.cursor.position
        if (slot.held) p.copy(slot.local).applyMatrix4(board.matrixWorld)
        else {
          h.point.copy(h.tip).applyMatrix4(matrix(i))
          if (!index.nearest(h.point, 0.046, p)) continue
          if (h.edge && grab.begin(i, matrix(i), p)) {
            const actuator = h.source.gamepad.hapticActuators?.[0]
            if (ui.vibrate() && actuator?.pulse) actuator.pulse(0.25, 26)?.catch(() => {})
          }
        }
        h.cursor.material.color.setHex(slot.held ? 0x49ffd8 : 0xffbf63)
        h.cursor.visible = slot.held
      }
    ui.frame(hands, view, frame, space, grab.count, now, index)
  }
  return { xr, start, clear, hands }
}
export function pointerControls(canvas, camera, root, grab, tap, hover) {
  const ray = new T.Raycaster(),
    uv = new T.Vector2(),
    p = new T.Vector3(),
    plane = new T.Plane(new T.Vector3(0, 0, 1), 0)
  const records = [0, 1].map(() => ({ id: null, m: new T.Matrix4(), point: new T.Vector3(), angle: 0 }))
  function point(e) {
    const r = canvas.getBoundingClientRect()
    uv.set((2 * (e.clientX - r.left)) / r.width - 1, 1 - (2 * (e.clientY - r.top)) / r.height)
    ray.setFromCamera(uv, camera)
    return ray.ray.intersectPlane(plane, p)
  }
  function labels() {
    $('scale').textContent = Math.round(root.scale.x * 100) + '%'
  }
  function clear() {
    hover(null)
    grab.clear()
    for (const rec of records) rec.id = null
  }
  function home() {
    clear()
    root.position.set(0, 0, 0)
    root.rotation.set(0, 0, 0)
    root.scale.setScalar(1)
    labels()
  }
  function zoom(step, center) {
    clear()
    const scale = Math.min(grab.max, Math.max(grab.min, root.scale.x * step))
    root.position
      .sub(center)
      .multiplyScalar(scale / root.scale.x)
      .add(center)
    root.scale.setScalar(scale)
    labels()
  }
  function move() {
    grab.move(records[0].id === null ? null : records[0].m, records[1].id === null ? null : records[1].m)
    labels()
  }
  canvas.oncontextmenu = (e) => e.preventDefault()
  canvas.onpointerdown = (e) => {
    const i = records.findIndex((a) => a.id === null)
    if (i < 0 || !point(e)) return
    root.updateWorldMatrix(true, false)
    const a = records[i]
    a.point.copy(p)
    const local = root.worldToLocal(p)
    if (Math.abs(local.x) > 0.292 || Math.abs(local.y) > 0.196) return
    a.m.makeTranslation(a.point)
    if (!grab.begin(i, a.m, a.point)) return
    a.id = e.pointerId
    a.startX = e.clientX
    a.startY = e.clientY
    a.tap = e.button === 0
    if (grab.count > 1) records.forEach((r) => (r.tap = false))
    a.turn = e.button === 2 || e.shiftKey
    hover(a.tap ? ray : null)
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointerleave = () => hover(null)
  canvas.onpointermove = (e) => {
    const a = records.find((b) => b.id === e.pointerId)
    if (!point(e)) return
    if (!a) {
      if (!grab.count) hover(ray)
      return
    }
    if (Math.hypot(e.clientX - a.startX, e.clientY - a.startY) > 6) a.tap = false
    if (!a.tap) hover(null)
    if (a.turn) a.m.makeRotationZ((a.startX - e.clientX) * 0.011).setPosition(a.point)
    else a.m.makeTranslation(p)
    move()
  }
  canvas.onpointerup =
    canvas.onpointercancel =
    canvas.onlostpointercapture =
      (e) => {
        const i = records.findIndex((b) => b.id === e.pointerId)
        if (i < 0) return
        hover(null)
        if (records[i].tap && e.type === 'pointerup' && point(e)) tap(ray)
        records[i].id = null
        grab.release(i)
      }
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      if (point(e)) zoom(Math.exp(-e.deltaY * 0.0014), p)
    },
    { passive: false },
  )
  $('more').onclick = () => zoom(1.2, root.position.clone())
  $('less').onclick = () => zoom(1 / 1.2, root.position.clone())
  $('rotate').onclick = () => {
    clear()
    root.rotateZ(-Math.PI / 6)
  }
  $('home').onclick = home
  return { clear, home }
}

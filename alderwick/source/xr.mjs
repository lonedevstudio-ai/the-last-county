import * as T from './three.mjs'
import { fingerLaser } from './laser.mjs'
import { holo } from './hologram.mjs'
import { drawReadout } from './readout.mjs'
export function immersive(scene, board, get, act) {
  const v = () => new T.Vector3(),
    p = v(),
    right = v(),
    eye = v(),
    rot = new T.Quaternion()
  function screen(w, h, size) {
    const c = document.createElement('canvas')
    c.width = c.height = size
    const tex = new T.CanvasTexture(c)
    tex.colorSpace = T.SRGBColorSpace
    tex.generateMipmaps = false
    tex.minFilter = T.LinearFilter
    const mesh = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: T.DoubleSide }),
    )
    mesh.renderOrder = 110
    mesh.visible = false
    scene.add(mesh)
    return [mesh, c.getContext('2d'), tex]
  }
  const [panel, c, tex] = screen(0.4, 0.4, 1024),
    [readout, reference, refTex] = screen(0.426, 0.426, 1024),
    [face, ctx, ft] = screen(0.054, 0.054, 256)
  // A separate presentation transform leaves the user's map pose and scale intact.
  const stage = new T.Group()
  stage.name = 'Map clearance'
  scene.add(stage)
  stage.add(board.root)
  panel.name = 'Alderwick hologram'
  panel.material.toneMapped = false
  panel.material.depthTest = false
  panel.material.forceSinglePass = true
  panel.userData.height = 1024
  const rail = new T.BufferGeometry().setFromPoints([
    v().set(-0.204, 0.16, -0.008),
    v().set(-0.204, -0.202, -0.008),
    v().set(-0.204, -0.202, -0.008),
    v().set(0.15, -0.202, -0.008),
    v().set(0.204, -0.16, -0.008),
    v().set(0.204, 0.202, -0.008),
    v().set(0.204, 0.202, -0.008),
    v().set(-0.15, 0.202, -0.008),
  ])
  const edge = new T.LineSegments(
    rail,
    new T.LineBasicMaterial({
      color: 0x69fcff,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
    }),
  )
  edge.renderOrder = 109
  panel.add(edge)
  readout.name = 'Alignment reference'
  const sheet = refTex.image
  sheet.id = 'alignment'
  sheet.hidden = true
  sheet.setAttribute?.('role', 'img')
  sheet.setAttribute?.(
    'aria-label',
    'Current left and right laser and wristwatch position and rotation settings',
  )
  document.body?.appendChild(sheet)
  const lasers = ['Left', 'Right'].map((side) => fingerLaser(scene, board, panel, side))
  const mount = new T.Group(),
    caseObj = new T.Group()
  mount.add(caseObj)
  caseObj.add(face)
  face.visible = true
  face.position.z = 0.007
  function box(parent, w, h, d, x, y, z, col) {
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshLambertMaterial({ color: col }))
    m.position.set(x, y, z)
    parent.add(m)
  }
  box(caseObj, 0.061, 0.061, 0.013, 0, 0, 0, 0x536376)
  box(mount, 0.046, 0.078, 0.036, 0, 0, 0, 0x273541)
  let place = true,
    rects = [],
    last = '',
    placedMode = ''
  const handsState = lasers.map(() => ({ seen: false, id: -1, since: 0, skip: -1 }))
  function hidePointers() {
    board.clearHover()
    for (const laser of lasers) laser.hide()
  }
  function releasePointers() {
    hidePointers()
    for (const st of handsState) {
      st.seen = true
      if (st.id >= 0) st.skip = st.id
      st.id = -1
    }
  }
  function draw(h, d, list, f) {
    const g = get()
    if (g.setup) {
      drawReadout(reference, g.setup)
      refTex.needsUpdate = true
      sheet.hidden = false
    }
    if (!g.xr) return
    const layout = holo(c, g, h, d, list, f)
    rects = layout.rects
    panel.userData.height = layout.height
    panel.userData.rects = rects
    // Crop unused glass without stretching short lists or moving hitboxes.
    panel.scale.y = layout.height / 1024
    tex.repeat.y = panel.scale.y
    tex.offset.y = 1 - panel.scale.y
    tex.needsUpdate = true
  }
  function reset(recenter = false) {
    if (!get().mode) stage.position.y = 0
    if (recenter || !panel.visible || !get().mode || !!get().setup !== readout.visible) place = true
    sheet.hidden = true
    releasePointers()
  }
  function positionPanel(g, view, index) {
    const kind = g.setup ? 'setup' : g.id >= 0 ? 'building' : 'general'
    if (place || placedMode !== kind) {
      placedMode = kind
      p.set(0, 0, -1).applyQuaternion(rot.copy(view.transform.orientation))
      p.y = 0
      if (p.lengthSq() < 0.0001) p.set(0, 0, -1)
      p.normalize()
      panel.position.copy(eye).addScaledVector(p, 0.565)
      panel.position.y += g.setup ? -0.054 : 0.008
      if (g.setup) {
        right.set(-p.z, 0, p.x)
        readout.position.copy(panel.position).addScaledVector(right, 0.222)
        panel.position.addScaledVector(right, -0.208)
        readout.lookAt(eye)
      }
      panel.up.set(0, 1, 0)
      panel.lookAt(eye)
      place = false
    }
    panel.updateMatrixWorld()
    // Clear the highest transformed point of the whole table, including a
    // tilted, zoomed or raised chapel. Never anchor glass to a roof.
    if (!g.setup && g.live) {
      board.root.updateMatrix()
      const m = board.root.matrix.elements,
        { min, max } = index.bounds
      const upper = (i, key) => m[i] * (m[i] > 0 ? max[key] : min[key])
      const top = m[13] + upper(1, 'x') + upper(5, 'y') + upper(9, 'z')
      stage.position.y = Math.min(0, panel.position.y - 0.2 * panel.scale.y - 0.04 - top)
    } else stage.position.y = 0
  }
  function frame(hands, view, frame, space, count, now, index) {
    hidePointers()
    const g = get(),
      w = g.watch,
      i = w.side,
      h = hands[i]
    eye.copy(view.transform.position)
    if (mount.parent !== h.hand.root) h.hand.root.add(mount)
    mount.position.set(0, 0, 0.077)
    mount.rotation.z = i ? -1.22 : 1.22
    caseObj.position.fromArray(w.v).multiplyScalar(0.001)
    caseObj.position.y -= 0.04
    caseObj.rotation.set(
      Math.PI / 2 + (w.v[3] * Math.PI) / 180,
      (w.v[4] * Math.PI) / 180,
      ((w.v[5] + (i ? -90 : 90)) * Math.PI) / 180,
    )
    const time = g.time + ' ' + g.summary
    if (last !== time) {
      last = time
      ctx.fillStyle = '#061820'
      ctx.fillRect(0, 0, 256, 256)
      ctx.fillStyle = '#65ffe1'
      ctx.font = 'bold 67px sans-serif'
      ctx.fillText(g.time.slice(-5), 14, 117)
      ctx.font = 'bold 27px sans-serif'
      ctx.fillText(g.summary, 12, 178, 233)
      ctx.fillStyle = '#ffbf65'
      ctx.fillText('ALDERWICK', 39, 45)
      ctx.textAlign = 'center'
      ctx.fillText(g.time.split(' · ')[0].toUpperCase(), 128, 230, 230)
      ctx.textAlign = 'left'
      ft.needsUpdate = true
    }
    mount.updateWorldMatrix(true, true)
    readout.visible = !!g.setup
    panel.visible = !!g.mode
    if (panel.visible) positionPanel(g, view, index)
    else {
      stage.position.y = 0
      place = true
    }
    let chosen = -1,
      priority = 0
    for (let k = 0; k < 2; k++) {
      const a = hands[k],
        st = handsState[k],
        laser = lasers[k]
      if (!a.tracked || count || (!panel.visible && !g.live)) {
        st.id = -1
        st.seen = true
        continue
      }
      const preview = g.mode === 'laser' && g.setup?.side === k
      const aimSpace = a.source.targetRaySpace
      const pose = aimSpace ? frame.getPose(aimSpace, space)?.transform : null
      const { target, touch, near } = laser.point(
        a.hand,
        g.setup?.lasers[k] || g.lasers?.[k],
        pose,
        index,
        rects,
        preview,
        eye,
        a.grip < 0.32,
      )
      const tapped = touch && !st.seen && !a.trigger
      if (!near) st.seen = false
      else if (touch) st.seen = true
      if (panel.visible) {
        st.id = -1
        const rank = a.click ? 3 : tapped ? 2 : 0
        if (target >= 0 && rank > priority) {
          chosen = target
          priority = rank
        }
        continue
      }
      if (target !== st.id) {
        st.id = target
        st.since = now
        if (target !== st.skip) st.skip = -1
      }
      if (target < 0) {
        st.skip = -1
        continue
      }
      board.hover(k, target)
      // Dwell opens a site only. Jobs always need a deliberate press.
      if (a.trigger || (a.grip > 0.32 && !a.aiming)) st.since = now
      const dwell = g.dwell !== false && target !== st.skip && (a.grip <= 0.32 || a.aiming) && !a.trigger
      const fraction = dwell ? (now - st.since) / 600 : 0
      laser.progress(fraction)
      const rank = a.click ? 3 : tapped ? 2 : fraction >= 1 ? 1 : 0
      if (rank > priority) {
        chosen = target
        priority = rank
      }
    }
    if (chosen >= 0) {
      for (const st of handsState) {
        if (!panel.visible) st.skip = st.id
        st.seen = true
      }
      if (panel.visible) act.choose(chosen)
      else act.select(chosen)
    }
  }
  return {
    reset,
    draw,
    frame,
    hidePointers: releasePointers,
    clear() {
      panel.visible = readout.visible = false
      stage.position.y = 0
      reset(true)
    },
  }
}

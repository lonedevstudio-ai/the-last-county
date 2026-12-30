import * as T from './three.mjs'
import { fingerLaser } from './laser.mjs'
import { drawReadout } from './readout.mjs'
export function immersive(scene, board, get, act) {
  const v = () => new T.Vector3(),
    pt = v(),
    p = v(),
    right = v(),
    eye = v(),
    rot = new T.Quaternion(),
    ray = new T.Raycaster()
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
  const dots = [0, 1].map(() => {
    const m = new T.Mesh(new T.SphereGeometry(0.004), new T.MeshBasicMaterial({ color: 0x61ffdd }))
    m.renderOrder = 115
    m.material.transparent = true
    m.material.depthWrite = false
    scene.add(m)
    return m
  })
  let place = true,
    rects = [],
    last = '',
    blocked = 0,
    seen = [false, false]
  const lastBuildingVertex = board.buildings.at(-1).end
  const buildingFace = (t) =>
    t.mesh === board.town && t.vertex >= board.firstBuilding && t.vertex < lastBuildingVertex
  function hidePointers() {
    board.clearHover()
    for (let i = 0; i < 2; i++) {
      dots[i].visible = false
      lasers[i].hide()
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
    c.clearRect(0, 0, 1024, 1024)
    c.fillStyle = 'rgba(6,26,32,.96)'
    c.fillRect(0, 0, 1024, 1024)
    c.strokeStyle = '#53f4d8'
    c.lineWidth = 6
    c.strokeRect(5, 5, 1014, 1014)
    function text(t, x, y, font, col, max = 944) {
      c.font = font + 'px sans-serif'
      c.fillStyle = col
      c.fillText(t, x, y, max)
    }
    text(h, 40, 72, 'bold 52', '#ffca79')
    let y = 88
    for (const line of d.split('\n')) {
      text(line, 40, (y += 37), 30, '#d4fffc')
    }
    y += 18
    const dy = Math.min(123, (965 - y) / list.length)
    rects = list.map(({ label, sub, style }, i) => {
      const top = y + i * dy
      c.fillStyle = style === 'primary' ? '#20645d' : '#15393e'
      c.fillRect(33, top, 958, dy - 8)
      if (style.startsWith('hp')) {
        c.fillStyle = '#268d72'
        c.fillRect(33, top, (958 * Number(style.slice(2))) / 100, dy - 8)
      }
      text(label, 55, top + dy * 0.5 + (sub ? -3 : 8), 'bold 35', style === 'danger' ? '#ffa083' : '#74ffe6')
      if (sub) text(sub, 55, top + dy * 0.5 + 28, 26, '#e4eeef', 914)
      return [top, top + dy - 8]
    })
    text(f, 40, 998, 26, '#ffcb84')
    tex.needsUpdate = true
  }
  function reset() {
    place = true
    blocked = performance.now() + 270
    sheet.hidden = true
    readout.visible = false
    hidePointers()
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
    if (panel.visible && place) {
      p.set(0, 0, -1).applyQuaternion(rot.copy(view.transform.orientation))
      p.y = 0
      if (p.lengthSq() < 0.0001) p.set(0, 0, -1)
      p.normalize()
      panel.position.copy(eye).addScaledVector(p, g.setup ? 0.565 : 0.49)
      panel.position.y -= 0.075
      if (g.setup) {
        right.set(-p.z, 0, p.x)
        readout.position.copy(panel.position).addScaledVector(right, 0.209)
        panel.position.addScaledVector(right, -0.208)
        readout.lookAt(eye)
      } else if (g.id >= 0) {
        const b = board.buildings[g.id]
        panel.position.copy(
          board.root.localToWorld(pt.set((b.x - 96) * 0.003, (64 - b.y) * 0.003, b.height * 0.003)),
        )
        // Lift along the viewer's screen, so a steep downward view doesn't
        // put the lower half of the panel in front of the selected roof.
        p.subVectors(eye, panel.position).normalize()
        right.set(0, 1, 0).applyQuaternion(rot).projectOnPlane(p)
        if (right.lengthSq() < 0.001) right.set(0, 1, 0).projectOnPlane(p)
        right.normalize()
        panel.position.addScaledVector(right, 0.23)
        panel.up.copy(right)
        panel.lookAt(pt.copy(panel.position).add(p))
      }
      if (g.setup || g.id < 0) {
        panel.up.set(0, 1, 0)
        panel.lookAt(eye)
      }
      place = false
    }
    panel.updateMatrixWorld()
    for (let k = 0; k < 2; k++) {
      const a = hands[k],
        dot = dots[k]
      dot.visible = false
      if (!a.tracked || count) {
        seen[k] = false
        continue
      }
      const preview = g.mode === 'laser' && g.setup?.side === k
      if (a.aiming || preview) {
        const target = lasers[k].point(a.hand, g.setup?.lasers[k] || g.lasers?.[k], index, rects, preview)
        if (!panel.visible && g.live && target >= 0) board.hover(k, target)
        // A click is a new trigger press only. Do not let a held trigger
        // leak through a building into the action menu or a nearby touch.
        seen[k] = true
        if (target >= 0 && a.click && performance.now() > blocked) {
          blocked = performance.now() + 270
          if (panel.visible) act.choose(target)
          else if (g.live) act.select(target)
          return
        }
        continue
      }
      if (a.grip > 0.32) {
        seen[k] = false
        continue
      }
      a.hand.indexTip(pt)
      let touched = false
      if (panel.visible) {
        panel.worldToLocal(p.copy(pt))
        touched = Math.abs(p.x) < 0.2 && Math.abs(p.y) < 0.2 && Math.abs(p.z) < 0.014
        if (!touched && a.source.targetRaySpace) {
          const t = frame.getPose(a.source.targetRaySpace, space)?.transform
          if (t) {
            ray.ray.origin.copy(t.position)
            ray.ray.direction.set(0, 0, -1).applyQuaternion(rot.copy(t.orientation))
            const hit = ray.intersectObject(panel, false)[0]
            if (hit) {
              dot.visible = true
              dot.position.copy(hit.point)
              panel.worldToLocal(p.copy(hit.point))
            }
          }
        }
        if (((touched && !seen[k]) || (dot.visible && a.click)) && performance.now() > blocked) {
          const y = (0.5 - p.y / 0.4) * 1024,
            idx = rects.findIndex(([a, b]) => y >= a && y <= b)
          if (idx >= 0) {
            seen[k] = true
            blocked = performance.now() + 270
            act.choose(idx)
            return
          }
        }
      } else if (g.live) {
        // Use the real 3D surface for both proximity feedback and touch.
        // Limit reach on a zoomed-out map to avoid touching adjacent houses.
        const scale = board.root.scale.x
        const face = index.closest(pt, Math.min(0.022, 0.018 * scale), p, buildingFace)
        if (face) {
          const b = board.buildingAt(face.vertex)
          board.hover(k, b.id)
          touched = p.distanceTo(pt) < Math.min(0.007, 0.006 * scale)
          if (((touched && !seen[k]) || a.click) && performance.now() > blocked) {
            seen[k] = true
            act.select(b.id)
            return
          }
        } else if (
          (a.click || a.trigger || a.source.gamepad.buttons[0]?.touched) &&
          a.source.targetRaySpace
        ) {
          const t = frame.getPose(a.source.targetRaySpace, space)?.transform
          if (t) {
            ray.ray.origin.copy(t.position)
            ray.ray.direction.set(0, 0, -1).applyQuaternion(rot.copy(t.orientation))
            const hit = index.trace(ray.ray, p)
            if (hit && buildingFace(hit)) {
              const b = board.buildingAt(hit.vertex)
              board.hover(k, b.id)
              if (a.click && performance.now() > blocked) {
                act.select(b.id)
                return
              }
            }
          }
        }
      }
      seen[k] = touched
    }
  }
  return {
    reset,
    draw,
    frame,
    hidePointers,
    clear() {
      panel.visible = false
      reset()
    },
  }
}

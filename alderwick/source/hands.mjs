import * as T from './three.mjs'
export function makeHand(side) {
  const root = new T.Group(),
    palm = new T.Group(),
    fingers = []
  const parts = []
  palm.scale.set(side === 'right' ? 0.001 : -0.001, 0.001, 0.001)
  palm.rotation.z = side === 'right' ? -1.22 : 1.22
  const leather = 0x283643,
    pad = 0x546371,
    trim = 0xff8b43
  function part(parent, x, y, z, w, h, d, m = leather) {
    const mesh = new T.Object3D()
    parts.push({ mesh, m })
    mesh.position.set(x, y, z)
    mesh.scale.set(w, h, d)
    parent.add(mesh)
  }
  part(palm, 0, 0, 3, 44, 19, 57)
  part(palm, 0, 12, 0, 35, 9, 41, pad)
  part(palm, -19, -8, 15, 23, 15, 34)
  part(palm, 0, 0, 53, 35, 23, 26)
  part(palm, 0, 0, 44, 36, 24, 8, trim)
  part(palm, 0, 19, 3, 4, 3, 23, trim)
  function digit(x, y, z, r, lengths, spread) {
    let parent = palm
    const joints = lengths.map((l, i) => {
      const j = new T.Group()
      parent.add(j)
      if (i === 0) j.position.set(x, y, z)
      else j.position.z = -lengths[i - 1]
      part(j, 0, 0, -l / 2, r, r, l / 2 + 5)
      part(j, 0, r * 0.73, -l * 0.44, r * 0.78, r * 0.36, l * 0.45, pad)
      parent = j
      r *= 0.91
      return j
    })
    fingers.push({ joints, spread })
  }
  digit(-29, 0, -31, 10, [36, 23, 17], 0.1)
  digit(-9, 0, -37, 10, [39, 25, 18], 0.025)
  digit(11, 0, -34, 9.8, [36, 23, 17], -0.055)
  digit(29, 0, -24, 8.6, [30, 18, 15], -0.16)
  digit(-29, -7, 21, 12, [26, 22, 18], 0.83)
  // Keep the original articulated rig, draw all its ellipsoids with one batch.
  const batch = new T.InstancedMesh(new T.SphereGeometry(1, 10, 7), new T.MeshLambertMaterial(), parts.length)
  batch.frustumCulled = false
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
  root.add(batch)
  parts.forEach(({ m }, i) => batch.setColorAt(i, new T.Color(m)))
  const mat = new T.Matrix4(),
    zero = [0, 0, 0, 0, 0, 0],
    k = Math.PI / 180
  let oldIndex = -1,
    oldGrip = -1,
    oldThumb = -1
  function pose(index = 0, grip = 0, thumb = 0, offset = zero) {
    root.position.fromArray(offset).multiplyScalar(0.001)
    root.rotation.set(offset[3] * k, offset[4] * k, offset[5] * k)
    if (index === oldIndex && grip === oldGrip && thumb === oldThumb) return
    oldIndex = index
    oldGrip = grip
    oldThumb = thumb
    fingers.forEach(({ joints, spread }, i) => {
      const v = i === 0 ? index : i === 4 ? thumb : grip
      joints.forEach((j, k) => {
        if (i === 4)
          j.rotation.set(
            k === 0 ? -0.43 - 0.46 * v : -0.12 - 0.28 * v,
            k === 0 ? spread - 0.78 * v : -0.24 - 0.38 * v,
            0,
            'YXZ',
          )
        else j.rotation.set(-0.055 - [1.26, 1.62, 1.03][k] * v, k ? 0 : spread * (1 - v), 0, 'YXZ')
      })
    })
    palm.updateMatrixWorld(true)
    for (let i = 0; i < parts.length; i++) {
      mat.copy(parts[i].mesh.matrixWorld)
      // Mirroring a sphere on its own X leaves its shape unchanged and fixes winding.
      if (side === 'left') for (let n = 0; n < 3; n++) mat.elements[n] *= -1
      batch.setMatrixAt(i, mat)
    }
    batch.instanceMatrix.needsUpdate = true
  }
  pose()
  const basis = new T.Matrix4()
  const unscale = new T.Vector3(side === 'left' ? -1000 : 1000, 1000, 1000)
  return {
    root,
    pose,
    fingers,
    indexFrame(origin, rotation) {
      this.indexTip(origin)
      // Undo the millimetre scale and left-hand reflection before extracting a rotation.
      basis.multiplyMatrices(root.matrixWorld, fingers[0].joints[2].matrixWorld).scale(unscale)
      rotation.setFromRotationMatrix(basis).normalize()
    },
    indexTip(out) {
      out.set(0, 0, -17)
      fingers[0].joints[2].localToWorld(out)
      return root.localToWorld(out)
    },
  }
}

export const axes = ['X', 'Y', 'Z', 'Pitch', 'Yaw', 'Roll']
export const unit = (n) => (n < 3 ? ' mm' : '°')
export const setupPages = ['adjust', 'watch', 'laser']

// A single texture is also used as the flat-screen reference sheet.
export function drawReadout(ctx, settings) {
  const { watch, lasers, side, axis, mode, changed, failed } = settings
  const mint = '#76f9dc',
    amber = '#ffca78',
    white = '#f2faf9',
    muted = '#afd2d3'
  const label = (text, x, y, size, color = white, align = 'left', bold = false) => {
    ctx.fillStyle = color
    ctx.font = (bold ? 'bold ' : '') + size + 'px sans-serif'
    ctx.textAlign = align
    ctx.fillText(text, x, y)
  }
  const box = (x, y, w, h, color) => {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  }
  box(0, 0, 1024, 1024, '#07191e')
  ctx.strokeStyle = '#4bbda9'
  ctx.lineWidth = 5
  ctx.strokeRect(4, 4, 1016, 1016)
  label('ALDERWICK   /   VR', 44, 65, 30, mint, 'left', true)
  label(
    failed ? 'SAVE FAILED' : changed ? 'UNSAVED PREVIEW' : 'SAVED SETTINGS',
    978,
    65,
    29,
    changed || failed ? amber : mint,
    'right',
    true,
  )
  label('Alignment settings', 42, 140, 57, white, 'left', true)
  const cols = [...lasers, watch.v]
  const active = mode === 'laser' ? side : mode === 'watch' ? 2 : -1
  const centers = [411, 638, 874]
  box(38, 179, 948, 95, '#16343a')
  label('Adjustment', 56, 237, 34, muted)
  for (const [i, txt] of ['Left laser', 'Right laser', 'Watch'].entries()) {
    label(txt, centers[i], i === 2 ? 220 : 237, 34, i === active ? amber : mint, 'center', true)
  }
  label((watch.side ? 'Right' : 'Left') + ' wrist', centers[2], 254, 26, muted, 'center')
  const hints = [
    'Side to side',
    'Up and down',
    'Along the axis',
    'Tilt up or down',
    'Turn left or right',
    'Rotate the mark',
  ]
  for (let k = 0; k < 6; k++) {
    const y = 274 + k * 91
    if (k % 2 === 0) box(38, y, 948, 91, '#0d252a')
    label(axes[k], 56, y + 41, 36, white, 'left', true)
    label(hints[k], 56, y + 74, 26, muted)
    for (let i = 0; i < 3; i++) {
      const focus = i === active && k === axis
      if (focus) box(centers[i] - 106, y + 6, 212, 79, '#493924')
      label(cols[i][k] + unit(k), centers[i], y + 59, 38, focus ? amber : white, 'center', true)
    }
  }
  box(38, 840, 948, 2, '#396769')
  label('Laser offsets start at the fingertip. Watch offsets start at the wrist.', 44, 892, 29, muted)
  label('Touch the stick and squeeze grip to aim. Trigger selects.', 44, 943, 30, mint)
  label('B   Settlement / back                  Y   Adjustments', 44, 992, 30, amber, 'left', true)
}

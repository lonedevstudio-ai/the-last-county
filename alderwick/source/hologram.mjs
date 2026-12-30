// Panel metrics are in texture pixels. Return the exact painted hit areas
// rather than measuring the labels again in the input code.
const ice = '#74f9f0',
  white = '#edfefa',
  amber = '#ffcf82',
  muted = '#a3cfda'
const glyphs = {
  scavenge: ['M-21-13H8V6H-21ZM-21-3H4M-12-13V-20H-2V-13', 'M14 13L22 21'],
  claim: ['M-13 21V-21M-12-18Q-4-24 4-18T20-18V3Q12 9 4 3T-12 3M-22 21H-4'],
  stores: ['M-21-10L0-21L21-10V11L0 22L-21 11ZM-21-10L0 1L21-10M0 1V22M-11-15L10-4V4'],
  shelter: ['M-22-1L0-21L22-1M-16-4V18H-5V3H5V18H16V-4'],
  wall: ['M-20-15H20V17H-20ZM-20-5H20M-20 6H20M0-15V-5M0 6V17M-11-5V6M11-5V6'],
  back: ['M-18 0H19M-4-15L-19 0L-4 15'],
  close: ['M-14-14L14 14M14-14L-14 14'],
  people: ['M-18 18V11Q-18 1 0 1T18 11V18M-8-12A8 8 0 1 0 8-12A8 8 0 1 0-8-12'],
  danger: ['M0-21L21 17H-21ZM0-7V4M0 10V11'],
  next: ['M-16-14L-2 0L-16 14M1-14L15 0L1 14'],
  site: ['M-18-11L0-21L18-11V11L0 21L-18 11ZM-6-4L0-8L6-4V4L0 8L-6 4Z'],
}
function icon(label) {
  if (/^Scavenge/.test(label)) return 'scavenge'
  if (/^Take over/.test(label)) return 'claim'
  if (/stockpile|Resources|Storage|Supplies/.test(label)) return 'stores'
  if (/Hideaway|Buildings|Home/.test(label)) return 'shelter'
  if (/barricade|Repair|Defences|Construction/.test(label)) return 'wall'
  if (/^(Crew|Survivors|Population|Assign)/.test(label)) return 'people'
  if (/^(Clear |Delete|Zombie)/.test(label)) return 'danger'
  if (/^Next page/.test(label)) return 'next'
  if (label === 'Back' || label === 'Close') return label.toLowerCase()
  return 'site'
}
const paths = new Map()
function drawIcon(c, key, x, y, s, color) {
  if (typeof Path2D === 'undefined') return
  c.save()
  c.translate(x, y)
  c.scale(s, s)
  c.strokeStyle = color
  c.lineWidth = 3.3
  c.lineCap = 'round'
  c.lineJoin = 'round'
  if (!paths.has(key))
    paths.set(
      key,
      glyphs[key].map((d) => new Path2D(d)),
    )
  for (const shape of paths.get(key)) c.stroke(shape)
  if (key === 'scavenge') {
    c.beginPath()
    c.arc(7, 6, 10, 0, Math.PI * 2)
    c.stroke()
  }
  c.restore()
}
export function holo(c, g, h, d, list, f) {
  const lines = d ? d.split('\n') : []
  const step = Math.min(36, Math.floor(351 / Math.max(lines.length, 1)))
  const top = 144 + lines.length * step
  const slots = list.map((r) => (r.sub ? 107 : 83))
  const budget = slots.reduce((a, b) => a + b, 0)
  const ratio = Math.min(1, (1024 - top - 74) / Math.max(1, budget))
  const height = Math.min(1024, Math.ceil(top + budget * ratio + 74))
  function shape(x, y, w, hh, cut) {
    c.beginPath()
    c.moveTo(x + cut, y)
    c.lineTo(x + w, y)
    c.lineTo(x + w, y + hh - cut)
    c.lineTo(x + w - cut, y + hh)
    c.lineTo(x, y + hh)
    c.lineTo(x, y + cut)
    c.closePath()
  }
  function line(points, color, width = 2) {
    c.beginPath()
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  }
  function text(t, x, y, size, col, w = 920, bold = false, align = 'left') {
    c.textAlign = align
    c.fillStyle = col
    c.font = (bold ? 'bold ' : '') + size + 'px sans-serif'
    c.fillText(t, x, y, w)
  }
  function shade(x, y, x2, y2, a, b) {
    const fill = c.createLinearGradient(x, y, x2, y2)
    if (!fill) return a
    fill.addColorStop(0, a)
    fill.addColorStop(1, b)
    return fill
  }
  c.clearRect(0, 0, 1024, 1024)
  c.save()
  shape(15, 13, 994, height - 26, 42)
  c.shadowColor = '#3cffef'
  c.shadowBlur = 13
  c.strokeStyle = '#61e4e7'
  c.lineWidth = 3
  c.stroke()
  c.shadowBlur = 0
  c.fillStyle = shade(0, 0, 440, height, 'rgba(8,49,65,.94)', 'rgba(3,16,35,.94)')
  c.fill()
  c.save()
  c.clip()
  c.fillStyle = 'rgba(106,235,255,.056)'
  for (let i = 0; i < 1024; i += 42) {
    c.fillRect(i, 0, 1, height)
    c.fillRect(0, i, 1024, 1)
  }
  c.fillStyle = 'rgba(114,238,255,.029)'
  for (let j = 0; j < height; j += 6) c.fillRect(0, j, 1024, 1)
  c.restore()
  line(
    [
      [15, 110],
      [15, 55],
      [57, 13],
      [177, 13],
    ],
    ice,
    7,
  )
  line(
    [
      [846, height - 13],
      [967, height - 13],
      [1009, height - 55],
      [1009, height - 100],
    ],
    ice,
    7,
  )
  line(
    [
      [853, 13],
      [1009, 13],
      [1009, 58],
    ],
    '#89eaff',
    4,
  )
  const building = g.mode === 'building' && g.id >= 0
  c.fillStyle = building ? amber : ice
  c.fillRect(57, 40, 11, 11)
  text(
    building
      ? 'ALDERWICK    /    SITE  ' + String(g.id + 1).padStart(2, '0')
      : 'ALDERWICK    /    FIELD CONTROL',
    83,
    55,
    24,
    ice,
    595,
    true,
  )
  text(h, 53, 114, 53, white, 744, true)
  // Floating wireframe roof inside a segmented targeting reticle.
  if (building) {
    c.save()
    c.translate(896, 94)
    for (let k = 0; k < 4; k++) {
      c.beginPath()
      c.arc(0, 0, 59, (k * Math.PI) / 2 + 0.15, ((k + 1) * Math.PI) / 2 - 0.15)
      c.strokeStyle = k % 2 ? '#4d94a6' : ice
      c.lineWidth = 3
      c.stroke()
    }
    line(
      [
        [-35, -3],
        [-13, -29],
        [22, -19],
        [39, 5],
        [5, 17],
        [-35, -3],
        [-35, 14],
        [5, 32],
        [39, 20],
        [39, 5],
      ],
      ice,
      3,
    )
    line(
      [
        [-13, -29],
        [5, 17],
        [5, 32],
      ],
      amber,
      3,
    )
    line(
      [
        [29, -27],
        [52, -46],
        [79, -46],
      ],
      amber,
      2,
    )
    c.restore()
  } else text(g.live ? g.time : '', 965, 58, 26, amber, 305, true, 'right')
  lines.forEach((l, i) =>
    text(
      l,
      56,
      121 + step * (i + 1),
      Math.min(30, step - 3),
      i ? muted : amber,
      building && i === 0 ? 743 : 910,
    ),
  )
  let y = top
  const rects = list.map(({ label, sub, style = '' }, i) => {
    const pitch = slots[i] * ratio,
      hh = pitch - 9
    const kind = icon(label),
      primary = style === 'primary',
      back = style === 'back',
      accent = style === 'danger' ? '#ff967f' : primary ? ice : back ? amber : '#88daff'
    shape(43, y, 938, hh, 14)
    c.fillStyle = shade(
      43,
      y,
      980,
      y,
      primary ? '#0b555fee' : back ? '#273746bb' : '#123b55ec',
      primary ? '#0a3545dc' : '#0c243ada',
    )
    c.fill()
    c.strokeStyle = primary ? '#48cbbf' : back ? '#75634e' : '#326577'
    c.lineWidth = 2
    c.stroke()
    c.fillStyle = accent
    c.fillRect(42, y + 17, 5, Math.max(8, hh - 26))
    drawIcon(c, kind, 96, y + hh / 2, Math.min(1.08, hh / 61), accent)
    c.fillStyle = '#6ce7e844'
    c.fillRect(140, y + 12, 2, hh - 24)
    const title = Math.min(37, hh * (sub ? 0.47 : 0.62))
    text(label, 166, y + hh * 0.5 + (sub ? -1 : title * 0.33), title, back ? amber : white, 738, true)
    if (sub)
      text(
        sub,
        166,
        y + hh * 0.5 + Math.min(31, hh * 0.39),
        Math.min(28, hh * 0.36),
        primary ? '#b4efe6' : muted,
        745,
      )
    if (style.startsWith('hp')) {
      c.fillStyle = ice
      c.fillRect(163, y + hh - 4, (746 * Number(style.slice(2))) / 100, 4)
    }
    if (!back)
      line(
        [
          [935, y + hh / 2 - 11],
          [947, y + hh / 2],
          [935, y + hh / 2 + 11],
        ],
        accent,
        4,
      )
    const area = [y, y + hh, 43, 981]
    y += pitch
    return area
  })
  text(f || 'Point and press the trigger or touch a control', 55, height - 36, 25, f ? amber : muted, 780)
  for (let i = 0; i < 6; i++) {
    c.fillStyle = i < 4 ? ice : '#326577'
    c.fillRect(862 + 16 * i, height - 52, 9, 17)
  }
  c.restore()
  return { height, rects }
}

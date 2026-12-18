/** A quiet matte backdrop: the park stays behind the miniature, without lights or bubbles. */
export function paintStationBackdrop(target: CanvasRenderingContext2D, aspect: number) {
  const size = 1024
  const layer = document.createElement('canvas'); layer.width = layer.height = size
  const ctx = layer.getContext('2d')!
  ctx.save()
  // Match the local sky rather than using black silhouettes. Canvas backgrounds
  // stretch to the viewport; correct horizontal radii so the wheel stays round.
  ctx.fillStyle = '#253660'; ctx.strokeStyle = '#253660'
  ctx.globalAlpha = .38
  ctx.shadowColor = '#253660'; ctx.shadowBlur = 4
  const tree = (x: number, y: number, scale: number, seed: number) => {
    let value = seed
    const random = () => { value = (value * 1664525 + 1013904223) >>> 0; return value / 4294967296 }
    ctx.save(); ctx.translate(x, y); ctx.scale(scale / aspect, scale)
    ctx.lineCap = 'round'; ctx.lineWidth = 7
    ctx.beginPath(); ctx.moveTo(0, 70); ctx.bezierCurveTo(3, 12, -8, -2, -6, -55); ctx.stroke()
    for (let i = 0; i < 9; i++) {
      const bx = (random() - .5) * 160, by = -30 - random() * 60
      ctx.lineWidth = 2 + random() * 3
      ctx.beginPath(); ctx.moveTo(0, 20); ctx.quadraticCurveTo(bx * .4, by * .2, bx, by); ctx.stroke()
      for (let k = 0; k < 6; k++) {
        ctx.beginPath(); ctx.ellipse(bx + (random() - .5) * 47, by + (random() - .5) * 30, 13 + random() * 16, 7 + random() * 9, -.2, 0, Math.PI * 2); ctx.fill()
      }
    }
    ctx.restore()
  }
  tree(25, 235, 1.1, 36); tree(155, 296, .7, 72)
  tree(475, 307, .65, 98); tree(705, 306, .64, 17); tree(1005, 257, .9, 41)

  ctx.globalAlpha = .46
  const tower = (x: number, bottom: number, width: number, height: number) => {
    const top = bottom - height, roof = width * 1.25
    ctx.fillRect(x - width / 2, top, width, height)
    ctx.beginPath(); ctx.moveTo(x - width * .72, top); ctx.lineTo(x, top - roof); ctx.lineTo(x + width * .72, top); ctx.closePath(); ctx.fill()
    ctx.fillRect(x - .6, top - roof - 10, 1.2, 11)
    ctx.beginPath(); ctx.moveTo(x + .6, top - roof - 9); ctx.lineTo(x + 7, top - roof - 6); ctx.lineTo(x + .6, top - roof - 3); ctx.fill()
  }
  // Keep spires below the navigation and to the right of the station roof.
  ctx.fillRect(548, 253, 104, 40)
  tower(560, 294, 18, 49); tower(588, 294, 24, 100); tower(614, 294, 17, 62); tower(646, 300, 22, 37)
  tower(691, 298, 29, 46); tower(930, 297, 24, 49); tower(960, 297, 16, 75)

  const cx = 803, cy = 199, radius = 101, rx = radius / aspect
  ctx.lineWidth = 1.3
  ctx.beginPath(); ctx.ellipse(cx, cy, rx, radius, 0, 0, Math.PI * 2); ctx.stroke()
  for (let i = 0; i < 12; i++) {
    const angle = i * Math.PI / 6, x = cx + Math.cos(angle) * rx, y = cy + Math.sin(angle) * radius
    ctx.lineWidth = .65
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x, y); ctx.stroke()
    ctx.beginPath(); ctx.roundRect(x - 5 / aspect, y + 1, 10 / aspect, 10, 2); ctx.fill()
  }
  ctx.beginPath(); ctx.ellipse(cx, cy, 4 / aspect, 4, 0, 0, Math.PI * 2); ctx.fill()
  ctx.lineWidth = 3
  ctx.beginPath(); ctx.moveTo(cx - 25 / aspect, 303); ctx.lineTo(cx, cy); ctx.lineTo(cx + 25 / aspect, 303); ctx.stroke()

  // Paint one continuous silhouette so overlapping crowns don't leave dark
  // seams. Keep the smaller variations round on narrow viewports too.
  ctx.globalAlpha = .65
  ctx.shadowBlur = 4
  ctx.beginPath(); ctx.moveTo(0, 360)
  for (let x = 0; x <= size; x++) {
    const t = x * aspect
    const ridge = 219 + 22 * Math.sin(x * .036) + 8 * Math.sin(x * .093)
    const foliage = 6 * Math.sin(t * .16) + 4 * Math.cos(t * .41) + 3 * Math.sin(t * .91)
    ctx.lineTo(x, ridge + foliage)
  }
  ctx.lineTo(size, 360); ctx.closePath(); ctx.fill()

  // Feather the horizon into the sky; there is no hard ground line behind the plinth.
  ctx.globalAlpha = 1; ctx.shadowBlur = 0
  const haze = ctx.createLinearGradient(0, 210, 0, 345)
  haze.addColorStop(0, 'rgba(0,0,0,1)'); haze.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.globalCompositeOperation = 'destination-in'
  ctx.fillStyle = haze; ctx.fillRect(0, 0, size, size)
  ctx.restore()
  target.drawImage(layer, 0, 0)
}

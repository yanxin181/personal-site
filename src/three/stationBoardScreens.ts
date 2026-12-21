import { CanvasTexture, Mesh, MeshStandardMaterial, SRGBColorSpace, type Object3D, type Texture } from 'three'
import { siteLinks } from '../data/siteLinks'

const font = '"Microsoft YaHei", "PingFang SC", sans-serif'
const githubMark = 'M12 3a9 9 0 0 0-2.8 17.55v-2.3c-2 .45-2.4-.85-2.4-.85-.34-.86-.82-1.09-.82-1.09-.67-.46.05-.45.05-.45.74.05 1.13.76 1.13.76.66 1.12 1.72.8 2.14.61.07-.48.26-.8.47-.98-1.6-.18-3.28-.8-3.28-3.56 0-.79.28-1.44.74-1.94-.08-.18-.32-.92.07-1.91 0 0 .6-.2 1.97.74a6.85 6.85 0 0 1 3.58 0c1.36-.93 1.96-.74 1.96-.74.4.99.15 1.73.08 1.91.46.5.73 1.15.73 1.94 0 2.77-1.68 3.37-3.29 3.55.26.22.49.67.49 1.35v2.96A9 9 0 0 0 12 3Z'

function paper(width: number, height: number) {
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height
  const context = canvas.getContext('2d')!
  context.fillStyle = '#f7efdf'; context.fillRect(0, 0, width, height)
  context.strokeStyle = '#d6c6ac'; context.lineWidth = 3
  context.strokeRect(22, 22, width - 44, height - 44)
  context.textAlign = 'center'; context.textBaseline = 'middle'
  return { canvas, context }
}

function githubArtwork() {
  const { canvas, context: c } = paper(1200, 860)
  c.fillStyle = '#786579'; c.font = `600 102px ${font}`; c.textAlign = 'left'; c.fillText('GitHub', 190, 108)
  // Reuse the navigation's GitHub mark so the sign and header identify the same entry.
  c.save(); c.translate(65, 54); c.scale(4.5, 4.5)
  c.strokeStyle = '#6a5c76'; c.lineWidth = 1.2; c.lineJoin = 'round'; c.stroke(new Path2D(githubMark)); c.restore()
  const cards = [
    { x: 75, label: '旅途记录', fill: '#eddee5', line: '#a87988' },
    { x: 437, label: '花间站台', fill: '#e8e1ef', line: '#8b7393' },
    { x: 799, label: '问数', fill: '#e1e9ef', line: '#7790a4' },
  ]
  for (const [index, card] of cards.entries()) {
    // Shift the whole card together so its thumbnail and label stay aligned.
    c.save(); c.translate(0, 45)
    c.fillStyle = '#fffaf1'; c.strokeStyle = '#d8c8b0'; c.lineWidth = 3
    c.fillRect(card.x, 176, 326, 448); c.strokeRect(card.x, 176, 326, 448)
    c.fillStyle = card.fill; c.fillRect(card.x + 16, 192, 294, 310)
    // Each silhouette borrows one recognizable feature from the supplied project.
    c.save(); c.translate(card.x + 163, 345); c.strokeStyle = card.line; c.lineWidth = 9; c.lineCap = 'round'; c.lineJoin = 'round'
    if (index === 0) {
      c.strokeRect(-75, -83, 150, 166); c.beginPath(); c.moveTo(-36, -82); c.lineTo(-36, 83); c.moveTo(-6, -42); c.lineTo(48, -42); c.moveTo(-6, -8); c.lineTo(48, -8); c.moveTo(-6, 26); c.lineTo(35, 26); c.stroke()
      for (const y of [-48, 0, 48]) { c.beginPath(); c.arc(-76, y, 9, 0, Math.PI * 2); c.stroke() }
    } else if (index === 1) {
      c.beginPath(); c.moveTo(-95, 65); c.lineTo(-95, -4); c.quadraticCurveTo(0, -126, 95, -4); c.lineTo(95, 65); c.moveTo(-105, 65); c.lineTo(105, 65); c.moveTo(-95, -4); c.lineTo(95, -4); c.moveTo(-48, -40); c.lineTo(-48, 65); c.moveTo(48, -40); c.lineTo(48, 65); c.stroke()
      c.fillStyle = '#d99fae'; c.beginPath(); c.arc(-105, -70, 20, 0, Math.PI * 2); c.arc(-83, -86, 23, 0, Math.PI * 2); c.arc(-60, -68, 18, 0, Math.PI * 2); c.fill()
    } else {
      c.strokeRect(-99, -73, 198, 146); c.beginPath(); c.moveTo(-62, 41); c.lineTo(-62, -35); c.moveTo(-62, 41); c.lineTo(62, 41); c.moveTo(-42, 20); c.lineTo(-9, -9); c.lineTo(20, 5); c.lineTo(58, -38); c.stroke()
    }
    c.restore(); c.textAlign = 'center'; c.fillStyle = '#665469'; c.font = `500 39px ${font}`; c.fillText(card.label, card.x + 163, 558)
    c.restore()
  }
  c.fillStyle = '#9e8b8d'; c.font = `30px ${font}`; c.fillText('作品 · 项目 · 记录', 600, 788)
  return canvas
}

function resumeArtwork(avatar?: HTMLImageElement) {
  const { canvas, context: c } = paper(640, 920)
  c.fillStyle = '#a393a4'; c.font = `30px ${font}`; c.fillText('ABOUT ME', 320, 86)
  c.fillStyle = '#64536d'; c.font = `500 90px ${font}`; c.fillText('简历', 320, 165)
  c.fillStyle = '#f1dee4'; c.beginPath(); c.arc(320, 340, 112, 0, Math.PI * 2); c.fill()
  if (avatar) {
    c.save(); c.beginPath(); c.arc(320, 340, 108, 0, Math.PI * 2); c.clip()
    c.drawImage(avatar, 212, 232, 216, 216); c.restore()
  }
  c.strokeStyle = '#d6c2ae'; c.lineWidth = 4; c.beginPath(); c.arc(320, 340, 112, 0, Math.PI * 2); c.stroke()
  c.strokeStyle = '#d1c0af'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath()
  c.moveTo(154, 539); c.lineTo(486, 539); c.moveTo(154, 595); c.lineTo(456, 595); c.moveTo(154, 651); c.lineTo(477, 651); c.stroke()
  c.fillStyle = siteLinks.resume ? '#897147' : '#a999a6'; c.font = `40px ${font}`; c.fillText(siteLinks.resume ? '查看简历  ↗' : '整理中', 320, 781)
  return canvas
}

/** Paint the two dedicated content planes while retaining their frame, UVs and lighting. */
export function replaceStationBoardScreens(station: Object3D) {
  const retired = new Set<Texture>()
  for (const [name, canvas] of [['Portfolio_Content', githubArtwork()], ['Info_Content', resumeArtwork()]] as const) {
    let face: Mesh | undefined
    station.getObjectByName(name)?.traverse(object => { if (!face && object instanceof Mesh) face = object })
    if (!face || !(face.material instanceof MeshStandardMaterial)) throw new Error(`Board content material missing: ${name}`)
    const material = face.material
    if (material.map) retired.add(material.map)
    if (material.emissiveMap) retired.add(material.emissiveMap)
    const texture = new CanvasTexture(canvas)
    // These planes retain glTF's UV orientation, just like the existing arcade screen.
    texture.flipY = false; texture.colorSpace = SRGBColorSpace; texture.anisotropy = 4; texture.name = name
    material.map = texture; material.emissiveMap = texture; material.needsUpdate = true
    if (name === 'Info_Content') {
      // Draw a usable placeholder immediately and update the same texture when
      // the local portrait finishes loading; failure leaves the sign functional.
      const avatar = new Image()
      avatar.onload = () => { const context = canvas.getContext('2d')!; context.clearRect(0, 0, canvas.width, canvas.height); context.drawImage(resumeArtwork(avatar), 0, 0); texture.needsUpdate = true }
      avatar.src = '/textures/resume-character-avatar.png'
    }
  }
  // Some exported textures may be shared. Retire only images no longer referenced
  // by any material; the normal scene disposal owns the two replacement textures.
  station.traverse(object => {
    if (!(object instanceof Mesh)) return
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      for (const value of Object.values(material)) if (retired.has(value as Texture)) retired.delete(value as Texture)
    }
  })
  retired.forEach(texture => texture.dispose())
}

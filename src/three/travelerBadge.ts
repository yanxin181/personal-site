import { AdditiveBlending, BoxGeometry, BufferGeometry, CanvasTexture, CatmullRomCurve3, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, RepeatWrapping, Sprite, SpriteMaterial, SRGBColorSpace, Vector3, type Camera, type Raycaster } from 'three'

/** A small, flat badge on the bench. Its hit target is larger than its artwork. */
export function createTravelerBadge(station: Object3D, host: HTMLElement, open: () => void) {
  const bench = station.getObjectByName('Bench')
  if (!bench) throw new Error('Station bench is missing')
  const root = new Group()
  root.name = 'TravelerBadge'
  // These offsets are local to the exported bench: its seat top is y=.598.
  root.position.set(.49, .607, .055)
  root.rotation.y = -.11
  bench.add(root)

  const shellMaterial = new MeshStandardMaterial({ color: '#34343d', roughness: .65, metalness: .08, emissive: '#92def3', emissiveIntensity: .18 })
  const shell = new Mesh(new BoxGeometry(.35, .025, .23), shellMaterial)
  root.add(shell)
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 320
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#34343d'; ctx.fillRect(0, 0, 512, 320)
  ctx.strokeStyle = '#f2f3f5'; ctx.lineWidth = 9; ctx.strokeRect(16, 16, 480, 288)
  ctx.fillStyle = '#777b82'; ctx.fillRect(28, 28, 456, 46)
  ctx.fillStyle = '#aeb2b8'; ctx.beginPath(); ctx.arc(115, 175, 61, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#f6f7f8'; ctx.beginPath(); ctx.arc(115, 157, 25, 0, Math.PI * 2); ctx.fill()
  ctx.beginPath(); ctx.ellipse(115, 205, 41, 29, 0, Math.PI, 0); ctx.fill()
  ctx.fillRect(220, 120, 185, 13); ctx.fillRect(220, 160, 145, 10); ctx.fillRect(220, 196, 175, 10)
  const texture = new CanvasTexture(canvas); texture.colorSpace = SRGBColorSpace
  // Emit through the card's own artwork so its printed details remain visible.
  const faceMaterial = new MeshStandardMaterial({ map: texture, emissiveMap: texture, emissive: '#b8efff', emissiveIntensity: .4, roughness: .8 })
  const face = new Mesh(new PlaneGeometry(.32, .20), faceMaterial)
  face.rotation.x = -Math.PI / 2; face.position.y = .013; root.add(face)

  // A flat ribbon follows the seat then bends over its front edge under gravity.
  const curve = new CatmullRomCurve3([
    new Vector3(-.18, .025, 0), new Vector3(-.29, .025, -.07),
    new Vector3(-.47, .024, -.04), new Vector3(-.44, .023, .09),
    new Vector3(-.34, .024, .18), new Vector3(-.26, .012, .24),
    new Vector3(-.24, -.10, .28), new Vector3(-.18, -.11, .28),
    new Vector3(-.15, -.015, .25), new Vector3(-.18, .025, .10),
    new Vector3(-.18, .025, 0),
  ])
  const positions: number[] = [], indices: number[] = [], uvs: number[] = []
  const up = new Vector3(0, 1, 0), side = new Vector3(), previousSide = new Vector3(0, 0, 1)
  for (let i = 0; i <= 96; i++) {
    const p = curve.getPoint(i / 96), tangent = curve.getTangent(i / 96)
    // Width must stay perpendicular to the strap, including its rounded folds.
    // Retain the last orientation on vertical sections to prevent ribbon flips.
    side.crossVectors(up, tangent)
    if (side.lengthSq() < .001) side.copy(previousSide)
    else side.normalize()
    if (side.dot(previousSide) < 0) side.negate()
    previousSide.copy(side); side.multiplyScalar(.034)
    positions.push(p.x - side.x, p.y, p.z - side.z, p.x + side.x, p.y, p.z + side.z)
    uvs.push(0, i / 96 * 5, 1, i / 96 * 5)
    if (i < 96) { const n = i * 2; indices.push(n, n + 1, n + 2, n + 1, n + 3, n + 2) }
  }
  const ribbonCanvas = document.createElement('canvas'); ribbonCanvas.width = 128; ribbonCanvas.height = 256
  const ribbonContext = ribbonCanvas.getContext('2d')!
  ribbonContext.fillStyle = '#454850'; ribbonContext.fillRect(0, 0, 128, 256)
  ribbonContext.strokeStyle = '#f2f3f5'; ribbonContext.lineWidth = 3
  ribbonContext.setLineDash([6, 6]); ribbonContext.strokeRect(9, -4, 110, 264); ribbonContext.setLineDash([])
  for (const y of [55, 185]) {
    ribbonContext.fillStyle = '#f8f9fa'
    for (let petal = 0; petal < 5; petal++) {
      const angle = petal / 5 * Math.PI * 2
      ribbonContext.beginPath(); ribbonContext.ellipse(64 + Math.sin(angle) * 9, y + Math.cos(angle) * 9, 6, 9, -angle, 0, Math.PI * 2); ribbonContext.fill()
    }
  }
  const ribbonTexture = new CanvasTexture(ribbonCanvas); ribbonTexture.colorSpace = SRGBColorSpace; ribbonTexture.wrapT = RepeatWrapping
  const ribbonGeometry = new BufferGeometry(); ribbonGeometry.setAttribute('position', new Float32BufferAttribute(positions, 3)); ribbonGeometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2)); ribbonGeometry.setIndex(indices); ribbonGeometry.computeVertexNormals()
  const ribbon = new Mesh(ribbonGeometry, new MeshStandardMaterial({ map: ribbonTexture, roughness: .7, side: DoubleSide, emissive: '#555a63', emissiveIntensity: .06 }))
  ribbon.name = 'TravelerBadgeLanyard'; root.add(ribbon)
  const clip = new Mesh(new BoxGeometry(.045, .02, .04), new MeshStandardMaterial({ color: '#d8dbe0', metalness: .7, roughness: .3 }))
  clip.position.set(-.18, .021, 0); root.add(clip)

  const glowCanvas = document.createElement('canvas'); glowCanvas.width = 256; glowCanvas.height = 180
  const glowContext = glowCanvas.getContext('2d')!
  // Use a soft falloff behind the card instead of drawing a separate outline.
  const aura = glowContext.createRadialGradient(128, 90, 0, 128, 90, 128)
  aura.addColorStop(0, 'rgba(255,255,255,.52)'); aura.addColorStop(.45, 'rgba(255,255,255,.20)'); aura.addColorStop(1, 'rgba(255,255,255,0)')
  glowContext.fillStyle = aura; glowContext.fillRect(0, 0, 256, 180)
  // The following notes document earlier color trials; this version uses ice blue.
  // Earlier trial notes below predate the current warm-white and pink glow.
  // The following comments describe the previous outlined-glow experiments.
  // Earlier color trials are recorded below; the current glow is cyan.
  // The following note describes the earlier pink trial; the current edge is warm gold.
  // Leave the card face clear. Normal alpha blending preserves the pink edge
  // over the bright bench, where additive pale light would wash out to white.
  const glowTexture = new CanvasTexture(glowCanvas); glowTexture.colorSpace = SRGBColorSpace
  const glowMaterial = new MeshBasicMaterial({ map: glowTexture, transparent: true, depthWrite: false, toneMapped: false, opacity: .55 })
  // HDR color lets the existing bloom pass pick up the tiny rim at overview zoom.
  glowMaterial.color.setRGB(.4, 1.8, 2.8)
  const glow = new Mesh(new PlaneGeometry(.58, .40), glowMaterial)
  glow.rotation.x = -Math.PI / 2; glow.position.y = .011; root.add(glow)

  // A softly feathered camera-facing glow supplements the flat seat glow when
  // the card is viewed at a shallow angle, without forming a luminous border.
  const sideCanvas = document.createElement('canvas'); sideCanvas.width = sideCanvas.height = 128
  const sideContext = sideCanvas.getContext('2d')!
  const sideGradient = sideContext.createRadialGradient(64, 64, 0, 64, 64, 64)
  sideGradient.addColorStop(0, 'rgba(255,255,255,.82)'); sideGradient.addColorStop(.38, 'rgba(255,255,255,.34)'); sideGradient.addColorStop(1, 'rgba(255,255,255,0)')
  sideContext.fillStyle = sideGradient; sideContext.fillRect(0, 0, 128, 128)
  const sideTexture = new CanvasTexture(sideCanvas); sideTexture.colorSpace = SRGBColorSpace
  const sideMaterial = new SpriteMaterial({ map: sideTexture, transparent: true, depthWrite: false, toneMapped: false, opacity: .2 })
  sideMaterial.color.setRGB(.4, 1.55, 2.5)
  // Anchor the camera-facing falloff to the card surface, not the bench back.
  const sideGlow = new Sprite(sideMaterial); sideGlow.position.set(0, .018, 0); sideGlow.scale.set(.52, .20, 1); root.add(sideGlow)

  const starCanvas = document.createElement('canvas'); starCanvas.width = starCanvas.height = 64
  const starContext = starCanvas.getContext('2d')!
  starContext.fillStyle = '#e4fbff'; starContext.shadowColor = '#8bdaf5'; starContext.shadowBlur = 10
  starContext.beginPath(); starContext.moveTo(32, 5); starContext.quadraticCurveTo(35, 29, 55, 32); starContext.quadraticCurveTo(35, 35, 32, 59); starContext.quadraticCurveTo(29, 35, 9, 32); starContext.quadraticCurveTo(29, 29, 32, 5); starContext.fill()
  const starTexture = new CanvasTexture(starCanvas); starTexture.colorSpace = SRGBColorSpace
  const sparkles = [new Vector3(-.16, .18, .11), new Vector3(.15, .20, .09), new Vector3(.02, .27, .11)].map((position, index) => {
    const sparkle = new Sprite(new SpriteMaterial({ map: starTexture, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false, opacity: 0 }))
    // The upper-center sparkle is warm gold; the other two remain ice blue.
    if (index === 2) sparkle.material.color.setRGB(3.8, 2.1, .15)
    else sparkle.material.color.setRGB(.8, 2.0, 3.0)
    sparkle.position.copy(position); sparkle.scale.setScalar(.075); root.add(sparkle); return sparkle
  })
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  let elapsed = 0
  root.traverse(object => { object.userData.interactionMarker = true })

  const button = document.createElement('button')
  button.type = 'button'; button.className = 'traveler-badge-hotspot'
  button.setAttribute('aria-label', '打开小莓的旅人名片')
  button.innerHTML = '<span>旅人名片</span>'
  button.addEventListener('click', open); host.appendChild(button)
  const center = new Vector3(), viewDirection = new Vector3()
  return {
    // Decorative glow must not enlarge raycast targets into surrounding props.
    pick: (raycaster: Raycaster) => raycaster.intersectObjects([shell, face, ribbon, clip], true)[0],
    inspect: () => ({ center: root.getWorldPosition(new Vector3()).toArray(), elapsed, glow: glowMaterial.opacity, sideGlow: sideMaterial.opacity, ribbonVertices: positions.length / 3, sparkleOpacity: sparkles.map(sparkle => sparkle.material.opacity) }),
    update(camera: Camera, width: number, height: number, dt: number) {
      if (!reducedMotion.matches) elapsed += dt
      // A permanent soft rim occasionally blooms brighter; the pulse uses
      // elapsed seconds so low frame rates do not change its rhythm.
      const pulse = reducedMotion.matches ? 0 : Math.pow((1 + Math.sin(elapsed * Math.PI * 2 / 5.5 - Math.PI / 2)) / 2, 4)
      glowMaterial.opacity = .55 + pulse * .4
      glow.scale.setScalar(1 + pulse * .35)
      shellMaterial.emissiveIntensity = .28 + pulse * .65
      faceMaterial.emissiveIntensity = .75 + pulse * 1.25
      camera.getWorldDirection(viewDirection)
      const sideView = 1 - Math.abs(viewDirection.y)
      sideMaterial.opacity = .09 + sideView * (.32 + pulse * .3)
      sideGlow.scale.set(.52 + pulse * .16, .20 + pulse * .08, 1)
      sparkles.forEach((sparkle, i) => {
        const twinkle = Math.pow(Math.max(0, Math.sin(elapsed * 1.9 - i * 1.7)), 6)
        sparkle.material.opacity = reducedMotion.matches ? 0 : twinkle * (.42 + pulse * .58)
        sparkle.scale.setScalar(.07 + twinkle * .045)
      })
      root.getWorldPosition(center); center.project(camera)
      let x = (center.x + 1) * width / 2, y = (1 - center.y) * height / 2
      button.hidden = center.z < -1 || center.z > 1 || x < 22 || x > width - 22 || y < 22 || y > height - 22
      // Mobile projections can overlap existing 44px hotspots; keep each target
      // reachable without moving the physical badge in the scene.
      const hostRect = host.getBoundingClientRect()
      const otherTargets = [...host.querySelectorAll<HTMLElement>('.station-hotspot:not([hidden])')].map(other => {
        const r = other.getBoundingClientRect()
        return { x: r.left - hostRect.left + r.width / 2, y: r.top - hostRect.top + r.height / 2 }
      })
      const origin = { x, y }
      for (const [dx, dy] of [[0, 0], [-48, 0], [0, -48], [48, 0], [0, 48], [-48, -48], [48, -48], [-48, 48], [48, 48]]) {
        const nextX = origin.x + dx!, nextY = origin.y + dy!
        if (nextX < 22 || nextX > width - 22 || nextY < 22 || nextY > height - 22) continue
        if (otherTargets.every(other => Math.abs(nextX - other.x) >= 44 || Math.abs(nextY - other.y) >= 44)) { x = nextX; y = nextY; break }
      }
      button.style.left = `${x}px`; button.style.top = `${y}px`
    },
    dispose() { button.remove() },
  }
}

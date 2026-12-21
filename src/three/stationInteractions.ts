import { Box3, CanvasTexture, Group, MathUtils, Matrix3, Mesh, MeshBasicMaterial, Object3D, PlaneGeometry, RingGeometry, Shape, ShapeGeometry, Vector3, type Camera, type Raycaster } from 'three'
import { PLATFORM_HEIGHT, PlatformNavigation } from './platformNavigation'
import { InteractionHalo } from './interactionHalo'

export interface StationInteraction {
  id: string
  label: string
  destination: Vector3
  facing: Vector3
  surfaceCenter: Vector3
  front: Vector3
}

const definitions = [
  { id: 'arcade', label: '游戏机', surface: 'Arcade_Screen', objects: ['Arcade_Body', 'Arcade_Controls', 'Arcade_Screen'] },
  { id: 'portfolio', label: 'GitHub入口', surface: 'Portfolio_Content', objects: ['Portfolio_Board', 'Portfolio_Content'] },
  { id: 'info', label: '简历入口', surface: 'Info_Content', objects: ['Info_Sign', 'Info_Content'] },
]

/** Visible, keyboard-accessible destinations tied to the actual display faces. */
export class StationInteractions {
  readonly root = new Group()
  readonly points: StationInteraction[] = []
  private readonly targets: Object3D[] = []
  private readonly owners = new Map<Object3D, StationInteraction>()
  private readonly badges: { point: StationInteraction; button: HTMLButtonElement; legacy?: { material: MeshBasicMaterial; ringMaterial: MeshBasicMaterial; glowMaterial: MeshBasicMaterial }; halo?: InteractionHalo; fade: number }[] = []
  private hovered?: string
  private focused?: string

  constructor(station: Object3D, navigation: PlatformNavigation, host: HTMLElement, activate: (point: StationInteraction) => void, style: 'a1' | 'petal' = 'a1') {
    this.root.name = 'StationInteractionMarkers'
    station.updateMatrixWorld(true)
    // Retain the preceding design as an optional style; allocate its geometry
    // and textures only when requested. The website uses the approved A1 style.
    const createPetalResources = () => {
      // The five notched petals lie in the ground plane; no billboard or icon
      // background is used, so the marker follows the scene's perspective.
      const petal = new Shape()
      petal.moveTo(0, -.045)
      petal.bezierCurveTo(.022, -.025, .067, .029, .053, .073)
      petal.bezierCurveTo(.047, .095, .024, .12, .014, .117)
      petal.lineTo(0, .098); petal.lineTo(-.014, .117)
      petal.bezierCurveTo(-.024, .12, -.047, .095, -.053, .073)
      petal.bezierCurveTo(-.067, .029, -.022, -.025, 0, -.045)
      const petalGeometry = new ShapeGeometry(petal, 16)
      const glowCanvas = document.createElement('canvas'); glowCanvas.width = glowCanvas.height = 128
      const context = glowCanvas.getContext('2d')!
      const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64)
      gradient.addColorStop(0, 'rgba(241,183,207,0)')
      gradient.addColorStop(.48, 'rgba(241,183,207,0)')
      gradient.addColorStop(.73, 'rgba(241,183,207,.75)')
      gradient.addColorStop(1, 'rgba(241,183,207,0)')
      context.fillStyle = gradient; context.fillRect(0, 0, 128, 128)
      const glowTexture = new CanvasTexture(glowCanvas)
      return { petalGeometry, glowTexture }
    }
    const petalResources = style === 'petal' ? createPetalResources() : undefined
    for (const definition of definitions) {
      const surface = station.getObjectByName(definition.surface)
      if (!surface) throw new Error(`Interaction surface missing: ${definition.surface}`)
      let face: Mesh | undefined
      surface.traverse(object => { if (!face && object instanceof Mesh && object.geometry.attributes.normal) face = object })
      if (!face) throw new Error(`Interaction face missing: ${definition.surface}`)
      const surfaceCenter = new Box3().setFromObject(surface).getCenter(new Vector3())
      // Exported geometry has baked rotations: the arcade faces diagonally.
      // Use its display normal, rather than assuming every prop faces world +Z.
      const front = new Vector3().fromBufferAttribute(face.geometry.attributes.normal, 0)
        .applyNormalMatrix(new Matrix3().getNormalMatrix(face.matrixWorld))
      front.y = 0; front.normalize()
      let destination: Vector3 | undefined
      // Stay on the display's center line. Step outward only as far as needed
      // to clear the existing inflated obstacle grid (including flower boxes).
      for (let distance = .95; distance <= 2.21; distance += navigation.cell) {
        const candidate = surfaceCenter.clone().addScaledVector(front, distance)
        candidate.y = PLATFORM_HEIGHT
        if (navigation.canStand(candidate)) { destination = candidate; break }
      }
      if (!destination) throw new Error(`No safe interaction position: ${definition.id}`)
      const point = { id: definition.id, label: definition.label, destination, surfaceCenter, front,
        facing: new Vector3(surfaceCenter.x, PLATFORM_HEIGHT, surfaceCenter.z) }
      this.points.push(point)
      for (const name of definition.objects) {
        const object = station.getObjectByName(name)
        if (object) { this.targets.push(object); this.owners.set(object, point) }
      }
      const marker = new Group(); marker.position.copy(destination); marker.position.y += style === 'a1' ? .015 : .025
      let legacy: typeof this.badges[number]['legacy']
      let halo: InteractionHalo | undefined
      if (petalResources) {
        const { petalGeometry, glowTexture } = petalResources
        const material = new MeshBasicMaterial({ color: '#ca83a2', transparent: true, opacity: .64, depthWrite: false })
        const ringMaterial = new MeshBasicMaterial({ color: '#c88aa6', transparent: true, opacity: .54, depthWrite: false })
        const glowMaterial = new MeshBasicMaterial({ map: glowTexture, transparent: true, opacity: .32, depthWrite: false })
        const flower = new Group(); flower.rotation.x = -Math.PI / 2; marker.add(flower)
        const glow = new Mesh(new PlaneGeometry(.92, .92), glowMaterial); glow.position.z = -.003; flower.add(glow)
        for (let i = 0; i < 5; i++) {
          const angle = i / 5 * Math.PI * 2
          const leaf = new Mesh(petalGeometry, material)
          leaf.position.set(-Math.sin(angle) * .24, Math.cos(angle) * .24, 0); leaf.rotation.z = angle
          const arc = new Mesh(new RingGeometry(.382, .396, 16, 1, angle + .13, Math.PI * 2 / 5 - .26), ringMaterial)
          flower.add(leaf, arc)
        }
        flower.traverse(object => { if (object instanceof Mesh) object.userData.interactionMarker = true })
        legacy = { material, ringMaterial, glowMaterial }
      } else {
        // The ground rim stays vivid pink; the raised arc and larger light
        // motes use the warm gold accent requested from the removed portal.
        const vividPink = { color: '#ff5f9d', accent: '#ffe19c', whiteMix: .10, energy: 1.65,
          particleScale: 1.6, particleTint: '#ffe08a', reflection: '#ef9bbb', reflectionOpacity: .12 }
        // Use the softer cherry-pink variant of this palette after feedback.
        halo = new InteractionHalo({ ...vividPink, color: '#ff8ab7', accent: '#ffd47d', groundEnergy: 1.35,
          reflection: '#f0a8c8', reflectionOpacity: .08, arcDegrees: 320, sparkle: .9 })
        marker.add(halo.root)
      }
      this.root.add(marker); this.targets.push(marker); this.owners.set(marker, point)
      const button = document.createElement('button')
      button.type = 'button'; button.className = 'station-hotspot'; button.dataset.interaction = point.id
      button.setAttribute('aria-label', `前往${point.label}`); button.setAttribute('aria-pressed', 'false')
      button.innerHTML = `<span class="station-hotspot-label">${point.label}</span>`
      button.addEventListener('click', event => { event.stopPropagation(); activate(point) })
      button.addEventListener('pointerenter', () => this.setHovered(point.id))
      button.addEventListener('pointerleave', () => this.setHovered())
      button.addEventListener('focus', () => { this.focused = point.id })
      button.addEventListener('blur', () => { this.focused = undefined })
      host.appendChild(button); this.badges.push({ point, button, legacy, halo, fade: 1 })
    }
  }

  pick(raycaster: Raycaster) {
    for (const hit of raycaster.intersectObjects(this.targets, true)) {
      for (let object: Object3D | null = hit.object; object; object = object.parent) {
        const point = this.owners.get(object)
        if (point) return { point, distance: hit.distance }
      }
    }
    return undefined
  }

  setActive(id?: string) {
    for (const badge of this.badges) {
      const active = badge.point.id === id
      badge.button.setAttribute('aria-pressed', String(active))
    }
  }

  setHovered(id?: string) {
    this.hovered = id
    for (const badge of this.badges) badge.button.dataset.hovered = String(badge.point.id === id)
  }

  update(camera: Camera, width: number, height: number, actorPosition?: Vector3, dt = 1 / 60) {
    const placed: { x: number; y: number }[] = []
    for (const badge of this.badges) {
      const { point, button } = badge
      const nearby = !!(actorPosition && actorPosition.distanceTo(point.destination) < .42)
      const highlighted = this.hovered === point.id || this.focused === point.id || button.getAttribute('aria-pressed') === 'true'
      badge.fade = MathUtils.damp(badge.fade, nearby ? 0 : 1, 8, dt)
      if (badge.legacy) {
        const { material, ringMaterial, glowMaterial } = badge.legacy
        // Fade the whole flower on approach, and restore it after the actor leaves.
        // Damping uses elapsed time so the fade is consistent at low frame rates.
        material.opacity = badge.fade * (highlighted ? .92 : .64)
        ringMaterial.opacity = badge.fade * (highlighted ? .82 : .54)
        glowMaterial.opacity = badge.fade * (highlighted ? .64 : .32)
      }
      badge.halo?.update(dt, badge.fade, highlighted)
      const p = point.destination.clone(); p.y += .025; p.project(camera)
      const x = (p.x + 1) / 2 * width
      const originalY = (1 - p.y) / 2 * height
      let y = originalY
      const visible = p.z >= -1 && p.z <= 1 && x > 22 && x < width - 22 && y > 44 && y < height - 22
      // The badge would cover the character's body after arrival. Keep the
      // ground ring and prop clickable while the character occupies this spot.
      button.hidden = !visible || nearby
      if (button.hidden) continue
      // Narrow screens can bring the two signs' targets close together. Keep
      // their 44px touch areas separate, without moving the actual destination.
      for (const other of placed) if (Math.abs(x - other.x) < 44 && Math.abs(y - other.y) < 44) y = other.y - 46
      placed.push({ x, y }); button.style.left = `${x}px`; button.style.top = `${y}px`
      button.style.setProperty('--hotspot-offset', `${Math.max(0, originalY - y)}px`)
    }
  }

  dispose() { this.badges.forEach(({ button }) => button.remove()) }
}

import { AdditiveBlending, CanvasTexture, Color, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, PointLight, RectAreaLight, SRGBColorSpace, type Object3D, type Scene } from 'three'
import { prepareStationAreaLights } from './stationAreaLights'

/** Warm local illumination and floor reflections, kept separate from the cool ambient light. */
export function createStationDusk(scene: Scene, station: Object3D) {
  prepareStationAreaLights()
  const materials = new Set<MeshStandardMaterial>()
  station.traverse(object => {
    if (object instanceof Mesh) for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      if (material instanceof MeshStandardMaterial) materials.add(material)
    }
  })
  for (const material of materials) {
    if (material.name === 'MAT-Amber interior glass') {
      material.emissive.set('#ffac63'); material.emissiveIntensity = .72
      material.opacity = .38
      const previousCompile = material.onBeforeCompile.bind(material), previousKey = material.customProgramCacheKey()
      material.onBeforeCompile = (shader, renderer) => {
        previousCompile(shader, renderer)
        // Vertical warmth gives the glass a lit interior rather than a uniform
        // luminous sheet, while keeping the station's existing color shader.
        shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float duskHeight;')
          .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nduskHeight = (modelMatrix * vec4(transformed, 1.0)).y;')
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float duskHeight;')
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= mix(vec3(1.3, 1.1, 0.85), vec3(0.04, 0.04, 0.08), smoothstep(0.9, 3.45, duskHeight));')
      }
      material.customProgramCacheKey = () => `${previousKey}|dusk-window-height`
      material.needsUpdate = true
    }
    if (material.name === 'MAT-Honey lamp luminous glass') {
      material.emissive.set('#ffb357'); material.emissiveIntensity = 3.6
    }
    // Satin paving reflects the rectangular window sources with a broad lobe;
    // keep a diffuse stone base, rather than turning the whole floor metallic.
    if (material.name.startsWith('MAT-Paving ')) {
      const variant = Number(material.name.slice(-1))
      material.roughness = .29 + (variant % 3) * .035; material.metalness = .055
    }
    if (['MAT-Night blue iron', 'MAT-furniture_blue_iron'].includes(material.name)) {
      material.roughness = .29; material.metalness = .58
    }
  }
  const root = new Group(); root.name = 'StationWarmLight'
  // Preserve a warm focal area on the platform as the overall exposure falls.
  const windowLight = new PointLight('#ffc17e', 2, 4.5, 2)
  windowLight.position.set(-3.8, 1.48, 1); root.add(windowLight)
  const lanternLight = new PointLight('#ffbd73', 33, 4.6, 2)
  lanternLight.position.set(.15, 2.72, -1.2); root.add(lanternLight)
  const clockLantern = new PointLight('#ffbd73', 9, 4.3, 2)
  clockLantern.position.set(2.95, 2.72, -1.2); root.add(clockLantern)
  // Emissive glass is visible but does not illuminate nearby PBR surfaces.
  // Area sources supply both the local warm falloff and actual specular light
  // reflections, including the paving and the rear/bench metalwork.
  const frontWindow = new RectAreaLight('#ffb16b', 4.4, 2.8, 2.3)
  frontWindow.position.set(-4.8, 2.05, 1.85); frontWindow.lookAt(-4.8, 1.4, 5); root.add(frontWindow)
  const sideWindow = new RectAreaLight('#ffbc7b', 3.8, 3.2, 2.4)
  sideWindow.position.set(-1.92, 2.05, -.3); sideWindow.lookAt(2, 1.5, -.3); root.add(sideWindow)

  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')!
  const falloff = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  falloff.addColorStop(0, 'rgba(255,190,108,.8)'); falloff.addColorStop(.34, 'rgba(255,172,90,.32)'); falloff.addColorStop(1, 'rgba(255,164,80,0)')
  ctx.fillStyle = falloff; ctx.fillRect(0, 0, 128, 128)
  const map = new CanvasTexture(canvas); map.colorSpace = SRGBColorSpace
  const glowMaterial = new MeshBasicMaterial({ map, color: new Color('#ffd29c'), transparent: true, opacity: .18, blending: AdditiveBlending, depthWrite: false, toneMapped: false })
  const geometry = new PlaneGeometry(1, 1)
  for (const [x, z, w, h] of [[-5.1, 2.8, 2.8, 1.8], [-1.25, .4, 1.9, 3.4], [.4, .25, 2.2, 1.8]]) {
    const pool = new Mesh(geometry, glowMaterial); pool.rotation.x = -Math.PI / 2
    pool.position.set(x!, .234, z!); pool.scale.set(w!, h!, 1); pool.userData.interactionMarker = true; root.add(pool)
  }
  // A faint, broken window afterimage supplements the PBR reflection. Its
  // softness and rapid falloff keep it a stylized satin glint, not a mirror.
  const reflectionCanvas = document.createElement('canvas'); reflectionCanvas.width = 256; reflectionCanvas.height = 256
  const reflectionContext = reflectionCanvas.getContext('2d')!
  reflectionContext.filter = 'blur(8px)'
  for (let i = 0; i < 3; i++) {
    const band = reflectionContext.createLinearGradient(0, 20, 0, 242)
    band.addColorStop(0, 'rgba(255,180,90,.72)'); band.addColorStop(.24, 'rgba(255,167,76,.4)'); band.addColorStop(1, 'rgba(255,158,78,0)')
    reflectionContext.fillStyle = band; reflectionContext.fillRect(30 + i * 68, 16 + i * 7, 37, 228 - i * 12)
  }
  const reflectionMap = new CanvasTexture(reflectionCanvas); reflectionMap.colorSpace = SRGBColorSpace
  const reflectionMaterial = new MeshBasicMaterial({ map: reflectionMap, transparent: true, opacity: .34, blending: AdditiveBlending, depthWrite: false, toneMapped: false })
  const reflection = new Mesh(geometry, reflectionMaterial); reflection.rotation.x = -Math.PI / 2
  reflection.position.set(-4.6, .236, 3.05); reflection.scale.set(3.0, 2.9, 1); reflection.userData.interactionMarker = true; root.add(reflection)
  scene.add(root)
  let disposed = false
  return { dispose() {
    if (disposed) return
    disposed = true; scene.remove(root); geometry.dispose(); glowMaterial.dispose(); map.dispose()
    reflectionMaterial.dispose(); reflectionMap.dispose()
  } }
}

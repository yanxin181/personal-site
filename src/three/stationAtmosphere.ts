import { CanvasTexture, DirectionalLight, Fog, Group, PointLight, Scene, Sprite, SpriteMaterial, SRGBColorSpace, Vector3 } from 'three'
import { paintStationBackdrop } from './stationBackdrop'

/** The approved second preview: rose lighting, depth haze and subtle air motes. */
export function createStationAtmosphere(scene: Scene) {
  const fog = new Fog(0x344783, 25, 65)
  scene.fog = fog

  // The postprocessing chain renders an opaque background. Keep the gradient
  // in the scene's color pipeline so it matches the preview and depth haze.
  const skyCanvas = document.createElement('canvas'); skyCanvas.width = skyCanvas.height = 1024
  const skyContext = skyCanvas.getContext('2d')!
  function paintSky(aspect = 1.5) {
    // A short band of afterglow behind the skyline separates the pink
    // crowns from the indigo sky without washing out the foreground.
    const skyGradient = skyContext.createLinearGradient(0, 0, 0, 1024)
    skyGradient.addColorStop(0, '#394675')
    skyGradient.addColorStop(.12, '#50598b')
    skyGradient.addColorStop(.21, '#775d8b')
    skyGradient.addColorStop(.32, '#414e79')
    skyGradient.addColorStop(.62, '#3c486d')
    skyGradient.addColorStop(1, '#343c62')
    skyContext.fillStyle = skyGradient; skyContext.fillRect(0, 0, 1024, 1024)
    const skyWarm = skyContext.createRadialGradient(605, 218, 0, 605, 218, 195)
    skyWarm.addColorStop(0, 'rgba(246,122,151,.34)'); skyWarm.addColorStop(1, 'rgba(246,122,151,0)')
    skyContext.fillStyle = skyWarm; skyContext.fillRect(0, 0, 1024, 1024)
    // Broad, asymmetric light and shadow masses give the matte depth without
    // introducing a cloud illustration or a luminous nebula behind the station.
    for (const [x, y, radius, color] of [[-80, 240, 620, 'rgba(22,26,49,.28)'], [1030, 940, 700, 'rgba(21,26,46,.35)']] as const) {
      const shade = skyContext.createRadialGradient(x, y, 0, x, y, radius)
      shade.addColorStop(0, color); shade.addColorStop(1, 'rgba(21,26,46,0)')
      skyContext.fillStyle = shade; skyContext.fillRect(0, 0, 1024, 1024)
    }
    const reflectedWarmth = skyContext.createRadialGradient(240, 830, 0, 240, 830, 370)
    reflectedWarmth.addColorStop(0, 'rgba(189,131,164,.21)'); reflectedWarmth.addColorStop(1, 'rgba(189,131,164,0)')
    skyContext.fillStyle = reflectedWarmth; skyContext.fillRect(0, 0, 1024, 1024)
    // Sparse, fixed star specks stay within the existing background texture.
    // The seeded layout is stable across reloads; keep the center mostly quiet
    // and avoid adding per-frame work, scene lights or decorative star icons.
    let starSeed = 20261130, starsPlaced = 0, starAttempts = 0
    const starRandom = () => {
      starSeed = (starSeed * 1664525 + 1013904223) >>> 0
      return starSeed / 4294967296
    }
    while (starsPlaced < 30 && starAttempts++ < 300) {
      const x = .045 + starRandom() * .91, y = .08 + starRandom() * .80
      if (x > .22 && x < .80 && y > .19 && y < .78) continue
      const prominent = starsPlaced % 8 === 0
      const radius = prominent ? .85 + starRandom() * .20 : .45 + starRandom() * .27
      const opacity = prominent ? .46 : .25 + starRandom() * .13
      const px = x * 1024, py = y * 1024
      if (prominent) {
        const halo = skyContext.createRadialGradient(px, py, 0, px, py, 3)
        halo.addColorStop(0, 'rgba(238,229,255,.10)'); halo.addColorStop(1, 'rgba(238,229,255,0)')
        skyContext.fillStyle = halo; skyContext.fillRect(px - 3, py - 3, 6, 6)
      }
      skyContext.fillStyle = starsPlaced % 3 === 0 ? `rgba(255,232,215,${opacity})` : `rgba(231,234,255,${opacity})`
      skyContext.beginPath(); skyContext.arc(px, py, radius, 0, Math.PI * 2); skyContext.fill()
      starsPlaced++
    }
    paintStationBackdrop(skyContext, aspect)
  }
  paintSky()
  const skyTexture = new CanvasTexture(skyCanvas); skyTexture.colorSpace = SRGBColorSpace
  scene.background = skyTexture

  const rim = new DirectionalLight(0x9ea8ff, .48); rim.position.set(-3, 7, -8)
  const bounce = new PointLight(0xe9b9cf, .65, 9, 2); bounce.position.set(1.5, 1.4, 3.6)
  scene.add(rim, bounce)

  const airCanvas = document.createElement('canvas'); airCanvas.width = airCanvas.height = 64
  const airContext = airCanvas.getContext('2d')!
  const gradient = airContext.createRadialGradient(32, 32, 0, 32, 32, 32)
  gradient.addColorStop(0, 'rgba(255,249,226,.9)'); gradient.addColorStop(.12, 'rgba(255,231,203,.6)')
  gradient.addColorStop(1, 'rgba(255,226,213,0)')
  airContext.fillStyle = gradient; airContext.fillRect(0, 0, 64, 64)
  const airTexture = new CanvasTexture(airCanvas); airTexture.colorSpace = SRGBColorSpace
  const air = new Group(); air.name = 'StationAirMotes'
  const motes: { sprite: Sprite; base: Vector3 }[] = []
  for (let i = 0; i < 14; i++) {
    const sprite = new Sprite(new SpriteMaterial({ map: airTexture, transparent: true, opacity: .30, depthWrite: false, toneMapped: false, fog: true }))
    const base = new Vector3(((i * 3.17) % 11) - 5.5, 1.4 + ((i * 1.37) % 4.4), ((i * 2.41) % 6) - 2.7)
    sprite.position.copy(base); sprite.scale.setScalar(.055 + (i % 3) * .022)
    sprite.userData.interactionMarker = true; air.add(sprite); motes.push({ sprite, base })
  }
  scene.add(air)

  const petalCanvas = document.createElement('canvas'); petalCanvas.width = petalCanvas.height = 64
  const petalContext = petalCanvas.getContext('2d')!
  const petalTint = petalContext.createLinearGradient(12, 12, 52, 52)
  petalTint.addColorStop(0, '#f7c8e0'); petalTint.addColorStop(1, '#c786b3')
  petalContext.fillStyle = petalTint
  petalContext.beginPath(); petalContext.moveTo(10, 44)
  petalContext.bezierCurveTo(10, 15, 38, 9, 53, 13); petalContext.bezierCurveTo(53, 36, 30, 54, 10, 44); petalContext.fill()
  const petalTexture = new CanvasTexture(petalCanvas); petalTexture.colorSpace = SRGBColorSpace
  const petals: { sprite: Sprite; phase: number }[] = []
  for (let i = 0; i < 12; i++) {
    const sprite = new Sprite(new SpriteMaterial({ map: petalTexture, transparent: true, opacity: .72, depthWrite: false, toneMapped: false }))
    sprite.scale.setScalar(.12 + (i % 3) * .035)
    sprite.position.set((i * 4.13) % 14 - 7, 1 + (i * 1.37) % 5, (i * 2.9) % 8 - 4)
    air.add(sprite); petals.push({ sprite, phase: i * 1.37 })
  }

  const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')
  let reducedMotion = motionPreference.matches, elapsed = 0, disposed = false
  const onMotionChange = (event: MediaQueryListEvent) => { reducedMotion = event.matches }
  motionPreference.addEventListener('change', onMotionChange)

  return {
    setWindEnabled(enabled: boolean) {
      // Retain the original falling sprites as a fallback; the shared wind
      // replaces their visible animation once the station trees are ready.
      petals.forEach(({ sprite }) => { sprite.visible = !enabled })
    },
    resize(width: number, height: number) {
      paintSky(width / Math.max(1, height)); skyTexture.needsUpdate = true
    },
    update(dt: number) {
      // Stop drift while hidden or under reduced motion; resuming must not jump
      // forward by the wall-clock time spent in an inactive tab.
      if (disposed || reducedMotion) return
      elapsed += dt
      motes.forEach(({ sprite, base }, i) => {
        sprite.position.set(base.x + Math.sin(elapsed * .14 + i) * .10, base.y + Math.sin(elapsed * .18 + i * .7) * .12, base.z)
      })
      petals.forEach(({ sprite, phase }, i) => {
        // A long, staggered fall keeps wraparound outside the visible platform.
        sprite.position.x = (i * 4.13) % 14 - 7 + Math.sin(elapsed * .28 + phase) * .35
        sprite.position.y = 6.7 - ((elapsed * .22 + phase) % 7.7)
        sprite.material.rotation = phase + Math.sin(elapsed * .5 + phase) * .7
      })
    },
    inspect: () => ({ fogNear: fog.near, fogFar: fog.far, motes: motes.length, reducedMotion, elapsed }),
    dispose() {
      if (disposed) return
      disposed = true; motionPreference.removeEventListener('change', onMotionChange)
      scene.remove(air, rim, bounce)
      motes.forEach(({ sprite }) => sprite.material.dispose())
      petals.forEach(({ sprite }) => sprite.material.dispose())
      airTexture.dispose(); petalTexture.dispose(); skyTexture.dispose()
      if (scene.background === skyTexture) scene.background = null
      if (scene.fog === fog) scene.fog = null
    },
  }
}

import {
  ACESFilmicToneMapping, AmbientLight, CircleGeometry, DirectionalLight, HalfFloatType,
  HemisphereLight, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshPhysicalMaterial,
  Object3D, OrthographicCamera, PCFShadowMap, PlaneGeometry, PMREMGenerator, PointLight,
  Raycaster, RingGeometry, Scene, ShadowMaterial, Sprite, SRGBColorSpace, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget,
  type Material, type Texture,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { CharacterController, type CharacterState } from './characterController'
import { PlatformNavigation, PLATFORM_HEIGHT } from './platformNavigation'
import { StationInteractions, type StationInteraction } from './stationInteractions'
import { createStationAtmosphere } from './stationAtmosphere'
import { enhanceStationColor } from './stationColor'
import { createStationDusk } from './stationDusk'
import { createStationForeground } from './stationForeground'
import { brightenCharacter } from './characterAppearance'
import { replaceArcadeScreen } from './arcadeScreen'
import { enrichSakuraCanopies } from './sakuraCanopy'
import { createStationWind } from './stationWind'
import { createArcadeTransition, type ArcadeTransitionState } from './arcadeTransition'
import { siteLinks } from '../data/siteLinks'
import { createTravelerBadge } from './travelerBadge'
import { openExternalDestination } from '../externalNavigation'
import { getStationBoardEntry, type StationBoardEntry } from '../data/stationBoardEntries'
import { replaceStationBoardScreens } from './stationBoardScreens'

const ARCADE_TRIAL_URL = siteLinks.game

export interface SceneStatus { ready: boolean; state: CharacterState; message: string }
export type CameraView = 'overview' | 'follow' | null
export interface StationScene { dispose(): void; overview(): void; follow(): void; greet(): void; cancelArcadeTransition(): void; setNavigationLocked(locked: boolean): void }
export interface SceneDebug {
  snapshot(): { position: number[]; state: string; speed: number; path: number[][]; walkWeight: number; triangles: number; following: boolean; nominalSpeed: number; walkRate: number; idleWeight: number; waveWeight: number; walkDuration: number; cycleDistance: number; walkPhase: number; forward: number[]; interaction: string | null }
  interactions(): { id: string; label: string; destination: number[]; surfaceCenter: number[]; front: number[] }[]
  atmosphere(): { fogNear: number; fogFar: number; motes: number; reducedMotion: boolean; elapsed: number; bufferWidth: number; bufferHeight: number; samples: number }
  scenery(): { width: number; height: number; opacity: number }
  wind(): ReturnType<ReturnType<typeof createStationWind>['inspect']>
  arcadeTransition(): ReturnType<ReturnType<typeof createArcadeTransition>['inspect']> | null
  travelerBadge(): ReturnType<ReturnType<typeof createTravelerBadge>['inspect']> | null
  footClearance(): number
  project(point: number[]): { x: number; y: number }
  cells(): number[][]
  canStand(x: number, z: number): boolean
  pathTo(x: number, z: number): number[][] | null
  camera(mode: 'top' | 'front'): void
  sampleAnimation(name: string, seconds: number): void
}
declare global { interface Window { __stationDebug?: SceneDebug } }

export async function createStationScene(host: HTMLElement, onStatus: (status: SceneStatus) => void,
  onTransition: (state: ArcadeTransitionState) => void = () => {}, onTravelerOpen: () => void = () => {},
  onArcadePopupBlocked: () => void = () => {}, onCameraViewChange: (view: CameraView) => void = () => {}): Promise<StationScene> {
  const scene = new Scene()
  const renderer = new WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMapping = ACESFilmicToneMapping
  // A dimmer station makes the warm badge light legible at the overview scale.
  renderer.toneMappingExposure = .51
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  renderer.domElement.setAttribute('aria-label', '可交互的三维站台：点击空地移动，点击物件或接触点走到前方，拖动观察场景')
  renderer.domElement.setAttribute('tabindex', '0')
  host.appendChild(renderer.domElement)
  const camera = new OrthographicCamera(-11, 11, 7, -7, .1, 120)
  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true; controls.dampingFactor = .08
  controls.minZoom = .65; controls.maxZoom = 4
  controls.minPolarAngle = .08; controls.maxPolarAngle = Math.PI / 2 - .08
  controls.enablePan = false
  let disposed = false, following = false, frame = 0, lastTime = 0
  let actor: CharacterController | undefined, navigation: PlatformNavigation | undefined
  let interactions: StationInteractions | undefined, selectedInteraction: StationInteraction | undefined
  let travelerBadge: ReturnType<typeof createTravelerBadge> | undefined
  let pendingArcadeLaunch = false
  let pendingBoardEntry: StationBoardEntry | undefined
  let navigationLocked = false, navigationControlsEnabled = true
  let arcadeTransition: ReturnType<typeof createArcadeTransition> | undefined
  let launchView: { following: boolean; overviewFraming: boolean; cameraTween: boolean } | undefined
  let dusk: ReturnType<typeof createStationDusk> | undefined
  let wind: ReturnType<typeof createStationWind> | undefined
  let messageTimer: ReturnType<typeof setTimeout> | undefined
  let lastState: CharacterState = 'idle'
  const overviewTarget = new Vector3(.4, 2.15, -.77)
  // Calibrated against the reference's three ground rings: lower, more frontal,
  // and framed with room for both crowns and the curved railway on wide screens.
  const overviewOffset = new Vector3(11.49, 6.01, 18.98)
  // Match the approved closer desktop composition without cropping the
  // platform on narrow screens. Zoom changes the camera, never model scale.
  const overviewZoom = () => host.clientWidth < 760 ? 1 : 1.2185
  const followOffset = new Vector3(3.8, 3.1, 5.7)
  const goalTarget = overviewTarget.clone(), goalOffset = overviewOffset.clone()
  let cameraTween = false, goalZoom = overviewZoom(), overviewFraming = true
  const raycaster = new Raycaster(), pointer = new Vector2()
  let pointerStart: { x: number; y: number; id: number } | undefined

  const environment = new RoomEnvironment()
  const pmrem = new PMREMGenerator(renderer)
  const environmentTarget = pmrem.fromScene(environment, .08)
  scene.environment = environmentTarget.texture
  scene.environmentIntensity = .11
  environment.dispose(); pmrem.dispose()
  // A soft pink sky light and key light add atmosphere while retaining natural shadows.
  scene.add(new HemisphereLight(0x1D1446, 0xD8B7DB, .82), new AmbientLight(0xDCA7E1, .215))
  const key = new DirectionalLight(0xffbddd, 1.2)
  key.position.set(-5, 12, 8); key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  Object.assign(key.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: .5, far: 35 })
  key.shadow.normalBias = .025; key.shadow.bias = -.0002
  key.shadow.radius = 5; key.shadow.intensity = .56
  scene.add(key)
  const fill = new DirectionalLight(0x1D1446, .42); fill.position.set(7, 6, -5); scene.add(fill)
  const roomLight = new PointLight(0xffbd78, 7, 5, 2); roomLight.position.set(-4, 1.6, 0); scene.add(roomLight)
  const shadow = new Mesh(new PlaneGeometry(100, 100), new ShadowMaterial({ opacity: .22 }))
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = -.485; shadow.receiveShadow = true; scene.add(shadow)
  const atmosphere = createStationAtmosphere(scene)
  const foreground = createStationForeground(renderer, environmentTarget.texture)

  // Canvas antialiasing does not cover offscreen passes. Use a multisampled
  // HDR target, and apply tone mapping once in OutputPass after restrained bloom.
  const sceneTarget = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: Math.min(4, renderer.capabilities.maxSamples) })
  const composer = new EffectComposer(renderer, sceneTarget)
  const renderPass = new RenderPass(scene, camera)
  const bloomPass = new UnrealBloomPass(new Vector2(1, 1), .30, .52, 1.15)
  const outputPass = new OutputPass()
  composer.addPass(renderPass); composer.addPass(bloomPass); composer.addPass(foreground.pass); composer.addPass(outputPass)
  renderer.info.autoReset = false
  function renderFrame(dt = 0) {
    renderer.info.reset(); composer.render(dt)
  }

  const marker = new Mesh(new RingGeometry(.12, .16, 48), new MeshBasicMaterial({ color: '#f5c1d4', transparent: true, opacity: .95, depthWrite: false }))
  marker.rotation.x = -Math.PI / 2; marker.visible = false; scene.add(marker)
  const dots = new InstancedMesh(new CircleGeometry(.025, 12), new MeshBasicMaterial({ color: '#f6d8e5', transparent: true, opacity: .7, depthWrite: false }), 96)
  dots.count = 0; dots.frustumCulled = false; scene.add(dots)
  const dotTransform = new Matrix4()

  const statusText: Record<CharacterState, string> = {
    idle: '点击空地或接触点，让她走过去', turning: '正在调整朝向', walking: '正在走向目的地', greeting: '你好呀，欢迎来到花间站台',
  }
  function report(state = actor?.state ?? 'idle', message?: string) {
    const text = message ?? (selectedInteraction && state !== 'greeting'
      ? state === 'idle' ? `已到达${selectedInteraction.label}前方` : `正在前往${selectedInteraction.label}` : statusText[state])
    if (!disposed) onStatus({ ready: !!actor, state, message: text })
  }
  function feedback(message: string) {
    clearTimeout(messageTimer); report(actor?.state ?? 'idle', message)
    messageTimer = setTimeout(() => report(), 2200)
  }
  function overview() {
    if (navigationLocked || arcadeTransition?.active) return
    following = false; overviewFraming = true; goalTarget.copy(overviewTarget); goalOffset.copy(overviewOffset); goalZoom = overviewZoom(); cameraTween = true
    onCameraViewChange('overview')
  }
  function follow() {
    if (navigationLocked || arcadeTransition?.active) return
    if (!actor) return
    following = true; overviewFraming = false; goalOffset.copy(followOffset); goalZoom = 2.1; cameraTween = true
    onCameraViewChange('follow')
  }
  function greet() {
    if (navigationLocked || arcadeTransition?.active) return
    if (!actor) return
    pendingArcadeLaunch = false
    pendingBoardEntry = undefined
    selectedInteraction = undefined; interactions?.setActive()
    // Orthographic viewing rays are parallel: use the inverse camera direction,
    // rather than aiming at the camera position from the actor's screen offset.
    const facing = camera.getWorldDirection(new Vector3()).negate(); facing.y = 0
    // A nearly vertical view has no stable horizontal "toward the viewer" yaw.
    if (facing.lengthSq() < 1e-4) facing.set(0, 0, 1).applyQuaternion(actor.root.quaternion)
    actor.greet(facing); marker.visible = false; dots.count = 0; report(actor.state)
  }
  function approach(point: StationInteraction) {
    if (navigationLocked || arcadeTransition?.active) return
    if (!actor?.moveTo(point.destination, point.facing)) { feedback('暂时走不到这里，试试其他接触点'); return }
    pendingArcadeLaunch = point.id === 'arcade'
    pendingBoardEntry = getStationBoardEntry(point.id)
    selectedInteraction = point; interactions?.setActive(point.id)
    clearTimeout(messageTimer); updatePath(); report('turning')
  }
  function updatePath() {
    if (!actor) return
    if (!actor.path.length) { marker.visible = false; dots.count = 0; return }
    marker.position.copy(actor.path[actor.path.length - 1]); marker.position.y += .018; marker.visible = true
    let previous = actor.root.position, count = 0, gap = .2
    for (const point of actor.path) {
      const distance = previous.distanceTo(point)
      for (let along = gap; along < distance && count < 96; along += .2) {
        const p = previous.clone().lerp(point, along / distance)
        dotTransform.makeRotationX(-Math.PI / 2); dotTransform.setPosition(p.x, PLATFORM_HEIGHT + .013, p.z)
        dots.setMatrixAt(count++, dotTransform)
      }
      gap = .2; previous = point
    }
    dots.count = count; dots.instanceMatrix.needsUpdate = true
  }
  function clickGround(x: number, y: number) {
    if (navigationLocked || arcadeTransition?.active) return
    if (!actor || !navigation) return
    camera.updateMatrixWorld(true)
    const rect = renderer.domElement.getBoundingClientRect()
    pointer.set((x - rect.left) / rect.width * 2 - 1, -(y - rect.top) / rect.height * 2 + 1)
    raycaster.setFromCamera(pointer, camera)
    actor.root.updateMatrixWorld(true)
    const hit = raycaster.intersectObject(actor.root, true)[0]
    const interactionHit = interactions?.pick(raycaster)
    const badgeHit = travelerBadge?.pick(raycaster)
    if (badgeHit && (!hit || badgeHit.distance < hit.distance) && (!interactionHit || badgeHit.distance < interactionHit.distance)) { onTravelerOpen(); return }
    if (hit && (!interactionHit || hit.distance <= interactionHit.distance)) { greet(); return }
    if (interactionHit) { approach(interactionHit.point); return }
    // Pick the platform directly: transparent canopy glass must not swallow clicks.
    const ground = raycaster.intersectObject(navigation.floor, true).find(hit => hit.point.y >= .17 && hit.point.y <= .235)
    if (!ground || !actor.moveTo(ground.point)) { feedback('这里走不到，试试站台上的空地'); return }
    pendingArcadeLaunch = false
    pendingBoardEntry = undefined
    selectedInteraction = undefined; interactions?.setActive()
    clearTimeout(messageTimer); updatePath(); report('turning')
  }
  function onPointerDown(event: PointerEvent) {
    if (navigationLocked || arcadeTransition?.active) return
    if (event.button === 0) pointerStart = { x: event.clientX, y: event.clientY, id: event.pointerId }
  }
  function onPointerUp(event: PointerEvent) {
    if (!pointerStart || pointerStart.id !== event.pointerId) return
    const start = pointerStart; pointerStart = undefined
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) <= 5) clickGround(event.clientX, event.clientY)
  }
  function cancelPointer() { pointerStart = undefined }
  function onPointerMove(event: PointerEvent) {
    if (navigationLocked || arcadeTransition?.active) return
    // OrbitControls also starts on a simple click. Keep following the actor until
    // the pointer actually drags, so selecting a new destination preserves follow.
    if (pointerStart && Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y) > 5) {
      following = false; cameraTween = false; overviewFraming = false
      // Manual orbit leaves both presets, so the dock must stop showing follow.
      onCameraViewChange(null)
      interactions?.setHovered(); return
    }
    if (!interactions) return
    camera.updateMatrixWorld(true)
    const rect = renderer.domElement.getBoundingClientRect()
    pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1)
    raycaster.setFromCamera(pointer, camera)
    const hovered = interactions.pick(raycaster)
    const badgeHit = travelerBadge?.pick(raycaster)
    interactions.setHovered(hovered?.point.id)
    renderer.domElement.style.cursor = hovered || badgeHit ? 'pointer' : ''
  }
  function onPointerLeave() { interactions?.setHovered(); renderer.domElement.style.cursor = '' }
  function onOrbitStart() { cameraTween = false }
  function onWheel() { if (navigationLocked || arcadeTransition?.active) return; following = false; cameraTween = false; overviewFraming = false; onCameraViewChange(null) }
  function setNavigationLocked(locked: boolean) {
    if (navigationLocked === locked) return
    navigationLocked = locked; pointerStart = undefined
    if (locked) {
      navigationControlsEnabled = controls.enabled; controls.enabled = false
      // A header destination supersedes any pending arcade launch. Keep the
      // current pose/path frozen so cancel can resume without a stale redirect.
      pendingArcadeLaunch = false; selectedInteraction = undefined; interactions?.setActive()
      pendingBoardEntry = undefined
      interactions?.setHovered(); marker.visible = false; dots.count = 0
    } else controls.enabled = navigationControlsEnabled
  }
  function cancelArcadeTransition() {
    if (!arcadeTransition?.active) return
    arcadeTransition.cancel(); pendingArcadeLaunch = false
    pendingBoardEntry = undefined
    selectedInteraction = undefined; interactions?.setActive()
    if (launchView) { following = launchView.following; overviewFraming = launchView.overviewFraming; cameraTween = launchView.cameraTween }
    launchView = undefined; pointerStart = undefined; report()
  }
  function onTransitionKey(event: KeyboardEvent) {
    if (event.key === 'Escape' && arcadeTransition?.active) { event.preventDefault(); cancelArcadeTransition() }
  }
  // A cached history return resumes the old document, including its opaque
  // veil and consumed navigation intent. Restore the snapshot before resuming.
  function onPageShow() { cancelArcadeTransition() }
  window.addEventListener('keydown', onTransitionKey)
  window.addEventListener('pageshow', onPageShow)
  renderer.domElement.addEventListener('pointerdown', onPointerDown)
  renderer.domElement.addEventListener('pointermove', onPointerMove)
  renderer.domElement.addEventListener('pointerleave', onPointerLeave)
  renderer.domElement.addEventListener('pointerup', onPointerUp)
  renderer.domElement.addEventListener('pointercancel', cancelPointer)
  renderer.domElement.addEventListener('wheel', onWheel, { passive: true })
  controls.addEventListener('start', onOrbitStart)

  function resize() {
    const width = Math.max(1, host.clientWidth), height = Math.max(1, host.clientHeight)
    const aspect = width / height, vertical = Math.max(13.7, 21.5 / aspect)
    camera.left = -vertical * aspect / 2; camera.right = vertical * aspect / 2
    if (overviewFraming) { goalZoom = overviewZoom(); camera.zoom = goalZoom }
    camera.top = vertical / 2; camera.bottom = -vertical / 2; camera.updateProjectionMatrix()
    renderer.setSize(width, height); composer.setSize(width, height)
    atmosphere.resize(width, height); foreground.resize(width, height)
    wind?.resize(width)
  }
  const observer = new ResizeObserver(resize); observer.observe(host)
  camera.position.copy(overviewTarget).add(overviewOffset); controls.target.copy(overviewTarget); controls.update(); resize()

  function dispose() {
    if (disposed) return
    pendingArcadeLaunch = false
    pendingBoardEntry = undefined
    disposed = true; cancelAnimationFrame(frame); clearTimeout(messageTimer); observer.disconnect()
    renderer.domElement.removeEventListener('pointerdown', onPointerDown)
    renderer.domElement.removeEventListener('pointermove', onPointerMove)
    renderer.domElement.removeEventListener('pointerleave', onPointerLeave)
    renderer.domElement.removeEventListener('pointerup', onPointerUp)
    renderer.domElement.removeEventListener('pointercancel', cancelPointer)
    renderer.domElement.removeEventListener('wheel', onWheel)
    controls.removeEventListener('start', onOrbitStart); controls.dispose(); actor?.dispose()
    window.removeEventListener('keydown', onTransitionKey); window.removeEventListener('pageshow', onPageShow)
    arcadeTransition?.dispose()
    interactions?.dispose()
    travelerBadge?.dispose()
    atmosphere.dispose()
    wind?.dispose()
    dusk?.dispose(); foreground.dispose()
    renderPass.dispose(); bloomPass.dispose(); outputPass.dispose(); composer.dispose(); key.shadow.dispose()
    const materials = new Set<Material>(), textures = new Set<Texture>(), geometries = new Set<Mesh['geometry']>()
    scene.traverse(object => {
      // Instance buffers belong to each mesh; geometry can be shared by the
      // flower color batches and must be released only once.
      if (object instanceof InstancedMesh) object.dispose()
      if (object instanceof Mesh) geometries.add(object.geometry)
      else if (!(object instanceof Sprite)) return
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material)
    })
    geometries.forEach(geometry => geometry.dispose())
    for (const material of materials) {
      for (const value of Object.values(material)) if (value && typeof value === 'object' && value.isTexture) textures.add(value)
      material.dispose()
    }
    textures.forEach(texture => texture.dispose()); environmentTarget.dispose(); renderer.dispose(); renderer.domElement.remove()
    if (import.meta.env.DEV) delete window.__stationDebug
  }

  try {
    report('idle', '正在布置站台与准备人物…')
    const loader = new GLTFLoader()
    const [station, character] = await Promise.all([
      loader.loadAsync('/models/station.glb'), loader.loadAsync('/models/character.glb'),
    ])
    scene.add(station.scene)
    enhanceStationColor(station.scene)
    await replaceArcadeScreen(station.scene)
    replaceStationBoardScreens(station.scene)
    arcadeTransition = createArcadeTransition(camera, controls, host, station.scene.getObjectByName('Arcade_Screen')!, onTransition)
    dusk = createStationDusk(scene, station.scene)
    // The old yellow portal and its outer accent are baked decorative meshes.
    // Keep them in the scene for normal resource disposal, but omit rendering.
    for (const name of ['Ground_Portal', 'Effect_Path']) {
      const decoration = station.scene.getObjectByName(name)
      if (decoration) decoration.visible = false
    }
    navigation = new PlatformNavigation(station.scene)
    actor = new CharacterController(character.scene, character.animations, navigation)
    brightenCharacter(actor.model)
    scene.add(actor.root)
    interactions = new StationInteractions(station.scene, navigation, host, approach)
    scene.add(interactions.root)
    travelerBadge = createTravelerBadge(station.scene, host, onTravelerOpen)
    enrichSakuraCanopies(station.scene)
    wind = createStationWind(scene, station.scene, camera); wind.resize(host.clientWidth)
    atmosphere.setWindEnabled(true)
    scene.traverse(object => {
      if (!(object instanceof Mesh) || object === marker || object === dots || object === shadow || object.userData.interactionMarker) return
      const transparent = (Array.isArray(object.material) ? object.material : [object.material]).some(material => material.transparent || (material instanceof MeshPhysicalMaterial && material.transmission > 0))
      object.castShadow = !transparent; object.receiveShadow = true
    })
    report()
  } catch (error) { dispose(); throw error }

  function animate(time: number) {
    if (disposed) return
    frame = requestAnimationFrame(animate)
    const dt = lastTime ? Math.min((time - lastTime) / 1000, .15) : 0; lastTime = time
    // A 50 ms cap made walking slower on browsers rendering below 20 fps.
    // Catch up in small collision-checked steps while limiting long tab resumes.
    let remaining = document.hidden || navigationLocked ? 0 : dt
    while (remaining > 0) {
      const step = Math.min(remaining, 1 / 60)
      actor!.update(step); remaining -= step
    }
    // Signs consume their destination only after arrival and facing have settled.
    // The unavailable resume remains a real walking target without opening a fake page.
    if (!navigationLocked && pendingBoardEntry && selectedInteraction && actor!.state === 'idle'
      && actor!.root.position.distanceTo(selectedInteraction.destination) < .03
      && actor!.actions.Walk.getEffectiveWeight() < .05) {
      const entry = pendingBoardEntry; pendingBoardEntry = undefined
      if (!entry.destination) {
        clearTimeout(messageTimer); lastState = actor!.state; report('idle', entry.unavailableMessage)
      } else {
        launchView = { following, overviewFraming, cameraTween }
        following = false; overviewFraming = false; cameraTween = false
        clearTimeout(messageTimer); pointerStart = undefined; interactions?.setHovered()
        arcadeTransition!.start(selectedInteraction.surfaceCenter, entry.destination, scene.getObjectByName(entry.surface)!)
      }
    }
    // Wait for both arrival and the final turn. A canceled or obstructed path
    // must never launch the game; consume the intent before navigating once.
    if (!navigationLocked && pendingArcadeLaunch && selectedInteraction?.id === 'arcade' && actor!.state === 'idle'
      && actor!.root.position.distanceTo(selectedInteraction.destination) < .03
      && actor!.actions.Walk.getEffectiveWeight() < .05) {
      pendingArcadeLaunch = false
      launchView = { following, overviewFraming, cameraTween }
      following = false; overviewFraming = false; cameraTween = false
      clearTimeout(messageTimer); pointerStart = undefined; interactions?.setHovered()
      arcadeTransition!.start(selectedInteraction.surfaceCenter)
    }
    const launchNow = !navigationLocked && !document.hidden && (arcadeTransition?.update(dt) ?? false)
    if (actor!.state !== lastState) { lastState = actor!.state; report() }
    if (!navigationLocked) updatePath()
    if (following) goalTarget.copy(actor!.root.position).add(new Vector3(0, .7, 0))
    if (!navigationLocked && (cameraTween || following)) {
      const alpha = 1 - Math.exp(-dt * 4)
      controls.target.lerp(goalTarget, alpha)
      camera.position.lerp(goalTarget.clone().add(goalOffset), alpha)
      camera.zoom += (goalZoom - camera.zoom) * alpha; camera.updateProjectionMatrix()
      // A wheel zoom can leave the camera position unchanged. Wait for zoom
      // and target as well, so returning to overview actually finishes.
      if (!following && camera.position.distanceTo(goalTarget.clone().add(goalOffset)) < .005
        && controls.target.distanceTo(goalTarget) < .005 && Math.abs(camera.zoom - goalZoom) < .001) cameraTween = false
    }
    if (!navigationLocked) controls.update()
    interactions?.update(camera, host.clientWidth, host.clientHeight, actor!.root.position, dt)
    travelerBadge?.update(camera, host.clientWidth, host.clientHeight, document.hidden ? 0 : dt)
    atmosphere.update(document.hidden ? 0 : dt)
    const air = atmosphere.inspect(); wind?.update(air.elapsed, air.reducedMotion)
    foreground.update(camera); renderFrame(dt)
    if (launchNow) {
      // Navigation after walking has no fresh user gesture. Use this tab so
      // browsers cannot block it as a delayed popup; Back returns to the station.
      // The destination now opens separately; a fresh click is offered if the
      // browser blocks the popup after the character's delayed approach.
      const destination = arcadeTransition!.destination ?? { url: ARCADE_TRIAL_URL, message: '正在进入试玩' }
      // A configured resume can be a local PDF. Resolve it before opening the
      // blank tab, whose own URL cannot reliably resolve a relative asset path.
      const url = new URL(destination.url, window.location.href).href
      if (openExternalDestination(url, destination.message)) cancelArcadeTransition()
      else onArcadePopupBlocked()
    }
  }
  frame = requestAnimationFrame(animate)

  // Development-only probes use the real navigation and controller. Production
  // builds expose no test controls or internal model statistics to the page.
  if (import.meta.env.DEV) {
    window.__stationDebug = {
      arcadeTransition: () => arcadeTransition?.inspect() ?? null,
      travelerBadge: () => travelerBadge?.inspect() ?? null,
      snapshot: () => ({ position: actor!.root.position.toArray(), state: actor!.state, speed: actor!.speed,
        path: actor!.path.map(point => point.toArray()), walkWeight: actor!.actions.Walk.getEffectiveWeight(), triangles: renderer.info.render.triangles, following,
        nominalSpeed: actor!.nominalSpeed, walkRate: actor!.actions.Walk.getEffectiveTimeScale(),
        idleWeight: actor!.actions.Idle.getEffectiveWeight(), waveWeight: actor!.actions.Wave.getEffectiveWeight(),
        walkDuration: actor!.actions.Walk.getClip().duration, cycleDistance: actor!.cycleDistance,
        walkPhase: actor!.actions.Walk.time / actor!.actions.Walk.getClip().duration,
        forward: new Vector3(0, 0, 1).applyQuaternion(actor!.root.quaternion).toArray(), interaction: selectedInteraction?.id ?? null }),
      interactions: () => interactions!.points.map(point => ({ id: point.id, label: point.label,
        destination: point.destination.toArray(), surfaceCenter: point.surfaceCenter.toArray(), front: point.front.toArray() })),
      atmosphere: () => ({ ...atmosphere.inspect(), bufferWidth: composer.readBuffer.width, bufferHeight: composer.readBuffer.height, samples: sceneTarget.samples }),
      scenery: () => foreground.inspect(),
      wind: () => wind!.inspect(),
      footClearance: () => {
        actor!.root.updateMatrixWorld(true)
        let minimum = Infinity
        actor!.model.traverse(object => {
          if (!(object instanceof Mesh)) return
          const position = object.geometry.attributes.position
          for (let i = 0; i < position.count; i += 7) {
            if (position.getY(i) > .12) continue
            const p = object.getVertexPosition(i, new Vector3()).applyMatrix4(object.matrixWorld)
            minimum = Math.min(minimum, p.y - PLATFORM_HEIGHT)
          }
        })
        return minimum
      },
      project: point => {
        camera.updateMatrixWorld(true)
        const p = new Vector3(...point as [number, number, number]).project(camera), rect = renderer.domElement.getBoundingClientRect()
        return { x: rect.left + (p.x + 1) / 2 * rect.width, y: rect.top + (1 - p.y) / 2 * rect.height }
      },
      cells: () => [...navigation!.walkable.entries()].filter(([, value]) => value).map(([id]) => navigation!.point(id).toArray()),
      canStand: (x, z) => navigation!.canStand({ x, z }),
      pathTo: (x, z) => navigation!.findPath(actor!.root.position, { x, z })?.map(point => point.toArray()) ?? null,
      camera: mode => {
        following = false; cameraTween = false; overviewFraming = mode === 'front'; camera.zoom = mode === 'top' ? 1.05 : overviewZoom()
        controls.target.copy(overviewTarget)
        camera.position.copy(overviewTarget).add(mode === 'top' ? new Vector3(0, 26, .01) : overviewOffset)
        camera.updateProjectionMatrix(); controls.update(); camera.updateMatrixWorld(true)
      },
      sampleAnimation: (name, seconds) => {
        actor!.mixer.stopAllAction()
        const action = actor!.actions[name]; if (!action) throw Error('Unknown action')
        action.reset().setEffectiveWeight(1).play(); actor!.mixer.setTime(seconds)
        actor!.root.updateMatrixWorld(true); renderFrame()
      },
    }
  }
  return { dispose, overview, follow, greet, cancelArcadeTransition, setNavigationLocked }
}

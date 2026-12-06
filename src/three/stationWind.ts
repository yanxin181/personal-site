import {
  AdditiveBlending, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, InstancedBufferAttribute, InstancedMesh,
  Matrix4, Mesh, MeshDepthMaterial, MeshDistanceMaterial, MeshStandardMaterial, Quaternion, RGBADepthPacking, Shape,
  PlaneGeometry, ShaderMaterial, Vector3, type Material, type Object3D, type OrthographicCamera, type Scene,
} from 'three'
import { sampleStationGust } from './stationWindGust'
import { createAmbientPetalSources } from './stationAmbientPetals'

// Double the normal fall while retaining the previous gust-only slot budget.
const DESKTOP_PETALS = 52
const MOBILE_PETALS = 26
const DESKTOP_AMBIENT = 16
const MOBILE_AMBIENT = 8

// Fixed in world space: the approved overview projects this toward lower-right.
const direction = new Vector3(.995, 0, -.1).normalize()
const transverse = new Vector3(direction.z, 0, -direction.x)
const windGLSL = `
  uniform float stationWindTime;
  uniform float stationWindStorm;
  uniform vec3 stationWindDirection;
  vec3 stationWindOffset(vec3 p) {
    float height = clamp((p.y - 1.4) / 5.4, 0.0, 1.0);
    float phase = dot(p.xz, stationWindDirection.xz) * 0.48;
    float gust = 0.86 + 0.23 * sin(stationWindTime * 0.63 - phase)
      + 0.09 * sin(stationWindTime * 1.13 - phase * 0.4 + 1.4) + stationWindStorm * 1.35;
    float sway = (0.044 * sin(stationWindTime * 0.85 - phase)
      + 0.018 * sin(stationWindTime * 1.37 - phase * 0.6)) * height * height * gust
      + stationWindStorm * 0.04 * height * height;
    float flutter = 0.009 * sin(stationWindTime * 3.4 + p.x * 1.7 + p.z * 2.0)
      * smoothstep(3.3, 6.7, p.y) * gust;
    return stationWindDirection * (sway + flutter)
      + vec3(stationWindDirection.z, 0.0, -stationWindDirection.x) * flutter * 0.35;
  }
`
const windProjection = `
  vec4 stationWindLocal = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    stationWindLocal = instanceMatrix * stationWindLocal;
  #endif
  vec4 stationWindWorld = modelMatrix * stationWindLocal;
  stationWindWorld.xyz += stationWindOffset(stationWindWorld.xyz);
  vec4 mvPosition = viewMatrix * stationWindWorld;
  gl_Position = projectionMatrix * mvPosition;
`

function gustAt(t: number, p = new Vector3()) {
  const phase = p.dot(direction) * .48
  return .86 + .23 * Math.sin(t * .63 - phase) + .09 * Math.sin(t * 1.13 - phase * .4 + 1.4) + sampleStationGust(t).amount * 1.35
}

// Mirror the vertex displacement for emitter attachment and development probes.
function displacementAt(p: Vector3, t: number) {
  const h = Math.max(0, Math.min(1, (p.y - 1.4) / 5.4)), phase = p.dot(direction) * .48, g = gustAt(t, p)
  const sway = (.044 * Math.sin(t * .85 - phase) + .018 * Math.sin(t * 1.37 - phase * .6)) * h * h * g + sampleStationGust(t).amount * .04 * h * h
  const k = Math.max(0, Math.min(1, (p.y - 3.3) / 3.4)), flutter = .009 * Math.sin(t * 3.4 + p.x * 1.7 + p.z * 2) * k * k * (3 - 2 * k) * g
  return direction.clone().multiplyScalar(sway + flutter).addScaledVector(transverse, flutter * .35)
}

interface Surface { ax: number; az: number; bx: number; bz: number; cx: number; cz: number; ay: number; by: number; cy: number; divisor: number; normal: Vector3 }
interface Petal {
  position: Vector3; previous: Vector3; velocity: Vector3; rotation: Quaternion; contactRotation: Quaternion; restRotation: Quaternion
  normal: Vector3; age: number; lifetime: number; landing: number; waiting: number; phase: number; size: number; id: number
  frequency: number; flutter: number; drift: number; fall: number; yaw: number; yawRate: number; width: number; length: number
  flipAt: number; flipDuration: number; variant: number
  luminous: boolean; glow: number; halo: number; opacity: number
  ambient: boolean; visibilityCheckAt: number
}

/** Shared gusts drive GPU tree bending, matching shadow deformation and a small petal pool. */
export function createStationWind(scene: Scene, station: Object3D, camera: OrthographicCamera) {
  const trees = station.getObjectByName('Trees')
  if (!trees) throw new Error('Wind requires station trees')
  station.updateWorldMatrix(true, true)
  const time = { value: 18 }, storm = { value: 0 }, windDirection = { value: direction }, shadowMaterials: Material[] = []
  const sourceMaterials = new Set<Material>(), clones = new Map<Material, Material>()
  const emitters: Vector3[] = []

  function deform(material: Material, compile = material.onBeforeCompile.bind(material), key = material.customProgramCacheKey()) {
    material.onBeforeCompile = (shader, renderer) => {
      compile(shader, renderer)
      shader.uniforms.stationWindTime = time; shader.uniforms.stationWindDirection = windDirection
      shader.uniforms.stationWindStorm = storm
      // Bend after instance placement, in world units. Applying the offset to
      // each tiny petal's local coordinates would move instances inconsistently.
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${windGLSL}`)
        .replace('#include <project_vertex>', windProjection)
        .replace('#include <worldpos_vertex>', 'vec4 worldPosition = stationWindWorld;')
    }
    material.customProgramCacheKey = () => `${key}|station-world-wind-2`
    material.needsUpdate = true
  }
  trees.traverse(object => {
    if (!(object instanceof Mesh)) return
    const sourceMaterial = object.material as Material | Material[], original = Array.isArray(sourceMaterial) ? sourceMaterial : [sourceMaterial]
    // Only the original pollen mesh supplies emitters. Added flower batches
    // share its material, but must not duplicate thousands of emission sites.
    if (!(object instanceof InstancedMesh) && original.some(material => material.name === 'MAT-flower_pollen')) {
      const geometry = object.geometry, position = geometry.getAttribute('position'), count = geometry.index?.count ?? position.count
      for (let start = 0; start + 5 < count; start += 6) {
        const center = new Vector3()
        for (let j = 0; j < 6; j++) center.add(new Vector3().fromBufferAttribute(position, geometry.index?.getX(start + j) ?? start + j))
        emitters.push(center.divideScalar(6).applyMatrix4(object.matrixWorld))
      }
    }
    const patched = original.map(source => {
      sourceMaterials.add(source)
      let clone = clones.get(source)
      if (!clone) {
        clone = source.clone()
        // Material.clone does not retain custom compile callbacks. Preserve
        // the station's existing color hook, and isolate wind from planter flowers.
        deform(clone, source.onBeforeCompile.bind(source), source.customProgramCacheKey())
        clones.set(source, clone)
      }
      return clone
    })
    object.material = Array.isArray(sourceMaterial) ? patched : patched[0]!
    // The same displacement must run in both color and shadow passes.
    const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: original[0]!.side })
    const distance = new MeshDistanceMaterial({ side: original[0]!.side })
    deform(depth); deform(distance); object.customDepthMaterial = depth; object.customDistanceMaterial = distance
    shadowMaterials.push(depth, distance)
    // Leave room for the larger gust displacement in color and shadow passes.
    if (object instanceof InstancedMesh) { object.computeBoundingSphere(); object.boundingSphere!.radius += .32 }
    else { object.geometry.computeBoundingSphere(); object.geometry.boundingSphere!.radius += .32 }
  })
  // Materials still used by planters stay under the scene's regular ownership.
  const used = new Set<Material>()
  scene.traverse(object => { if (object instanceof Mesh) for (const material of Array.isArray(object.material) ? object.material : [object.material]) used.add(material) })
  const orphanMaterials = [...sourceMaterials].filter(material => !used.has(material))
  const ambientSources = createAmbientPetalSources(station, trees, camera, emitters)

  // Index only actual upper surfaces into small XZ cells. Per-petal queries
  // then test a few triangles rather than raycasting the whole detailed scene.
  const surfaces = new Map<string, Surface[]>(), cellSize = .45
  const a = new Vector3(), b = new Vector3(), c = new Vector3()
  for (const name of ['Base', 'Station_Building', 'Canopy_Glass']) {
    station.getObjectByName(name)?.traverse(object => {
      if (!(object instanceof Mesh)) return
      const geometry = object.geometry, position = geometry.getAttribute('position'), count = geometry.index?.count ?? position.count
      for (let i = 0; i + 2 < count; i += 3) {
        a.fromBufferAttribute(position, geometry.index?.getX(i) ?? i).applyMatrix4(object.matrixWorld)
        b.fromBufferAttribute(position, geometry.index?.getX(i + 1) ?? i + 1).applyMatrix4(object.matrixWorld)
        c.fromBufferAttribute(position, geometry.index?.getX(i + 2) ?? i + 2).applyMatrix4(object.matrixWorld)
        const minY = Math.min(a.y, b.y, c.y), maxY = Math.max(a.y, b.y, c.y)
        if (name === 'Base' ? minY < .17 || maxY > .24 : minY < (name === 'Canopy_Glass' ? 3.4 : 3.95)) continue
        const divisor = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z)
        if (Math.abs(divisor) < 1e-7) continue
        const normal = new Vector3().subVectors(b, a).cross(new Vector3().subVectors(c, a)).normalize()
        if (normal.y < 0) normal.negate()
        const surface = { ax: a.x, az: a.z, bx: b.x, bz: b.z, cx: c.x, cz: c.z, ay: a.y, by: b.y, cy: c.y, divisor, normal }
        for (let x = Math.floor(Math.min(a.x, b.x, c.x) / cellSize); x <= Math.floor(Math.max(a.x, b.x, c.x) / cellSize); x++) {
          for (let z = Math.floor(Math.min(a.z, b.z, c.z) / cellSize); z <= Math.floor(Math.max(a.z, b.z, c.z) / cellSize); z++) {
            const key = `${x}:${z}`, bucket = surfaces.get(key) ?? []
            bucket.push(surface); surfaces.set(key, bucket)
          }
        }
      }
    })
  }
  function surfaceHeight(x: number, z: number, normal?: Vector3) {
    let height = -Infinity
    for (const s of surfaces.get(`${Math.floor(x / cellSize)}:${Math.floor(z / cellSize)}`) ?? []) {
      const u = ((s.bz - s.cz) * (x - s.cx) + (s.cx - s.bx) * (z - s.cz)) / s.divisor
      const v = ((s.cz - s.az) * (x - s.cx) + (s.ax - s.cx) * (z - s.cz)) / s.divisor
      if (u >= -1e-5 && v >= -1e-5 && u + v <= 1.00001) {
        const y = u * s.ay + v * s.by + (1 - u - v) * s.cy
        if (y > height) { height = y; normal?.copy(s.normal) }
      }
    }
    return height
  }

  // A broad, shallowly notched cherry petal remains readable in the overview.
  // Concentric rings add a small cup without the sharp fold of the old strip.
  const outline = new Shape()
  outline.moveTo(0, -.43)
  outline.bezierCurveTo(-.17, -.33, -.46, -.06, -.43, .19)
  outline.bezierCurveTo(-.42, .39, -.19, .51, -.055, .38)
  outline.quadraticCurveTo(0, .30, .055, .38)
  outline.bezierCurveTo(.20, .51, .44, .37, .43, .19)
  outline.bezierCurveTo(.46, -.06, .18, -.34, 0, -.43)
  const boundary = outline.getPoints(10)
  boundary.pop()
  const geometry = new BufferGeometry(), positions: number[] = [0, 0, 0], indices: number[] = []
  for (let ring = 1; ring <= 3; ring++) {
    const radius = ring / 3
    boundary.forEach(p => positions.push(p.x * radius, p.y * radius, .065 * radius * radius + .025 * p.x * radius))
    for (let i = 0; i < boundary.length; i++) {
      const next = (i + 1) % boundary.length, outer = 1 + (ring - 1) * boundary.length
      if (ring === 1) indices.push(0, outer + i, outer + next)
      else {
        const inner = outer - boundary.length
        indices.push(inner + i, outer + i, outer + next, inner + i, outer + next, inner + next)
      }
    }
  }
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3)); geometry.setIndex(indices); geometry.computeVertexNormals()
  const alpha = new InstancedBufferAttribute(new Float32Array(DESKTOP_PETALS), 1); geometry.setAttribute('windPetalAlpha', alpha)
  const variants = new InstancedBufferAttribute(new Float32Array(DESKTOP_PETALS), 1); geometry.setAttribute('windPetalVariant', variants)
  const glow = new InstancedBufferAttribute(new Float32Array(DESKTOP_PETALS), 1); geometry.setAttribute('windPetalGlow', glow)
  const material = new MeshStandardMaterial({ color: '#fff3fa', emissive: '#ff83bf', emissiveIntensity: 1, roughness: .8, side: DoubleSide, transparent: true, depthWrite: false })
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float windPetalAlpha; attribute float windPetalVariant; attribute float windPetalGlow; varying float vWindPetalAlpha; varying float vWindPetalGlow;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vWindPetalAlpha = windPetalAlpha;
        vWindPetalGlow = windPetalGlow;
        transformed.x *= 1.0 + windPetalVariant * 0.13 * (position.y + 0.5);
        transformed.y += windPetalVariant * 0.055 * position.x;
      `)
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWindPetalAlpha; varying float vWindPetalGlow;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vWindPetalAlpha;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vWindPetalGlow;')
  }
  material.customProgramCacheKey = () => 'station-wind-petal-glow-3'
  const mesh = new InstancedMesh(geometry, material, DESKTOP_PETALS); mesh.name = 'StationWindPetals'; mesh.frustumCulled = false
  mesh.userData.interactionMarker = true; scene.add(mesh)
  // A small, depth-tested halo gives selected petals a soft pink fringe
  // without raising the exposure or bloom strength of the rest of the station.
  // Billboard vertices remain in world units, so zooming does not inflate them.
  const haloGeometry = new PlaneGeometry(1, 1)
  const haloStrength = new InstancedBufferAttribute(new Float32Array(DESKTOP_PETALS), 1)
  const haloSize = new InstancedBufferAttribute(new Float32Array(DESKTOP_PETALS), 1)
  const haloNormal = new InstancedBufferAttribute(new Float32Array(DESKTOP_PETALS * 3), 3)
  haloGeometry.setAttribute('petalHaloStrength', haloStrength)
  haloGeometry.setAttribute('petalHaloSize', haloSize)
  haloGeometry.setAttribute('petalHaloNormal', haloNormal)
  const haloMaterial = new ShaderMaterial({
    uniforms: { petalHaloColor: { value: new Color('#ff91ce') } },
    transparent: true, depthTest: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `
      attribute float petalHaloStrength;
      attribute float petalHaloSize;
      attribute vec3 petalHaloNormal;
      varying vec2 vHaloUv;
      varying float vHaloStrength;
      void main() {
        vec4 center = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vec4 mvPosition = viewMatrix * center;
        mvPosition.xy += position.xy * petalHaloSize;
        vec3 viewNormal = mat3(viewMatrix) * petalHaloNormal;
        vHaloStrength = petalHaloStrength * (0.35 + 0.65 * abs(viewNormal.z));
        vHaloUv = uv;
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 petalHaloColor;
      varying vec2 vHaloUv;
      varying float vHaloStrength;
      void main() {
        vec2 p = vHaloUv * 2.0 - 1.0;
        float r2 = dot(p, p);
        float soft = exp(-r2 * 4.5) * (1.0 - smoothstep(0.55, 1.0, r2));
        gl_FragColor = vec4(petalHaloColor, soft * vHaloStrength);
      }
    `,
  })
  const haloMesh = new InstancedMesh(haloGeometry, haloMaterial, DESKTOP_PETALS)
  haloMesh.name = 'StationWindPetalGlow'; haloMesh.frustumCulled = false; haloMesh.userData.interactionMarker = true
  scene.add(haloMesh)
  let seed = 20261202, nextId = 1, count = DESKTOP_PETALS, lastElapsed = 0, reducedMotion = false, disposed = false, contacts = 0
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
  const particles: Petal[] = Array.from({ length: DESKTOP_PETALS }, (_, i) => ({ position: new Vector3(), previous: new Vector3(), velocity: new Vector3(),
    rotation: new Quaternion(), contactRotation: new Quaternion(), restRotation: new Quaternion(), normal: new Vector3(0, 1, 0),
    age: 0, lifetime: 30, landing: -1, waiting: i * .10, phase: 0, size: .15,
    frequency: 1, flutter: .1, drift: .3, fall: .25, yaw: 0, yawRate: 0, width: 1, length: 1, flipAt: Infinity, flipDuration: 1.5, variant: i % 3 - 1,
    luminous: false, glow: 0, halo: 0, opacity: 0, ambient: false, visibilityCheckAt: 1, id: 0 }))
  const tint = new Color(), matrix = new Matrix4(), scale = new Vector3(), targetVelocity = new Vector3()
  const xAxis = new Vector3(1, 0, 0), yAxis = new Vector3(0, 1, 0), zAxis = new Vector3(0, 0, 1)
  const airRotation = new Quaternion(), tiltRotation = new Quaternion(), rollRotation = new Quaternion(), candidate = new Vector3()
  const contactNormal = new Vector3(), patch = new Vector3()
  let patchEmitters = emitters
  let nextPatch = 0, nextRelease = 0, burstRemaining = 0, previousStorm = 0
  let nextAmbientRelease = 0, ambientReleased = 0
  const ambientSlots = () => count === MOBILE_PETALS ? MOBILE_AMBIENT : DESKTOP_AMBIENT
  const smooth = (x: number) => { const v = Math.max(0, Math.min(1, x)); return v * v * (3 - 2 * v) }
  particles.forEach((_, i) => { tint.set(['#efb0d0', '#f7c7df', '#dca3cc'][i % 3]!); mesh.setColorAt(i, tint) })
  function poseInAir(petal: Petal, dt: number) {
    const beat = petal.age * petal.frequency + petal.phase
    // Most petals rock gently. A minority complete one slow flip rather than
    // continuously spinning; orientation also controls drag and settling speed.
    const flip = Math.PI * 2 * smooth((petal.age - petal.flipAt) / petal.flipDuration)
    const pitch = .22 + Math.sin(beat) * .40 + (gustAt(time.value, petal.position) - .86) * .35 + flip
    const roll = Math.sin(beat * .71 + 1.2) * .30
    airRotation.setFromAxisAngle(yAxis, petal.yaw)
      .multiply(tiltRotation.setFromAxisAngle(xAxis, -Math.PI / 2 + pitch))
      .multiply(rollRotation.setFromAxisAngle(yAxis, roll))
    petal.rotation.slerp(airRotation, dt ? 1 - Math.exp(-dt * 5) : 1)
    petal.normal.copy(zAxis).applyQuaternion(petal.rotation)
  }
  function spawn(petal: Petal, ambient = false) {
    for (let attempt = 0; attempt < 12; attempt++) {
      const candidates = attempt < 8 ? patchEmitters : emitters
      if (ambient) { if (!ambientSources.choose(petal.position, random)) return false }
      else petal.position.copy(candidates[Math.floor(random() * candidates.length)]!)
      // Local shedding follows a small patch of blossoms, not the whole crown
      // at once. Fall back to another emitter if that patch is over a roof.
      petal.position.add(displacementAt(petal.position, time.value))
      petal.position.addScaledVector(direction, .03 + random() * .08)
      if (surfaceHeight(petal.position.x, petal.position.z) < petal.position.y - .04) break
    }
    petal.phase = random() * Math.PI * 2; petal.frequency = 1.25 + random() * 1.2; petal.flutter = .10 + random() * .09
    petal.drift = .23 + random() * .17; petal.fall = .23 + random() * .13; petal.yaw = random() * Math.PI * 2
    petal.yawRate = (random() - .5) * .24; petal.size = .115 + random() * .065
    petal.width = .9 + random() * .2; petal.length = .96 + random() * .12
    petal.ambient = ambient; petal.visibilityCheckAt = 1.2
    if (ambient) { petal.drift *= .72; petal.fall *= .78; petal.flutter *= .85 }
    petal.flipAt = random() < .16 ? 3 + random() * 13 : Infinity; petal.flipDuration = 1.8 + random() * 1.1
    petal.velocity.copy(direction).multiplyScalar(.10 + random() * .10); petal.velocity.y = -.05 - random() * .05
    petal.age = 0; petal.lifetime = 28 + random() * 10; petal.landing = -1; petal.waiting = 0; petal.id = nextId++
    // Previous 25% rule, retained as a historical note:
    // Every fourth release glows. Derive visual phases from the release ID,
    // leaving the motion random stream (and the approved trajectories) intact.
    // The current rule lights three of every four releases, using the same IDs.
    petal.luminous = petal.id % 4 !== 0
    poseInAir(petal, 0)
    return true
  }
  function advance(dt: number, now: number) {
    const strength = gustAt(now), strong = sampleStationGust(now).amount
    // A rising gust starts shedding promptly instead of waiting for the old
    // quiet-wind timer. Existing particles accelerate smoothly through drag.
    if (strong > .3 && previousStorm <= .3) nextPatch = Math.min(nextPatch, now)
    // A patch scheduled during the gentle leading edge must not leave a
    // multi-second quiet gap once the gust reaches its stronger middle.
    if (strong > .45) nextPatch = Math.min(nextPatch, now + .8)
    previousStorm = strong
    if (now >= nextPatch && burstRemaining === 0) {
      patch.copy(emitters[Math.floor(random() * emitters.length)]!)
      // Select the local cluster once per gust, so the burst really comes
      // from neighboring blossoms instead of exhausting random global retries.
      patchEmitters = emitters.filter(emitter => emitter.distanceToSquared(patch) <= .8 * .8)
      burstRemaining = strong > .25 ? 6 + Math.floor(random() * 4) : strength > 1 ? 2 + Math.floor(random() * 2) : 1 + Math.floor(random() * 2)
      nextPatch = now + (2.0 + random() * 2.0) / strength / (1 + strong * 1.1) * (count === MOBILE_PETALS ? 1.5 : 1)
      nextRelease = now
    }
    for (let i = 0; i < count; i++) {
      const petal = particles[i]!
      const ambient = i < ambientSlots()
      if (petal.waiting > 0 || !petal.id) {
        petal.waiting -= dt * strength * (1 + strong)
        // Reserved slots and an independent timer keep the quiet fall alive
        // even when the gust stream fills its own slots or waits between patches.
        if (ambient && petal.waiting <= 0 && now >= nextAmbientRelease) {
          if (!spawn(petal, true)) { nextAmbientRelease = now + .15; continue }
          ambientReleased++
          nextAmbientRelease = now + (count === MOBILE_PETALS ? .425 : .325) + random() * .125
        } else if (!ambient && petal.waiting <= 0 && burstRemaining > 0 && now >= nextRelease) {
          if (!spawn(petal)) continue
          burstRemaining--; nextRelease = now + (.14 + random() * .24) / (1 + strong * 3.0)
        }
        else continue
      }
      petal.age += dt; petal.previous.copy(petal.position)
      if (petal.landing >= 0) {
        petal.landing += dt
        // Preserve contact orientation, settle onto the actual roof/floor normal,
        // and damp the short slide. Airborne tumbling stops after contact.
        candidate.copy(petal.position).addScaledVector(petal.velocity, dt * Math.exp(-petal.landing * 6))
        const height = surfaceHeight(candidate.x, candidate.z)
        if (Math.abs(height + .012 - petal.position.y) < .08) {
          petal.position.copy(candidate); petal.position.y = height + .012
        }
        petal.rotation.copy(petal.contactRotation).slerp(petal.restRotation, smooth(petal.landing / .55))
        petal.normal.copy(zAxis).applyQuaternion(petal.rotation)
      } else {
        petal.yaw += petal.yawRate * dt
        poseInAir(petal, dt)
        const beat = petal.age * petal.frequency + petal.phase, gust = gustAt(now, petal.position)
        const eddy = Math.sin(now * .53 + petal.position.x * .37 + petal.position.z * .42 + petal.phase)
        const broadside = Math.abs(petal.normal.y)
        targetVelocity.copy(direction).multiplyScalar(petal.drift * gust * (.86 + .14 * Math.sin(beat * .63)) + strong * .22)
          .addScaledVector(transverse, (eddy * .10 + Math.sin(beat) * petal.flutter) * (1 + strong * .8))
        // A broad face catches air; an occasional edge-on flip falls a little
        // faster. Gentle lift varies the descent without turning it into a loop.
        // The stronger flow increases descent as well as lateral travel; its
        // added strength is excluded from the quiet breeze's small lift term.
        targetVelocity.y = -petal.fall * (.60 + .85 * (1 - broadside)) * (1 + strong * 1.5) + Math.cos(beat) * .085 + (gust - strong * 1.35 - .86) * .09
        petal.velocity.lerp(targetVelocity, 1 - Math.exp(-dt * (.95 + strong * 2.0))); petal.position.addScaledVector(petal.velocity, dt)
        const height = surfaceHeight(petal.position.x, petal.position.z, contactNormal)
        if (petal.position.y <= height + .012) {
          if (petal.previous.y < height - .1) petal.age = petal.lifetime
          else {
            petal.position.y = height + .012; petal.landing = 0; contacts++
            petal.contactRotation.copy(petal.rotation)
            petal.restRotation.setFromUnitVectors(zAxis, contactNormal).multiply(rollRotation.setFromAxisAngle(zAxis, petal.yaw))
            petal.velocity.y = 0; petal.velocity.multiplyScalar(.2)
          }
        }
      }
      // Recycle ambient petals only once they are hidden or outside the view.
      // This prevents invisible, wind-blown particles from occupying all steady
      // slots through the quiet interval; visible particles still land and fade.
      if (petal.ambient && petal.landing < 0 && petal.age >= petal.visibilityCheckAt) {
        petal.visibilityCheckAt = petal.age + .6
        if (!ambientSources.visible(petal.position)) { petal.id = 0; petal.waiting = .10; continue }
      }
      if (petal.age >= petal.lifetime || petal.landing > 2.6 || petal.position.y < -.85) {
        petal.id = 0; petal.waiting = petal.ambient ? .10 : (1.5 + random() * 3.5) / strength
      }
    }
  }
  function draw() {
    for (let i = 0; i < count; i++) {
      const petal = particles[i]!
      const fadeIn = Math.min(1, petal.age / .8), fadeOut = Math.min(1, (petal.lifetime - petal.age) / 1.5)
      const landFade = petal.landing < 0 ? 1 : 1 - smooth((petal.landing - .6) / 2)
      petal.opacity = petal.id ? smooth(fadeIn) * smooth(fadeOut) * landFade * .91 : 0
      const seedPhase = ((petal.id * 16807) % 2147483647) / 2147483647
      const phase = ((petal.id * .61803398875) % 1) * Math.PI * 2
      const period = 4 + ((petal.id * .41421356237) % 1) * 2
      const pulse = .5 + .5 * Math.sin(time.value * Math.PI * 2 / period + phase)
      // The glow dies before the petal itself, so settled petals do not
      // become little floating lights on the paving. Pausing freezes this clock.
      const landingGlow = petal.landing < 0 ? 1 : 1 - smooth(petal.landing / 1.05)
      const turning = .84 + .16 * Math.cos(petal.age * petal.frequency + petal.phase)
      petal.glow = petal.id ? .12 + (petal.luminous ? (.85 + 1.25 * pulse) * turning * landingGlow : 0) : 0
      petal.halo = petal.luminous ? petal.opacity * (.09 + .15 * pulse) * landingGlow : 0
      alpha.setX(i, petal.opacity); glow.setX(i, petal.glow)
      variants.setX(i, petal.variant)
      scale.set(petal.size * petal.width, petal.size * petal.length, petal.size)
      matrix.compose(petal.position, petal.rotation, scale); mesh.setMatrixAt(i, matrix)
      matrix.makeTranslation(petal.position.x, petal.position.y, petal.position.z); haloMesh.setMatrixAt(i, matrix)
      haloStrength.setX(i, petal.halo)
      haloSize.setX(i, petal.size * (2.6 + .15 * pulse + seedPhase * .1))
      haloNormal.setXYZ(i, petal.normal.x, petal.normal.y, petal.normal.z)
    }
    mesh.instanceMatrix.needsUpdate = true; alpha.needsUpdate = true; variants.needsUpdate = true
    glow.needsUpdate = true; haloMesh.instanceMatrix.needsUpdate = true
    haloStrength.needsUpdate = true; haloSize.needsUpdate = true; haloNormal.needsUpdate = true
  }
  // Prewarm a staggered pool so the first view already has a few drifting
  // petals. Their positions are simulated, never jumped from sky to ground.
  for (let t = 0; t < 18; t += .1) { time.value = t; advance(.1, t) }
  time.value = 18
  draw()
  return {
    resize(width: number) {
      const next = width < 760 ? MOBILE_PETALS : DESKTOP_PETALS
      if (next > count) for (let i = count; i < next; i++) { particles[i]!.id = 0; particles[i]!.waiting = random() * 2 }
      count = next
      // Reclassify existing slots on resize without moving or deleting petals.
      for (let i = 0; i < count; i++) particles[i]!.ambient = i < ambientSlots()
      mesh.count = count; haloMesh.count = count; draw()
    },
    update(elapsed: number, paused: boolean) {
      if (disposed) return
      reducedMotion = paused
      const dt = Math.max(0, Math.min(.15, elapsed - lastElapsed)); lastElapsed = elapsed
      if (paused || !dt) return
      time.value = 18 + elapsed
      storm.value = sampleStationGust(time.value).amount
      let remaining = dt
      while (remaining > 0) { const step = Math.min(remaining, 1 / 30); advance(step, time.value - remaining); remaining -= step }
      draw()
    },
    inspect: () => ({ time: time.value, direction: direction.toArray(), strength: gustAt(time.value), strongGust: sampleStationGust(time.value), reducedMotion, count, contacts,
      emissionVersion: 3, ambientReleased, ambientCapacity: ambientSlots(),
      ambientAirborne: particles.slice(0, count).filter(petal => petal.id && petal.ambient && petal.landing < 0).length,
      ambientInView: particles.slice(0, count).filter(petal => petal.id && petal.ambient && petal.landing < 0 && petal.opacity > .08 && ambientSources.visible(petal.position)).length,
      released: nextId - 1, activePetals: particles.slice(0, count).filter(petal => petal.id).length,
      particles: particles.slice(0, count).map(petal => ({ id: petal.id, position: petal.position.toArray(), landed: petal.landing >= 0, age: petal.age,
        rotation: petal.rotation.toArray(), normal: petal.normal.toArray(), velocity: petal.velocity.toArray(), landingAge: petal.landing,
        luminous: petal.luminous, glow: petal.glow, halo: petal.halo, opacity: petal.opacity, ambient: petal.ambient })),
      tipOffset: displacementAt(new Vector3(-5, 6.3, 1), time.value).toArray(), rootOffset: displacementAt(new Vector3(-5, .3, 1), time.value).toArray(),
    }),
    dispose() {
      if (disposed) return
      disposed = true; scene.remove(mesh); mesh.dispose(); geometry.dispose(); material.dispose()
      scene.remove(haloMesh); haloMesh.dispose(); haloGeometry.dispose(); haloMaterial.dispose()
      shadowMaterials.forEach(material => material.dispose()); orphanMaterials.forEach(material => material.dispose())
    },
  }
}

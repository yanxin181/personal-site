import {
  AmbientLight, CatmullRomCurve3, Color, CylinderGeometry, DirectionalLight, Group,
  HalfFloatType, Mesh, MeshStandardMaterial, NoToneMapping, OrthographicCamera, PlaneGeometry,
  RectAreaLight, Scene, ShaderMaterial, SphereGeometry, Vector2, Vector3, WebGLRenderTarget,
  type Camera, type Texture, type WebGLRenderer,
} from 'three'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { prepareStationAreaLights } from './stationAreaLights'

/** Render a small dimensional foreground once, then composite a soft framing layer. */
export function createStationForeground(renderer: WebGLRenderer, environment: Texture) {
  prepareStationAreaLights()
  const miniature = new Scene()
  miniature.environment = environment; miniature.environmentIntensity = .12
  const camera = new OrthographicCamera(-6, 6, 2, -2, .1, 40)
  camera.position.set(0, 3, 14); camera.lookAt(0, 1.5, 0)
  miniature.add(new AmbientLight('#a29bd0', .35))
  const key = new DirectionalLight('#d9c4e9', .65); key.position.set(-4, 8, 5); miniature.add(key)
  const rim = new DirectionalLight('#b6a5f0', .6); rim.position.set(6, 4, -2); miniature.add(rim)
  const windowReflection = new RectAreaLight('#ffbb7f', 15, 3.5, 1.8)
  windowReflection.position.set(-2.3, 3.6, 3); windowReflection.lookAt(-1.5, .4, 0); miniature.add(windowReflection)
  const lanternReflection = new RectAreaLight('#ffd0a1', 18, 1.2, .8)
  lanternReflection.position.set(2.4, 1.9, 2); lanternReflection.lookAt(2.4, -.3, 0); miniature.add(lanternReflection)
  const iron = new MeshStandardMaterial({ color: '#656078', roughness: .22, metalness: .52 })
  const bark = new MeshStandardMaterial({ color: '#594252', roughness: .9 })
  const leaves = new MeshStandardMaterial({ color: '#788955', roughness: .7 })
  const petals = ['#c799d5', '#d7a4d4', '#a98cce'].map(color => new MeshStandardMaterial({ color, roughness: .65 }))
  const pollen = new MeshStandardMaterial({ color: '#e3b66f', roughness: .55 })
  const cylinder = new CylinderGeometry(1, 1, 1, 12)
  const sphere = new SphereGeometry(1, 12, 8)
  function rod(a: Vector3, b: Vector3, radius: number, material: MeshStandardMaterial) {
    const mesh = new Mesh(cylinder, material)
    mesh.position.copy(a).add(b).multiplyScalar(.5); mesh.scale.set(radius, a.distanceTo(b), radius)
    mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), b.clone().sub(a).normalize()); miniature.add(mesh)
  }
  // The railing falls out of the lower frame and occupies only the near-left
  // edge; it never encloses the platform or participates in navigation picking.
  rod(new Vector3(-7, 1.2, .1), new Vector3(5.8, -.4, .1), .13, iron)
  rod(new Vector3(-7, -.1, .1), new Vector3(5.8, -1.7, .1), .075, iron)
  for (let i = 0; i < 6; i++) {
    const x = -5 + i * 1.8, y = 1.2 - (x + 7) / 12.8 * 1.6
    rod(new Vector3(x, -2, .1), new Vector3(x, y, .1), .065, iron)
    const collar = new Mesh(sphere, iron); collar.position.set(x, y, .1); collar.scale.set(.18, .19, .18); miniature.add(collar)
  }
  const branch = new CatmullRomCurve3([new Vector3(-6.4, -2.3, .8), new Vector3(-5.5, -.5, .7), new Vector3(-4.9, 1.0, .8), new Vector3(-5.8, 2.7, .5)])
  const points = branch.getPoints(12)
  for (let i = 1; i < points.length; i++) rod(points[i - 1]!, points[i]!, .065 - i * .003, bark)
  for (let i = 0; i < 8; i++) {
    const base = branch.getPoint(.18 + i * .095)
    const tip = base.clone().add(new Vector3(i % 2 ? 1.45 : -.9, .35, .3))
    rod(base, tip, .025, bark)
    const leaf = new Mesh(sphere, leaves); leaf.position.copy(tip).add(new Vector3(.12, .13, -.08)); leaf.scale.set(.42, .16, .12); leaf.rotation.z = i % 2 ? .5 : -.5; miniature.add(leaf)
    for (let f = 0; f < 2; f++) {
      const flower = new Group(); flower.position.copy(tip).add(new Vector3(-.36 * f, -.25 * f, .1)); flower.rotation.z = i * .83; miniature.add(flower)
      for (let p = 0; p < 5; p++) {
        const angle = p * Math.PI * 2 / 5
        const petal = new Mesh(sphere, petals[i % 3])
        petal.position.set(Math.cos(angle) * .22, Math.sin(angle) * .22, .03)
        petal.scale.set(.26, .16, .075); petal.rotation.z = angle; flower.add(petal)
      }
      const center = new Mesh(sphere, pollen); center.scale.set(.09, .09, .08); center.position.z = .12; flower.add(center)
    }
  }

  const target = new WebGLRenderTarget(1536, 512, { type: HalfFloatType, samples: Math.min(4, renderer.capabilities.maxSamples) })
  // Save every renderer setting touched by the one-time offscreen render.
  // Keep this texture linear: the shared OutputPass will tone-map it once.
  const oldTarget = renderer.getRenderTarget(), oldTone = renderer.toneMapping
  const oldColor = renderer.getClearColor(new Color()), oldAlpha = renderer.getClearAlpha()
  renderer.setRenderTarget(target); renderer.setClearColor(0x000000, 0); renderer.toneMapping = NoToneMapping
  renderer.clear(); renderer.render(miniature, camera)
  renderer.setRenderTarget(oldTarget); renderer.setClearColor(oldColor, oldAlpha); renderer.toneMapping = oldTone

  const overlay = new Scene(), overlayCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const material = new ShaderMaterial({
    uniforms: { image: { value: target.texture }, texel: { value: new Vector2(1 / 1536, 1 / 512) }, size: { value: new Vector2(.88, .44) }, opacity: { value: 1 } },
    transparent: true, depthTest: false, depthWrite: false,
    vertexShader: `varying vec2 vUv; uniform vec2 size;
      void main() { vUv = uv; gl_Position = vec4(vec2(-1.0) + (position.xy + 1.0) * 0.5 * size, 0.0, 1.0); }`,
    fragmentShader: `uniform sampler2D image; uniform vec2 texel; uniform float opacity; varying vec2 vUv;
      void main() {
        vec4 color = vec4(0.0); float total = 0.0;
        // Blur premultiplied color and alpha together to avoid dark fringes
        // around transparent petals. The small kernel is only a framing blur.
        for (int x = -2; x <= 2; x++) for (int y = -2; y <= 2; y++) {
          float weight = exp(-float(x*x + y*y) / 3.2);
          vec4 sampleColor = texture2D(image, vUv + vec2(float(x), float(y)) * texel * 3.5);
          color += sampleColor * weight; total += weight;
        }
        color /= total;
        gl_FragColor = vec4(color.rgb / max(color.a, 0.0001), color.a * opacity);
      }`,
  })
  const plane = new Mesh(new PlaneGeometry(2, 2), material); plane.frustumCulled = false; overlay.add(plane)
  const pass = new RenderPass(overlay, overlayCamera); pass.clear = false; pass.clearDepth = true
  let width = 1, height = 1, disposed = false
  return {
    pass,
    resize(w: number, h: number) {
      width = w; height = h
      const clipWidth = w < 760 ? 1.25 : .88
      material.uniforms.size!.value.set(clipWidth, clipWidth * w / h / 3)
    },
    update(view: Camera & { zoom: number }) {
      // Hide the framing ornament on close-ups/top views so it cannot obscure
      // a followed character; returning to overview restores it automatically.
      const direction = view.getWorldDirection(new Vector3())
      material.uniforms.opacity!.value = Math.max(0, Math.min(1, (1.85 - view.zoom) / .5)) * Math.max(0, Math.min(1, (direction.y + .94) / .35))
    },
    inspect: () => ({ width, height, opacity: material.uniforms.opacity!.value }),
    dispose() {
      if (disposed) return
      disposed = true; pass.dispose(); target.dispose(); material.dispose(); plane.geometry.dispose()
      cylinder.dispose(); sphere.dispose(); iron.dispose(); bark.dispose(); leaves.dispose(); pollen.dispose(); petals.forEach(petal => petal.dispose())
    },
  }
}

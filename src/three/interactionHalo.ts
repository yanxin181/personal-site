import { CanvasTexture, Color, Group, Mesh, PlaneGeometry, ShaderMaterial, Sprite, SpriteMaterial, SRGBColorSpace, type ColorRepresentation, type IUniform } from 'three'

interface HaloAppearance {
  color?: ColorRepresentation
  accent?: ColorRepresentation
  whiteMix?: number
  energy?: number
  groundEnergy?: number
  particleScale?: number
  particleTint?: ColorRepresentation
  reflection?: ColorRepresentation
  reflectionOpacity?: number
  arcDegrees?: number
  sparkle?: number
}

const vertexShader = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`
const fragmentShader = `
varying vec2 vUv;
uniform vec3 uColor;
uniform float uTime, uFade, uHighlight, uArc, uWhiteMix, uEnergy, uArcLength, uSparkle;
const float TAU = 6.28318530718;
float angleDistance(float a, float b) {
  return abs(atan(sin(a - b), cos(a - b)));
}
void main() {
  vec2 p = (vUv - 0.5) * 0.86;
  float ringAngle = atan(p.y, p.x);
  float angle = mod(ringAngle - uTime * 0.38 + TAU * 2.0, TAU);
  float radius = 0.268;
  float distanceToRing = abs(length(p) - radius);
  // Derivative coverage keeps a subpixel light rim continuous when zoomed out.
  float aa = fwidth(length(p));
  float core = 1.0 - smoothstep(0.003, 0.006 + aa * 0.65, distanceToRing);
  float edge = exp(-pow(distanceToRing / 0.014, 2.0));
  float glow = exp(-pow(distanceToRing / 0.030, 2.0));
  float arcMask = uArc > 0.5 ? smoothstep(0.0, 0.10, angle) * (1.0 - smoothstep(uArcLength - 0.19, uArcLength, angle)) : 1.0;
  float head = exp(-pow((angle - 2.96) / 0.22, 2.0));
  // Two small highlights travel independently of the arc's slow rotation.
  // Concentrate the bright energy here so the pastel ring does not need to
  // become saturated or uniformly bright to look luminous.
  float glintA = exp(-pow(angleDistance(ringAngle, uTime * 0.95 + 1.0) / 0.11, 2.0));
  float glintB = exp(-pow(angleDistance(ringAngle, -uTime * 0.65 + 3.3) / 0.075, 2.0));
  float glint = max(glintA * (0.72 + 0.28 * sin(uTime * 2.4)), glintB * (0.55 + 0.45 * sin(uTime * 3.1 + 2.2))) * uSparkle;
  vec3 color = mix(uColor, vec3(1.0, 0.97, 0.91), clamp(core * uWhiteMix + glint * 0.72, 0.0, 0.9));
  color *= uEnergy * (1.0 + glint * 1.5);
  float alpha = (core * 0.94 + edge * 0.43 + glow * 0.35 + head * edge * 0.45) * arcMask;
  alpha *= uFade * (0.94 + uHighlight * 0.06);
  if (alpha < 0.003) discard;
  gl_FragColor = vec4(color, min(alpha, 0.99));
  #include <colorspace_fragment>
}`

/** A1: a small pink ring, raised gold flowing arc and three rising light motes. */
export class InteractionHalo {
  readonly root = new Group()
  private time = 0
  private readonly rings: ShaderMaterial[] = []
  private readonly particles: Sprite[] = []
  private readonly reflection: ShaderMaterial
  private readonly sparkle: number
  private readonly particleColor: Color
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  constructor(appearance: HaloAppearance = {}) {
    this.sparkle = appearance.sparkle ?? 0
    this.particleColor = new Color(appearance.particleTint ?? '#ffffff').multiplyScalar(appearance.energy ?? 1)
    this.root.name = 'A1_FlowingHalo'
    for (let i = 0; i < 2; i++) {
      const material = new ShaderMaterial({
        vertexShader, fragmentShader, transparent: true, depthWrite: false, toneMapped: false,
        uniforms: { uColor: { value: new Color(i ? appearance.accent ?? '#ffcf8a' : appearance.color ?? '#ff82b5') }, uTime: { value: 0 },
          uFade: { value: 1 }, uHighlight: { value: 0 }, uArc: { value: i },
          uWhiteMix: { value: appearance.whiteMix ?? .70 },
          uArcLength: { value: Math.min(360, Math.max(0, appearance.arcDegrees ?? 220)) * Math.PI / 180 },
          uSparkle: { value: this.sparkle },
          // Soften the ground ring independently from the gold arc and motes.
          uEnergy: { value: i ? appearance.energy ?? 1 : appearance.groundEnergy ?? appearance.energy ?? 1 } },
      })
      // Each quad is physically horizontal. Analytic falloff supplies local
      // bloom without changing exposure or adding a full-screen bloom pass.
      const ring = new Mesh(new PlaneGeometry(.86, .86), material)
      ring.rotation.x = -Math.PI / 2; ring.position.y = i ? .085 : .025
      this.root.add(ring); this.rings.push(material)
    }
    this.reflection = new ShaderMaterial({ vertexShader, transparent: true, depthWrite: false, toneMapped: false,
      uniforms: { uFade: { value: 1 }, uTint: { value: appearance.reflection ? new Color(appearance.reflection) : new Color().setRGB(1, .52, .72) },
        uOpacity: { value: appearance.reflectionOpacity ?? .20 } },
      fragmentShader: `varying vec2 vUv; uniform float uFade, uOpacity; uniform vec3 uTint;
        void main() {
          float radius = length(vUv - 0.5);
          float alpha = exp(-pow(radius / 0.31, 2.0)) * uOpacity * uFade;
          gl_FragColor = vec4(uTint, alpha);
        }`,
    })
    const reflected = new Mesh(new PlaneGeometry(.80, .80), this.reflection)
    reflected.rotation.x = -Math.PI / 2; reflected.position.y = -.010; this.root.add(reflected)
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 64
    const context = canvas.getContext('2d')!
    const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32)
    gradient.addColorStop(0, 'rgba(255,255,239,1)'); gradient.addColorStop(.20, 'rgba(255,240,201,1)')
    gradient.addColorStop(.42, 'rgba(255,184,89,.80)'); gradient.addColorStop(1, 'rgba(255,190,127,0)')
    context.fillStyle = gradient; context.fillRect(0, 0, 64, 64)
    const texture = new CanvasTexture(canvas)
    texture.colorSpace = SRGBColorSpace
    for (let i = 0; i < 3; i++) {
      const particle = new Sprite(new SpriteMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false }))
      // Keep the original A1 palette available; the station supplies the new
      // amber palette and larger motes without changing the ring's dimensions.
      particle.material.color.copy(this.particleColor)
      particle.scale.setScalar((i === 0 ? .09 : .065) * (appearance.particleScale ?? 1))
      this.particles.push(particle); this.root.add(particle)
    }
    this.root.traverse(object => { object.userData.interactionMarker = true })
  }

  update(dt: number, fade: number, highlighted: boolean) {
    if (!this.reducedMotion) this.time += dt
    for (const material of this.rings) {
      const uniforms: Record<string, IUniform> = material.uniforms
      uniforms.uTime.value = this.time; uniforms.uFade.value = fade; uniforms.uHighlight.value = Number(highlighted)
    }
    this.reflection.uniforms.uFade.value = fade * (highlighted ? 1.25 : 1)
    this.particles.forEach((particle, i) => {
      const phase = (this.time * .24 + i / 3) % 1
      const angle = i * 2.4 + this.time * .18
      particle.position.set(Math.cos(angle) * .19, .09 + phase * .25, Math.sin(angle) * .19)
      particle.material.color.copy(this.particleColor).multiplyScalar(1 + this.sparkle * .28 * Math.sin(this.time * 3.4 + i * 2.1))
      particle.material.opacity = Math.sin(phase * Math.PI) * fade * (highlighted ? 1 : .82)
    })
  }
}

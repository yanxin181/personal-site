import { Mesh, MeshStandardMaterial, SRGBColorSpace, TextureLoader, Vector2, Vector3, type Object3D } from 'three'

/** Replace the arcade image without stretching or cropping the supplied artwork. */
export async function replaceArcadeScreen(station: Object3D) {
  const surface = station.getObjectByName('Arcade_Screen')
  let face: Mesh | undefined
  surface?.traverse(object => { if (!face && object instanceof Mesh) face = object })
  if (!face || !(face.material instanceof MeshStandardMaterial)) throw new Error('Arcade screen material missing')
  const material = face.material, position = face.geometry.getAttribute('position'), uv = face.geometry.getAttribute('uv')
  station.updateMatrixWorld(true)
  const origin = new Vector3().fromBufferAttribute(position, 0).applyMatrix4(face.matrixWorld)
  let width = 0, height = 0
  for (let i = 1; i < position.count; i++) {
    const du = Math.abs(uv.getX(i) - uv.getX(0)), dv = Math.abs(uv.getY(i) - uv.getY(0))
    const distance = origin.distanceTo(new Vector3().fromBufferAttribute(position, i).applyMatrix4(face.matrixWorld))
    if (du > .5 && dv < 1e-5) width = distance / du
    if (dv > .5 && du < 1e-5) height = distance / dv
  }
  if (!width || !height) throw new Error('Arcade screen UV dimensions missing')
  const image = await new TextureLoader().loadAsync('/textures/arcade-game-v5.png')
  // glTF uses image UV orientation with flipY disabled. Decode the uploaded
  // sRGB image once, then keep the existing screen emission and output pipeline.
  image.flipY = false; image.colorSpace = SRGBColorSpace
  const screenAspect = width / height, imageAspect = image.image.width / image.image.height
  const fit = screenAspect > imageAspect ? new Vector2(screenAspect / imageAspect, 1) : new Vector2(1, imageAspect / screenAspect)
  const previousMap = material.emissiveMap
  const previousCompile = material.onBeforeCompile.bind(material), previousKey = material.customProgramCacheKey()
  material.emissiveMap = image
  material.onBeforeCompile = (shader, renderer) => {
    previousCompile(shader, renderer)
    shader.uniforms.arcadeImageFit = { value: fit }
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec2 arcadeImageFit;')
      .replace('#include <emissivemap_fragment>', `
        #ifdef USE_EMISSIVEMAP
          vec2 arcadeUv = (vEmissiveMapUv - 0.5) * arcadeImageFit + 0.5;
          float arcadeInside = step(0.0, arcadeUv.x) * step(arcadeUv.x, 1.0)
            * step(0.0, arcadeUv.y) * step(arcadeUv.y, 1.0);
          // Grade only the display artwork in linear RGB. Slight midtone
          // contrast and saturation keep the shared tone mapping from making
          // the game colors look pale; white highlights remain neutral.
          vec3 arcadeColor = pow(max(texture2D(emissiveMap, arcadeUv).rgb, vec3(0.0)), vec3(1.06));
          float arcadeLuma = dot(arcadeColor, vec3(0.2126, 0.7152, 0.0722));
          arcadeColor = clamp(mix(vec3(arcadeLuma), arcadeColor, 1.25), 0.0, 1.0);
          totalEmissiveRadiance *= arcadeColor * arcadeInside;
        #endif
      `)
  }
  material.customProgramCacheKey = () => `${previousKey}|arcade-image-contain-vivid-1.25`
  material.needsUpdate = true
  // The embedded image belongs exclusively to this exported screen. The new
  // texture is owned by the scene's normal material/texture disposal path.
  previousMap?.dispose()
}

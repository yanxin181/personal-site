import { Mesh, MeshStandardMaterial, type Object3D } from 'three'

/** A soft character-only fill keeps the face readable in the dusk lighting. */
export function brightenCharacter(model: Object3D) {
  const materials = new Set<MeshStandardMaterial>()
  model.traverse(object => {
    if (!(object instanceof Mesh)) return
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      if (material instanceof MeshStandardMaterial) materials.add(material)
    }
  })
  for (const material of materials) {
    if (material.userData.characterFill) continue
    const previousCompile = material.onBeforeCompile.bind(material), previousKey = material.customProgramCacheKey()
    material.onBeforeCompile = (shader, renderer) => {
      previousCompile(shader, renderer)
      // Add a modest albedo-colored fill in linear light, after scene lighting.
      // Normal weighting retains facial/hair volume. Dark texture details stay
      // dark, and no extra scene light spills onto the platform or background.
      shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_end>', `
        #include <lights_fragment_end>
        float characterFillShape = 0.7 + 0.3 * max(dot(normal, normalize(vec3(-0.2, 0.65, 1.0))), 0.0);
        reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(0.65, 0.62, 0.60) * characterFillShape;
      `)
    }
    material.customProgramCacheKey = () => `${previousKey}|character-soft-fill-0.65`
    material.userData.characterFill = true; material.needsUpdate = true
  }
}

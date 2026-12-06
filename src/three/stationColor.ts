import { Mesh, MeshStandardMaterial, type Object3D } from 'three'

/** Increase color separation on station surfaces while retaining their lightness. */
export function enhanceStationColor(station: Object3D) {
  const materials = new Set<MeshStandardMaterial>()
  station.traverse(object => {
    if (!(object instanceof Mesh)) return
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      if (material instanceof MeshStandardMaterial) materials.add(material)
    }
  })
  for (const material of materials) {
    if (material.userData.stationVibrance) continue
    const previousCompile = material.onBeforeCompile.bind(material)
    const previousKey = material.customProgramCacheKey()
    material.onBeforeCompile = (shader, renderer) => {
      previousCompile(shader, renderer)
      // Work after the base-color texture is decoded into linear RGB. This
      // covers textured wood as well as solid-color surfaces, with weaker
      // enhancement for already saturated reds and greens.
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        float stationLuma = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
        float stationChroma = max(max(diffuseColor.r, diffuseColor.g), diffuseColor.b)
          - min(min(diffuseColor.r, diffuseColor.g), diffuseColor.b);
        float stationBoost = 1.0 + 0.22 * (1.0 - clamp(stationChroma, 0.0, 1.0));
        diffuseColor.rgb = clamp(mix(vec3(stationLuma), diffuseColor.rgb, stationBoost), 0.0, 1.0);
      `)
    }
    // Material program caching must distinguish this modification from the
    // character shader; apply the adjustment only to the station asset.
    material.customProgramCacheKey = () => `${previousKey}|station-vibrance-0.22`
    material.userData.stationVibrance = .22
    material.needsUpdate = true
  }
}

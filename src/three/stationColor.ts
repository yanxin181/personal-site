import { Mesh, MeshStandardMaterial, type Object3D } from 'three'

// Petals in the GLB and in the denser instanced clusters share materials with
// the flower boxes. Sample a common field before the wind moves the vertices:
// adjacent blossoms keep their colour together even when the branches sway.
const blossomVertex = `
  #include <begin_vertex>
  vec3 petalOrigin = position;
  #ifdef USE_INSTANCING
    petalOrigin = instanceMatrix[3].xyz;
  #endif
  vec3 p = (modelMatrix * vec4(petalOrigin, 1.0)).xyz;
  float spray = sin(2.9*p.x + 1.8*p.z) + sin(4.4*p.y - 2.1*p.z + 0.8*p.x)
              + 0.35*sin(6.2*p.z + 4.7*p.x);
  float rose = smoothstep(0.44, 1.32, spray);
  float violet = smoothstep(1.45, 1.86, -spray);
  vec3 pink = mix(vec3(1.0, 0.10, 0.23), vec3(1.0, 0.36, 0.40), smoothstep(4.6, 6.4, p.y));
  pink = mix(pink, vec3(1.0, 0.008, 0.095), rose);
  // Fade the skylight under the canopy, keeping individual blossoms legible.
  float exposure = 0.66 + 0.39 * smoothstep(4.6, 6.1, p.y + 0.23 * spray);
  vPetalTint = mix(pink, vec3(0.16, 0.095, 1.0), violet) * exposure;
`

const vibrance = .38

// These are the named GLB finishes, so neither the character textures nor
// the artwork on the interactive screens receive the station palette.
const finishes: Record<string, string> = {
  'MAT-Porcelain sandstone': '#ece0e4',
  'MAT-Ivory painted enamel': '#ffe1cc',
  'MAT-Train pastel blue': '#7487b0',
  'MAT-Train blush stripe': '#ff7f9b',
  'MAT-Train midnight glass': '#465888',
  'MAT-cherry_bark': '#724440',
  'MAT-leaf_lime': '#c7f152',
  'MAT-leaf_sage': '#81b94b',
}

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
    if (finishes[material.name]) material.color.set(finishes[material.name])
    const finish = material.name.startsWith('MAT-sakura_') ? 'blossom'
      : material.name === 'MAT-Ivory painted enamel' ? 'enamel'
      : material.name === 'MAT-Train midnight glass' ? 'carriage' : 'base'
    const previousCompile = material.onBeforeCompile.bind(material)
    const previousKey = material.customProgramCacheKey()
    material.onBeforeCompile = (shader, renderer) => {
      previousCompile(shader, renderer)
      if (finish === 'blossom') {
        const tint = 'varying vec3 vPetalTint;\n'
        shader.vertexShader = tint + shader.vertexShader.replace('#include <begin_vertex>', blossomVertex)
        // Soft diffuse bounce models thin petals without lighting up the
        // branches or pushing the blossoms above the bloom threshold.
        shader.fragmentShader = tint + shader.fragmentShader
          .replace('#include <color_fragment>', `
            #include <color_fragment>
            diffuseColor.rgb = mix(vPetalTint, diffuseColor.rgb, 0.19);
          `)
          .replace('#include <lights_fragment_end>', `
            #include <lights_fragment_end>
            float sky = dot(inverseTransformDirection(normal, viewMatrix), vec3(-0.35, 0.91, 0.22));
            reflectedLight.indirectDiffuse += diffuseColor.rgb * (0.08 + 1.62 * smoothstep(-0.25, 0.99, sky));
          `)
      }
      if (finish === 'enamel' || finish === 'carriage') {
        // The export combines the roof with the window trim, and all carriage
        // windows into one mesh. Use the fixed station's world coordinates to
        // shade these regions without splitting the meshes into more draws.
        const varying = 'varying vec3 vStationPoint;\n'
        shader.vertexShader = varying + shader.vertexShader.replace('#include <begin_vertex>', `
          #include <begin_vertex>
          vStationPoint = (modelMatrix * vec4(position, 1.0)).xyz;
        `)
        shader.fragmentShader = varying + shader.fragmentShader
        if (finish === 'enamel') {
          shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
            #include <color_fragment>
            // Only the station's uppermost enamel band catches the blue sky.
            float roof = smoothstep(4.44, 4.54, vStationPoint.y) * step(vStationPoint.x, -1.7);
            float edge = smoothstep(-4.7, 2.4, vStationPoint.z);
            vec3 enamel = mix(vec3(0.34, 0.35, 0.67), vec3(0.89, 0.68, 0.94), edge);
            // Soft pink sky reflection across the rounded roof.
            float band = vStationPoint.x - 0.6 * vStationPoint.z + 2.65;
            enamel += vec3(0.55, 0.31, 0.16) * exp(-band * band * 2.5);
            diffuseColor.rgb = mix(diffuseColor.rgb, enamel, roof);
          `)
        } else {
          shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `
            #include <emissivemap_fragment>
            // Distances to three window centres on the slightly angled train.
            vec3 dx = abs(vStationPoint.x - vec3(-0.575, 1.45, 3.72));
            float pane = min(dx.x, min(dx.y, dx.z));
            vec2 offset = vec2(pane, vStationPoint.y - 1.19);
            float light = exp(-dot(offset, offset) * 21.0);
            totalEmissiveRadiance += vec3(1.95, 0.84, 0.23) * light * step(-5.1, vStationPoint.z);
          `)
        }
      }
      // Work after the base-color texture is decoded into linear RGB. This
      // covers textured wood as well as solid-color surfaces, with weaker
      // enhancement for already saturated reds and greens.
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        float stationLuma = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
        float stationChroma = max(max(diffuseColor.r, diffuseColor.g), diffuseColor.b)
          - min(min(diffuseColor.r, diffuseColor.g), diffuseColor.b);
        float stationBoost = 1.0 + ${vibrance} * (1.0 - clamp(stationChroma, 0.0, 1.0));
        diffuseColor.rgb = clamp(mix(vec3(stationLuma), diffuseColor.rgb, stationBoost), 0.0, 1.0);
      `)
    }
    // Material program caching must distinguish this modification from the
    // character shader; apply the adjustment only to the station asset.
    material.customProgramCacheKey = () => `${previousKey}|station-vibrance-${vibrance}|${finish}`
    material.userData.stationVibrance = vibrance
    material.needsUpdate = true
  }
}

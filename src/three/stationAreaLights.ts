import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js'

let initialized = false

/** LTC lookup textures belong to Three's shared lighting uniforms, not an individual scene. */
export function prepareStationAreaLights() {
  if (initialized) return
  RectAreaLightUniformsLib.init()
  initialized = true
}

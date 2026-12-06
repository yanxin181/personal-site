import { InstancedMesh, Matrix4, Raycaster, Vector3, type Object3D, type OrthographicCamera } from 'three'

/** Sparse, real blossom sites for the steady fall, independent of gust bursts. */
export function createAmbientPetalSources(station: Object3D, trees: Object3D, camera: OrthographicCamera, fallback: Vector3[]) {
  const sampled: Vector3[] = [], matrix = new Matrix4()
  // Sample the expanded crown sparsely. These sites belong to the ambient
  // stream; the original burst emitter pool remains unchanged and bounded.
  trees.traverse(object => {
    if (!(object instanceof InstancedMesh) || !['SakuraPollen', 'SakuraCloudPollen'].includes(object.name)) return
    const stride = Math.max(1, Math.ceil(object.count / 160))
    for (let index = 0; index < object.count; index += stride) {
      object.getMatrixAt(index, matrix)
      sampled.push(new Vector3().setFromMatrixPosition(matrix).applyMatrix4(object.matrixWorld))
    }
  })
  const sites = sampled.length ? sampled : fallback
  const groups = [sites.filter(point => point.x < 0), sites.filter(point => point.x >= 0)]
  const architecture = ['Station_Building', 'Canopy_Glass'].map(name => station.getObjectByName(name)).filter((object): object is Object3D => !!object)
  const ray = new Raycaster(), forward = new Vector3(), lastForward = new Vector3(), projected = new Vector3()
  let fronts: Vector3[][] = [], side = 0

  function refresh() {
    camera.updateMatrixWorld(true); camera.getWorldDirection(forward)
    if (fronts.length && forward.dot(lastForward) > .997) return
    lastForward.copy(forward)
    // Select each tree separately so a nearer tree cannot suppress the other.
    // Camera rotation changes eligible blossoms, never the world wind direction.
    fronts = groups.map(group => [...group].sort((a, b) => a.dot(forward) - b.dot(forward)).slice(0, Math.max(1, Math.ceil(group.length * .35))))
  }
  function visible(point: Vector3) {
    camera.updateMatrixWorld(true); camera.getWorldDirection(forward)
    projected.copy(point).project(camera)
    if (Math.abs(projected.x) > .98 || Math.abs(projected.y) > .98 || Math.abs(projected.z) > 1) return false
    // The scene uses an orthographic camera: visibility rays are parallel,
    // rather than converging on the camera's position like perspective rays.
    ray.ray.direction.copy(forward); ray.ray.origin.copy(point).addScaledVector(forward, -30)
    ray.near = 0; ray.far = 29.98
    return ray.intersectObjects(architecture, true).length === 0
  }
  return {
    choose(target: Vector3, random: () => number) {
      refresh()
      const first = side++ % 2
      for (let attempt = 0; attempt < 16; attempt++) {
        const pool = fronts[attempt < 8 ? first : 1 - first]!
        if (!pool.length) continue
        target.copy(pool[Math.floor(random() * pool.length)]!).addScaledVector(forward, -.14)
        if (visible(target)) return true
      }
      return false
    },
    visible,
  }
}

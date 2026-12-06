import { Box3, BufferGeometry, Float32BufferAttribute, Group, InstancedMesh, Matrix3, Matrix4, Mesh, MeshStandardMaterial, Quaternion, Vector3, CylinderGeometry, type Object3D } from 'three'

interface Blossom { center: Vector3; normal: Vector3; radius: number }

/** Extend the existing branch-shaped flower sprays using the source's folded petals. */
export function enrichSakuraCanopies(station: Object3D) {
  const trees = station.getObjectByName('Trees')
  if (!trees || trees.getObjectByName('SakuraCanopyGrowth')) return
  trees.updateWorldMatrix(true, true)
  const inverse = trees.matrixWorld.clone().invert()
  const materials = new Map<string, MeshStandardMaterial>(), original: Blossom[] = []
  trees.traverse(object => {
    if (!(object instanceof Mesh) || !(object.material instanceof MeshStandardMaterial)) return
    materials.set(object.material.name, object.material)
    if (object.material.name !== 'MAT-flower_pollen') return
    const geometry = object.geometry, position = geometry.getAttribute('position'), normal = geometry.getAttribute('normal')
    const transform = new Matrix4().multiplyMatrices(inverse, object.matrixWorld), normalTransform = new Matrix3().getNormalMatrix(transform)
    const count = geometry.index?.count ?? position.count
    // Every source flower has a four-corner pollen diamond triangulated into
    // six indices. Its centroid locates an actual flower spray, not empty air.
    for (let start = 0; start + 5 < count; start += 6) {
      const vertices: Vector3[] = [], center = new Vector3(), direction = new Vector3()
      for (let j = 0; j < 6; j++) {
        const index = geometry.index?.getX(start + j) ?? start + j
        const point = new Vector3().fromBufferAttribute(position, index).applyMatrix4(transform)
        vertices.push(point); center.add(point)
        direction.add(new Vector3().fromBufferAttribute(normal, index).applyNormalMatrix(normalTransform))
      }
      center.divideScalar(6); direction.normalize()
      const radius = Math.max(.055, Math.min(.12, vertices.reduce((sum, point) => sum + point.distanceTo(center), 0) / 6 / .14))
      original.push({ center, normal: direction, radius })
    }
  })
  const petalMaterials = ['MAT-sakura_rose', 'MAT-sakura_blush', 'MAT-sakura_lavender', 'MAT-sakura_pearl'].map(name => materials.get(name))
  const pollen = materials.get('MAT-flower_pollen'), bark = materials.get('MAT-cherry_bark')
  if (!original.length || petalMaterials.some(material => !material) || !pollen || !bark) return

  const root = new Group(); root.name = 'SakuraCanopyGrowth'
  const petalVertices: number[] = []
  const quad = (a: Vector3, b: Vector3, c: Vector3, d: Vector3) => {
    for (const point of [a, b, c, a, c, d]) petalVertices.push(point.x, point.y, point.z)
  }
  for (let petal = 0; petal < 5; petal++) {
    const angle = petal * Math.PI * 2 / 5
    const radial = new Vector3(Math.cos(angle), Math.sin(angle), 0), tangent = new Vector3(-Math.sin(angle), Math.cos(angle), 0)
    const point = (along: number, across: number, depth: number) => radial.clone().multiplyScalar(along).addScaledVector(tangent, across).add(new Vector3(0, 0, depth))
    const base = point(.1, 0, 0), notch = point(.89, 0, .18)
    quad(base, point(.65, -.4, .11), point(1, -.12, .2), notch)
    quad(base, notch, point(1, .12, .2), point(.65, .4, .11))
  }
  const flowerGeometry = new BufferGeometry(); flowerGeometry.setAttribute('position', new Float32BufferAttribute(petalVertices, 3)); flowerGeometry.computeVertexNormals()
  const pollenGeometry = new BufferGeometry()
  pollenGeometry.setAttribute('position', new Float32BufferAttribute([.14, 0, .05, 0, .14, .05, -.14, 0, .05, .14, 0, .05, -.14, 0, .05, 0, -.14, .05], 3)); pollenGeometry.computeVertexNormals()
  // The inner flower clouds use a simpler folded petal: ten triangles per
  // flower retain volume at this scale while keeping the denser crown light.
  const cloudVertices: number[] = []
  for (let petal = 0; petal < 5; petal++) {
    const angle = petal * Math.PI * 2 / 5
    const radial = new Vector3(Math.cos(angle), Math.sin(angle), 0), tangent = new Vector3(-Math.sin(angle), Math.cos(angle), 0)
    const base = radial.clone().multiplyScalar(.08)
    const left = radial.clone().multiplyScalar(.65).addScaledVector(tangent, -.4).add(new Vector3(0, 0, .1))
    const tip = radial.clone().add(new Vector3(0, 0, .2))
    const right = radial.clone().multiplyScalar(.65).addScaledVector(tangent, .4).add(new Vector3(0, 0, .1))
    for (const point of [base, left, tip, base, tip, right]) cloudVertices.push(point.x, point.y, point.z)
  }
  const cloudGeometry = new BufferGeometry(); cloudGeometry.setAttribute('position', new Float32BufferAttribute(cloudVertices, 3)); cloudGeometry.computeVertexNormals()

  let seed = 20261201
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
  const bounds = [new Box3(), new Box3()]
  for (const flower of original) bounds[flower.center.x < 0 ? 0 : 1]!.expandByPoint(flower.center)
  const centers = bounds.map(box => box.getCenter(new Vector3()))
  const transforms: Matrix4[][] = [[], [], [], []], allTransforms: Matrix4[] = [], twigs: Matrix4[] = []
  const cloudTransforms: Matrix4[][] = [[], [], [], []], cloudPollen: Matrix4[] = []
  const forward = new Vector3(0, 0, 1), up = new Vector3(0, 1, 0), world = new Vector3()
  function addFlower(position: Vector3, source: Blossom, size = 1, cloud = false, tintOverride?: number) {
    world.copy(position).applyMatrix4(trees!.matrixWorld)
    // Expand the upper crown while keeping the lower inner right edge out of
    // the clock/display sightline. The trunk and navigation footprint stay put.
    if (world.x > 1.8 && world.x < 4.2 && world.y < 4.4) return
    const orientation = new Quaternion().setFromUnitVectors(forward, source.normal)
    orientation.multiply(new Quaternion().setFromAxisAngle(forward, random() * Math.PI * 2))
    const radius = source.radius * (.85 + random() * .3) * size
    const transform = new Matrix4().compose(position, orientation, new Vector3(radius, radius, radius))
    const tint = random(), palette = tintOverride ?? (tint < .24 ? 0 : tint < .69 ? 1 : tint < .85 ? 2 : 3)
    const batches = cloud ? cloudTransforms : transforms
    batches[palette]!.push(transform); (cloud ? cloudPollen : allTransforms).push(transform)
  }
  const cells = new Map<string, { sum: Vector3; normal: Vector3; radius: number; count: number; side: number }>()
  for (const flower of original) {
    const side = flower.center.x < 0 ? 0 : 1
    const key = `${side}:${Math.floor(flower.center.x / .65)}:${Math.floor(flower.center.y / .65)}:${Math.floor(flower.center.z / .65)}`
    let cell = cells.get(key)
    if (!cell) { cell = { sum: new Vector3(), normal: new Vector3(), radius: 0, count: 0, side }; cells.set(key, cell) }
    cell.sum.add(flower.center); cell.normal.add(flower.normal); cell.radius += flower.radius; cell.count++
  }
  const anchors = [...cells.values()].filter(cell => cell.count >= 3).map(cell => {
    const center = cell.sum.divideScalar(cell.count), crownCenter = centers[cell.side]!
    center.x = crownCenter.x + (center.x - crownCenter.x) * 1.38 + (cell.side ? .1 : -.1)
    center.z = crownCenter.z + (center.z - crownCenter.z) * 1.26
    center.y += (center.y - bounds[cell.side]!.min.y) * .2 + .12
    return { center, normal: cell.normal.normalize(), radius: cell.radius / cell.count, side: cell.side, count: cell.count }
  })
  function cloud(center: Vector3, source: Blossom, count: number, width: number, height: number) {
    const tint = random(), dominant = tint < .2 ? 0 : tint < .8 ? 1 : tint < .88 ? 2 : 3
    for (let i = 0; i < count; i++) {
      // Shells and inner layers overlap into soft lobes. Nearby cells share
      // bridges, so this is a continuous crown rather than isolated spheres.
      const angle = random() * Math.PI * 2, vertical = random() * 2 - 1
      const shell = .45 + random() * .55, ring = Math.sqrt(1 - vertical * vertical)
      const radial = new Vector3(Math.cos(angle) * ring, vertical, Math.sin(angle) * ring)
      const position = center.clone().add(new Vector3(radial.x * width, radial.y * height, radial.z * width * .8).multiplyScalar(shell))
      const normal = source.normal.clone().multiplyScalar(.65).addScaledVector(radial, .35).normalize()
      const tint = random() < .76 ? dominant : random() < .65 ? 1 : 3
      addFlower(position, { center: position, normal, radius: source.radius }, .82 + random() * .2, true, tint)
    }
  }
  for (let i = 0; i < anchors.length; i++) {
    const anchor = anchors[i]!
    cloud(anchor.center, anchor, 38 + Math.min(16, anchor.count), .31 + Math.min(.12, anchor.count * .004), .24 + Math.min(.08, anchor.count * .003))
    // Connect only neighboring sprays on the same tree and at similar height;
    // leave the larger branch arches open, as in the reference.
    const neighbor = anchors.map((other, index) => ({ other, index, distance: anchor.center.distanceTo(other.center) }))
      .filter(item => item.index > i && item.other.side === anchor.side && item.distance > .4 && item.distance < 1.0 && Math.abs(item.other.center.y - anchor.center.y) < .55)
      .sort((a, b) => a.distance - b.distance)[0]
    if (neighbor) cloud(anchor.center.clone().lerp(neighbor.other.center, .5), anchor, 24, .29, .22)
  }
  for (let i = 0; i < original.length; i++) {
    const flower = original[i]!, side = flower.center.x < 0 ? 0 : 1, center = centers[side]!
    const angle = random() * Math.PI * 2, spread = .08 + random() * .12
    addFlower(flower.center.clone().add(new Vector3(Math.cos(angle) * spread, (random() - .25) * .18, Math.sin(angle) * spread)), flower)
    if (random() > .82) continue
    const outer = flower.center.clone()
    outer.x = center.x + (outer.x - center.x) * 1.2 + (side ? .08 : -.08)
    outer.z = center.z + (outer.z - center.z) * 1.16
    outer.y += (outer.y - bounds[side]!.min.y) * .13 + .05
    outer.add(new Vector3((random() - .5) * .13, random() * .08, (random() - .5) * .13))
    addFlower(outer, flower, 1.03)
    if (i % 48 === 0) {
      const direction = outer.clone().sub(flower.center), length = direction.length()
      twigs.push(new Matrix4().compose(flower.center.clone().lerp(outer, .5), new Quaternion().setFromUnitVectors(up, direction.normalize()), new Vector3(1, length, 1)))
    }
  }
  function instances(name: string, geometry: BufferGeometry, material: MeshStandardMaterial, matrices: Matrix4[]) {
    const mesh = new InstancedMesh(geometry, material, matrices.length); mesh.name = name
    matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix))
    mesh.instanceMatrix.needsUpdate = true; mesh.computeBoundingSphere(); root.add(mesh)
  }
  transforms.forEach((matrices, index) => instances(`SakuraPetals${index}`, flowerGeometry, petalMaterials[index]!, matrices))
  instances('SakuraPollen', pollenGeometry, pollen, allTransforms)
  cloudTransforms.forEach((matrices, index) => instances(`SakuraCloudPetals${index}`, cloudGeometry, petalMaterials[index]!, matrices))
  instances('SakuraCloudPollen', pollenGeometry, pollen, cloudPollen)
  instances('SakuraNewTwigs', new CylinderGeometry(.007, .013, 1, 6), bark, twigs)
  root.userData.sourceFlowers = original.length; root.userData.addedFlowers = allTransforms.length + cloudPollen.length
  trees.add(root)
}

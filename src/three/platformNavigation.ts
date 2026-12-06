import { Box3, Mesh, Object3D, Vector3 } from 'three'

export interface GroundPoint { x: number; z: number }
type Triangle = [GroundPoint, GroundPoint, GroundPoint]

// Measured from station v07: Blender Z becomes glTF/Three.js Y.
export const PLATFORM_HEIGHT = 0.22255
const CELL = 0.14
const RADIUS = 0.29

function distanceToSegment(p: GroundPoint, a: GroundPoint, b: GroundPoint) {
  const dx = b.x - a.x, dz = b.z - a.z
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)))
  return Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz)
}

function cross(a: GroundPoint, b: GroundPoint, p: GroundPoint) {
  return (b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x)
}

function inside(p: GroundPoint, t: Triangle) {
  // Vertical walls project to a line, so they must use segment distance instead.
  if (Math.abs(cross(t[0], t[1], t[2])) < 1e-8) return false
  const values = [cross(t[0], t[1], p), cross(t[1], t[2], p), cross(t[2], t[0], p)]
  return values.every(v => v >= -1e-7) || values.every(v => v <= 1e-7)
}

function hull(points: GroundPoint[]) {
  const ordered = points.sort((a, b) => a.x - b.x || a.z - b.z)
  const half = (list: GroundPoint[]) => {
    const result: GroundPoint[] = []
    for (const point of list) {
      while (result.length >= 2 && cross(result[result.length - 2], result[result.length - 1], point) <= 0) result.pop()
      result.push(point)
    }
    return result
  }
  return [...half(ordered).slice(0, -1), ...half([...ordered].reverse()).slice(0, -1)]
}

class MinHeap {
  private values: { id: number; score: number }[] = []
  get length() { return this.values.length }
  push(value: { id: number; score: number }) {
    let i = this.values.length
    this.values.push(value)
    while (i > 0) {
      const parent = (i - 1) >> 1
      if (this.values[parent].score <= value.score) break
      this.values[i] = this.values[parent]; i = parent
    }
    this.values[i] = value
  }
  pop() {
    const first = this.values[0], last = this.values.pop()!
    if (this.values.length) {
      let i = 0
      while (i * 2 + 1 < this.values.length) {
        let child = i * 2 + 1
        if (child + 1 < this.values.length && this.values[child + 1].score < this.values[child].score) child++
        if (last.score <= this.values[child].score) break
        this.values[i] = this.values[child]; i = child
      }
      this.values[i] = last
    }
    return first.id
  }
}

/** Conservative grid over the actual platform, inflated for the character body. */
export class PlatformNavigation {
  readonly cell = CELL
  readonly radius = RADIUS
  readonly height = PLATFORM_HEIGHT
  readonly width: number
  readonly rows: number
  readonly minX: number
  readonly minZ: number
  readonly walkable: Uint8Array
  readonly floor: Object3D
  readonly obstacleNames = new Set<string>()

  constructor(station: Object3D) {
    const floor = station.getObjectByName('Base')
    if (!floor) throw new Error('Station Base is missing')
    this.floor = floor
    station.updateMatrixWorld(true)
    const bounds = new Box3().setFromObject(floor)
    this.minX = Math.floor(bounds.min.x / CELL) * CELL
    this.minZ = Math.floor(bounds.min.z / CELL) * CELL
    this.width = Math.ceil((bounds.max.x - this.minX) / CELL) + 1
    this.rows = Math.ceil((bounds.max.z - this.minZ) / CELL) + 1
    const ground = new Uint8Array(this.width * this.rows)
    const blocked = new Uint8Array(ground.length)
    const a = new Vector3(), b = new Vector3(), c = new Vector3()
    const building: GroundPoint[] = []

    station.traverse(object => {
      if (!(object instanceof Mesh)) return
      const position = object.geometry.attributes.position
      if (!position) return
      const index = object.geometry.index
      const isFloor = object === floor || this.isChildOf(object, floor)
      // Effects are decorative; only solid geometry at body height blocks movement.
      let owner: Object3D | null = object
      while (owner?.parent && owner.parent !== station) owner = owner.parent
      const name = owner?.name || object.name
      if (!isFloor && ['Base', 'Ground_Portal', 'Effect_Path', 'Foreground_Decor', 'Canopy_Glass'].includes(name)) return
      const count = index?.count ?? position.count
      for (let i = 0; i < count; i += 3) {
        a.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(object.matrixWorld)
        b.fromBufferAttribute(position, index ? index.getX(i + 1) : i + 1).applyMatrix4(object.matrixWorld)
        c.fromBufferAttribute(position, index ? index.getX(i + 2) : i + 2).applyMatrix4(object.matrixWorld)
        const lo = Math.min(a.y, b.y, c.y), hi = Math.max(a.y, b.y, c.y)
        const triangle: Triangle = [{ x: a.x, z: a.z }, { x: b.x, z: b.z }, { x: c.x, z: c.z }]
        if (isFloor) {
          // Include the slab under the tiles to bridge tiny decorative grout gaps;
          // the lower railway plinth is below this height band and stays excluded.
          if (lo >= 0.17 && hi <= 0.235 && hi - lo < 0.008) this.paint(triangle, ground, 0)
        } else if (hi > PLATFORM_HEIGHT + 0.035 && lo < PLATFORM_HEIGHT + 1.3) {
          this.paint(triangle, blocked, RADIUS)
          this.obstacleNames.add(name)
          if (name === 'Station_Building') building.push(...triangle)
        }
      }
    })
    // A building's interior is off limits even if a doorway is geometrically open.
    const outline = hull(building)
    for (let i = 1; i + 1 < outline.length; i++) this.paint([outline[0], outline[i], outline[i + 1]], blocked, RADIUS)

    this.walkable = new Uint8Array(ground.length)
    const margin = Math.ceil(RADIUS / CELL)
    for (let row = 0; row < this.rows; row++) for (let col = 0; col < this.width; col++) {
      const id = row * this.width + col
      if (!ground[id] || blocked[id]) continue
      let safe = true
      for (let dz = -margin; dz <= margin && safe; dz++) for (let dx = -margin; dx <= margin; dx++) {
        if (Math.hypot(dx, dz) * CELL > RADIUS + CELL * .35) continue
        const x = col + dx, z = row + dz
        if (x < 0 || z < 0 || x >= this.width || z >= this.rows || !ground[z * this.width + x]) { safe = false; break }
      }
      if (safe) this.walkable[id] = 1
    }
    if (!this.walkable.some(Boolean)) throw new Error('No traversable platform cells')
  }

  private isChildOf(object: Object3D, parent: Object3D): boolean {
    return object.parent === parent || !!(object.parent && this.isChildOf(object.parent, parent))
  }

  private paint(triangle: Triangle, destination: Uint8Array, padding: number) {
    const x0 = Math.max(0, Math.floor((Math.min(...triangle.map(p => p.x)) - padding - this.minX) / CELL))
    const x1 = Math.min(this.width - 1, Math.ceil((Math.max(...triangle.map(p => p.x)) + padding - this.minX) / CELL))
    const z0 = Math.max(0, Math.floor((Math.min(...triangle.map(p => p.z)) - padding - this.minZ) / CELL))
    const z1 = Math.min(this.rows - 1, Math.ceil((Math.max(...triangle.map(p => p.z)) + padding - this.minZ) / CELL))
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const id = z * this.width + x
      if (destination[id]) continue
      const point = this.point(id)
      if (inside(point, triangle) || (padding > 0 && triangle.some((a, i) => distanceToSegment(point, a, triangle[(i + 1) % 3]) <= padding))) destination[id] = 1
    }
  }

  point(id: number) {
    return new Vector3(this.minX + (id % this.width + .5) * CELL, PLATFORM_HEIGHT, this.minZ + (Math.floor(id / this.width) + .5) * CELL)
  }

  private id(point: GroundPoint) {
    const x = Math.floor((point.x - this.minX) / CELL), z = Math.floor((point.z - this.minZ) / CELL)
    return x < 0 || z < 0 || x >= this.width || z >= this.rows ? -1 : z * this.width + x
  }

  canStand(point: GroundPoint) { const id = this.id(point); return id >= 0 && this.walkable[id] === 1 }

  nearest(point: GroundPoint) {
    let best = -1, distance = Infinity
    this.walkable.forEach((value, id) => {
      if (!value) return
      const p = this.point(id), d = (p.x - point.x) ** 2 + (p.z - point.z) ** 2
      if (d < distance) { best = id; distance = d }
    })
    return this.point(best)
  }

  canTraverse(a: GroundPoint, b: GroundPoint) {
    const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / (CELL * .2)))
    let previous = this.id(a)
    if (previous < 0 || !this.walkable[previous]) return false
    for (let step = 1; step <= steps; step++) {
      const t = step / steps, current = this.id({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t })
      if (current < 0 || !this.walkable[current]) return false
      const dx = current % this.width - previous % this.width
      const dz = Math.floor(current / this.width) - Math.floor(previous / this.width)
      // Supercover check prevents shortcuts across the corners of blocked cells.
      if (dx && dz && (!this.walkable[previous + dx] || !this.walkable[previous + dz * this.width])) return false
      previous = current
    }
    return true
  }

  findPath(start: GroundPoint, target: GroundPoint): Vector3[] | null {
    if (!this.canStand(start) || !this.canStand(target)) return null
    const first = this.id(start), last = this.id(target)
    const end = new Vector3(target.x, PLATFORM_HEIGHT, target.z)
    if (this.canTraverse(start, target)) return [end]
    const cost = new Float64Array(this.walkable.length).fill(Infinity)
    const parent = new Int32Array(cost.length).fill(-1), closed = new Uint8Array(cost.length)
    const queue = new MinHeap()
    const heuristic = (id: number) => {
      const x = Math.abs(id % this.width - last % this.width), z = Math.abs(Math.floor(id / this.width) - Math.floor(last / this.width))
      return Math.max(x, z) + (Math.SQRT2 - 1) * Math.min(x, z)
    }
    cost[first] = 0; queue.push({ id: first, score: heuristic(first) })
    while (queue.length) {
      const current = queue.pop()
      if (closed[current]) continue
      if (current === last) {
        const raw: Vector3[] = [end]
        for (let id = last; id !== first; id = parent[id]) raw.push(this.point(id))
        raw.push(new Vector3(start.x, PLATFORM_HEIGHT, start.z)); raw.reverse()
        const smooth: Vector3[] = []
        for (let i = 0; i < raw.length - 1;) {
          let next = raw.length - 1
          while (next > i + 1 && !this.canTraverse(raw[i], raw[next])) next--
          smooth.push(raw[next]); i = next
        }
        return smooth
      }
      closed[current] = 1
      const col = current % this.width, row = Math.floor(current / this.width)
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if ((!dx && !dz) || col + dx < 0 || col + dx >= this.width || row + dz < 0 || row + dz >= this.rows) continue
        const next = current + dz * this.width + dx
        if (!this.walkable[next] || closed[next]) continue
        if (dx && dz && (!this.walkable[current + dx] || !this.walkable[current + dz * this.width])) continue
        const candidate = cost[current] + (dx && dz ? Math.SQRT2 : 1)
        if (candidate >= cost[next]) continue
        cost[next] = candidate; parent[next] = current; queue.push({ id: next, score: candidate + heuristic(next) })
      }
    }
    return null
  }
}

import { AnimationAction, AnimationMixer, Group, LoopOnce, MathUtils, Object3D, Quaternion, Vector3, type AnimationClip } from 'three'
import { PlatformNavigation } from './platformNavigation'

export type CharacterState = 'idle' | 'turning' | 'walking' | 'greeting'
const CHARACTER_BASE_SCALE = 0.65
export const CHARACTER_SCALE = CHARACTER_BASE_SCALE * 1.587
const CYCLE_DISTANCE = 2 / 3
const WALK_PLAYBACK_RATE = 1
// Website pacing is adjustable independently of the approved source animation.
// The update loop derives cadence from actual speed, preserving the stride.
const WALK_SPEED_MULTIPLIER = 1.2

export class CharacterController {
  readonly root = new Group()
  readonly mixer: AnimationMixer
  readonly actions: Record<string, AnimationAction> = {}
  readonly nominalSpeed: number
  readonly cycleDistance: number
  private readonly cycleSpeed: number
  private readonly walkStartPhase: number
  state: CharacterState = 'idle'
  path: Vector3[] = []
  speed = 0
  private greeting = false
  private greetingTurning = false
  private readonly greetingRotation = new Quaternion()
  private walkWeight = 0
  private waveWeight = 0
  private targetRotation = new Quaternion()
  private arrivalFacing: Vector3 | undefined
  private readonly direction = new Vector3()
  private readonly up = new Vector3(0, 1, 0)

  constructor(readonly model: Object3D, clips: AnimationClip[], readonly navigation: PlatformNavigation) {
    this.root.name = 'PlatformCharacter'
    model.scale.setScalar(CHARACTER_SCALE)
    this.root.add(model)
    this.root.position.copy(navigation.nearest({ x: .3, z: 1.6 }))
    this.mixer = new AnimationMixer(model)
    for (const name of ['Idle', 'Walk', 'Wave']) {
      const clip = clips.find(clip => clip.name === name)
      if (!clip) throw new Error(`Required animation missing: ${name}`)
      this.actions[name] = this.mixer.clipAction(clip).play()
    }
    this.actions.Walk.setEffectiveWeight(0)
    this.actions.Wave.setEffectiveWeight(0).stop()
    this.actions.Wave.setLoop(LoopOnce, 1)
    this.actions.Wave.clampWhenFinished = true
    let cycleDistance = CYCLE_DISTANCE
    let playbackRate = WALK_PLAYBACK_RATE, startPhase = .24
    // The exported stride is part of the animation, so changing walking speed
    // must scale the animation clock too. Keep old GLBs working without extras.
    model.traverse(object => {
      const distance: unknown = object.userData.walk_cycle_distance
      if (typeof distance === 'number' && Number.isFinite(distance) && distance > 0) cycleDistance = distance
      const rate: unknown = object.userData.walk_playback_rate
      if (typeof rate === 'number' && Number.isFinite(rate) && rate > 0) playbackRate = rate
      const phase: unknown = object.userData.walk_start_phase
      if (typeof phase === 'number' && Number.isFinite(phase)) startPhase = MathUtils.euclideanModulo(phase, 1)
    })
    this.cycleDistance = cycleDistance
    this.walkStartPhase = startPhase
    this.cycleSpeed = cycleDistance * CHARACTER_SCALE / this.actions.Walk.getClip().duration
    // Visual size changes stride length, but must not also increase travel
    // speed. Keep pacing at the approved base size; cadence uses cycleSpeed.
    this.nominalSpeed = cycleDistance * CHARACTER_BASE_SCALE / this.actions.Walk.getClip().duration * playbackRate * WALK_SPEED_MULTIPLIER
    this.actions.Walk.setEffectiveTimeScale(0)
    this.mixer.update(0)
    this.mixer.addEventListener('finished', this.onFinished)
  }

  moveTo(point: Vector3, facing?: Vector3) {
    const path = this.navigation.findPath(this.root.position, point)
    if (!path) return false
    if (!this.path.length && this.speed < .01 && this.walkWeight < .01) {
      // The passing pose keeps the support foot near the standing pose. Reset
      // only when leaving Idle; subsequent destination clicks preserve phase.
      this.actions.Walk.reset().play()
      this.actions.Walk.time = this.walkStartPhase * this.actions.Walk.getClip().duration
    }
    // Retarget from the current position without restarting the walk cycle.
    this.greeting = false
    this.greetingTurning = false
    this.arrivalFacing = facing?.clone()
    this.path = path
    return true
  }

  greet(facing?: Vector3) {
    this.arrivalFacing = undefined
    this.path = []; this.speed = 0
    this.direction.copy(facing ?? new Vector3(0, 0, 1).applyQuaternion(this.root.quaternion)); this.direction.y = 0
    if (this.direction.lengthSq() > 1e-8) this.greetingRotation.setFromAxisAngle(this.up, Math.atan2(this.direction.x, this.direction.z))
    else this.greetingRotation.copy(this.root.quaternion)
    // Repeated taps toward the same viewer should not reset a running wave.
    if ((this.greeting || this.greetingTurning) && this.root.quaternion.angleTo(this.greetingRotation) < .03) return
    this.greeting = false
    this.greetingTurning = this.root.quaternion.angleTo(this.greetingRotation) >= .03
    this.state = this.greetingTurning ? 'turning' : 'greeting'
    if (!this.greetingTurning) this.startWave()
  }

  private startWave() {
    this.greetingTurning = false; this.greeting = true
    this.actions.Wave.reset().setEffectiveTimeScale(1).play()
  }

  private onFinished = (event: { action: AnimationAction }) => {
    if (event.action === this.actions.Wave) this.greeting = false
  }

  remainingDistance() {
    let distance = 0, previous = this.root.position
    for (const point of this.path) { distance += previous.distanceTo(point); previous = point }
    return distance
  }

  update(dt: number) {
    if (this.greetingTurning) {
      // Turn the whole character on the ground before playing the gesture.
      // The clip only animates the model; this parent yaw survives its finish.
      this.root.quaternion.rotateTowards(this.greetingRotation, dt * 5.5)
      if (this.root.quaternion.angleTo(this.greetingRotation) < .03) {
        this.root.quaternion.copy(this.greetingRotation); this.startWave()
      }
    }
    while (this.path.length && this.root.position.distanceTo(this.path[0]) < .006) {
      this.root.position.copy(this.path.shift()!)
    }
    let desiredSpeed = 0
    if (this.path.length) {
      this.direction.subVectors(this.path[0], this.root.position); this.direction.y = 0
      if (this.direction.lengthSq() > 1e-8) {
        this.targetRotation.setFromAxisAngle(this.up, Math.atan2(this.direction.x, this.direction.z))
        this.root.quaternion.rotateTowards(this.targetRotation, dt * 5.5)
        const aligned = this.root.quaternion.angleTo(this.targetRotation) < .55
        desiredSpeed = aligned ? Math.min(this.nominalSpeed, Math.sqrt(2 * 1.2 * this.remainingDistance())) : 0
      }
    }
    this.speed = MathUtils.damp(this.speed, desiredSpeed, desiredSpeed ? 8 : 12, dt)
    let budget = this.speed * dt
    while (budget > 0 && this.path.length) {
      const target = this.path[0], distance = this.root.position.distanceTo(target)
      if (distance < .006) { this.root.position.copy(target); this.path.shift(); continue }
      const step = Math.min(distance, budget)
      const next = this.root.position.clone().lerp(target, step / distance)
      if (!this.navigation.canTraverse(this.root.position, next)) { this.path = []; this.speed = 0; break }
      this.root.position.copy(next); budget -= step
      if (step >= distance) this.path.shift()
    }
    if (!this.path.length) this.speed = 0
    if (!this.path.length && this.arrivalFacing && !this.greeting) {
      // Face the display only after reaching its safe standing point. New
      // ground clicks and greetings clear this intent so old targets cannot win.
      this.direction.subVectors(this.arrivalFacing, this.root.position); this.direction.y = 0
      if (this.direction.lengthSq() > 1e-8) {
        this.targetRotation.setFromAxisAngle(this.up, Math.atan2(this.direction.x, this.direction.z))
        this.root.quaternion.rotateTowards(this.targetRotation, dt * 5.5)
      }
      if (this.direction.lengthSq() <= 1e-8 || this.root.quaternion.angleTo(this.targetRotation) < .01) this.arrivalFacing = undefined
    }
    this.state = this.greeting ? 'greeting' : this.greetingTurning ? 'turning' : this.path.length ? (this.speed > .015 ? 'walking' : 'turning') : this.arrivalFacing ? 'turning' : 'idle'

    // Keep the approved stride at low speed instead of shrinking its amplitude
    // into short steps. Acceleration changes cadence while the pose blends in.
    this.walkWeight = MathUtils.damp(this.walkWeight, this.speed > .008 ? 1 : 0, 12, dt)
    this.waveWeight = MathUtils.damp(this.waveWeight, this.greeting ? 1 : 0, 12, dt)
    this.actions.Idle.setEffectiveWeight((1 - this.walkWeight) * (1 - this.waveWeight))
    this.actions.Walk.setEffectiveWeight(this.walkWeight * (1 - this.waveWeight))
    // Match the baked stance-foot displacement to actual world movement speed.
    this.actions.Walk.setEffectiveTimeScale(this.speed / this.cycleSpeed)
    this.actions.Wave.setEffectiveWeight(this.waveWeight)
    this.mixer.update(dt)
  }

  dispose() {
    this.mixer.removeEventListener('finished', this.onFinished)
    this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.model)
  }
}

import { clamp, CRUISE, frame, groundRadius, LAP, rampAt, ramps, section, TAU, wrap } from './track'

const GRAVITY = 12.3
const TOP_SPEED = 7.6
const FOLLOW = 1.0
const approach = (x: number, target: number, k: number, dt: number) => target + (x - target) * Math.exp(-k * dt)
export const rideKeys = new Set([
  'KeyA',
  'KeyD',
  'KeyS',
  'KeyW',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
])

/** Simulate in the moving radial and tangential axes. Rendering chooses the reference frame. */
export class Ride {
  t = 0
  laps = 0
  time = 0
  distance = 0
  auto = true
  speed = CRUISE
  x = 0
  lateral = 0
  radius = groundRadius(0, 0)
  radialVelocity = 0
  private takeoffRadius = 0
  inAir = false
  airborneTime = 0
  flip = 0
  flipping = false
  pitch = 0
  lean = 0
  yaw = 0
  crash = 0
  impact = 0
  landedFlips = 0
  crashes = 0
  private throttleHeld = false
  private held = new Set<string>()
  private accumulator = 0
  private bufferedJump = 0
  private showJump = false

  reset(auto = false) {
    Object.assign(this, new Ride())
    this.auto = auto
    this.speed = CRUISE
  }

  down(key: string) {
    if (!rideKeys.has(key) || this.held.has(key)) return
    this.auto = false
    this.held.add(key)
    if (this.crash > 0) return
    if (this.inAir) this.flipping = true
    else if (key === 'Space') this.bufferedJump = 0.11
  }

  // Independent of keys: touching a pedal in mid-air must never start a flip.
  setThrottle(pressed: boolean) {
    if (pressed) this.auto = false
    this.throttleHeld = pressed
  }

  up(key: string) {
    this.held.delete(key)
  }
  blur() {
    this.held.clear()
    this.throttleHeld = false
  }
  get braking() {
    return !!this.pressed('KeyS', 'ArrowDown')
  }
  private pressed(a: string, b: string) {
    return this.held.has(a) || this.held.has(b) ? 1 : 0
  }

  private launch(impulse: number, showJump: boolean) {
    this.inAir = true
    this.airborneTime = 0
    // Higher road speeds reduce effective gravity on this very small planet.
    // Compensate at takeoff to keep the same jump apex and clear the cave roof.
    const compensation = Math.sqrt(
      (GRAVITY * this.radius - this.speed ** 2) / (GRAVITY * this.radius - CRUISE ** 2)
    )
    this.radialVelocity = this.auto ? impulse : impulse * compensation
    this.takeoffRadius = this.radius
    this.showJump = showJump
    this.bufferedJump = 0
    this.flip = 0
  }

  private land() {
    this.impact = clamp(Math.abs(this.radialVelocity) / 5, 0.5, 1)
    if (this.flipping) {
      if (this.flip >= TAU * 0.88) this.landedFlips++
      else {
        this.crashes++
        this.crash = 1.08
        this.speed *= 0.18
      }
    }
    this.showJump = this.inAir = this.flipping = false
    this.flip = this.radialVelocity = this.airborneTime = 0
  }

  advance(dt: number) {
    const step = 1 / 120
    this.accumulator += dt
    while (this.accumulator + 1e-10 >= step) {
      this.step(step)
      this.accumulator -= step
    }
  }

  private step(dt: number) {
    this.time += dt
    this.crash = Math.max(0, this.crash - dt)
    this.impact = Math.max(0, this.impact - 3.7 * dt)
    const throttle = this.throttleHeld || this.pressed('KeyW', 'ArrowUp')
    const steer = this.pressed('KeyD', 'ArrowRight') - this.pressed('KeyA', 'ArrowLeft')
    const oldT = this.t
    const basis = frame(oldT, this.x)
    const next = frame(oldT + 0.012, this.x)
    const metres = next.position.distanceTo(basis.position) / 0.012
    if (this.auto) this.speed = metres
    else if (this.crash > 0) this.speed = Math.max(0, this.speed - 0.24 * dt)
    else if (this.braking) this.speed = Math.max(0, this.speed - 6.4 * dt)
    else {
      // Engine speed rises continuously towards a terminal velocity. Releasing
      // the throttle returns to a moving idle, even after a full keyboard stop.
      const target = throttle ? TOP_SPEED : CRUISE
      this.speed = approach(this.speed, target, throttle ? 0.52 : 2.7, dt)
      if (!throttle && Math.abs(this.speed - CRUISE) < 0.005) this.speed = CRUISE
    }

    // Keep the drive speed independent of the temporary change in orbital radius.
    const tangent = this.inAir && !this.auto ? (this.speed * this.takeoffRadius) / this.radius : this.speed
    const angularScale = this.inAir ? basis.position.length() / this.radius : 1
    this.t += dt * (this.auto ? 1 : (tangent * angularScale) / metres)
    if (this.t >= LAP - 1e-9) {
      this.t = Math.max(0, this.t - LAP)
      this.laps++
    }
    const t = this.t
    const tunnel = section(t, 8.8, 9.82, 21.8, 22.9)
    const limit = 1.79 - 0.78 * tunnel
    const laneSpeed = Math.min(1.78, this.speed * 0.65)
    const desired = this.auto
      ? Math.sin((t * Math.PI) / 3) * 0.12
      : steer && !this.crash
        ? steer * laneSpeed
        : -this.x * Math.min(FOLLOW, this.speed * 0.45)
    this.lateral = approach(this.lateral, desired, this.inAir ? 2 : 8, dt)
    const oldX = this.x
    this.x = clamp(oldX + this.lateral * dt, -limit, limit)
    // A box ramp has solid sides. Only ride onto it from its foot or above the deck.
    const box = rampAt(t, this.x)
    if (box && Math.abs(oldX) >= box.width / 2 && this.radius < groundRadius(t, this.x) - 0.035) {
      this.x = oldX
      this.lateral = 0
    }
    this.distance += Math.hypot(tangent * dt, this.x - oldX)

    const curve = next.forward.dot(basis.right) / 0.012
    const turning = this.auto ? 0 : clamp((this.x - oldX) / dt / (this.speed + 0.35), -0.49, 0.49)
    this.lean = approach(this.lean, clamp(-curve * 0.58 - turning * 0.68, -0.47, 0.47), 6, dt)
    this.yaw = approach(this.yaw, -turning, 9, dt)
    const floor = groundRadius(t, this.x)
    if (!this.inAir) {
      const lip = ramps.find((r) => oldT <= r.lip && t > r.lip && Math.abs(this.x) < r.width / 2)
      if (lip && this.speed > 0.4) {
        this.launch((lip.finale ? 5.9 : 3.22) + 0.23 * (this.auto ? this.speed - CRUISE : 0), lip.finale)
      } else if (this.bufferedJump > 0) {
        this.launch(4.55, false)
      } else if (this.radius - floor > 0.08) {
        // Leaving the side of a ramp is a short drop, not a teleport to the dirt.
        this.launch(0, false)
      }
    }
    if (this.inAir) {
      this.airborneTime += dt
      // Central gravity projected onto the radial axis, retaining tangential momentum.
      this.radialVelocity += (tangent ** 2 / this.radius - GRAVITY) * dt
      this.radius += this.radialVelocity * dt
      if (this.auto && this.showJump && this.airborneTime >= 0.115) this.flipping = true
      if (this.flipping) {
        const spin = this.showJump ? 7.55 : 10.85
        this.flip = Math.min(TAU, this.flip + spin * dt)
      }
      if (this.radius <= floor) {
        this.radius = floor
        this.land()
      }
    } else this.radius = floor
    this.bufferedJump = Math.max(0, this.bufferedJump - dt)
    const ramp = rampAt(t, this.x)
    const slope = (groundRadius(wrap(t + 0.035), this.x) - floor) / (0.035 * metres)
    const pitch = this.inAir
      ? clamp(0.067 * this.radialVelocity, -0.29, 0.33)
      : ramp && ramp.lip - t <= 0.035
        ? 0.34
        : Math.atan(clamp(slope, -0.35, 0.5))
    this.pitch = approach(this.pitch, pitch, this.inAir ? 7 : 17, dt)
    if (this.inAir && this.radialVelocity < 0) {
      const clearance = Math.max(0, this.radius - floor)
      this.pitch = Math.max(this.pitch, -1.65 * clearance)
    }
  }
}

import { MathUtils, PerspectiveCamera, Vector3 } from 'three'
import { clamp, frame, section, smooth, TAU, LAP } from './track'
import type { Ride } from './ride'

const v = (x = 0, y = 0, z = 0) => new Vector3(x, y, z)
const lerp = MathUtils.lerp

/** Orbit, push-in and tracking coordinates are all in the upright riding frame. */
export class Director {
  bottomInset = 0
  private az = 0
  private el = 0
  private dragging = false
  private x = 0
  private y = 0
  private near = 0
  private orbit = 0
  private tilt = 0
  private lane = 0

  constructor(
    private camera: PerspectiveCamera,
    canvas: HTMLCanvasElement
  ) {
    canvas.addEventListener('pointerdown', (e) => {
      if (this.near > 0.02) return
      canvas.setPointerCapture(e.pointerId)
      this.dragging = true
      this.x = e.clientX
      this.y = e.clientY
    })
    canvas.addEventListener('pointermove', (e) => {
      if (!this.dragging || this.near > 0.02) return
      this.az = clamp(this.az - (e.clientX - this.x) * 0.0032, -0.51, 0.42)
      this.el = clamp(this.el + (e.clientY - this.y) * 0.003, -0.19, 0.28)
      this.x = e.clientX
      this.y = e.clientY
    })
    canvas.addEventListener('lostpointercapture', () => (this.dragging = false))
  }

  update(ride: Ride, dt: number, debug: boolean, snap: boolean) {
    const { t, x } = ride
    const cam = this.camera
    const near = (this.near = debug ? 0 : section(t, 8.05, 10.67, 24.48, 27.46))
    const stunt = debug ? 0 : smooth(22.3, 23.45, t)
    if (near > 0.04) this.az = this.el = 0
    const damp = (a: number, b: number, k: number) => (snap ? b : MathUtils.damp(a, b, k, dt))
    this.orbit = damp(this.orbit, this.az, 9)
    this.tilt = damp(this.tilt, this.el, 9)
    this.lane = damp(this.lane, x, 6.6)
    const angle = 1.18 + this.orbit + 0.115 * Math.sin((t * TAU) / LAP)
    const elev = 0.674 + this.tilt + 0.042 * Math.sin((2 * t * TAU) / LAP)
    const wideDir = v(Math.sin(angle) * Math.cos(elev), Math.sin(elev), Math.cos(angle) * Math.cos(elev))
    const wideDistance = 52
    const focus = v()
    const pos = wideDir.clone().multiplyScalar(wideDistance)
    if (near > 0) {
      // Aim down the line, with a small amount of lag in response to lateral input.
      const at = frame(t, x)
      const ahead = frame(t + 0.64, this.lane * 0.64).position.applyQuaternion(at.quaternion.clone().invert())
      const base = at.position.length()
      const lift = clamp(ride.radius - base, 0, 3.5)
      const chase = v(0.16 + clamp(this.lane - x, -0.24, 0.24), base + 2.29 + lift * 0.44, 3.06)
      const chaseTarget = v(ahead.x * 0.46, base + 1.065 + 0.37 * lift, -0.41)
      chase.lerp(v(4.75, base + 2.05 + 0.52 * lift, 2.32), stunt)
      chaseTarget.lerp(v(0, base + 1.16 + 0.7 * lift, -0.18), stunt)
      // Pan around the rider first. A geometric zoom avoids a late, abrupt rush to the bike.
      const pivot = v(0, base + 1.02, 0)
      const far = pos.clone().sub(pivot)
      const close = chase.sub(pivot)
      const distance = Math.exp(lerp(Math.log(far.length()), Math.log(close.length()), near))
      const dir = far.normalize().lerp(close.normalize(), near).normalize()
      pos.copy(pivot).addScaledVector(dir, distance)
      focus.lerp(pivot, 1 - (1 - near) ** 2.7).lerp(chaseTarget, near * near)
    }
    const fov = lerp(36, 61 - 10 * stunt, near)
    cam.fov = MathUtils.radToDeg(
      2 * Math.atan(Math.tan(MathUtils.degToRad(fov) * 0.5) / Math.min(cam.aspect, 1))
    )
    cam.position.copy(pos)
    cam.up.set(0, 1, 0)
    cam.lookAt(focus)
    // Leave space for the centred throttle without changing the physical camera path.
    const tracking = near * (1 - stunt)
    const inset = this.bottomInset
    cam.zoom = 1 - inset * lerp(0.79, 0.54, tracking)
    const shift = inset * lerp(0.37, 0.5, tracking) * Math.min(1, cam.aspect)
    cam.setViewOffset(cam.aspect, 1, 0, shift, cam.aspect, 1)
    return { near, orbit: angle - 1.18, storm: section(t, 6.72, 9.88, 17.9, 20.22) }
  }
}

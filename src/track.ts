import { Matrix4, Quaternion, Vector3 } from 'three'

export const RADIUS = 10.5
export const LAP = 30
export const TAU = Math.PI * 2
export const RATE = TAU / LAP
export const CRUISE = RADIUS * RATE
export const POLE = (RADIUS * Math.PI) / 2
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
export const wrap = (t: number) => t - LAP * Math.floor(t / LAP)
export function smooth(a: number, b: number, x: number) {
  const f = clamp((x - a) / (b - a), 0, 1)
  return f * f * (3 - 2 * f)
}
export const section = (t: number, a: number, b: number, c: number, d: number) =>
  smooth(a, b, t) * (1 - smooth(c, d, t))

// The periodic spline bends the equator. Each control point is a lateral offset in metres.
const bends = [0, -1.24, -0.35, 1.62, 1.08, -0.52, -1.05, 0.59, 1.25, -0.85, -1.68, 0.35, 1.38, 0.68, 0.9]
function bend(t: number) {
  const n = bends.length
  const u = (n * wrap(t)) / LAP
  const i = Math.floor(u),
    v = u - i
  const a = bends[(i + n - 1) % n],
    b = bends[i % n],
    c = bends[(i + 1) % n],
    d = bends[(i + 2) % n]
  return b + 0.5 * v * (c - a + v * (2 * a - 5 * b + 4 * c - d + v * (3 * (b - c) + d - a)))
}

export function normalAt(t: number, x = 0) {
  const u = t * RATE
  const lat = (x + bend(t) * (1 - smooth(3, POLE, Math.abs(x)))) / RADIUS
  const c = Math.cos(lat)
  return new Vector3(Math.sin(lat), c * Math.cos(u), -c * Math.sin(u))
}

// Smooth dirt in the riding line, raised berms and ridges further out.
// The noise uses the unit sphere, so even the poles and the lap seam are continuous.
function elevation(t: number, x: number, n: Vector3) {
  const { x: a, y: b, z: c } = n
  const hill =
    0.22 * Math.sin(9 * a + 7 * b) * Math.cos(6 * c - 8 * b) +
    0.14 * Math.sin(17 * a + 12 * c) * Math.sin(13 * b - 5 * c) +
    0.071 * Math.sin(25 * c - 19 * a) * Math.cos(21 * b + 12 * a) +
    0.042 * Math.cos(48 * b + 33 * c) * Math.sin(39 * a - 20 * c) +
    0.013 * Math.sin(97 * c + 66 * b) * Math.cos(108 * a - 87 * b)
  const path = 0.11 * Math.sin(3 * RATE * t) - 0.056 * Math.sin(7 * RATE * t)
  const width = Math.abs(x)
  const berm =
    0.24 * Math.exp(-((width - 2.12) ** 2) * 1.9) * (1 + 0.55 * Math.sin(4 * t * RATE) * Math.sign(x))
  const bank = 0.046 * x * Math.sin(4 * t * RATE + 0.7) + 0.032 * x * x
  const ground = (path + bank) * (1 - smooth(1.56, 3.4, width)) + berm + smooth(1.22, 3, width) * (hill + 0.06)
  const clearing = (u: number, offset: number) =>
    smooth(1.75, 2.7, Math.hypot((wrap(t - u + 15) - 15) * CRUISE, x - offset))
  return ground * clearing(1.8, 6) * clearing(28, 5)
}

export function point(t: number, x = 0, lift = 0) {
  const up = normalAt(t, x)
  return up.multiplyScalar(RADIUS + elevation(t, x, up) + lift)
}

export function frame(t: number, x = 0) {
  const up = normalAt(t, x)
  const position = up.clone().multiplyScalar(RADIUS + elevation(t, x, up))
  const tangent = normalAt(t + 0.001, x).sub(normalAt(t - 0.001, x))
  const right = tangent.cross(up).normalize()
  const forward = up.clone().cross(right).normalize()
  const quaternion = new Quaternion().setFromRotationMatrix(
    new Matrix4().makeBasis(right, up, forward.clone().negate())
  )
  return { position, quaternion, up, right, forward }
}

export const ramps = [
  { lip: 2.48, span: 1.04, height: 0.52, width: 2.16, finale: false },
  { lip: 7.05, span: 0.98, height: 0.43, width: 2.05, finale: false },
  { lip: 22.95, span: 1.06, height: 0.69, width: 2.54, finale: true },
  { lip: 27.34, span: 0.84, height: 0.38, width: 1.94, finale: false },
]
export type Ramp = (typeof ramps)[number]
export const deck = (r: Ramp, f: number) => 0.018 + r.height * (0.48 * f + 0.52 * f * f)
export function rampAt(t: number, x: number) {
  return ramps.find((r) => t >= r.lip - r.span && t <= r.lip && Math.abs(x) < r.width / 2)
}
export function groundRadius(t: number, x: number) {
  const ramp = rampAt(wrap(t), x)
  const h = ramp ? deck(ramp, 1 + (wrap(t) - ramp.lip) / ramp.span) : 0
  return point(t, x).length() + 0.024 + h
}

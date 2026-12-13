import test from 'node:test'
import assert from 'node:assert/strict'
import { Ride } from '../src/ride.ts'
import { CRUISE, frame, groundRadius, LAP, TAU } from '../src/track.ts'

test('position, tangent and ground agree across the seam', () => {
  for (const x of [-1.3, 0, 1.35]) {
    const a = frame(0, x),
      b = frame(LAP, x)
    for (const key of ['position', 'up', 'forward', 'right']) assert.ok(a[key].distanceTo(b[key]) < 1e-9)
    assert.ok(Math.abs(groundRadius(0, x) - groundRadius(LAP, x)) < 1e-8)
  }
})
test('two automatic laps, no falls, one full backflip per lap', () => {
  const ride = new Ride()
  for (let lap = 1; lap <= 2; lap++) {
    ride.advance(14)
    assert.ok(Math.abs(ride.t - 14) < 0.001 && !ride.inAir)
    ride.advance(9.5)
    assert.ok(ride.inAir && ride.flip > 2 && ride.flip < TAU)
    ride.advance(6.5)
    assert.equal(ride.laps, lap)
    assert.equal(ride.crashes, 0)
    assert.equal(ride.landedFlips, lap)
  }
})
test('takeover and flip timing distinguish a landing from a fall', () => {
  for (const [delay, falls] of [
    [0.1, 0],
    [0.48, 1],
  ]) {
    const ride = new Ride()
    ride.down('Space')
    ride.up('Space')
    ride.advance(delay)
    assert.ok(!ride.auto && ride.inAir)
    ride.down('ArrowRight')
    ride.advance(0.5 + (0.48 - delay))
    assert.equal(ride.crashes, falls)
    assert.equal(ride.landedFlips, 1 - falls)
    assert.ok(ride.x > 0)
  }
})
test('braking, reset and steering at the cave walls', () => {
  const ride = new Ride()
  ride.advance(10.1)
  ride.down('KeyA')
  ride.down('KeyW')
  for (let i = 0; i < 180; i++) {
    ride.advance(1 / 60)
    assert.ok(Math.abs(ride.x) <= 1.011)
  }
  ride.up('KeyW')
  ride.down('KeyS')
  ride.advance(2)
  assert.equal(ride.speed, 0)
  ride.reset()
  assert.equal(ride.t, 0)
  assert.equal(ride.auto, false)
})
test('steering against the box cannot put a wheel inside its side', () => {
  for (const jump of [true, false]) {
    const r = new Ride()
    r.reset()
    r.down('KeyW')
    r.down('KeyD')
    // Approach from the outside of the first ramp and steer into its side.
    r.advance(1.02)
    r.up('KeyD')
    r.down('KeyA')
    r.advance(0.32)
    assert.ok(r.t > 1.8 && r.t < 2.4 && r.x >= 1.08)
    if (jump) r.down('Space')
    for (let i = 0; i < 90; i++) {
      const prev = r.radius
      r.advance(1 / 120)
      assert.ok(r.radius >= groundRadius(r.t, r.x) - 0.001)
      assert.ok(r.radius - prev < 0.06)
    }
  }
})
test('holding the throttle loops without an automatic takeover or a buried wheel', () => {
  const r = new Ride()
  r.reset()
  r.down('KeyW')
  for (let i = 0; i < 120 * 28; i++) {
    r.advance(1 / 120)
    assert.ok(r.radius >= groundRadius(r.t, r.x) - 0.001)
  }
  assert.ok(r.laps >= 2)
  assert.equal(r.auto, false)
  assert.equal(r.crashes, 0)
})
test('holding speedup accelerates through jumps, then coasts to a moving idle', () => {
  const r = new Ride()
  r.setThrottle(true)
  assert.equal(r.auto, false)
  for (let i = 0; i < 120 * 11; i++) {
    const prev = r.speed
    r.advance(1 / 120)
    assert.ok(r.speed > prev)
  }
  assert.ok(r.laps > 0 && r.speed > 3 * CRUISE)
  r.setThrottle(false)
  const fast = r.speed
  r.advance(0.25)
  assert.ok(r.speed < fast && r.speed > CRUISE)
  r.advance(3)
  assert.equal(r.speed, CRUISE)
  const lap = r.laps
  r.advance(36)
  assert.equal(r.speed, CRUISE)
  assert.ok(r.laps > lap)
})
test('keyboard and screen throttle can be released independently, with keyboard braking priority', () => {
  const r = new Ride()
  r.setThrottle(true)
  r.down('KeyW')
  r.setThrottle(false)
  r.advance(0.5)
  assert.ok(r.speed > CRUISE)
  r.setThrottle(true)
  r.up('KeyW')
  r.down('KeyS')
  r.advance(0.8)
  assert.equal(r.speed, 0)
  r.blur()
  assert.equal(r.braking, false)
  r.advance(3)
  assert.equal(r.speed, CRUISE)
})
test('a touch in the air never starts a trick, and reset resumes low-speed cruise', () => {
  const r = new Ride()
  r.down('Space')
  r.advance(0.07)
  assert.ok(r.inAir)
  r.setThrottle(true)
  r.advance(0.18)
  assert.ok(r.inAir && !r.flipping)
  r.advance(0.7)
  assert.equal(r.crashes, 0)
  r.reset()
  r.advance(0.4)
  assert.equal(r.speed, CRUISE)
  assert.ok(r.distance > 0)
})

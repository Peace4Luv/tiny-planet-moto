import * as T from 'three'
import type { Ride } from './ride'
import { frame, groundRadius, rampAt, RADIUS, wrap } from './track'

// Keep kicked gravel in planet space so it rolls away behind the bike, even on turns.
export function createDust(planet: T.Group) {
  const count = 54
  const chunks = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshStandardMaterial({ color: 0xc28454, roughness: 1 }),
    count
  )
  chunks.frustumCulled = false
  chunks.instanceMatrix.setUsage(T.DynamicDrawUsage)
  chunks.receiveShadow = true
  planet.add(chunks)
  const pieces = Array.from({ length: count }, () => ({
    p: new T.Vector3(),
    velocity: new T.Vector3(),
    age: 1,
    life: 0,
    size: 0,
  }))
  const pose = new T.Object3D()
  const reset = () => {
    for (const p of pieces) p.life = 0
    chunks.count = 0
  }
  let index = 0,
    carry = 0,
    last = 0
  return (ride: Ride, dt: number, snap: boolean) => {
    if (snap) {
      reset()
      carry = last = 0
    }
    const intensity = ride.impact > last ? ride.impact : 0
    last = ride.impact
    const t = wrap(ride.t - 0.3)
    if (!ride.inAir && ride.speed > 0.4 && !rampAt(t, ride.x)) {
      carry += dt * ride.speed * (6 + 16 * Math.abs(ride.lean)) + intensity * 19
      while (carry >= 1) {
        carry--
        const p = pieces[index++ % count]
        const phase = index * 2.39996
        const { up, forward, right } = frame(t, ride.x)
        p.p.copy(up).multiplyScalar(groundRadius(t, ride.x) + 0.023)
        p.velocity
          .copy(up)
          .multiplyScalar(0.62 + Math.sin(phase * 1.71) * 0.37 + intensity * 0.53)
          .addScaledVector(right, Math.sin(phase) * (0.68 + intensity) + ride.lean * 1.38)
          .addScaledVector(forward, -0.48 - 0.44 * Math.cos(phase))
        p.age = 0
        p.life = 0.19 + 0.11 * Math.cos(phase * 0.71) + intensity * 0.17
        p.size = (0.012 + 0.007 * Math.sin(phase * 3.6)) * (1 + intensity)
      }
    }
    let current = 0
    for (const p of pieces) {
      p.age += dt
      if (p.age >= p.life) continue
      p.velocity.addScaledVector(p.p, (-8 * dt) / RADIUS)
      p.p.addScaledVector(p.velocity, dt)
      pose.position.copy(p.p)
      pose.rotation.set(p.age * 21, current, p.age * 12)
      pose.scale.setScalar(p.size * (1 - (p.age / p.life) ** 2))
      pose.updateMatrix()
      chunks.setMatrixAt(current++, pose.matrix)
    }
    chunks.count = current
    chunks.instanceMatrix.needsUpdate = true
  }
}

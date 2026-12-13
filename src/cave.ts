import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { CRUISE, RATE, TAU, frame, point, smooth } from './track'

const mouth = 11
const exit = 19.55
const { sin, cos, abs, floor, PI } = Math

// Tileable slate grain. The same grit also catches the headlight as shallow relief.
function slate(rand: () => number) {
  const n = 256
  const table = Float32Array.from({ length: n * n }, rand)
  const at = (x: number, y: number) => table[(x & 255) + (y & 255) * n]
  function noise(u: number, v: number, w: number, h: number) {
    const x = u * w,
      y = v * h
    const i = floor(x),
      j = floor(y)
    const a = smooth(0, 1, x - i),
      b = smooth(0, 1, y - j)
    const sample = (s: number, t: number) => at((s + w) % w, (t + h) % h)
    return T.MathUtils.lerp(
      T.MathUtils.lerp(sample(i, j), sample(i + 1, j), a),
      T.MathUtils.lerp(sample(i, j + 1), sample(i + 1, j + 1), a),
      b
    )
  }
  const pixels = new Uint8ClampedArray(n * n * 4)
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const u = i / n,
        v = j / n
      const grit = table[j * n + i]
      const drift = noise(u, v, 6, 8) - 0.5
      const stratum = v + 0.049 * drift + 0.025 * sin(TAU * u) + 0.003 * grit
      const grain = noise(u, stratum, 38, 72)
      const quartz = abs(noise(u + 0.026 * drift, stratum, 4, 9) - 0.42)
      const seam = smooth(0.026, 0, quartz) * (0.85 - grain)
      const c =
        174 +
        49 * noise(u, stratum, 11, 19) +
        30 * grain +
        24 * (grit - 0.5) +
        36 * drift +
        62 * seam +
        (grit > 0.984 ? 34 : 0)
      pixels.set([c + 4 * drift, c, c - 8 * drift, 255], (j * n + i) * 4)
    }
  }
  const map = new T.DataTexture(new Uint8Array(pixels.buffer), n, n)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.colorSpace = T.SRGBColorSpace
  map.needsUpdate = true
  return map
}

// Use constant-longitude sections through the turns; extending the track's tangent
// frame far to the outside would fold the wall back on itself in a tight bend.
function sectionAt(t: number) {
  const position = point(t)
  const up = position.clone().normalize()
  const across = new T.Vector3(0, -sin(t * RATE), -cos(t * RATE)).cross(up).normalize()
  return (x: number, y: number) =>
    position
      .clone()
      .addScaledVector(up, y)
      .addScaledVector(across, x * (1 + 0.035 * y))
}

class RockMesh {
  private points: number[] = []
  private colors: number[] = []
  private uv: number[] = []
  private indices: number[] = []

  vertex(point: T.Vector3, tint: T.Color, light: number, u: number, v: number) {
    const id = this.points.length / 3
    this.points.push(point.x, point.y, point.z)
    this.colors.push(tint.r * light, tint.g * light, tint.b * light)
    this.uv.push(u, v)
    return id
  }

  quad(a: number, b: number, c: number, d: number) {
    this.indices.push(a, b, c, a, c, d)
  }

  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.points, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.setIndex(this.indices)
    g.computeVertexNormals()

    // Keep some sharp chisel marks but blend the adjacent planes along a bevel.
    const stone = g.toNonIndexed()
    const p = stone.getAttribute('position'),
      n = stone.getAttribute('normal')
    const a = new T.Vector3(),
      b = new T.Vector3(),
      c = new T.Vector3()
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i)
      b.fromBufferAttribute(p, i + 1).sub(a)
      c.fromBufferAttribute(p, i + 2).sub(a)
      const normal = b.cross(c).normalize()
      for (let j = i; j < i + 3; j++) {
        a.fromBufferAttribute(n, j).lerp(normal, 0.47).normalize()
        n.setXYZ(j, a.x, a.y, a.z)
      }
    }
    return stone
  }
}

function cliffs(rand: () => number) {
  const mesh = new RockMesh()
  const between = (a: number, b: number) => a + (b - a) * rand()
  const slateColors = [0x888782, 0x999393, 0x7a7979, 0x87868b, 0x828589, 0x979189, 0x9e978e, 0x817971].map(
    (c) => new T.Color(c)
  )
  const tint = () => slateColors[floor(rand() * slateColors.length)]

  // Continuous, double-walled arch behind the loose blocks. Join the inner and
  // outer skin at both portals, bury the feet and let the actual road be the floor.
  const side = [
    // inner x/y, exterior x/y, distance along the profile
    [0, 4.21, 0, 4.61, 0],
    [1.18, 4.17, 1.29, 4.54, 1.2],
    [2.04, 4.1, 2.31, 4.41, 2.1],
    [2.39, 3.79, 2.89, 4.12, 2.7],
    [2.55, 3.04, 3.28, 3.28, 3.5],
    [2.49, 2.12, 3.38, 2.17, 4.5],
    [2.58, 1.06, 3.57, 1.03, 5.6],
    [2.52, 0.22, 3.58, 0, 6.5],
    [2.56, -0.94, 3.61, -1.3, 7.7],
  ]
  const wall = new T.Color(0x736f6c),
    outside = new T.Color(0x827e78)
  const count = 49
  let previous: number[][] = []
  for (let row = 0; row <= count; row++) {
    const t = mouth + (row * (exit - mouth)) / count
    const p = sectionAt(t)
    const ring: number[][] = []
    for (let k = 1 - side.length; k < side.length; k++) {
      const [x, y, ox, oy, s] = side[abs(k)],
        dir = Math.sign(k)
      const wobble = 0.085 * sin(t * 3.76 + k * 0.31) + between(-0.075, 0.075)
      const stone = p(x * dir + wobble, y + between(-0.12, 0.12))
      const crust = p(ox * dir + wobble * 1.5, oy + between(-0.1, 0.1))
      const u = t * CRUISE * 0.56,
        v = dir * s * 0.55
      const inner = mesh.vertex(stone, wall, between(0.72, 0.97), u, v)
      const outer = mesh.vertex(crust, outside, between(0.72, 1.04), u + 0.21, v)
      const i = ring.length
      if (i) {
        const [l, r] = ring[i - 1]
        if (row) {
          const [a, b] = previous[i - 1],
            [c, d] = previous[i]
          mesh.quad(a, l, inner, c)
          mesh.quad(b, d, outer, r)
        }
        if (!row) mesh.quad(l, inner, outer, r)
        if (row === count) mesh.quad(l, r, outer, inner)
      }
      ring.push([inner, outer])
    }
    previous = ring
  }

  // Tilted ledges, each built from irregular, progressively inset stone rings.
  function block(t: number, x: number, lo: number, hi: number, rx: number, rz: number) {
    const color = tint()
    const steps = rx < 0.28 ? 6 : 8
    const skew = between(-0.13, 0.13)
    const pitch = between(-0.1, 0.1)
    const offset = rand() * 3,
      angle = rand() * TAU
    const corners = Array.from({ length: steps }, (_, i) => {
      const a = angle + (TAU * (i + between(-0.17, 0.17))) / steps
      const squash = (n: number) => Math.sign(n) * Math.pow(abs(n), 0.64)
      const z = squash(sin(a)) * rz * between(0.86, 1.1)
      return { dx: squash(cos(a)) * rx * between(0.86, 1), z, p: sectionAt(t + z / CRUISE) }
    })
    const layers = [
      [0, 0.66],
      [between(0.09, 0.32), 1],
      [between(0.62, 0.86), between(0.78, 1)],
      [1, between(0.46, 0.71)],
    ]
    let prev: number[] = []
    for (let l = 0; l < layers.length; l++) {
      const [f, scale] = layers[l]
      const ids: number[] = []
      for (let i = 0; i < steps; i++) {
        const { dx, z, p } = corners[i]
        const lx = dx * scale + skew * rx * (f - 0.5)
        const along = z * scale
        const y = lo + (hi - lo) * (f + between(-0.036, 0.036)) + pitch * lx
        const pos = (scale === 1 ? p : sectionAt(t + along / CRUISE))(x + lx, y)
        const shade = (0.57 + 0.53 * Math.sqrt(f)) * between(0.86, 1.06)
        ids.push(mesh.vertex(pos, color, shade, offset + (lx + along) * 0.49, y * 0.52 + 0.24 * (lx - along)))
      }
      for (let i = 0; l && i < steps; i++) {
        const next = (i + 1) % steps
        mesh.quad(prev[i], prev[next], ids[next], ids[i])
      }
      if (!l || l === layers.length - 1) {
        const top = l > 0
        const center = mesh.vertex(
          sectionAt(t)(x, top ? hi : lo),
          color,
          top ? 1.06 : 0.5,
          offset,
          (top ? hi : lo) * 0.52
        )
        if (!top) ids.reverse()
        for (let i = 0; i < steps; i += 2) {
          mesh.quad(center, ids[i], ids[(i + 1) % steps], ids[(i + 2) % steps])
        }
        if (!top) ids.reverse()
      }
      prev = ids
    }
  }

  for (const sign of [-1, 1]) {
    // Offset the tall slabs and the overhangs so the two walls never line up.
    for (let t = 10.04 + rand() * 0.25; t < 21.74; t += between(0.44, 0.83)) {
      const fade = smooth(9.65, 10.94, t) * smooth(22.08, 20.45, t)
      const h = between(2.68, 4.55) * fade
      const r = between(0.84, 1.34)
      block(t, sign * (2.27 + r + rand() * 0.35), -1.72, h, r, between(0.93, 1.86))
      block(
        t + 0.05,
        sign * between(4.4, 4.95),
        -1.97,
        h * between(0.22, 0.61),
        between(0.53, 1.03),
        between(0.65, 1.13)
      )
    }
    for (let t = 10.08; t < 21.78; t += between(0.31, 0.56)) {
      const h = between(0.62, 1.92)
      block(t, sign * 2.72, -0.83, h, between(0.44, 0.63), between(0.57, 1.22))
      if (t > 10.61 && t < 20.69) {
        block(
          t + rand() * 0.22,
          sign * 2.83,
          h * 0.63,
          between(2.4, 3.71),
          between(0.46, 0.77),
          between(0.52, 1.24)
        )
      }
    }
    for (let t = mouth; t < exit + 0.17; t += between(0.43, 0.85)) {
      block(t, sign * 2.85, between(2.49, 3.13), between(4.03, 4.81), between(0.55, 0.84), between(0.83, 1.5))
      block(t, sign * between(1.16, 1.73), 4.1, between(4.63, 5.24), between(1.32, 1.87), between(0.78, 1.6))
    }
    for (const t of [mouth, exit]) {
      block(t, sign * 2.88, -1.18, 4.19, 0.79, 1.04)
      block(t, sign * 1.47, 4.1, 4.94, 1.72, 0.57)
    }
    // Small fragments sit on the actual berm rather than floating at road height.
    for (let i = 0; i < 91; i++) {
      const t = between(9.84, 21.88),
        edge = between(1.95, 2.16)
      const r = between(0.065, 0.23)
      const x = sign * (edge + r * 1.06)
      const center = frame(t)
      const h = point(t, x).sub(center.position).dot(center.up)
      block(t, x, h - r * 0.86, h + r * between(0.45, 1.47), r, r * between(0.67, 1.68))
    }
  }
  const map = slate(rand)
  const rock = new T.Mesh(
    mesh.geometry(),
    new T.MeshStandardMaterial({
      map,
      bumpMap: map,
      bumpScale: 0.026,
      roughness: 0.88,
      vertexColors: true,
    })
  )
  rock.name = 'Slate arch and canyon'
  rock.castShadow = rock.receiveShadow = true
  return rock
}

function bats(planet: T.Group) {
  const flock = [12.92, 13.23, 13.5, 15.68, 16.11, 17.78, 18.16]
  const fur = new T.MeshStandardMaterial({ color: 0x251b26, roughness: 0.77, side: T.DoubleSide })
  const ear = new T.ConeGeometry(0.032, 0.095, 5)
  const body = mergeGeometries([
    new T.SphereGeometry(1, 10, 7).scale(0.063, 0.064, 0.137),
    ear.clone().rotateZ(0.34).translate(-0.038, 0.064, 0.071),
    ear.rotateZ(-0.34).translate(0.038, 0.064, 0.071),
  ])
  const shape = new T.Shape()
  shape.moveTo(0, 0)
  shape.quadraticCurveTo(0.17, 0.215, 0.44, 0.08)
  shape.quadraticCurveTo(0.307, 0.068, 0.276, -0.057)
  shape.quadraticCurveTo(0.192, 0.017, 0.14, -0.123)
  shape.quadraticCurveTo(0.082, -0.043, 0, -0.121)
  shape.closePath()
  const wing = new T.ShapeGeometry(shape, 6).rotateX(PI * 0.32)
  const parts = [body, wing.clone().scale(-1, 1, 1), wing].map((g) => {
    const m = new T.InstancedMesh(g, fur, flock.length)
    m.frustumCulled = false
    m.castShadow = true
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    planet.add(m)
    return m
  })
  const pose = new T.Object3D()
  const mat = new T.Matrix4()
  return (time: number, t: number) => {
    const active = t > 9.5 && t < 20.8
    for (const part of parts) part.visible = active
    if (!active) return
    flock.forEach((anchor, i) => {
      const phase = 1.96 * time + i * 3.46
      const s = anchor + cos(phase * 0.78) * 0.33
      const rise = smooth(1.74, 0.37, s - t)
      const { position, up, quaternion } = frame(s, 1.23 * sin(phase))
      pose.position.copy(position).addScaledVector(up, 1.43 + 1.41 * rise + 0.21 * sin(phase * 2.67))
      pose.quaternion.copy(quaternion)
      pose.rotateY(0.91 * cos(phase))
      pose.rotateZ(-0.34 * sin(phase))
      pose.scale.setScalar(0.72 + (i % 3) * 0.12)
      pose.updateMatrix()
      parts[0].setMatrixAt(i, pose.matrix)
      const flap = 0.97 * sin(time * (24 + i * 0.69) + i * 1.61)
      parts[1].setMatrixAt(i, mat.makeRotationZ(-flap).premultiply(pose.matrix))
      parts[2].setMatrixAt(i, mat.makeRotationZ(flap).premultiply(pose.matrix))
    })
    for (const part of parts) part.instanceMatrix.needsUpdate = true
  }
}

export function createCave(planet: T.Group) {
  let seed = 501
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  planet.add(cliffs(rand))
  return bats(planet)
}

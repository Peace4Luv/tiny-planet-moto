import {
  BoxGeometry,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Euler,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
} from 'three'
import { CRUISE, frame, LAP, RADIUS, TAU, wrap } from './track'

const v = (x = 0, y = 0, z = 0) => new Vector3(x, y, z)
const rot = (yaw = 0, pitch = 0, roll = 0) => new Quaternion().setFromEuler(new Euler(pitch, yaw, roll, 'YXZ'))
const uniform = (s: number) => v(s, s, s)
const { sin, cos, abs } = Math
const transform = (p: Vector3, q: Quaternion, s = 1) => new Matrix4().compose(p, q, uniform(s))

function surface(vertices: number[], indices: number[], colors: number[]) {
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  g.setAttribute('color', new Float32BufferAttribute(colors, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

// Blend sculpted facets into the rounded outline. Darker undersides give each
// layer of a crown its own depth even when it is facing away from the sun.
function clump(stone: boolean, detail: number) {
  const g = new IcosahedronGeometry(1, detail)
  const pos = g.getAttribute('position')
  const colors: number[] = []
  const radial = g.getAttribute('normal').clone()
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i)
    const noise = sin(4 * x + 3 * z) * cos(6 * y - z) + 0.45 * sin(11 * x - 6 * z)
    const r = 1 + noise * (stone ? 0.11 : 0.1)
    pos.setXYZ(i, x * r + 0.12 * y, stone ? Math.min(y * r, 0.76 + 0.11 * z) : y * r, z * r)
    const value = 0.78 + 0.35 * y + 0.11 * noise
    colors.push(value * (stone ? 1 : 0.92 + 0.28 * y), value, value * (stone ? 1 : 1 - 0.22 * y))
  }
  g.computeVertexNormals()
  const n = g.getAttribute('normal')
  for (let i = 0; i < n.count; i++) {
    const blended = v()
      .fromBufferAttribute(n, i)
      .lerp(v().fromBufferAttribute(radial, i), stone ? 0.39 : 0.64)
      .normalize()
    n.setXYZ(i, blended.x, blended.y, blended.z)
  }
  g.setAttribute('color', new Float32BufferAttribute(colors, 3))
  return g
}

// A creased, tapering leaf. Moving alternate edge vertices towards the spine
// cuts the silhouette into leaflets without an alpha texture.
function leaf(steps: number, width: number, lift: number, bend: number, splits: number) {
  const pos: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const span = width * (0.035 + sin(Math.PI * t) ** 0.62) * (i % 2 ? 1 : 1 - splits)
    for (let j = -1; j <= 1; j++) {
      const side = abs(j)
      const z = t + side * span * 0.54
      pos.push(j * span, lift * z - bend * z ** 2 - side * span * 0.47, z)
      const value = 0.54 + 0.62 * t + (1 - side) * 0.16
      colors.push(value * (0.8 + t * 0.38), value, value * (1.07 - t * 0.3))
    }
    if (i === 0) continue
    for (const a of [i * 3 - 3, i * 3 - 2]) {
      indices.push(a, a + 3, a + 1, a + 1, a + 3, a + 4)
    }
  }
  return surface(pos, indices, colors)
}

function palmTrunk() {
  const pos: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  const sides = 9
  for (let i = 0; i <= 32; i++) {
    const t = (Math.floor(i / 2) + (i % 2) * 0.8) / 16
    const r = (0.085 + 0.038 * (1 - t) + 0.056 * Math.exp(-15 * t)) * (i % 2 ? 0.88 : 1)
    const value = (0.73 + 0.27 * t) * (i % 2 ? 0.62 : 1)
    for (let j = 0; j < sides; j++) {
      const a = (TAU * j) / sides
      pos.push(0.43 * t * t + cos(a) * r, 2.55 * t - 0.14, sin(a) * r)
      colors.push(value, value, value)
      if (i === 0) continue
      const b = (i - 1) * sides
      const k = b + j,
        next = b + ((j + 1) % sides)
      indices.push(k, k + sides, next, next, k + sides, next + sides)
    }
  }
  return surface(pos, indices, colors)
}

function tentCover() {
  // Two sewn fabric panels, with golden flaps pinned open to reveal the interior.
  const pos: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  const tri = (a: Vector3, b: Vector3, c: Vector3, shade: number) => {
    for (const p of [a, b, c]) {
      indices.push(pos.length / 3)
      pos.push(...p.toArray())
      colors.push(shade, shade, shade)
    }
  }
  const peak = v(0, 0.87, 0.6),
    back = v(0, 0.87, -0.6)
  for (const side of [-1, 1]) {
    const a = v(0.61 * side, -0.08, 0.6),
      b = v(0.61 * side, -0.08, -0.6)
    tri(a, b, peak, 1)
    tri(b, back, peak, 1)
    tri(b, back, v(0, -0.08, -0.6), 0.62)
    tri(a, peak, v(0.33 * side, -0.08, 0.64), 0.78)
    tri(v(0.62 * side, -0.08, 0.56), v(0, 0.88, 0.56), v(0, -0.08, 0.56), 0.019)
  }
  return surface(pos, indices, colors)
}

export function createScenery(planet: Group, shade: (t: number, x: number, size: number) => void) {
  let seed = 62617
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const pick = (choices: number[]) => choices[Math.floor(rand() * choices.length)]
  const root = new Group()
  root.name = 'Grove, spring and campsite'
  planet.add(root)

  // Bake all transforms in planet space. Different colours and orientations
  // share a draw call as long as the underlying shape is the same.
  const batches = new Map<BufferGeometry, { matrix: Matrix4; tint: number }[]>()
  const branch = new CylinderGeometry(0.64, 1, 1, 7)
  const stick = new CylinderGeometry(1, 1, 1, 7)
  const box = new BoxGeometry()
  const boulder = clump(true, 1),
    pebble = clump(true, 0),
    trunk = palmTrunk()
  const crown = clump(false, 2),
    tuft = clump(false, 1)
  const palm = leaf(20, 0.178, 1.14, 1.25, 0.63)
  const fern = leaf(12, 0.168, 1.25, 1.04, 0.86)
  const grass = leaf(3, 0.105, 1.82, 0.79, 0)
  const cover = tentCover()
  function put(parent: Matrix4, geo: BufferGeometry, tint: number, p: Vector3, size: Vector3, q = rot()) {
    if (!batches.has(geo)) batches.set(geo, [])
    const matrix = new Matrix4().compose(p, q, size).premultiply(parent)
    batches.get(geo)!.push({ matrix, tint })
  }
  function rod(parent: Matrix4, a: Vector3, b: Vector3, r: number, tint: number, tapered = false) {
    const dir = b.clone().sub(a)
    put(
      parent,
      tapered ? branch : stick,
      tint,
      a.clone().lerp(b, 0.5),
      v(r, dir.length(), r),
      new Quaternion().setFromUnitVectors(v(0, 1, 0), dir.normalize())
    )
  }
  function ground(t: number, x: number, yaw = 0, size = 1) {
    const f = frame(t, x)
    return transform(f.position, f.quaternion.clone().multiply(rot(yaw)), size)
  }

  function fan(base: Matrix4, p: Vector3, s: number, blade: BufferGeometry, count: number, palette: number[]) {
    const angle = rand() * TAU
    for (let i = 0; i < count; i++) {
      const pitch = (i / count - 0.49) * (blade === grass ? 0.86 : 1.13)
      const scale = s * (0.79 + rand() * 0.37)
      put(base, blade, pick(palette), p, uniform(scale), rot(angle + 2.4 * i, pitch, 0.6 * rand() - 0.3))
    }
  }
  function palmTree(base: Matrix4) {
    put(base, trunk, 0xb78a59, v(), uniform(1))
    fan(base, v(0.43, 2.39, 0), 1.31, palm, 12, [0x228454, 0x589431, 0x328542, 0x8dab30])
    for (let i = 0; i < 4; i++) {
      put(base, pebble, 0x8e5a29, v(0.43 + cos(i * 1.57) * 0.14, 2.31, sin(i * 1.57) * 0.14), uniform(0.119))
    }
  }
  function broadleaf(base: Matrix4) {
    const bark = pick([0x68412d, 0x7d4c2b, 0x815e41])
    const tint = pick([0x237658, 0x347f3f, 0x18694f, 0x468545])
    const bend = v(0.09, 0.94, -0.05)
    rod(base, v(0, -0.18, 0), bend, 0.19, bark, true)
    rod(base, bend, v(-0.13, 2, 0), 0.13, bark, true)
    for (let i = 0; i < 5; i++) {
      const a = (i * TAU) / 5
      rod(base, v(0.34 * cos(a), -0.047, 0.34 * sin(a)), v(0.06, 0.29, 0), 0.092, bark, true)
      const r = 0.46 + rand() * 0.28
      const edge = v(r * cos(a), 1.55 + 0.46 * rand(), r * sin(a))
      rod(base, bend, edge, 0.093, bark, true)
      const size = 0.51 + 0.23 * rand()
      put(base, crown, i % 2 ? tint : 0x2d7942, edge, v(size, 0.78 * size, 0.91 * size), rot(-a))
      put(base, tuft, tint, edge.clone().add(v(0.32 * cos(a), 0.24, 0.32 * sin(a))), uniform(0.31), rot(a))
    }
    put(base, crown, tint, v(-0.09, 2.18, 0), v(0.78, 0.66, 0.8), rot(rand() * TAU))
    put(base, crown, pick([0x52993f, 0x468841, 0x6a9e3c]), v(0.27, 2.51, 0.07), v(0.54, 0.34, 0.41))
  }

  const pond = frame(1.8, 6),
    camp = frame(28, 5)
  const trees: Vector3[] = []
  const shrubs = [0x368045, 0x529237, 0x84ab44, 0x418848]
  const grasses = [0xa5a544, 0xc6ae51, 0xadc045, 0x89a33e]
  const stone = [0x897e73, 0x9c9689, 0x696967, 0x827871, 0xb9a790]

  function eligible(t: number, x: number, clearance: number) {
    t = wrap(t)
    if (abs(x) < 2.21 || abs(x) > 16 || (t > 9.7 && t < 22.3 && abs(x) < 4.9)) return false
    const p = frame(t, x).position
    if (p.distanceTo(pond.position) < 1.72 + clearance || p.distanceTo(camp.position) < 1.63 + clearance)
      return false
    return trees.every((o) => p.distanceTo(o) > 0.17 + clearance)
  }

  // Authored silhouettes leave an open foreground for the rider and the camera
  // push into the tunnel. Negative scales in the list select a palm.
  const groves = [
    [29.4, -3.8, -1.05],
    [28, -4.5, 0.81],
    [27.1, -3.7, 1.04],
    [25.95, -4.5, -0.8],
    [23.6, -3.6, 0.73],
    [22.8, -5.1, 1.14],
    [1.6, -4.3, 0.89],
    [2.4, -3.2, -0.71],
    [3.7, -4.7, 1.04],
    [5.7, -3.6, -1.1],
    [6.7, -4.7, -0.78],
    [7.6, -3.3, 0.74],
    [8.5, -5, 1.09],
    [9.4, -3.5, 0.62],
    [11, -7.8, 0.9],
    [14, -6.7, -0.74],
    [16, -7.5, 0.92],
    [17, -8.3, 0.72],
    [19.5, -7.4, -1],
    [20.8, -6.7, 0.77],
    [2.9, -10, 0.76],
    [2, -11.7, 1],
    [5.7, -10, -0.88],
    [8.2, -9, 0.89],
    [23.4, -10, 0.91],
    [26, -9.5, -1.09],
    [29.7, -9, 0.86],
    [19, -13, 0.74],
    [9, -14, -0.87],
    [3.36, 5.64, -0.98],
    [2.84, 7.69, -0.68],
    [0.48, 7.22, 0.67],
    [4.88, 6, 0.84],
    [5.86, 7.31, 1.05],
    [6.8, 5.86, 0.76],
    [7.7, 7.75, -0.93],
    [8.7, 11, -0.82],
    [26.5, 6, -0.91],
    [26.6, 8, 0.73],
    [28, 8, 0.88],
    [24.8, 11.2, 0.64],
    [18.6, 9.2, 1.02],
    [16.4, 9, -0.82],
    [14.8, 8.25, 0.92],
    [12.4, 7, 0.82],
    [12.5, 9, 0.64],
    [14, 13.5, -0.69],
    [2.3, 12.9, 0.72],
    [4.5, 12.8, -0.86],
  ]
  for (const [t, x, size] of groves) {
    if (!eligible(t, x, 1.26 * abs(size))) continue
    const base = ground(t, x, rand() * TAU, abs(size))
    trees.push(frame(t, x).position)
    shade(t, x, 1.62 * abs(size))
    if (size < 0) palmTree(base)
    else broadleaf(base)
  }

  function scatter(t: number, x: number, scale: number) {
    x = Math.sign(x) * Math.max(abs(x), 2.21 + 0.47 * scale)
    if (!eligible(t, x, 0.26 * scale)) return
    const yaw = rand() * TAU
    const base = ground(t, x, yaw, scale)
    // Anchor outlying pebbles in the hillside, even on a steep bank.
    function nearby(dx: number, dz: number) {
      const dt = ((sin(yaw) * dx - cos(yaw) * dz) * scale) / CRUISE
      const side = (cos(yaw) * dx + sin(yaw) * dz) * scale
      const offset = Math.sign(x) * Math.max(2.21 + 0.24 * scale, Math.min(16, abs(x + side)))
      return ground(t + dt, offset, yaw, scale)
    }
    const kind = rand()
    if (kind < 0.41) {
      shade(t, x, scale * 0.91)
      const height = 0.23 + rand() * 0.33
      put(base, boulder, pick(stone), v(), v(0.47, height, 0.39), rot(0, 0.23 * rand(), -0.18))
      put(nearby(0.33, 0.24), pebble, pick(stone), v(), v(0.23, height * 0.63, 0.19))
      put(nearby(-0.42, 0.13), pebble, pick(stone), v(), v(0.17, 0.12, 0.15))
    }
    if (kind > 0.37 && kind < 0.72) fan(base, v(0, -0.04, 0), 0.47, fern, 6, shrubs)
    fan(nearby(0.17, -0.27), v(0, -0.025, 0), 0.13 + 0.07 * rand(), grass, 6, kind > 0.43 ? grasses : shrubs)
  }
  for (const [t, x] of groves) {
    for (let j = 0; j < 3; j++) {
      scatter(t + rand() - 0.5, x + 2.2 * rand() - 1.1, 0.49 + 0.66 * rand())
    }
  }
  for (let j = 0; j < 120; j++) {
    const t = rand() * LAP,
      x = (2.3 + 13 * rand()) * (rand() > 0.5 ? 1 : -1)
    scatter(t, x, 0.5 + 0.95 * rand())
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 44; i++) {
      const t = ((i + rand()) * LAP) / 44
      scatter(t, side * (2.24 + 0.78 * rand()), 0.41 + 0.62 * rand())
    }
  }

  // The pond hugs the sphere. Concentric, uneven contour lines tint the water
  // by depth, then form a raised sandy lip which dips beneath the red dirt.
  const pool = transform(pond.position, pond.quaternion)
  const shore = (angle: number, scale: number, h: number) => {
    const r = scale * (1 + 0.063 * sin(3 * angle) + 0.052 * cos(4 * angle) - 0.028 * sin(7 * angle))
    const x = 1.17 * r * cos(angle),
      z = 1.36 * r * sin(angle)
    return v(x, h + Math.sqrt(RADIUS * RADIUS - x * x - z * z) - RADIUS, z)
  }
  const contours = [
    [0.52, 0.038, 0x108fa7],
    [0.79, 0.038, 0x21bbc5],
    [0.95, 0.038, 0x67dfcb],
    [1, 0.038, 0xa9efda],
    [1.01, 0.064, 0xf2d098],
    [1.09, 0.071, 0xecbb79],
    [1.23, -0.08, 0xb56f43],
  ]
  const waterPos = [0, 0.038, 0],
    waterColors = new Color(0x127d9e).toArray()
  const indices: number[] = []
  const segments = 52
  contours.forEach(([size, h, tint], i) => {
    for (let j = 0; j < segments; j++) {
      const a = (TAU * j) / segments
      const p = shore(a, size, h)
      waterPos.push(...p.toArray())
      waterColors.push(...new Color(tint).multiplyScalar(0.96 + 0.05 * sin(a * 5 + i)).toArray())
      const base = 1 + segments * i
      const k = base + j,
        next = base + ((j + 1) % segments)
      if (i === 0) indices.push(0, next, k)
      else indices.push(k - segments, next, k, k - segments, next - segments, next)
    }
  })
  const water = new Mesh(
    surface(waterPos, indices, waterColors),
    new MeshStandardMaterial({ vertexColors: true, roughness: 0.33, emissive: 0x032225 })
  )
  water.applyMatrix4(pool)
  water.receiveShadow = true
  root.add(water)
  for (let j = 0; j < 16; j++) {
    const a = (TAU * j) / 16
    if (abs(a - Math.PI) < 0.4 || rand() < 0.38) continue
    const p = shore(a, 1.06, 0.04)
    put(pool, boulder, pick(stone), p, v(0.17, 0.09 + rand() * 0.15, 0.21), rot(-a))
    if (j % 2 === 0) fan(pool, shore(a, 1.15, 0.025), 0.23, grass, 8, shrubs)
  }
  for (let i = 0; i < 11; i++) {
    put(
      pool,
      box,
      pick([0xe6b16f, 0xc8854d, 0xd79c5d]),
      v(-1.42 + 0.137 * i, 0.124, -0.08),
      v(0.127, 0.051, 0.53 + rand() * 0.06),
      rot(rand() * 0.038 - 0.019)
    )
  }
  for (const z of [-0.28, 0.12]) {
    put(pool, box, 0x67432b, v(-0.73, 0.075, z), v(1.53, 0.061, 0.065))
    for (const x of [-1.32, -0.73, -0.1]) {
      rod(pool, v(x, -0.12, z), v(x, 0.207, z), 0.049, 0x865835)
      rod(pool, v(x, 0.179, z), v(x, 0.194, z), 0.053, 0xf7d79e)
    }
  }
  for (let i = 0; i < 16; i++) {
    const p = shore(i * 2.4, 0.36 + 0.47 * rand(), 0.051)
    if (p.x < 0 && abs(p.z + 0.08) < 0.38) continue
    put(pool, box, 0xacf9ed, p, v(0.021, 0.008, 0.05 + 0.14 * rand()), rot(0.22, p.z * 0.093))
  }

  const site = transform(camp.position, camp.quaternion)
  function tent(yaw: number, size: number, canvas: number) {
    const p = v(-1.08 * sin(yaw), -0.055, -1.08 * cos(yaw))
    const mat = site.clone().multiply(transform(p, rot(yaw, -0.103), size))
    put(mat, cover, canvas, v(), uniform(1))
    rod(mat, v(0, 0.88, 0.71), v(0, 0.88, -0.71), 0.029, 0x764a2b)
    for (const d of [-1, 1]) {
      rod(mat, v(0.64 * d, -0.04, 0.62), v(-0.06 * d, 0.97, 0.62), 0.021, 0xe5d1a3)
      rod(mat, v(0.79 * d, -0.04, 0.72), v(0, 0.89, 0.68), 0.009, 0xfdf0bf)
      rod(mat, v(0.79 * d, -0.09, 0.72), v(0.79 * d, 0.06, 0.72), 0.026, 0x704223)
    }
  }
  tent(1.34, 1.05, 0xffab2a)
  tent(-0.12, 0.85, 0xff6733)
  tent(2.9, 0.81, 0xffd975)
  put(site, box, 0xfffcf4, v(0.59, 0.137, -0.69), uniform(0.35), rot(0.32))
  put(site, box, 0xe9edee, v(0.59, 0.31, -0.69), v(0.38, 0.045, 0.38), rot(0.32))
  for (let i = 0; i < 10; i++) {
    const a = (TAU * i) / 10
    put(site, boulder, pick(stone), v(0.36 * cos(a), 0.045, 0.36 * sin(a)), v(0.11, 0.102, 0.12), rot(-a))
    if (i % 2 === 0) rod(site, v(0.34 * cos(a), 0.06, 0.34 * sin(a)), v(0, 0.22, 0), 0.062, 0x653e28)
  }
  const fire = new Group()
  fire.applyMatrix4(site)
  root.add(fire)
  const cone = new ConeGeometry(0.18, 0.46, 7)
  const flame = new MeshBasicMaterial({ color: 0xff660b })
  const core = new MeshBasicMaterial({ color: 0xffe469 })
  for (let i = 0; i < 5; i++) {
    const ember = new Mesh(cone, i === 0 ? flame : core)
    ember.scale.setScalar(i === 0 ? 1 : 0.49)
    ember.position.set(i ? 0.112 * cos(i * 1.57) : 0, i ? 0.24 : 0.36, i ? 0.112 * sin(i * 1.57) : 0)
    ember.rotation.z = i ? -0.31 * cos(i * 1.57) : -0.15
    fire.add(ember)
  }

  const plain = new MeshStandardMaterial({ roughness: 0.93 })
  const shaded = new MeshStandardMaterial({ roughness: 0.94, vertexColors: true })
  const thin = new MeshStandardMaterial({ roughness: 0.88, vertexColors: true, side: DoubleSide })
  for (const [geo, items] of batches) {
    const isThin = geo === palm || geo === grass || geo === fern || geo === cover
    const mat = isThin ? thin : geo.hasAttribute('color') ? shaded : plain
    const mesh = new InstancedMesh(geo, mat, items.length)
    items.forEach(({ matrix, tint }, i) => {
      mesh.setMatrixAt(i, matrix)
      mesh.setColorAt(i, new Color(tint))
    })
    mesh.castShadow = geo !== grass && geo !== fern
    mesh.receiveShadow = true
    root.add(mesh)
  }

  return (time: number) => {
    fire.scale.y = 1 + 0.12 * sin(14 * time) + 0.07 * sin(23 * time)
    fire.children.forEach((p, i) => {
      p.rotation.x = 0.22 * sin(i * 3 + time * 9)
    })
  }
}

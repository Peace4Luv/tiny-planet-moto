import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { deck, frame, LAP, POLE, point, ramps, section, smooth, TAU } from './track'

function generator(seed: number) {
  return () => ((seed = (Math.imul(1664525, seed) + 1013904223) | 0) >>> 0) / 4294967296
}

// Build tileable mineral grains at several scales, with more grit on unrolled soil.
function earth(path: boolean) {
  const random = generator(path ? 90 : 33)
  const canvas = document.createElement('canvas')
  const w = (canvas.width = 512),
    h = (canvas.height = 1024)
  const ctx = canvas.getContext('2d')!
  const data = ctx.createImageData(w, h)
  const noise = new Float32Array(w * h)
  for (let size = 64; size >= 1; size /= 2) {
    const nx = w / size,
      ny = h / size
    const grid = Float32Array.from({ length: nx * ny }, () => random() - 0.5)
    for (let y = 0; y < h; y++) {
      const sy = Math.floor(y / size),
        v = smooth(0, 1, y / size - sy)
      for (let x = 0; x < w; x++) {
        const sx = Math.floor(x / size),
          u = smooth(0, 1, x / size - sx)
        const x1 = (sx + 1) % nx,
          y1 = (sy + 1) % ny
        const a = grid[sx + sy * nx] * (1 - u) + grid[x1 + sy * nx] * u
        const b = grid[sx + y1 * nx] * (1 - u) + grid[x1 + y1 * nx] * u
        noise[y * w + x] += (a * (1 - v) + b * v) * (size === 1 ? 50 : size < 8 ? 27 : 18)
      }
    }
  }
  for (let i = 0; i < w * h; i++) {
    const x = (i % w) / w
    const value = noise[i]
    const shade = path ? 1 - 0.27 * smooth(0.345, 0.52, Math.abs(x - 0.5) + value * 0.0007) : 1
    const channels = path ? [219, 159, 106] : [172, 79, 49]
    for (let j = 0; j < 3; j++) data.data[i * 4 + j] = (channels[j] + value) * shade
    data.data[4 * i + 3] = 255
  }
  ctx.putImageData(data, 0, 0)
  for (let i = 0; i < 13500; i++) {
    const x = random() * w,
      y = random() * h
    const r = 0.28 + random() ** 4 * (path ? 1.9 : 3)
    ctx.fillStyle = random() < 0.5 ? 'rgba(255,218,163,.43)' : 'rgba(80,29,19,.45)'
    ctx.beginPath()
    ctx.ellipse(x, y, r * 1.5, r * 0.7, random() * Math.PI, 0, TAU)
    ctx.fill()
  }
  // Staggered block treads and shoulder ruts wrap cleanly at each tile.
  const lines = path ? [0.045, 0.115, 0.195, 0.275, 0.38, 0.46, 0.59, 0.735, 0.775, 0.89, 0.96] : []
  for (const [i, center] of lines.entries()) {
    const phase = random() * TAU,
      wav = 5 + random() * 13
    const period = 8
    ctx.globalAlpha = 0.15 + random() * 0.16
    for (let y = 0; y < h - 0.01; y += period) {
      const x = center * w + wav * Math.sin((TAU * y) / h + phase) + 2 * Math.cos((3 * TAU * y) / h + phase)
      ctx.fillStyle = '#7b321a'
      ctx.fillRect(x - 5, y, 10, period + 0.2)
      ctx.fillStyle = '#ffe4a7'
      ctx.fillRect(x - 6, y, 1.5, period)
      if (i % 3 === 1 || random() < 0.24) continue
      ctx.fillStyle = '#561e0f'
      for (let j = -1; j <= 1; j++) {
        ctx.save()
        ctx.translate(x + 5 * j, y + 3 + j * 1.55)
        ctx.rotate(j * 0.4)
        ctx.fillRect(-1.6, -1.8, 3.6, 4.7)
        ctx.restore()
      }
    }
  }
  const tex = new T.CanvasTexture(canvas)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

const SOIL_ROWS = 344,
  SOIL_COLS = 176
function earthMesh(path: boolean) {
  const pos: number[] = [],
    uv: number[] = [],
    color: number[] = [],
    idx: number[] = []
  const rows = path ? 480 : SOIL_ROWS,
    cols = path ? 36 : SOIL_COLS
  const random = generator(192)
  for (let i = 0; i <= rows; i++) {
    const t = (i / rows) * LAP
    const tunnel = section(t, 9.95, 11.5, 19, 21.2)
    const wobble = Math.sin((t * TAU * 13) / LAP) * 0.048 + Math.cos((t * TAU * 5) / LAP) * 0.073
    for (let j = 0; j <= cols; j++) {
      const s = (j / cols) * 2 - 1
      const jitter = i === rows ? 0 : (random() - 0.5) * 0.074
      const x = path ? s * (1.58 + wobble + Math.abs(s) ** 5 * jitter) : s * POLE
      const p = point(t, x, path ? 0.021 : 0)
      pos.push(...p.toArray())
      const edge = Math.abs(x)
      const occlusion = 1 - 0.35 * Math.exp(-((edge - 1.6) ** 2) * 13)
      const variation =
        1 + Math.cos(p.x * 1.45 + p.y) * Math.sin(p.z * 1.8) * 0.1 + Math.sin(p.y * 2.4 + p.z * 1.2) * 0.055
      if (path) {
        color.push(1 - 0.5 * tunnel, 0.99 - 0.3 * tunnel, 0.95 - 0.01 * tunnel)
        uv.push(j / cols, (10 * i) / rows)
      } else {
        const s = variation * occlusion
        color.push(s * (1 - 0.52 * tunnel), s * (1 - 0.12 * tunnel), s * (1 + 0.42 * tunnel))
        // Polar projection keeps the soil grain uniform around both poles.
        const radius = POLE - edge,
          angle = (t * TAU) / LAP
        uv.push(radius * Math.cos(angle) * 0.25, radius * Math.sin(angle) * 0.125)
      }
      if (i < rows && j < cols) {
        const a = i * (cols + 1) + j,
          b = a + cols + 1
        idx.push(a, a + 1, b, b, a + 1, b + 1)
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new T.Float32BufferAttribute(color, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  const normals = g.getAttribute('normal')
  for (let j = 0; j <= cols; j++) {
    const k = rows * (cols + 1) + j
    const n = new T.Vector3()
      .fromBufferAttribute(normals, j)
      .add(new T.Vector3().fromBufferAttribute(normals, k))
      .normalize()
    normals.setXYZ(j, n.x, n.y, n.z)
    normals.setXYZ(k, n.x, n.y, n.z)
  }
  const map = earth(path)
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    map,
    bumpMap: map,
    bumpScale: path ? 0.006 : 0.014,
    roughness: 0.94,
  })
  const mesh = new T.Mesh(g, mat)
  mesh.name = path ? 'Rolled clay' : 'Red earth'
  mesh.receiveShadow = true
  return mesh
}

// A planked deck made of four-corner patches follows the same curved profile as the tyres.
function buildRamps(planet: T.Group) {
  const random = generator(177)
  const geometries: T.BufferGeometry[] = []
  const screws: T.Vector3[] = []
  const wood = document.createElement('canvas')
  wood.width = 512
  wood.height = 64
  const c = wood.getContext('2d')!
  c.fillStyle = '#efdfc9'
  c.fillRect(0, 0, 512, 64)
  for (let i = 0; i < 260; i++) {
    const y = random() * 64,
      x = random() * 512
    c.strokeStyle = random() < 0.5 ? '#8d604d44' : '#fff7e94d'
    c.beginPath()
    c.moveTo(x - 160, y)
    c.quadraticCurveTo(x - 80, y + random() * 8 - 4, x + 160, y)
    c.stroke()
  }
  const texture = new T.CanvasTexture(wood)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 8
  function panel(a: T.Vector3, b: T.Vector3, c: T.Vector3, d: T.Vector3, col: T.Color) {
    const g = new T.BufferGeometry().setFromPoints([a, b, c, d])
    g.setIndex([0, 1, 2, 2, 3, 0])
    g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2))
    g.setAttribute('color', new T.Float32BufferAttribute(Array(4).fill(col.toArray()).flat(), 3))
    g.computeVertexNormals()
    geometries.push(g)
  }
  for (const r of ramps) {
    const w = r.width / 2
    const p = (f: number, x: number, side = 0) =>
      point(r.lip + (f - 1) * r.span, x, 0.024 + (side === -1 ? -0.04 : deck(r, f) + side))
    const side = new T.Color(0x573126)
    const boards = 14
    for (let i = 0; i < boards; i++) {
      const a = i / boards,
        b = (i + 0.94) / boards
      const col = new T.Color(0xeeb370).multiplyScalar(0.78 + 0.23 * random())
      // Cross-cut each board so the planks share the camber of the rideable surface.
      for (let j = -2; j < 2; j++) {
        const l = w * j * 0.5,
          right = l + w * 0.5
        panel(p(a, l), p(a, right), p(b, right), p(b, l), col)
        panel(p(a, l, -0.053), p(a, right, -0.053), p(a, right), p(a, l), side)
        panel(
          p(a, l, -0.03),
          p(a, right, -0.03),
          p(b + 0.06 / boards, right, -0.03),
          p(b + 0.06 / boards, l, -0.03),
          side
        )
      }
      for (const x of [-w, w]) {
        panel(p(a, x, -1), p(a, x), p(b + 0.06 / boards, x), p(b + 0.06 / boards, x, -1), side)
        screws.push(p((a + b) * 0.5, x * 0.83, 0.012))
        const x1 = x * 0.9,
          x2 = x * 0.97
        panel(
          p(a, x1, 0.012),
          p(a, x2, 0.012),
          p(b, x2, 0.012),
          p(b, x1, 0.012),
          new T.Color(i % 4 < 2 ? 0xf6e4bc : 0xd44220)
        )
      }
    }
    for (let j = -2; j < 2; j++) {
      const l = w * j * 0.5,
        right = l + w * 0.5
      panel(p(1, l, -1), p(1, right, -1), p(1, right), p(1, l), side)
    }
  }
  const rampsMesh = new T.Mesh(
    mergeGeometries(geometries),
    new T.MeshStandardMaterial({
      map: texture,
      vertexColors: true,
      side: T.DoubleSide,
      roughness: 0.9,
    })
  )
  rampsMesh.castShadow = rampsMesh.receiveShadow = true
  const nails = new T.InstancedMesh(
    new T.IcosahedronGeometry(0.015, 1),
    new T.MeshStandardMaterial({ color: 0x493c33, metalness: 0.24, roughness: 0.52 }),
    screws.length
  )
  screws.forEach((p, i) => nails.setMatrixAt(i, new T.Matrix4().makeTranslation(p)))
  planet.add(rampsMesh, nails)
}

export function createTerrain(planet: T.Group) {
  const soil = earthMesh(false)
  planet.add(soil, earthMesh(true))
  buildRamps(planet)
  const rand = generator(223)
  const rock = new T.InstancedMesh(
    new T.DodecahedronGeometry(1, 0),
    new T.MeshStandardMaterial({ roughness: 1 }),
    1600
  )
  const obj = new T.Object3D()
  for (let i = 0; i < rock.count; i++) {
    const t = rand() * LAP,
      side = rand() > 0.5 ? 1 : -1,
      f = frame(t, side * (1.32 + 1.25 * rand() ** 2))
    const size = 0.011 + 0.043 * rand() ** 2
    obj.position.copy(f.position).addScaledVector(f.up, 0.017)
    obj.quaternion.copy(f.quaternion)
    obj.rotateY(rand() * TAU)
    obj.scale.set(size * 1.25, size * 0.54, size * 0.82)
    obj.updateMatrix()
    rock.setMatrixAt(i, obj.matrix)
    rock.setColorAt(i, new T.Color(t > 10 && t < 20 ? 0x938278 : 0xcb8b64).multiplyScalar(0.51 + 0.62 * rand()))
  }
  rock.receiveShadow = true
  planet.add(rock)

  // Bake soft contact shading into the ground below the fixed props in planet space.
  const colors = soil.geometry.getAttribute('color')
  const pos = soil.geometry.getAttribute('position')
  return (t: number, x: number, size: number) => {
    const center = point(t, x)
    const start = Math.max(0, Math.floor(((x - size * 1.2 + POLE) * SOIL_COLS) / (2 * POLE)))
    const end = Math.min(SOIL_COLS, Math.ceil(((x + size * 1.2 + POLE) * SOIL_COLS) / (2 * POLE)))
    for (let i = 0; i <= SOIL_ROWS; i++)
      for (let j = start; j <= end; j++) {
        const k = i * (SOIL_COLS + 1) + j
        const d = (pos.getX(k) - center.x) ** 2 + (pos.getY(k) - center.y) ** 2 + (pos.getZ(k) - center.z) ** 2
        if (d >= size * size) continue
        const a = 1 - 0.62 * (1 - d / (size * size)) ** 2
        colors.setXYZ(k, colors.getX(k) * a, colors.getY(k) * a, colors.getZ(k) * a)
      }
  }
}

import * as T from 'three'
import { Parts, loft, type Point } from './parts'

const orange = 0xff8c00,
  amber = 0xe75410,
  white = 0xfff7dd
const black = 0x161725,
  graphite = 0x30333e,
  gunmetal = 0x59616c
const gold = 0xffb834,
  steel = 0xbfc9ce,
  copper = 0xbd835a
const axle = 0.67,
  radius = 0.34,
  tau = Math.PI * 2
const sides = [-1, 1]

// Cross sections of the moulded plastics, given from the nose towards the tail.
// Each section specifies the bottom, crown and half-width at a station.
type Station = [z: number, bottom: number, top: number, width: number]
function shell(p: Parts, color: number, stations: Station[], offset = 0) {
  const vertices: number[] = [],
    indices: number[] = []
  const section = [
    [0.72, 0],
    [1, 0.27],
    [0.95, 0.72],
    [0.63, 0.97],
    [0, 1],
    [-0.63, 0.97],
    [-0.95, 0.72],
    [-1, 0.27],
    [-0.72, 0],
  ]
  const n = section.length
  stations.forEach(([z, lo, hi, w], row) => {
    const k = row * n
    section.forEach(([x, y], i) => {
      vertices.push(offset + w * x, lo + (hi - lo) * y, z)
      const a = k + i,
        b = k + ((i + 1) % n)
      if (row) indices.push(a - n, b - n, b, a - n, b, a)
      if (i > 0 && i < n - 1) {
        if (!row) indices.push(k, a + 1, a)
        if (row === stations.length - 1) indices.push(k, a, a + 1)
      }
    })
  })
  p.add(geometry(vertices, indices), color)
}

function geometry(vertices: number[], indices: number[]) {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((2 * vertices.length) / 3), 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

function pipe(p: Parts, path: Point[], r: number, color: number, steps = 20) {
  const arc = new T.CatmullRomCurve3(path.map((a) => new T.Vector3(...a)))
  p.add(new T.TubeGeometry(arc, steps, r, 8), color)
}

// A flat, mitred side panel with a little thickness for the edge highlights.
function panel(p: Parts, x: number, color: number, outline: [number, number][], thickness = 0.008) {
  const coords = outline.map(([z, y]) => new T.Vector2(z, y))
  const triangles = T.ShapeUtils.triangulateShape(coords, [])
  const vertices: number[] = [],
    indices: number[] = []
  const n = outline.length
  for (const dx of [-thickness / 2, thickness / 2]) {
    for (const [z, y] of outline) vertices.push(x + dx, y, z)
  }
  for (const [a, b, c] of triangles) indices.push(a, b, c, n + c, n + b, n + a)
  const ccw = T.ShapeUtils.area(coords) > 0
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    const [a, b] = ccw ? [i, j] : [j, i]
    indices.push(a, a + n, b + n, a, b + n, b)
  }
  p.add(geometry(vertices, indices), color)
}

// Solid decals retain crisp edges at an oblique angle and share the body draw call.
function raceNumber(p: Parts, s: number) {
  const x = s * 0.156
  const stroke = (u: number, v: number, w: number, h: number, angle = 0) => {
    const shape = new T.BoxGeometry(0.004, h, w).rotateX(s * angle)
    p.add(shape.translate(x, 0.741 + v, 0.451 - s * u), black)
  }
  for (const center of [-0.046, 0.046]) {
    for (const y of [-0.043, 0, 0.043]) stroke(center + y * 0.09, y, 0.067, 0.019)
    for (const x of [-0.028, 0.028]) stroke(center + x, 0, 0.019, 0.088, -0.09)
  }
}

function wheel(front: boolean, material: T.Material) {
  const p = new Parts()
  const width = front ? 0.05 : 0.063
  const r = radius - 0.013 - width
  p.ring(r, width, 0x1a1a21, 0, 12, 56)
  const rim = r - width + 0.003
  p.ring(rim, 0.021, graphite, 0, 8, 48)
  p.rod([-0.061, 0, 0], [0.061, 0, 0], 0.035, gunmetal)
  for (const s of sides) {
    p.ring(rim, 0.005, orange, s * 0.02, 5, 48)
    p.ring(rim + 0.021, 0.0035, 0x393740, s * width * 0.78, 4, 48)
    p.rod([s * 0.033, 0, 0], [s * 0.044, 0, 0], 0.048, steel)
  }
  for (let i = 0; i < 32; i++) {
    const a = (i * tau) / 32,
      b = a + (i % 4 < 2 ? 0.94 : -0.94)
    p.rod(
      [i % 2 ? 0.039 : -0.039, 0.043 * Math.sin(b), 0.043 * Math.cos(b)],
      [0, rim * Math.sin(a), rim * Math.cos(a)],
      0.0028,
      i % 2 ? steel : 0x7b8c98,
      0.0023,
      5
    )
    // Staggered shoulder knobs and square centre blocks.
    for (const s of [-1, 0, 1]) {
      const knob = new T.BoxGeometry(width * (s ? 0.59 : 0.83), 0.022, s ? 0.036 : 0.031)
      knob.rotateZ(-s * 0.68).rotateY((s || (i % 2 ? 1 : -1)) * 0.19)
      knob.translate(s * width * 0.69, s ? 0.313 : 0.329, 0).rotateX(a + (s ? 0.078 : 0))
      p.add(knob, i % 2 ? 0x24232d : 0x20212a)
    }
  }
  const offset = front ? -0.066 : 0.066,
    disc = front ? 0.128 : 0.107
  p.ring(disc, 0.011, steel, offset, 6, 36)
  p.ring(disc - 0.019, 0.009, gunmetal, offset, 6, 36)
  for (let i = 0; i < 8; i++) {
    const a = (i * tau) / 8
    p.add(
      new T.BoxGeometry(0.008, disc - 0.04, 0.022)
        .rotateX(0.21)
        .translate(offset, disc * 0.51, 0)
        .rotateX(a),
      gunmetal
    )
    const y = (disc - 0.021) * Math.cos(a),
      z = (disc - 0.021) * Math.sin(a)
    p.rod([offset - 0.008, y, z], [offset + 0.008, y, z], 0.005, gold, 0.005, 6)
  }
  if (!front) {
    p.ring(0.102, 0.008, 0xa3a7ad, -0.084)
    for (let i = 0; i < 6; i++) {
      p.add(new T.BoxGeometry(0.01, 0.087, 0.019).translate(-0.084, 0.06, 0).rotateX((i * tau) / 6), graphite)
    }
  }
  return p.build(material)
}

function chassis() {
  const p = new Parts()
  // Lower cradle, airbox and the finned single-cylinder motor.
  shell(p, graphite, [
    [-0.32, 0.42, 0.57, 0.063],
    [-0.2, 0.275, 0.63, 0.119],
    [0.07, 0.262, 0.624, 0.129],
    [0.245, 0.446, 0.673, 0.105],
  ])
  shell(p, gunmetal, [
    [-0.294, 0.339, 0.39, 0.125],
    [-0.198, 0.249, 0.294, 0.13],
    [0.107, 0.26, 0.296, 0.124],
  ])
  p.rod([0, 0.488, -0.08], [0, 0.673, -0.155], 0.102, gunmetal, 0.093)
  for (let i = 0; i < 6; i++) {
    const y = 0.502 + i * 0.026,
      z = -0.091 - i * 0.011
    p.rod([0, y, z], [0, y + 0.011, z - 0.005], 0.124, i === 5 ? steel : 0x82858d, 0.119, 12)
  }
  for (const s of sides) {
    p.rod([s * 0.094, 0.412, 0.003], [s * 0.142, 0.412, 0.003], 0.113, gunmetal, 0.103, 20)
    p.rod([s * 0.142, 0.412, 0.003], [s * 0.148, 0.412, 0.003], 0.077, graphite, 0.071, 16)
    p.rod([s * 0.148, 0.412, 0.003], [s * 0.152, 0.412, 0.003], 0.039, 0x434651)
    for (let i = 0; i < 6; i++) {
      const a = (i * tau) / 6
      const y = 0.412 + 0.088 * Math.sin(a),
        z = 0.003 + 0.088 * Math.cos(a)
      p.rod([s * 0.14, y, z], [s * 0.148, y, z], 0.008, steel, 0.007, 6)
    }
    pipe(
      p,
      [
        [s * 0.05, 0.821, -0.396],
        [s * 0.1, 0.459, -0.29],
        [s * 0.105, 0.302, -0.203],
        [s * 0.105, 0.299, 0.099],
        [s * 0.114, 0.523, 0.146],
        [s * 0.076, 0.797, -0.235],
      ],
      0.025,
      orange
    )
    p.rod([s * 0.111, 0.462, 0.15], [s * 0.103, 0.757, 0.481], 0.021, gunmetal)
    p.rod([s * 0.13, 0.329, 0.05], [s * 0.266, 0.329, 0.05], 0.015, steel)
    p.add(new T.BoxGeometry(0.105, 0.024, 0.087).translate(s * 0.211, 0.338, 0.05), graphite)
    for (let i = -1; i <= 1; i++) {
      p.add(new T.BoxGeometry(0.095, 0.009, 0.011).translate(s * 0.211, 0.349, 0.05 + i * 0.03), steel)
    }
  }
  // Exhaust header curls forwards then backwards into the raised muffler.
  pipe(
    p,
    [
      [0.063, 0.569, -0.21],
      [0.085, 0.497, -0.344],
      [0.143, 0.379, -0.263],
      [0.148, 0.326, -0.131],
      [0.142, 0.34, 0.121],
      [0.121, 0.535, 0.273],
      [0.174, 0.675, 0.397],
    ],
    0.029,
    copper,
    28
  )
  p.rod([0.174, 0.67, 0.389], [0.174, 0.715, 0.491], 0.033, gunmetal, 0.068)
  p.rod([0.174, 0.715, 0.491], [0.174, 0.84, 0.823], 0.066, steel, 0.065, 14)
  for (const f of [0.14, 0.83]) {
    const y = 0.715 + 0.125 * f,
      z = 0.491 + 0.332 * f
    p.rod([0.174, y, z], [0.174, y + 0.009, z + 0.024], 0.068, graphite, 0.068, 14)
  }
  p.rod([0.174, 0.84, 0.823], [0.174, 0.855, 0.861], 0.065, gunmetal, 0.044)
  p.rod([0.174, 0.855, 0.861], [0.174, 0.86, 0.875], 0.035, 0x10101b)
  // Rear shock with a visible wound spring.
  p.rod([0, 0.41, 0.305], [0, 0.736, 0.157], 0.022, steel)
  const coil: Point[] = []
  for (let i = 0; i <= 72; i++) {
    const f = i / 72,
      a = 7 * tau * f
    coil.push([0.048 * Math.cos(a), 0.455 + 0.246 * f, 0.287 - 0.106 * f + 0.048 * Math.sin(a)])
  }
  pipe(p, coil, 0.011, orange, 80)
  // Tank with screw cap and an upswept, ribbed seat.
  shell(p, orange, [
    [-0.407, 0.683, 0.841, 0.065],
    [-0.298, 0.615, 0.921, 0.137],
    [-0.161, 0.634, 0.898, 0.148],
    [-0.026, 0.656, 0.829, 0.121],
    [0.217, 0.699, 0.778, 0.094],
  ])
  p.add(
    loft(
      [
        [0.908, 0.062, 0.062, -0.275],
        [0.925, 0.054, 0.054, -0.275],
        [0.935, 0.042, 0.042, -0.275],
        [0.935, 0, 0, -0.275],
      ],
      16
    ),
    black
  )
  shell(p, black, [
    [-0.23, 0.855, 0.884, 0.094],
    [-0.095, 0.783, 0.866, 0.115],
    [0.097, 0.76, 0.845, 0.129],
    [0.29, 0.779, 0.871, 0.135],
    [0.493, 0.844, 0.905, 0.113],
    [0.578, 0.889, 0.912, 0.089],
  ])
  for (let i = 0; i < 6; i++) {
    const y = 0.867 + 0.007 * i,
      z = 0.263 + 0.042 * i
    p.rod([-0.093, y, z], [0.093, y, z], 0.006, graphite)
  }
  shell(p, orange, [
    [0.141, 0.674, 0.799, 0.109],
    [0.319, 0.685, 0.83, 0.133],
    [0.51, 0.789, 0.896, 0.13],
    [0.72, 0.865, 0.934, 0.119],
    [0.913, 0.929, 0.969, 0.077],
    [0.958, 0.947, 0.96, 0.059],
  ])
  shell(p, black, [
    [0.565, 0.779, 0.834, 0.068],
    [0.748, 0.832, 0.906, 0.111],
    [0.916, 0.886, 0.943, 0.081],
  ])
  for (const s of sides) {
    panel(
      p,
      s * 0.139,
      orange,
      [
        [-0.428, 0.794],
        [-0.298, 0.875],
        [-0.106, 0.801],
        [0.023, 0.747],
        [-0.131, 0.612],
        [-0.306, 0.519],
      ],
      0.021
    )
    panel(p, s * 0.152, white, [
      [-0.411, 0.797],
      [-0.309, 0.848],
      [-0.052, 0.744],
      [-0.163, 0.675],
    ])
    panel(
      p,
      s * 0.157,
      black,
      [
        [-0.359, 0.818],
        [-0.282, 0.8],
        [-0.097, 0.699],
        [-0.215, 0.729],
      ],
      0.005
    )
    panel(
      p,
      s * 0.153,
      amber,
      [
        [-0.32, 0.633],
        [-0.208, 0.651],
        [-0.264, 0.573],
      ],
      0.004
    )
    panel(
      p,
      s * 0.133,
      graphite,
      [
        [0.047, 0.783],
        [0.297, 0.799],
        [0.552, 0.879],
        [0.795, 0.898],
        [0.421, 0.666],
        [0.113, 0.529],
      ],
      0.02
    )
    panel(
      p,
      s * 0.146,
      white,
      [
        [0.186, 0.733],
        [0.546, 0.83],
        [0.696, 0.864],
        [0.495, 0.655],
        [0.308, 0.646],
      ],
      0.014
    )
    panel(
      p,
      s * 0.154,
      orange,
      [
        [0.214, 0.739],
        [0.505, 0.818],
        [0.551, 0.82],
        [0.314, 0.731],
      ],
      0.003
    )
    raceNumber(p, s)
  }
  return p
}

function handlebars(slider: Parts) {
  const p = new Parts()
  for (const s of sides) {
    slider.rod([s * 0.086, 0.34, -0.67], [s * 0.086, 0.995, -0.433], 0.022, steel)
    p.rod([s * 0.086, 0.568, -0.587], [s * 0.086, 0.985, -0.437], 0.033, gold, 0.032)
    p.rod([s * 0.086, 0.539, -0.599], [s * 0.086, 0.575, -0.585], 0.036, black)
    slider.rod([s * 0.086, 0.34, -0.67], [s * 0.086, 0.513, -0.608], 0.028, graphite, 0.033)
    p.rod([s * 0.086, 0.825, -0.495], [s * 0.086, 0.865, -0.48], 0.037, gunmetal)
    p.rod([s * 0.086, 0.94, -0.452], [s * 0.086, 0.974, -0.44], 0.037, gunmetal)
    panel(
      slider,
      s * 0.117,
      orange,
      [
        [-0.719, 0.337],
        [-0.637, 0.313],
        [-0.555, 0.576],
        [-0.606, 0.59],
      ],
      0.014
    )
    panel(
      slider,
      s * 0.126,
      white,
      [
        [-0.688, 0.4],
        [-0.629, 0.45],
        [-0.585, 0.557],
        [-0.637, 0.515],
      ],
      0.004
    )
    pipe(
      p,
      [
        [0, 1.008, -0.448],
        [s * 0.109, 1.009, -0.454],
        [s * 0.215, 1.094, -0.51],
        [s * 0.325, 1.1, -0.493],
        [s * 0.454, 1.1, -0.465],
      ],
      0.016,
      graphite
    )
    p.rod([s * 0.313, 1.1, -0.495], [s * 0.454, 1.1, -0.465], 0.022, black)
    p.rod([s * 0.301, 1.1, -0.495], [s * 0.321, 1.1, -0.491], 0.032, orange)
    p.rod([s * 0.296, 1.101, -0.527], [s * 0.428, 1.094, -0.539], 0.007, steel)
    pipe(
      p,
      [
        [s * 0.267, 1.092, -0.504],
        [s * 0.284, 1.1, -0.592],
        [s * 0.433, 1.104, -0.589],
        [s * 0.463, 1.1, -0.468],
      ],
      0.011,
      black
    )
    shell(
      p,
      orange,
      [
        [-0.621, 1.056, 1.136, 0.059],
        [-0.598, 1.048, 1.153, 0.102],
        [-0.573, 1.071, 1.135, 0.105],
      ],
      s * 0.373
    )
    p.rod([s * 0.31, 1.085, -0.62], [s * 0.43, 1.107, -0.62], 0.007, white)
  }
  p.rod([-0.12, 0.956, -0.45], [0.12, 0.956, -0.45], 0.03, gunmetal)
  p.rod([-0.116, 0.842, -0.49], [0.116, 0.842, -0.49], 0.026, gunmetal)
  p.rod([-0.095, 1.011, -0.45], [0.095, 1.011, -0.45], 0.04, black)
  p.rod([-0.058, 1.011, -0.45], [0.058, 1.011, -0.45], 0.042, orange)
  slider.rod([-0.12, radius, -axle], [0.12, radius, -axle], 0.021, steel)
  slider.oval([-0.071, 0.409, -0.571], [0.026, 0.066, 0.032], graphite, -0.54)
  pipe(
    p,
    [
      [-0.3, 1.106, -0.497],
      [-0.181, 1.053, -0.627],
      [-0.106, 0.836, -0.531],
      [-0.118, 0.646, -0.525],
      [-0.073, 0.409, -0.575],
    ],
    0.007,
    black
  )
  shell(p, orange, [
    [-1.047, 0.774, 0.791, 0.058],
    [-0.921, 0.771, 0.822, 0.099],
    [-0.724, 0.779, 0.832, 0.111],
    [-0.519, 0.728, 0.794, 0.097],
    [-0.388, 0.625, 0.671, 0.071],
  ])
  shell(p, black, [
    [-1.041, 0.786, 0.796, 0.019],
    [-0.9, 0.812, 0.831, 0.04],
    [-0.723, 0.827, 0.839, 0.03],
    [-0.571, 0.791, 0.811, 0.01],
  ])
  shell(p, orange, [
    [-0.679, 0.82, 0.963, 0.085],
    [-0.623, 0.791, 1.026, 0.15],
    [-0.533, 0.831, 1.05, 0.159],
    [-0.516, 0.921, 1.039, 0.127],
  ])
  shell(p, white, [
    [-0.686, 0.838, 0.953, 0.093],
    [-0.631, 0.826, 0.998, 0.128],
    [-0.607, 0.918, 1.018, 0.121],
  ])
  shell(p, black, [
    [-0.703, 0.856, 0.929, 0.091],
    [-0.654, 0.835, 0.959, 0.108],
  ])
  return p
}

export function createMotorcycle(root: T.Group) {
  const enamel = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.43, metalness: 0.22 })
  const rubber = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.64, metalness: 0.15 })
  const body = new T.Group()
  const steering = new T.Group()
  const fork = new T.Group()
  steering.position.set(0, 0.901, -0.467)
  fork.position.copy(steering.position).negate()
  const nose = new T.Object3D()
  nose.position.set(0, 0.894, -0.727)
  const front = wheel(true, rubber),
    rear = wheel(false, rubber)
  front.position.set(0, radius, -axle)
  rear.position.set(0, radius, axle)
  const tail = new T.Mesh(new T.BoxGeometry(0.138, 0.035, 0.016), new T.MeshBasicMaterial({ color: 0xff2514 }))
  tail.position.set(0, 0.912, 0.922)
  tail.rotation.x = -0.26
  tail.name = 'Brake lamp'
  const lens = document.createElement('canvas')
  lens.width = lens.height = 64
  const ctx = lens.getContext('2d')!
  const falloff = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  falloff.addColorStop(0, '#ff542b')
  falloff.addColorStop(0.25, '#ff2100aa')
  falloff.addColorStop(1, '#ff210000')
  ctx.fillStyle = falloff
  ctx.fillRect(0, 0, 64, 64)
  const halo = new T.Sprite(
    new T.SpriteMaterial({
      map: new T.CanvasTexture(lens),
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    })
  )
  halo.scale.set(0.43, 0.27, 1)
  halo.position.set(0, 0.909, 0.952)
  body.add(halo)
  const light = new T.Mesh(new T.BoxGeometry(0.142, 0.048, 0.016), new T.MeshBasicMaterial({ color: 0xfff3c5 }))
  light.position.set(0, 0.894, -0.707)
  const arm = new Parts()
  const hinge = new T.Vector3(0, 0.404, 0.125)
  for (const s of sides) {
    panel(
      arm,
      s * 0.093,
      gunmetal,
      [
        [0.094, 0.462],
        [0.666, 0.372],
        [0.702, 0.342],
        [0.675, 0.308],
        [0.111, 0.35],
      ],
      0.046
    )
    arm.rod([s * 0.078, radius, axle], [s * 0.126, radius, axle], 0.022, steel)
    arm.rod([s * 0.111, 0.404, 0.124], [s * 0.127, 0.404, 0.124], 0.035, steel)
  }
  arm.rod([-0.084, 0.478, 0.111], [-0.084, 0.442, 0.668], 0.006, black)
  arm.rod([-0.084, 0.334, 0.107], [-0.084, 0.238, 0.67], 0.006, black)
  arm.oval([0.071, 0.434, 0.67], [0.026, 0.045, 0.051], graphite)
  const swing = new T.Group(),
    link = arm.build(enamel)
  swing.position.copy(hinge)
  link.position.copy(hinge).negate()
  swing.add(link)
  const lowerFork = new Parts()
  const bars = handlebars(lowerFork).build(enamel)
  const slider = lowerFork.build(enamel)
  slider.add(front)
  fork.add(slider, bars, nose, light)
  steering.add(fork)
  body.add(steering, chassis().build(enamel), tail, swing)
  root.add(body, rear)

  const steeringAxis = new T.Vector3(0, 0.561, 0.203).normalize()
  const grips = sides.map((s) => new T.Vector3(s * 0.385, 1.1, -0.48))
  const pegs = sides.map((s) => new T.Vector3(s * 0.21, 0.35, 0.05))
  function update(distance: number, steer: number, impact: number, air: number, braking: boolean) {
    halo.visible = braking
    tail.material.color.set(braking ? 0xff6047 : 0xa92015)
    const sag = 0.012 * air - 0.046 * impact
    body.position.y = sag
    steering.quaternion.setFromAxisAngle(steeringAxis, -0.245 * steer)
    swing.rotation.x = Math.asin(sag / (axle - hinge.z))
    front.rotation.x = rear.rotation.x = -distance / radius
    // Keep both tyres planted as the frame settles into the suspension.
    slider.position.set(0, -sag, (-sag * 0.203) / 0.561)
    sides.forEach((s, i) => {
      grips[i]
        .set(s * 0.385, 1.1, -0.48)
        .sub(steering.position)
        .applyQuaternion(steering.quaternion)
        .add(steering.position)
        .add(body.position)
      pegs[i].y = 0.35 + sag
    })
  }
  return {
    lamp: nose,
    update,
    grip: (side: number) => grips[side > 0 ? 1 : 0],
    peg: (side: number) => pegs[side > 0 ? 1 : 0],
  }
}

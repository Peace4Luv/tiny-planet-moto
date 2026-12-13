import * as T from 'three'
import { Parts, loft, mesh, paint } from './parts'
import { createMotorcycle } from './motorcycle'

const down = new T.Vector3(0, -1, 0)
const carbon = 0x14161b,
  graphite = 0x30343b,
  tread = 0x0b0c10
const orange = 0xff8700,
  saffron = 0xffb223,
  white = 0xfff6df
type Pen = CanvasRenderingContext2D

function panel(ctx: Pen, color: string, ...xy: number[]) {
  ctx.fillStyle = color
  ctx.beginPath()
  for (let i = 0; i < xy.length; i += 2) ctx.lineTo(xy[i], xy[i + 1])
  ctx.closePath()
  ctx.fill()
}

function jacket() {
  const print = paint((ctx) => {
    const cloth = ctx.createLinearGradient(0, 0, 0, 768)
    cloth.addColorStop(0, '#30353c')
    cloth.addColorStop(0.48, '#171a20')
    cloth.addColorStop(1, '#0d0e11')
    ctx.fillStyle = cloth
    ctx.fillRect(0, 0, 1536, 768)
    // Perforated leather across the back, with mirrored racing panels around the ribs.
    ctx.fillStyle = '#ffffff14'
    for (let j = 0; j < 100; j++) for (let i = 0; i < 160; i++) ctx.fillRect(i * 10 + (j % 2) * 5, j * 8, 3, 3)
    for (const side of [-1, 1]) {
      ctx.save()
      ctx.translate(768, 0)
      ctx.scale(side, 1)
      panel(ctx, '#fb7800', 0, 0, 768, 0, 768, 164, 460, 274, 178, 102, 0, 85)
      panel(ctx, '#ffb113', 20, 0, 768, 0, 768, 52, 367, 122, 144, 54)
      panel(ctx, '#ff9d00', 211, 102, 431, 160, 461, 465, 359, 624, 126, 710, 250, 521, 306, 351)
      panel(ctx, '#f36500', 217, 112, 339, 198, 382, 354, 301, 493, 135, 709, 244, 522, 290, 353)
      panel(ctx, '#1d1f22', 196, 230, 321, 285, 360, 365, 235, 316)
      panel(ctx, '#ffedbd', 303, 384, 330, 395, 221, 604, 253, 515)
      panel(ctx, '#ff9800', 0, 611, 140, 610, 301, 513, 219, 673, 0, 689)
      panel(ctx, '#ffd176', 0, 678, 175, 641, 229, 624, 175, 660, 0, 693)
      ctx.restore()
    }
    for (let y = 696; y < 757; y += 17) {
      ctx.fillStyle = '#36383b'
      ctx.fillRect(0, y, 1536, 7)
    }
    ctx.textAlign = 'center'
    ctx.lineJoin = 'round'
    ctx.translate(768, 0)
    ctx.transform(1, 0, -0.09, 1, 31, 0)
    for (const [word, y, size, width] of [
      ['Peace4Luv', 222, 116, 484],
      ['88', 559, 407, 414],
    ] as const) {
      ctx.font = '1000 ' + size + 'px "Arial Black","Helvetica Neue",sans-serif'
      ctx.strokeStyle = '#0e0f11'
      ctx.lineWidth = word === '88' ? 38 : 16
      ctx.strokeText(word, 0, y, width)
      ctx.lineWidth = word === '88' ? 10 : 4
      ctx.strokeStyle = ctx.fillStyle = word === '88' ? '#fffbef' : '#ffc447'
      ctx.strokeText(word, 0, y, width)
      ctx.fillText(word, 0, y, width)
    }
  }, 0.65)
  return mesh(
    loft(
      [
        [-0.04, 0.11, 0.098],
        [-0.026, 0.187, 0.139],
        [0.02, 0.185, 0.144],
        [0.061, 0.193, 0.15],
        [0.09, 0.185, 0.144],
        [0.18, 0.183, 0.143],
        [0.28, 0.204, 0.16],
        [0.42, 0.233, 0.169],
        [0.5, 0.237, 0.15],
        [0.55, 0.195, 0.13],
        [0.58, 0.116, 0.097],
        [0.58, 0.01, 0.01],
      ],
      40
    ),
    print
  )
}

function makeHead(trim: T.Material) {
  const head = new T.Group()
  const print = paint((ctx) => {
    ctx.fillStyle = '#181a20'
    ctx.fillRect(0, 0, 1536, 768)
    for (const side of [-1, 1]) {
      ctx.save()
      ctx.translate(768, 0)
      ctx.scale(side, 1)
      panel(
        ctx,
        '#ff9200',
        0,
        0,
        148,
        0,
        149,
        123,
        244,
        257,
        533,
        60,
        768,
        35,
        768,
        212,
        226,
        409,
        56,
        138,
        0,
        116
      )
      panel(ctx, '#ffb700', 48, 0, 121, 0, 129, 109, 196, 230, 97, 139)
      panel(ctx, '#353941', 202, 11, 600, 0, 288, 120, 219, 202)
      panel(ctx, '#ffc128', 103, 249, 225, 416, 768, 247, 768, 311, 218, 455)
      panel(ctx, '#f47500', 0, 346, 139, 438, 241, 463, 530, 402, 768, 621, 768, 768, 0, 768)
      panel(ctx, '#ffa400', 0, 415, 194, 496, 506, 418, 398, 535, 187, 565, 0, 530)
      panel(ctx, '#16171b', 0, 590, 270, 588, 410, 524, 351, 631, 0, 701)
      panel(ctx, '#fff2d2', 82, 542, 266, 571, 437, 469, 318, 568, 224, 584)
      ctx.restore()
    }
    ctx.fillStyle = '#07090c'
    ctx.fillRect(0, 700, 1536, 68)
    for (const x of [684, 852]) {
      ctx.fillRect(x - 45, 491, 90, 18)
      ctx.fillRect(x - 38, 520, 76, 11)
    }
  }, 0.31)
  head.add(
    mesh(
      loft(
        [
          [-0.144, 0.139, 0.142, 0.022],
          [-0.122, 0.18, 0.193, 0.024],
          [-0.085, 0.203, 0.217, 0.02],
          [0.008, 0.223, 0.231, 0.009],
          [0.082, 0.222, 0.235, 0.004],
          [0.142, 0.205, 0.223],
          [0.194, 0.166, 0.181],
          [0.235, 0.1, 0.101],
          [0.248, 0.051, 0.052],
          [0.253, 0.002, 0.002],
        ],
        48
      ),
      print
    )
  )
  const shell = new Parts()
  // A projecting peak, wraparound goggles and a separate vented chin guard.
  shell.oval([0, 0.11, -0.211], [0.206, 0.023, 0.177], carbon, 0.14, 30)
  shell.oval([0, 0.128, -0.217], [0.206, 0.014, 0.168], orange, 0.14, 30)
  shell.oval([0, 0.009, -0.143], [0.222, 0.108, 0.161], tread, 0.03, 28)
  shell.oval([0, 0.014, -0.17], [0.215, 0.082, 0.145], saffron, 0.04, 30)
  shell.oval([0, 0.013, -0.179], [0.209, 0.071, 0.145], 0x16435b, 0.04, 30)
  shell.oval([0, 0.037, -0.211], [0.166, 0.019, 0.112], 0x508493, 0.08, 28)
  shell.oval([0, -0.114, -0.206], [0.168, 0.078, 0.135], carbon, 0.14, 24)
  shell.oval([0, -0.119, -0.227], [0.154, 0.066, 0.126], orange, 0.14, 24)
  shell.oval([0, -0.115, -0.327], [0.085, 0.043, 0.033], tread, 0, 18)
  for (const side of [-1, 1]) {
    shell.rod([side * 0.189, 0.042, -0.05], [side * 0.169, 0.125, -0.252], 0.024, graphite)
    shell.rod([side * 0.19, -0.06, -0.024], [side * 0.114, -0.131, -0.252], 0.046, orange, 0.049)
    shell.rod([side * 0.208, -0.03, -0.06], [side * 0.118, -0.088, -0.269], 0.017, carbon)
    shell.rod([side * 0.192, 0.006, -0.062], [side * 0.235, 0.006, -0.062], 0.05, carbon)
    shell.rod([side * 0.232, 0.006, -0.062], [side * 0.24, 0.006, -0.062], 0.025, 0xc3c7c9)
    shell.rod([side * 0.042, -0.136, -0.354], [side * 0.028, -0.091, -0.355], 0.006, graphite)
  }
  head.add(shell.build(trim))
  return head
}

function legs(side: number, cloth: T.Material, trim: T.Material) {
  const thigh = new Parts(),
    shin = new Parts(),
    foot = new Parts()
  thigh.add(
    loft([
      [-0.38, 0.064, 0.069],
      [-0.326, 0.084, 0.085],
      [-0.253, 0.087, 0.096],
      [-0.144, 0.106, 0.114],
      [-0.042, 0.11, 0.12],
      [0.024, 0.094, 0.102],
    ]),
    carbon
  )
  thigh.oval([0.077 * side, -0.168, 0.006], [0.039, 0.16, 0.088], orange, -0.13)
  thigh.oval([0.092 * side, -0.148, 0.031], [0.03, 0.115, 0.051], graphite, -0.19)
  thigh.rod([0.072 * side, -0.08, 0.077], [0.067 * side, -0.22, 0.069], 0.012, saffron)
  thigh.oval([0, -0.367, 0], [0.089, 0.085, 0.095], graphite)
  thigh.oval([side * 0.042, -0.369, -0.039], [0.064, 0.085, 0.074], orange)
  shin.rod([0, 0, 0], [0, -0.356, 0], 0.081, carbon, 0.059, 16)
  shin.rod([0, -0.083, 0], [0, -0.32, 0], 0.092, graphite, 0.068, 16)
  shin.rod([0, -0.092, 0], [0, -0.131, 0], 0.094, orange, 0.091, 16)
  shin.oval([side * 0.053, -0.205, -0.019], [0.043, 0.119, 0.061], carbon)
  for (const y of [-0.16, -0.216, -0.27]) {
    shin.rod([0, y, 0], [0, y - 0.022, 0], 0.088 + 0.1 * (y + 0.16), tread, 0.086 + 0.1 * (y + 0.16), 16)
    shin.add(new T.BoxGeometry(0.025, 0.026, 0.058).translate(0.079 * side, y - 0.01, 0.005), 0xb5b9ba)
  }
  shin.rod([0, -0.297, 0], [0, -0.33, 0], 0.076, orange, 0.071, 16)
  foot.add(
    loft([
      [0, 0.063, 0.128],
      [0.026, 0.073, 0.148],
      [0.05, 0.071, 0.144],
      [0.092, 0.069, 0.128, 0.009],
      [0.114, 0.066, 0.086, 0.048],
      [0.171, 0.063, 0.062, 0.058],
    ]),
    carbon
  )
  foot.oval([0, 0.048, -0.078], [0.071, 0.037, 0.071], graphite)
  foot.rod([side * 0.068, 0.047, 0.02], [side * 0.066, 0.069, -0.078], 0.013, orange)
  foot.add(new T.BoxGeometry(0.108, 0.029, 0.03).translate(0, 0.046, 0.124), saffron)
  return { upper: thigh.build(cloth), lower: shin.build(trim), shoe: foot.build(trim) }
}

function arms(s: number, cloth: T.Material, trim: T.Material) {
  const upper = new Parts(),
    lower = new Parts()
  upper.oval([0, -0.017, 0], [0.108, 0.102, 0.113], orange)
  upper.add(
    loft([
      [-0.301, 0.066, 0.067],
      [-0.236, 0.073, 0.074],
      [-0.19, 0.082, 0.083],
      [-0.086, 0.097, 0.1],
      [-0.036, 0.101, 0.102],
      [0.014, 0.091, 0.093],
    ]),
    orange
  )
  upper.oval([s * 0.049, -0.028, 0.006], [0.081, 0.098, 0.112], carbon, -0.08, 18)
  upper.oval([s * 0.069, -0.011, 0.012], [0.069, 0.074, 0.105], graphite, 0, 16)
  upper.rod([s * 0.043, -0.035, 0.11], [s * 0.098, -0.068, 0.074], 0.011, saffron)
  upper.rod([0, -0.146, 0], [0, -0.208, 0], 0.096, carbon, 0.083, 18)
  upper.rod([0, -0.155, 0], [0, -0.17, 0], 0.097, white, 0.094, 18)
  lower.oval([0, 0, 0], [0.078, 0.078, 0.079], carbon)
  lower.oval([s * 0.039, 0.003, 0.016], [0.056, 0.073, 0.079], graphite)
  lower.rod([0, 0.001, 0], [0, -0.212, 0], 0.078, carbon, 0.051, 16)
  lower.rod([0, -0.051, 0], [0, -0.151, 0], 0.077, orange, 0.064, 16)
  lower.rod([0, -0.158, 0], [0, -0.174, 0], 0.063, saffron, 0.061, 16)
  lower.rod([0, -0.184, 0], [0, -0.24, 0], 0.065, graphite, 0.055, 16)
  lower.oval([0, -0.257, 0], [0.068, 0.067, 0.066], carbon)
  lower.oval([s * 0.036, -0.26, 0], [0.036, 0.058, 0.06], orange)
  return { upper: upper.build(cloth), lower: lower.build(trim) }
}
function link(m: T.Mesh, start: T.Vector3, end: T.Vector3, length: number, v: T.Vector3) {
  m.position.copy(start)
  v.subVectors(end, start)
  m.scale.y = v.length() / length
  m.quaternion.setFromUnitVectors(down, v.normalize())
}

// Solve two bones in the plane defined by the endpoint and the elbow/knee
// direction. This keeps hands on the grips and boots on the foot pegs as they move.
function limb(
  start: T.Vector3,
  end: T.Vector3,
  guide: T.Vector3,
  a: number,
  b: number,
  parts: { upper: T.Mesh; lower: T.Mesh },
  v: T.Vector3
) {
  const distance = v.subVectors(end, start).length()
  v.normalize()
  const along = (distance * distance + a * a - b * b) / (2 * distance)
  const bend = Math.sqrt(Math.max(0.0001, a * a - along * along))
  const joint = guide.addScaledVector(v, -guide.dot(v)).setLength(bend).add(start).addScaledVector(v, along)
  link(parts.upper, start, joint, a, v)
  link(parts.lower, joint, end, b, v)
}

export function createRider() {
  const root = new T.Group()
  root.name = 'Peace4Luv 88 · Motocross'
  const moto = createMotorcycle(root)
  const trim = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.39, metalness: 0.09 })
  const cloth = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 })
  const torso = new T.Group()
  const head = makeHead(trim)
  const collar = new Parts()
  collar.rod([0, 0.49, 0], [0, 0.746, -0.029], 0.093, carbon, 0.094, 20)
  collar.rod([0, 0.554, 0], [0, 0.591, 0], 0.123, graphite, 0.115, 26)
  collar.rod([0, 0.585, 0], [0, 0.603, 0], 0.117, saffron, 0.107, 26)
  torso.add(jacket(), collar.build(trim))
  const pants = new Parts()
  pants.oval([0, -0.027, 0], [0.189, 0.134, 0.161], carbon, 0, 20)
  pants.rod([0, -0.048, 0], [0, -0.016, 0], 0.168, graphite, 0.17, 26)
  pants.add(new T.BoxGeometry(0.095, 0.031, 0.014).translate(0, -0.034, 0.168), orange)
  const hips = pants.build(cloth)
  root.add(torso, head, hips)
  const sides = [-1, 1].map((s) => {
    const leg = legs(s, cloth, trim),
      arm = arms(s, cloth, trim)
    root.add(leg.upper, leg.lower, leg.shoe, arm.upper, arm.lower)
    return { s, leg, arm }
  })
  const start = new T.Vector3(),
    end = new T.Vector3(),
    guide = new T.Vector3(),
    v = new T.Vector3()
  function update(distance: number, time: number, steer: number, air: number, impact: number, braking = false) {
    moto.update(distance, steer, impact, air, braking)
    // Weight shifts over the pegs, with bent elbows absorbing the landing.
    const compress = impact * 0.058
    const breathe = 0.008 * Math.sin(time * 3.2)
    hips.position.set(0.025 * steer, 0.984 + 0.064 * air - compress + breathe, 0.111 + 0.065 * air)
    torso.position.copy(hips.position)
    torso.rotation.set(-0.505 - 0.145 * impact - 0.092 * air + breathe, -0.094 * steer, -0.058 * steer)
    head.position.set(0, 0.799, -0.042).applyQuaternion(torso.quaternion).add(torso.position)
    head.rotation.set(-0.07 + breathe - 0.1 * impact, -0.26 * steer, 0.059 * steer)
    for (const { s, leg, arm } of sides) {
      const foot = leg.shoe
      foot.position.copy(moto.peg(s))
      foot.rotation.x = -0.052 - 0.075 * air
      start.set(s * 0.132, -0.031, 0).add(hips.position)
      end.set(0, 0.126, 0.055).applyQuaternion(foot.quaternion).add(foot.position)
      limb(start, end, guide.set(s * 0.35, 0, -1), 0.37, 0.357, leg, v)
      start
        .set(s * 0.209, 0.485, 0)
        .applyQuaternion(torso.quaternion)
        .add(torso.position)
      end.copy(moto.grip(s))
      limb(start, end, guide.set(s * 0.95, -0.28, 0.61), 0.295, 0.265, arm, v)
    }
  }
  update(0, 0, 0, 0, 0)
  return { root, lamp: moto.lamp, update }
}

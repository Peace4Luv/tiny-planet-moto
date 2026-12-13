import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const TAU = Math.PI * 2
const up = new T.Vector3(0, 1, 0)
export type Point = [number, number, number]
type Section = [height: number, width: number, depth: number, back?: number]

// Elliptical sections running upwards. The seam is at the front, away from
// the chase camera, and the centre column of the artwork faces straight back.
export function loft(rows: Section[], sides = 16) {
  const p: number[] = [],
    uv: number[] = [],
    index: number[] = []
  const low = rows[0][0],
    h = rows[rows.length - 1][0] - low
  rows.forEach(([y, w, d, z = 0], row) => {
    for (let i = 0; i <= sides; i++) {
      const a = TAU * (i / sides - 0.5)
      p.push(w * Math.sin(a), y, d * Math.cos(a) + z)
      uv.push(i / sides, (y - low) / h)
      const k = row * (sides + 1) + i
      if (row && i < sides) index.push(k - sides - 1, k - sides, k, k, k - sides, k + 1)
    }
  })
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  const n = g.getAttribute('normal')
  for (let i = 0; i < n.count; i += sides + 1) {
    const normal = new T.Vector3()
      .fromBufferAttribute(n, i)
      .add(new T.Vector3().fromBufferAttribute(n, i + sides))
      .normalize()
    n.setXYZ(i, normal.x, normal.y, normal.z)
    n.setXYZ(i + sides, normal.x, normal.y, normal.z)
  }
  return g
}

export function mesh(g: T.BufferGeometry, material: T.Material) {
  const m = new T.Mesh(g, material)
  m.castShadow = m.receiveShadow = true
  return m
}

// Each rigid moving unit (wheel, boot, forearm...) is one draw call.
export class Parts {
  private pieces: T.BufferGeometry[] = []

  add(g: T.BufferGeometry, color: number) {
    const c = new T.Color(color)
    const colors = new Float32Array(g.getAttribute('position').count * 3)
    for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i)
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    this.pieces.push(g)
  }

  oval(center: Point, radii: Point, color: number, pitch = 0, segments = 12) {
    this.add(
      new T.SphereGeometry(1, segments, 9)
        .scale(...radii)
        .rotateX(pitch)
        .translate(...center),
      color
    )
  }

  rod(a: Point, b: Point, radius: number, color: number, end = radius, sides = 10) {
    const start = new T.Vector3(...a)
    const v = new T.Vector3(...b).sub(start)
    const g = new T.CylinderGeometry(end, radius, v.length(), sides)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up, v.normalize()))
    this.add(g.translate(...start.lerp(new T.Vector3(...b), 0.5).toArray()), color)
  }

  ring(radius: number, width: number, color: number, x = 0, sides = 8, segments = 40) {
    this.add(new T.TorusGeometry(radius, width, sides, segments).rotateY(Math.PI / 2).translate(x, 0, 0), color)
  }

  build(material: T.Material) {
    const g = mergeGeometries(this.pieces)
    this.pieces.length = 0
    return mesh(g, material)
  }
}

export function paint(draw: (ctx: CanvasRenderingContext2D) => void, roughness: number) {
  const canvas = document.createElement('canvas')
  canvas.width = 1536
  canvas.height = 768
  const ctx = canvas.getContext('2d')!
  draw(ctx)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return new T.MeshStandardMaterial({ map, roughness })
}

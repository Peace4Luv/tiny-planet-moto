import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { clamp, smooth, TAU } from './track'

// Sculpt a cloud bank from overlapping lobes, then shade its relief once on the CPU.
function clouds() {
  let seed = 736
  const rand = () => ((seed = (Math.imul(1664525, seed) + 1013904223) | 0) >>> 0) / 4294967296
  const canvas = document.createElement('canvas')
  canvas.width = 3072
  canvas.height = 1536
  const target = canvas.getContext('2d')!
  const stamp = document.createElement('canvas')
  const w = (stamp.width = 512),
    h = (stamp.height = 220)
  const ctx = stamp.getContext('2d')!
  const noise = Float32Array.from({ length: 256 * 256 }, () => rand() - 0.5)
  function n(x: number, y: number) {
    const ix = Math.floor(x),
      iy = Math.floor(y)
    const fx = smooth(0, 1, x - ix),
      fy = smooth(0, 1, y - iy)
    const a = ix & 255,
      b = (ix + 1) & 255,
      c = (iy & 255) << 8,
      d = ((iy + 1) & 255) << 8
    return (
      ((1 - fx) * noise[c + a] + fx * noise[c + b]) * (1 - fy) +
      ((1 - fx) * noise[d + a] + fx * noise[d + b]) * fy
    )
  }
  const stamps: HTMLCanvasElement[] = []
  for (let k = 0; k < 5; k++) {
    const pixels = ctx.createImageData(w, h)
    const z = new Float32Array(w * h)
    for (let j = 0; j < 29; j++) {
      const px = 78 + rand() * 356,
        factor = Math.sin(((px - 34) / 444) * Math.PI)
      const rad = j === 0 ? 67 : (7 + rand() * 45) * factor
      const py = 154 - rand() * 67 * factor
      const rx = rad * (1.1 + rand() * 0.65)
      for (let y = Math.max(0, Math.floor(py - rad)); y < Math.min(h, py + rad); y++) {
        for (let x = Math.max(0, Math.floor(px - rx)); x < Math.min(w, px + rx); x++) {
          const l = 1 - ((x - px) / rx) ** 2 - ((y - py) / rad) ** 2
          if (l > 0) {
            const a = z[x + w * y],
              b = Math.sqrt(l) * rad
            z[x + w * y] = Math.max(a, b) + Math.max(0, 8 - Math.abs(a - b)) ** 2 / 32
          }
        }
      }
    }
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const u = x + 242 * k,
          v = y
        const f = n(u / 18, v / 18) * 11 + 5 * n(u / 7, v / 7) + 2.6 * n(u / 3, v / 3) + 1.1 * n(u, v)
        const xx = clamp(Math.floor(x + 20 * n(u / 39, v / 39) + f), 0, w - 1)
        const yy = clamp(Math.floor(y + 14 * n(u / 44 + 9, v / 33) + f), 0, h - 1)
        const key = xx + w * yy
        const a = z[key]
        const deck = 168 - y + f * 0.7
        const fade =
          smooth(0, 18, a) * smooth(-23, 18, deck) * smooth(0, 62, Math.min(x, w - x)) * smooth(0, 39, y)
        if (fade <= 0) continue
        const diff = a - (z[key - w * 18 - 11] || 0)
        const sun = clamp(0.36 + diff * 0.026 + deck * 0.004 + f * 0.021, 0, 1)
        const offset = (x + y * w) * 4
        pixels.data[offset] = 175 + 80 * sun
        pixels.data[offset + 1] = 204 + 50 * sun
        pixels.data[offset + 2] = 230 + 23 * sun
        pixels.data[offset + 3] = 255 * fade
      }
    ctx.putImageData(pixels, 0, 0)
    const copy = document.createElement('canvas')
    copy.width = w
    copy.height = h
    copy.getContext('2d')!.drawImage(stamp, 0, 0)
    stamps.push(copy)
  }
  function put(x: number, y: number, s: number, alpha: number) {
    target.globalAlpha = alpha
    const sprite = stamps[Math.floor(rand() * stamps.length)]
    for (const offset of [-3072, 0, 3072])
      target.drawImage(sprite, x + offset - (w * s) / 2, y - (h * s) / 2, w * s, h * s)
  }
  for (let i = 0; i < 44; i++)
    put(rand() * 3072, 590 + rand() * 870, 0.23 + rand() * 0.53, 0.18 + rand() * 0.42)
  for (let i = 0; i < 18; i++) put(i * 173, 1130 + rand() * 295, 1 + rand() * 0.9, 0.75)
  put(525, 540, 1.66, 0.92)
  put(970, 766, 0.82, 0.96)
  put(2060, 472, 1.03, 0.91)
  put(2390, 800, 1.79, 0.96)
  put(132, 862, 1.03, 0.87)
  put(2797, 328, 0.77, 0.71)
  const tex = new T.CanvasTexture(canvas)
  tex.wrapS = T.RepeatWrapping
  // Sample the painted sky as display-referred colour in a dedicated background pass.
  return tex
}

function makePlane() {
  const root = new T.Group(),
    blades = new T.Group()
  const geo: T.BufferGeometry[] = []
  function part(g: T.BufferGeometry, col: number, x: number, y: number, z: number, rz = 0) {
    g.rotateZ(rz)
    g.translate(x, y, z)
    const m = g.index ? g.toNonIndexed() : g
    const colors = []
    const c = new T.Color(col)
    for (let i = 0; i < m.getAttribute('position').count; i++) colors.push(c.r, c.g, c.b)
    m.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    geo.push(m)
  }
  function capsule(x: number, y: number, z: number, sx: number, sy: number, sz: number, color: number, rz = 0) {
    part(new T.SphereGeometry(1, 16, 10).scale(sx, sy, sz), color, x, y, z, rz)
  }
  const red = 0xed3628,
    ivory = 0xffefd0,
    black = 0x27313a
  capsule(0, 0, 0, 1.36, 0.258, 0.27, red)
  capsule(0.12, 0.208, 0, 0.41, 0.246, 0.22, 0x275871)
  capsule(-1.03, 0.192, 0, 0.21, 0.37, 0.05, red, 0.38)
  capsule(-1.01, 0.036, 0, 0.27, 0.049, 0.53, ivory)
  for (const y of [-0.12, 0.51]) {
    capsule(0.18, y, 0, 0.346, 0.06, 1.76, red)
    for (const side of [-1, 1]) {
      capsule(0.18, y, 1.29 * side, 0.24, 0.05, 0.102, ivory)
      part(new T.CylinderGeometry(0.021, 0.021, 0.64), black, 0.192, 0.21, side * 1.11)
    }
  }
  part(new T.CylinderGeometry(0.26, 0.26, 0.19, 16), ivory, 0.96, 0, 0, Math.PI / 2)
  capsule(1.097, 0, 0, 0.155, 0.233, 0.24, black)
  for (const side of [-1, 1]) {
    part(new T.CylinderGeometry(0.026, 0.026, 0.44), black, 0.44, -0.31, side * 0.2, 0.27)
    part(new T.CylinderGeometry(0.132, 0.132, 0.086, 16).rotateX(Math.PI / 2), black, 0.51, -0.53, side * 0.207)
  }
  root.add(
    new T.Mesh(mergeGeometries(geo), new T.MeshStandardMaterial({ vertexColors: true, emissive: 0x351607 }))
  )
  blades.position.set(1.26, 0, 0)
  blades.add(
    new T.Mesh(
      new T.SphereGeometry(1, 12, 8).scale(0.038, 0.725, 0.075),
      new T.MeshBasicMaterial({ color: black })
    )
  )
  root.add(blades)
  return { root, blades }
}

export function createSky(scene: T.Scene, camera: T.PerspectiveCamera) {
  const uniforms = {
    sky: { value: clouds() },
    offset: { value: 0 },
    ratio: { value: 1 },
    overcast: { value: 0 },
    tilt: { value: 0 },
  }
  const mat = new T.ShaderMaterial({
    uniforms,
    depthWrite: false,
    depthTest: false,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv=uv;
        gl_Position=vec4(position.xy,1.,1.);
      }`,
    fragmentShader: `
      varying vec2 vUv;
      uniform sampler2D sky;
      uniform float offset,ratio,overcast,tilt;
      void main() {
        vec2 q=(vUv-.5)*vec2(ratio*.43,.86)+vec2(.5+offset,.5+tilt);
        float h=clamp(vUv.y + tilt*.7,0.,1.);
        vec3 blue=mix(vec3(.858,.94,.969),vec3(.285,.687,.937),smoothstep(.0,1.23,h));
        blue+=vec3(.05,.021,.0)*(1.-vUv.x);
        vec4 cloud=texture2D(sky,q);
        vec3 clear=mix(blue,cloud.rgb,cloud.a);
        vec3 storm=mix(vec3(.75,.79,.83),vec3(.26,.37,.47),h);
        vec4 layer=texture2D(sky,vec2(-q.x*.75+.02-offset*2.,q.y*.59+.15));
        storm=mix(storm,vec3(.54,.62,.70)+.61*(cloud.rgb-.83),.76*cloud.a);
        storm=mix(storm,vec3(.41,.47,.54)+.63*(layer.rgb-.82),layer.a*.66);
        vec3 c=mix(clear,storm,overcast);
        c*=1.-.05*dot(vUv-.5,vUv-.5);
        gl_FragColor=vec4(c,1.);
      }`,
  })
  const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), mat)
  mesh.frustumCulled = false
  mesh.renderOrder = -1000
  scene.add(mesh)
  const { root, blades } = makePlane()
  camera.add(root)
  return (time: number, storm: number, near: number, orbit: number) => {
    uniforms.ratio.value = camera.aspect
    uniforms.tilt.value = 0.074 * near
    uniforms.overcast.value = storm
    uniforms.offset.value = 0.0014 * time - 0.052 * orbit - 0.105 * near
    root.visible = near < 0.94
    const height = 2 * 72 * Math.tan((camera.fov * Math.PI) / 360)
    const size = height * Math.min(camera.aspect, 1)
    const phase = (time / 30 + 0.284) % 1
    root.position.set(
      (phase - 0.5) * height * camera.aspect * 1.28,
      (0.262 + 0.173 * Math.sin(phase * TAU * 0.5)) * size,
      -72
    )
    root.rotation.set(0.39, 0.36, 0.13 * Math.cos(phase * TAU))
    root.scale.setScalar(0.029 * size * (1 - smooth(0, 0.94, near)))
    blades.rotation.x = time * 36
  }
}

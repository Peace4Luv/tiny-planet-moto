import * as T from 'three'
import { createTerrain } from './terrain'
import { createRider } from './rider'
import { createCave } from './cave'
import { createScenery } from './scenery'
import { createSky } from './sky'
import { createDust } from './dust'
import { connectThrottle } from './controls'
import { Director } from './camera'
import { clamp, frame, groundRadius, section, smooth } from './track'
import { Ride, rideKeys } from './ride'

const game = document.getElementById('game')!
const gas = document.querySelector<HTMLButtonElement>('#gas')!
const canvas = document.querySelector('canvas')!
const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap
renderer.toneMapping = T.NeutralToneMapping
renderer.toneMappingExposure = 1.04
const scene = new T.Scene()
const camera = new T.PerspectiveCamera(36, 1, 0.065, 145)
scene.add(camera)
const ride = new Ride()
const director = new Director(camera, canvas)
const planet = new T.Group()
planet.name = 'Tiny planet'
scene.add(planet)
const shade = createTerrain(planet)
const scenery = createScenery(planet, shade)
const grove = planet.getObjectByName('Grove, spring and campsite')
const cave = createCave(planet)
const sky = createSky(scene, camera)
const dust = createDust(planet)

const rider = createRider()
const mount = new T.Group()
const trick = new T.Group()
scene.add(mount)
mount.add(trick)
trick.add(rider.root)
rider.root.position.y = -0.84

const sun = new T.DirectionalLight(0xfff0d6, 3.08)
sun.position.set(10, 21, 21)
sun.castShadow = true
sun.shadow.mapSize.set(2048, 2048)
Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 51 })
sun.shadow.bias = -0.00028
sun.shadow.normalBias = 0.02
sun.shadow.radius = 2.1
const hemi = new T.HemisphereLight(0xfffaff, 0xbf8d79, 1.66)
scene.add(sun, hemi)
const headlight = new T.SpotLight(0xffd6a0, 0, 10, 0.81, 0.92, 1.62)
headlight.castShadow = true
headlight.shadow.mapSize.set(512, 512)
headlight.shadow.bias = -0.0006
headlight.shadow.normalBias = 0.012
headlight.shadow.camera.near = 0.14
rider.lamp.add(headlight)
headlight.target.position.set(0, -1.17, -3.4)
rider.lamp.add(headlight.target)
const bounce = new T.PointLight(0xffb789, 0, 3.35, 1.6)
mount.add(bounce)
bounce.position.set(-0.76, 2.1, 1.07)

// A tight contact shadow keeps the wheels grounded even without direct sun.
function contactShadow() {
  const image = document.createElement('canvas')
  image.width = image.height = 128
  const c = image.getContext('2d')!
  const fade = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  fade.addColorStop(0, '#fff')
  fade.addColorStop(0.62, '#ffffff55')
  fade.addColorStop(1, '#ffffff00')
  c.fillStyle = fade
  c.fillRect(0, 0, 128, 128)
  const mesh = new T.Mesh(
    new T.PlaneGeometry(0.87, 2.1).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(image),
      transparent: true,
      color: 0x33140e,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    })
  )
  mount.add(mesh)
  return mesh
}
const contact = contactShadow()
const params = new URLSearchParams(location.search)
let debug = params.has('orbit'),
  square = params.has('square')
let frozen = false,
  snap = true,
  redraw = true
const timer = new T.Timer()
timer.connect(document)
function resize() {
  redraw = true
  const side = Math.min(innerWidth, innerHeight)
  const w = square ? side : innerWidth,
    h = square ? side : innerHeight
  game.style.width = w + 'px'
  game.style.height = h + 'px'
  document.body.style.background = square ? '#14212a' : '#90ceed'
  renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio, Math.sqrt(3200000 / (w * h))))
  renderer.setSize(w, h, false)
  camera.aspect = w / h
  const reserved = h - gas.offsetTop
  // Portrait windows may have enough sky below the square riding area already.
  director.bottomInset = clamp((reserved - (h - Math.min(w, h)) / 2) / Math.min(w, h), 0, 0.31)
  camera.updateProjectionMatrix()
}
window.addEventListener('resize', resize)
canvas.addEventListener('webglcontextrestored', () => {
  redraw = true
})
canvas.addEventListener('pointermove', () => {
  if (frozen) redraw = true
})
resize()

function draw(dt: number) {
  const { t, x, time, radius, inAir, crash } = ride
  const f = frame(t, x)
  if (debug) {
    planet.quaternion.identity()
    mount.quaternion.copy(f.quaternion)
  } else {
    planet.quaternion.copy(f.quaternion).invert()
    mount.quaternion.identity()
  }
  const fall = Math.min(1, crash * 2.1) * smooth(1.08, 0.91, crash)
  const air = clamp((radius - f.position.length()) * 1.7, 0, 1) * Number(inAir)
  const lean = ride.lean - fall * 1.32
  trick.position.set(-0.84 * Math.sin(lean), radius + 0.84 * Math.cos(lean), 0)
  trick.rotation.set(ride.flip + ride.pitch, ride.yaw, lean, 'YZX')
  rider.update(ride.distance, time, clamp(-ride.yaw * 2.2, -1, 1), air, ride.impact, ride.braking)
  contact.position.y = groundRadius(t, x) + 0.012
  contact.rotation.set(inAir ? 0 : ride.pitch, ride.yaw, 0, 'YXZ')
  contact.material.opacity = 0.56 * (1 - air * 0.92)
  const { near, storm, orbit } = director.update(ride, dt, debug, snap)
  dust(ride, frozen ? 0 : dt, snap)
  snap = false
  const dark = debug ? 0 : section(t, 10.5, 11.92, 18.92, 20.15)
  const beam = section(t, 9.6, 10.97, 19.4, 20.54)
  sun.intensity = (3.08 - 1.83 * storm) * (1 - dark)
  sun.shadow.autoUpdate = dark < 1
  hemi.intensity = T.MathUtils.lerp(1.49, 0.48, dark)
  hemi.groundColor.set(0xbf8d79).lerp(new T.Color(0x947b77), dark)
  hemi.color.set(0xf5faff).lerp(new T.Color(0xb0bfe3), dark)
  headlight.intensity = beam * 62
  headlight.shadow.autoUpdate = beam > 0
  bounce.position.y = radius + 2.05
  bounce.intensity = 2.8 * dark
  if (grove) grove.visible = debug || t < 12.7 || t > 16.6
  scenery(time)
  cave(time, t)
  sky(time, storm, near, orbit)
  renderer.render(scene, camera)
}

const releaseThrottle = connectThrottle(gas, ride, () => {
  frozen = false
})
function releaseControls() {
  releaseThrottle()
  ride.blur()
}
window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.altKey || e.ctrlKey) return
  const key = e.code
  if (!rideKeys.has(key) && !['KeyR', 'KeyM', 'KeyG', 'KeyP', 'KeyQ'].includes(key)) return
  e.preventDefault()
  if (e.repeat) return
  if (key === 'KeyQ') {
    square = !square
    resize()
    return
  }
  if (key === 'KeyP') {
    releaseControls()
    frozen = !frozen
    return
  }
  if (key === 'KeyG') {
    debug = !debug
    snap = redraw = true
    return
  }
  frozen = false
  if (key === 'KeyR' || key === 'KeyM') {
    releaseControls()
    ride.reset(key === 'KeyM')
    snap = true
    return
  }
  ride.down(key)
})
window.addEventListener('keyup', (e) => ride.up(e.code))
window.addEventListener('blur', releaseControls)
document.addEventListener('visibilitychange', releaseControls)

// Deterministic staging and frame inspection for local playtesting only.
if (location.hostname === '127.0.0.1' || location.hostname === 'localhost') {
  Object.assign(window, {
    bmx: {
      scene,
      ride,
      renderer,
      camera,
      seek(seconds: number) {
        frozen = true
        releaseControls()
        ride.reset(true)
        ride.advance(clamp(seconds, 0, 90))
        snap = true
        draw(0)
      },
      play() {
        frozen = false
      },
      get frozen() {
        return frozen
      },
      get debug() {
        return debug
      },
    },
  })
}
draw(0)
timer.update()
renderer.setAnimationLoop(() => {
  timer.update()
  if (document.hidden || (frozen && !redraw)) return
  redraw = false
  const dt = clamp(timer.getDelta(), 0, 0.1)
  if (!frozen) ride.advance(dt)
  draw(dt)
})

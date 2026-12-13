import type { Ride } from './ride'

/** Hold to drive. A fast tap still gives one short pulse, even between two frames. */
export function connectThrottle(button: HTMLButtonElement, ride: Ride, resume: () => void) {
  const touches = new Set<number>()
  let start = 0
  let timer = 0

  function press() {
    window.clearTimeout(timer)
    start = performance.now()
    resume()
    ride.setThrottle(true)
    button.classList.add('pressed')
  }
  function release() {
    window.clearTimeout(timer)
    ride.setThrottle(false)
    button.classList.remove('pressed')
  }
  function endTap() {
    const ms = 125 - (performance.now() - start)
    if (ms > 0) timer = window.setTimeout(release, ms)
    else release()
  }
  button.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return
    e.preventDefault()
    button.setPointerCapture(e.pointerId)
    touches.add(e.pointerId)
    press()
  })
  button.addEventListener('pointerup', (e) => {
    if (touches.delete(e.pointerId) && !touches.size) endTap()
  })
  function cancel(e: PointerEvent) {
    if (touches.delete(e.pointerId) && !touches.size) release()
  }
  button.addEventListener('pointercancel', cancel)
  button.addEventListener('lostpointercapture', cancel)
  button.addEventListener('contextmenu', (e) => e.preventDefault())
  button.addEventListener('click', (e) => {
    // A screen reader or the Enter key can activate the button without a pointer.
    if (e.detail === 0 && !touches.size) {
      press()
      endTap()
    }
  })
  return () => {
    touches.clear()
    release()
  }
}

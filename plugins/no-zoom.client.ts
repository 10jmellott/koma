// Block pinch-to-zoom everywhere. iOS Safari ignores `user-scalable=no` and only
// partially honors `touch-action`, so we also cancel its proprietary gesture
// events, and multi-touch moves, plus trackpad pinch (which fires ctrl+wheel).
export default defineNuxtPlugin(() => {
  const prevent = (ev: Event) => ev.preventDefault()
  const opts: AddEventListenerOptions = { passive: false }

  for (const type of ['gesturestart', 'gesturechange', 'gestureend']) {
    document.addEventListener(type, prevent, opts)
  }

  document.addEventListener('touchmove', (ev: TouchEvent) => {
    if (ev.touches.length > 1) ev.preventDefault()
  }, opts)

  window.addEventListener('wheel', (ev: WheelEvent) => {
    if (ev.ctrlKey) ev.preventDefault()
  }, opts)

})

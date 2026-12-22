// Page images used to be cached here for 7 days. They no longer are, so drop what
// earlier versions left behind. Offline chapters live in a separate cache.
const LEGACY_PAGE_CACHE = 'koma-cache-pages-v1'

export default defineNuxtPlugin(() => {
  if (!('caches' in window)) return
  window.caches.delete(LEGACY_PAGE_CACHE).catch(() => {})
})

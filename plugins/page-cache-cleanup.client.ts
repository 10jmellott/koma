// Drop the legacy 7-day page cache from earlier versions and purge expired
// device cache entries (including 24h preloaded chapter pages) on launch/resume.
const LEGACY_PAGE_CACHE = 'koma-cache-pages-v1'
const RESUME_PURGE_INTERVAL_MS = 60 * 60 * 1000

export default defineNuxtPlugin(() => {
  if (!('caches' in window)) return
  window.caches.delete(LEGACY_PAGE_CACHE).catch(() => {})

  const { purgeExpired } = useDeviceCache()
  let lastPurgeAt = Date.now()
  void purgeExpired()

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return
    if (Date.now() - lastPurgeAt < RESUME_PURGE_INTERVAL_MS) return
    lastPurgeAt = Date.now()
    void purgeExpired()
  })
})

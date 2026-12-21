import { watch } from 'vue'

/**
 * Controls the launch splash and when a new service worker version is applied.
 *
 * With `registerType: 'autoUpdate'` the new worker activated as soon as it
 * finished installing and the page hard-reloaded, which showed up as "the app
 * loads, then reloads" right after a deploy. Instead (registerType: 'prompt'):
 *
 * - At launch the splash stays up while we do a short update check. If a new
 *   version is ready (or finishes downloading quickly) we apply it behind the
 *   splash, and the reloaded page shows the same splash, so it reads as one load.
 * - If an update lands mid-session we never reload under the user. It's applied
 *   the next time the app comes back from the background after a long idle, or
 *   simply picked up on the next cold launch.
 */

const SPLASH_SELECTOR = '[data-koma-splash]'
// How long launch waits on the service worker update check before showing the app.
const UPDATE_CHECK_GRACE_MS = 800
// How long the splash may hold while a newly found version downloads.
const INSTALL_WAIT_MS = 8000
// Safety net if the new worker never takes control after skip-waiting: reload ourselves
// (still behind the splash) rather than handing back an app that could reload later.
const APPLY_TIMEOUT_MS = 8000
// Mid-session updates apply on resume only after the app was backgrounded this long.
const RESUME_APPLY_AFTER_MS = 15 * 60 * 1000
// Never auto-reload twice in a row inside this window (protects against loops).
const RELOAD_GUARD_KEY = 'koma_sw_update_reload_at'
const RELOAD_GUARD_MS = 30 * 1000

interface PwaState {
  needRefresh: boolean
  updateServiceWorker: (reloadPage?: boolean) => Promise<void>
}

const sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms))

export default defineNuxtPlugin({
  name: 'koma:app-update',
  enforce: 'post',
  dependsOn: ['vite-pwa:nuxt:client:plugin'],
  setup(nuxtApp) {
    const pwa = (nuxtApp as unknown as { $pwa?: PwaState }).$pwa
    const sw = 'serviceWorker' in navigator ? navigator.serviceWorker : undefined
    // Shared with useOfflineDownloads; that queue is in-memory only, so a reload would drop it.
    const downloadQueue = useState<unknown[]>('koma:downloadQueue', () => [])

    let applying = false
    let splashVisible = false
    let hideTimer: ReturnType<typeof setTimeout> | undefined

    const splashEl = () => document.querySelector<HTMLElement>(SPLASH_SELECTOR)
    const appRoot = () => document.getElementById('__nuxt')

    // While the splash is up, keep the app underneath from taking focus or key input
    // (e.g. the reader's arrow-key paging on a resume update).
    // inert doesn't stop keys reaching window listeners or wheel/touch scrolling the
    // document (which the reader would record as a new position), so block those too.
    // Only attached while the splash is up, so normal scrolling stays passive.
    const blockedEvents = ['keydown', 'wheel', 'touchmove'] as const
    const blockWhileSplash = (event: Event) => {
      // Also check the DOM: the template's boot fallback can hide the splash without us.
      if (splashEl()?.style.display === 'none') return
      event.preventDefault()
      event.stopImmediatePropagation()
    }
    const setAppInteractive = (interactive: boolean) => {
      if (splashVisible === !interactive) return
      splashVisible = !interactive
      appRoot()?.toggleAttribute('inert', !interactive)
      for (const type of blockedEvents) {
        if (interactive) window.removeEventListener(type, blockWhileSplash, { capture: true })
        else window.addEventListener(type, blockWhileSplash, { capture: true, passive: false })
      }
    }
    // The template's 20s boot fallback may already have exposed the app; once it has,
    // launch must not lock it again or reload it out from under the user.
    const fallbackExpired = () => !!(window as { __komaSplashExpired?: boolean }).__komaSplashExpired
    if (!fallbackExpired()) setAppInteractive(false)

    const hideSplash = () => {
      if (applying) return
      setAppInteractive(true)
      const el = splashEl()
      if (!el) return
      el.classList.add('is-hidden')
      clearTimeout(hideTimer)
      hideTimer = setTimeout(() => {
        el.style.display = 'none'
      }, 260)
    }

    const showSplash = () => {
      setAppInteractive(false)
      const el = splashEl()
      if (!el) return
      clearTimeout(hideTimer)
      el.style.display = ''
      el.classList.remove('is-hidden')
    }

    const applyUpdate = (): boolean => {
      if (!pwa || applying) return applying
      try {
        const last = Number(sessionStorage.getItem(RELOAD_GUARD_KEY) || 0)
        if (Date.now() - last < RELOAD_GUARD_MS) return false
        sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()))
      }
      catch {
        // Without the loop guard we can't safely auto-reload; leave it for the next cold launch.
        return false
      }
      showSplash()
      applying = true
      ;(window as { __komaApplyingUpdate?: boolean }).__komaApplyingUpdate = true
      // Posts SKIP_WAITING; the plugin reloads the page once the new worker controls it.
      pwa.updateServiceWorker(true).catch(() => {})
      setTimeout(() => window.location.reload(), APPLY_TIMEOUT_MS)
      return true
    }

    const waitForNeedRefresh = (timeoutMs: number) =>
      new Promise<boolean>((resolve) => {
        if (!pwa) return resolve(false)
        if (pwa.needRefresh) return resolve(true)
        let stop: (() => void) | undefined
        const timer = setTimeout(() => {
          stop?.()
          resolve(false)
        }, timeoutMs)
        stop = watch(() => pwa.needRefresh, (value) => {
          if (!value) return
          clearTimeout(timer)
          stop?.()
          resolve(true)
        })
      })

    const runLaunchCheck = async () => {
      // No worker controlling this page means first install or no SW support:
      // there's nothing to update, so don't hold the splash.
      if (!pwa || !sw?.controller) return hideSplash()

      const reg = await Promise.race([
        sw.getRegistration().catch(() => undefined),
        sleep(UPDATE_CHECK_GRACE_MS).then(() => undefined),
      ])
      if (!reg) return hideSplash()

      if (!pwa.needRefresh && !reg.waiting) {
        await Promise.race([reg.update().catch(() => {}), sleep(UPDATE_CHECK_GRACE_MS)])
      }

      // Wait for needRefresh rather than acting on reg.waiting directly: it flips only
      // after the PWA plugin has wired up its reload-on-controlling listener.
      if (pwa.needRefresh || reg.waiting || reg.installing) {
        if (await waitForNeedRefresh(INSTALL_WAIT_MS) && !fallbackExpired() && applyUpdate()) return
      }
      hideSplash()
    }

    let launched = false
    nuxtApp.hook('app:error', () => hideSplash())
    nuxtApp.hook('app:suspense:resolve', () => {
      if (launched) return
      launched = true
      runLaunchCheck().catch(() => hideSplash())
    })

    // Mid-session: hold the update until the app returns from a long background stint.
    let hiddenAt = 0
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now()
        return
      }
      if (
        pwa?.needRefresh
        && hiddenAt
        && Date.now() - hiddenAt >= RESUME_APPLY_AFTER_MS
        && downloadQueue.value.length === 0
      ) {
        applyUpdate()
      }
    })
  },
})

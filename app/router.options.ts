import type { RouterConfig } from '@nuxt/schema'
import { getSavedPageScroll } from '~/composables/useAppNavigation'

export default <RouterConfig>{
  scrollBehavior(to) {
    // Reader page manages its own pixel-accurate anchor scroll depth
    if (to.path.startsWith('/read/')) {
      return false
    }

    const top = getSavedPageScroll(to.path)
    const nuxtApp = useNuxtApp()

    return new Promise((resolve) => {
      let settled = false
      const finish = () => {
        if (settled) return
        settled = true
        requestAnimationFrame(() => {
          resolve({ left: 0, top, behavior: 'instant' as ScrollBehavior })
        })
      }

      // Wait until the new page mounts after the out-in page transition swaps views
      nuxtApp.hooks.hookOnce('page:finish', finish)
      // Fallback for layout switches or routes without a page transition
      setTimeout(finish, 260)
    })
  },
}

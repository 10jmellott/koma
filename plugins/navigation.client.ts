export default defineNuxtPlugin(() => {
  const router = useRouter()
  const {
    programmaticNav,
    recordRootTab,
    savePageScroll,
    getUpTarget,
  } = useAppNavigation()

  // Wrap router.push / router.replace so we can distinguish in-app navigations
  // from browser/hardware Back (popstate) deterministically without listener-order races.
  let internalNavDepth = 0
  const origPush = router.push.bind(router)
  const origReplace = router.replace.bind(router)

  router.push = ((...args: Parameters<typeof router.push>) => {
    internalNavDepth++
    return Promise.resolve(origPush(...args)).finally(() => {
      internalNavDepth = Math.max(0, internalNavDepth - 1)
    })
  }) as typeof router.push

  router.replace = ((...args: Parameters<typeof router.replace>) => {
    internalNavDepth++
    return Promise.resolve(origReplace(...args)).finally(() => {
      internalNavDepth = Math.max(0, internalNavDepth - 1)
    })
  }) as typeof router.replace

  const readHistoryPos = (): number => {
    const pos = window.history.state?.position
    return typeof pos === 'number' ? pos : 0
  }

  let lastHistoryPos = readHistoryPos()

  // Record initial route if landing on a root tab
  recordRootTab(router.currentRoute.value.path)

  router.beforeEach((to, from) => {
    // Save scroll position of the page we're leaving (Reader manages its own exact scroll state)
    if (from.path && !from.path.startsWith('/read/')) {
      savePageScroll(from.path, window.scrollY)
    }

    const currentPos = readHistoryPos()
    const isPopstateNav = internalNavDepth === 0 && !programmaticNav.value && from.matched.length > 0
    const isBrowserBack = isPopstateNav && currentPos < lastHistoryPos

    // Override browser/hardware Back to move up levels hierarchically
    if (isBrowserBack && from.path && from.path !== '/') {
      const expectedUp = getUpTarget(from.path)
      if (to.path !== expectedUp) {
        // When jumping to a non-root level (e.g. /read -> /manga) from history position 0,
        // push instead of replace so the user can still press Back again to reach Home (/).
        const shouldReplace = expectedUp === '/' || currentPos > 0
        return { path: expectedUp, replace: shouldReplace }
      }
    }

    // Track which root tab the user is browsing before entering /manga or /read
    recordRootTab(to.path)
  })

  router.afterEach(() => {
    lastHistoryPos = readHistoryPos()
  })
})

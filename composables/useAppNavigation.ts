export type RootTabPath = '/' | '/search' | '/library'

const ORIGIN_STORAGE_KEY = 'koma_nav_origin_v1'
const READER_MANGA_STORAGE_KEY = 'koma_reader_manga_v1'

function readSession<T extends string>(key: string, fallback: T): T {
  if (!import.meta.client) return fallback
  try {
    const val = sessionStorage.getItem(key)
    return (val as T) || fallback
  } catch {
    return fallback
  }
}

function writeSession(key: string, value: string | null) {
  if (!import.meta.client) return
  try {
    if (value === null) sessionStorage.removeItem(key)
    else sessionStorage.setItem(key, value)
  } catch {
    // Ignore sessionStorage errors
  }
}

// Module-level scroll cache so router.options.ts scrollBehavior can read it outside component setup
const pageScrollMap: Record<string, number> = {}

export function setSavedPageScroll(path: string, y: number) {
  if (!path || path.startsWith('/read/')) return
  pageScrollMap[path] = Math.max(0, Math.round(y))
}

export function getSavedPageScroll(path: string): number {
  return pageScrollMap[path] ?? 0
}

export function isRootTabPath(path: string): path is RootTabPath {
  return path === '/' || path === '/search' || path === '/library'
}

export function useAppNavigation() {
  const router = useRouter()
  const route = useRoute()

  const seriesOriginTab = useState<RootTabPath>('koma:seriesOriginTab', () => {
    const stored = readSession(ORIGIN_STORAGE_KEY, '/')
    return isRootTabPath(stored) ? stored : '/'
  })

  const activeReaderMangaId = useState<string | null>('koma:activeReaderMangaId', () => {
    const stored = readSession(READER_MANGA_STORAGE_KEY, '')
    return stored || null
  })

  // Flag so programmatic goUp() isn't treated as a browser popstate back
  const programmaticNav = useState<boolean>('koma:programmaticNav', () => false)

  function recordRootTab(path: string) {
    if (isRootTabPath(path)) {
      seriesOriginTab.value = path
      writeSession(ORIGIN_STORAGE_KEY, path)
    }
  }

  function setActiveReaderMangaId(mangaId: string | null) {
    activeReaderMangaId.value = mangaId
    writeSession(READER_MANGA_STORAGE_KEY, mangaId)
  }

  function savePageScroll(path: string, y: number) {
    setSavedPageScroll(path, y)
  }

  function getPageScroll(path: string): number {
    return getSavedPageScroll(path)
  }

  /**
   * Hierarchical "Up" navigation target:
   * - Individual chapter (/read/:chapterId) -> Chapter select (/manga/:mangaId)
   * - Chapter select (/manga/:id) -> Origin root tab (/ | /search | /library)
   * - Any other page (/downloads, /insights, /settings, /search, /library, etc.) -> Home (/)
   */
  function getUpTarget(currentPath: string): string {
    if (currentPath.startsWith('/read/')) {
      return activeReaderMangaId.value ? `/manga/${activeReaderMangaId.value}` : '/'
    }
    if (currentPath.startsWith('/manga/')) {
      return seriesOriginTab.value || '/'
    }
    return '/'
  }

  async function goUp(explicitFallback?: string) {
    const currentPath = route.path
    if (import.meta.client) {
      savePageScroll(currentPath, window.scrollY)
    }
    const target = getUpTarget(currentPath) || explicitFallback || '/'
    programmaticNav.value = true
    try {
      await router.push(target)
    } finally {
      programmaticNav.value = false
    }
  }

  return {
    seriesOriginTab,
    activeReaderMangaId,
    programmaticNav,
    recordRootTab,
    setActiveReaderMangaId,
    savePageScroll,
    getPageScroll,
    getUpTarget,
    goUp,
  }
}

import type { ComputedRef, Ref } from 'vue'

export type DeviceCacheType = 'thumbnails' | 'chapters' | 'preloadedPages'
export type PageImageQuality = 'data' | 'data-saver'

export interface CacheBucketStat {
  type: DeviceCacheType
  label: string
  ttlLabel: string
  bytes: number
  entries: number
}

interface CacheBucketConfig {
  type: DeviceCacheType
  cacheName: string
  label: string
  ttlLabel: string
  ttlMs: number
}

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000
const SIX_HOURS_MS = 6 * 60 * 60 * 1000
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000

const CACHE_BUCKETS: Record<DeviceCacheType, CacheBucketConfig> = {
  thumbnails: {
    type: 'thumbnails',
    cacheName: 'koma-cache-thumbnails-v1',
    label: 'Cover Thumbnails',
    ttlLabel: 'Cached up to 7 days',
    ttlMs: SEVEN_DAYS_MS,
  },
  chapters: {
    type: 'chapters',
    cacheName: 'koma-cache-chapters-v1',
    label: 'Chapter Lists & Details',
    ttlLabel: 'Cached up to 6 hours',
    ttlMs: SIX_HOURS_MS,
  },
  preloadedPages: {
    type: 'preloadedPages',
    cacheName: 'koma-cache-preloaded-pages-v1',
    label: 'Preloaded Chapter Pages',
    ttlLabel: 'Auto-cleared after 24h or 2 chapters ahead',
    ttlMs: TWENTY_FOUR_HOURS_MS,
  },
}

const BUCKET_ORDER: DeviceCacheType[] = ['preloadedPages', 'thumbnails', 'chapters']
const HEADER_CACHED_AT = 'X-Koma-Cached-At'
const HEADER_BYTES = 'X-Koma-Bytes'
const HEADER_MANGA_ID = 'X-Koma-Manga-Id'
const HEADER_CHAPTER_ID = 'X-Koma-Chapter-Id'
const HEADER_PAGE_COUNT = 'X-Koma-Page-Count'

// Deduplicate simultaneous fetches for the same image cache key while still
// returning a fresh object URL per caller so independent revocations are safe.
const inflightImageFetches = new Map<string, Promise<Blob | null>>()

function isCacheAvailable(): boolean {
  return Boolean(import.meta.client && typeof window !== 'undefined' && 'caches' in window && window.caches)
}

function buildCacheKey(type: DeviceCacheType, rawKey: string): string {
  return `${window.location.origin}/__koma_cache__/${type}/${encodeURIComponent(rawKey)}`
}

function buildPreloadedPageKey(
  chapterId: string,
  quality: PageImageQuality,
  pageIndex: number,
): string {
  return `${window.location.origin}/__koma_cache__/preloadedPages/${encodeURIComponent(chapterId)}/${quality}/${pageIndex}`
}

function buildEmptyStats(): CacheBucketStat[] {
  return BUCKET_ORDER.map((type) => ({
    type,
    label: CACHE_BUCKETS[type].label,
    ttlLabel: CACHE_BUCKETS[type].ttlLabel,
    bytes: 0,
    entries: 0,
  }))
}

function isResponseExpired(response: Response, ttlMs: number): boolean {
  const cachedAtRaw = response.headers.get(HEADER_CACHED_AT)
  if (!cachedAtRaw) return true
  const cachedAt = Number.parseInt(cachedAtRaw, 10)
  if (!Number.isFinite(cachedAt) || cachedAt <= 0) return true
  return Date.now() - cachedAt > ttlMs
}

async function measureResponseBytes(response: Response): Promise<number> {
  const headerBytes = response.headers.get(HEADER_BYTES)
  if (headerBytes) {
    const parsed = Number.parseInt(headerBytes, 10)
    if (Number.isFinite(parsed) && parsed >= 0) return parsed
  }

  try {
    const contentType = response.headers.get('Content-Type') || ''
    if (contentType.includes('application/json') || contentType.startsWith('text/')) {
      const text = await response.clone().text()
      return typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(text).byteLength : text.length
    }
    const blob = await response.clone().blob()
    return blob.size
  } catch {
    return 0
  }
}

async function scanAndPurgeBuckets(): Promise<CacheBucketStat[]> {
  if (!isCacheAvailable()) {
    return buildEmptyStats()
  }

  const nextStats: CacheBucketStat[] = []

  for (const type of BUCKET_ORDER) {
    const config = CACHE_BUCKETS[type]
    let bytes = 0
    let entries = 0

    try {
      const cache = await window.caches.open(config.cacheName)
      const requests = await cache.keys()

      for (const req of requests) {
        const resp = await cache.match(req)
        if (!resp) continue

        if (isResponseExpired(resp, config.ttlMs)) {
          await cache.delete(req)
          continue
        }

        entries += 1
        bytes += await measureResponseBytes(resp)
      }
    } catch {
      // Ignore storage access errors for individual buckets
    }

    nextStats.push({
      type,
      label: config.label,
      ttlLabel: config.ttlLabel,
      bytes,
      entries,
    })
  }

  return nextStats
}

export function useDeviceCache(): {
  stats: Ref<CacheBucketStat[]>
  totalBytes: ComputedRef<number>
  loadingStats: Ref<boolean>
  fetchCachedThumbnailUrl(url: string): Promise<{ url: string; fromCache: boolean; isBlob: boolean }>
  getPreloadedPageBlobUrl(chapterId: string, quality: PageImageQuality, pageIndex: number): Promise<string | null>
  hasPreloadedPage(chapterId: string, quality: PageImageQuality, pageIndex: number): Promise<boolean>
  getPreloadedChapterPageCount(chapterId: string, quality: PageImageQuality): Promise<number | null>
  putPreloadedPageBlob(opts: {
    chapterId: string
    mangaId: string | null
    quality: PageImageQuality
    pageIndex: number
    totalPages: number
    blob: Blob
    contentType?: string
  }): Promise<void>
  deletePreloadedPage(chapterId: string, quality: PageImageQuality, pageIndex: number): Promise<void>
  evictPreloadedChapters(opts: { mangaId: string; keepChapterIds: string[] }): Promise<number>
  getCachedJson<T>(key: string): Promise<T | null>
  setCachedJson(key: string, data: unknown): Promise<void>
  refreshStats(): Promise<CacheBucketStat[]>
  clearCache(type: DeviceCacheType | 'all'): Promise<void>
  purgeExpired(): Promise<void>
} {
  const stats = useState<CacheBucketStat[]>('koma:deviceCacheStats', () => buildEmptyStats())
  const loadingStats = useState<boolean>('koma:deviceCacheLoadingStats', () => false)

  const totalBytes = computed(() => stats.value.reduce((sum, bucket) => sum + bucket.bytes, 0))

  async function fetchCachedThumbnailUrl(
    url: string,
  ): Promise<{ url: string; fromCache: boolean; isBlob: boolean }> {
    if (!url || url.startsWith('blob:') || url.startsWith('data:') || !isCacheAvailable()) {
      return { url, fromCache: false, isBlob: false }
    }

    const config = CACHE_BUCKETS.thumbnails
    const cacheKey = buildCacheKey('thumbnails', url)

    try {
      const cache = await window.caches.open(config.cacheName)
      const cached = await cache.match(cacheKey)

      if (cached) {
        if (isResponseExpired(cached, config.ttlMs)) {
          await cache.delete(cacheKey)
        } else {
          const blob = await cached.blob()
          if (blob.size > 0) {
            return {
              url: URL.createObjectURL(blob),
              fromCache: true,
              isBlob: true,
            }
          }
          await cache.delete(cacheKey)
        }
      }

      let pending = inflightImageFetches.get(cacheKey)
      if (!pending) {
        pending = (async () => {
          try {
            const resp = await fetch(url, { referrerPolicy: 'no-referrer' })
            if (!resp.ok) return null
            const blob = await resp.blob()
            if (blob.size === 0) return null

            try {
              const cacheResp = new Response(blob, {
                status: 200,
                headers: {
                  'Content-Type': blob.type || resp.headers.get('Content-Type') || 'image/jpeg',
                  [HEADER_CACHED_AT]: String(Date.now()),
                  [HEADER_BYTES]: String(blob.size),
                },
              })
              await cache.put(cacheKey, cacheResp)
            } catch {
              // Ignore cache write quota errors; still return fetched blob
            }

            return blob
          } catch {
            return null
          } finally {
            inflightImageFetches.delete(cacheKey)
          }
        })()
        inflightImageFetches.set(cacheKey, pending)
      }

      const blob = await pending
      if (!blob) {
        return { url, fromCache: false, isBlob: false }
      }

      return {
        url: URL.createObjectURL(blob),
        fromCache: false,
        isBlob: true,
      }
    } catch {
      return { url, fromCache: false, isBlob: false }
    }
  }

  async function getCachedJson<T>(key: string): Promise<T | null> {
    if (!key || !isCacheAvailable()) return null

    const config = CACHE_BUCKETS.chapters
    const cacheKey = buildCacheKey('chapters', key)

    try {
      const cache = await window.caches.open(config.cacheName)
      const cached = await cache.match(cacheKey)
      if (!cached) return null

      if (isResponseExpired(cached, config.ttlMs)) {
        await cache.delete(cacheKey)
        return null
      }

      return (await cached.json()) as T
    } catch {
      return null
    }
  }

  async function setCachedJson(key: string, data: unknown): Promise<void> {
    if (!key || !isCacheAvailable()) return

    const config = CACHE_BUCKETS.chapters
    const cacheKey = buildCacheKey('chapters', key)

    try {
      const serialized = JSON.stringify(data)
      const byteLength =
        typeof TextEncoder !== 'undefined'
          ? new TextEncoder().encode(serialized).byteLength
          : serialized.length

      const cache = await window.caches.open(config.cacheName)
      const resp = new Response(serialized, {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          [HEADER_CACHED_AT]: String(Date.now()),
          [HEADER_BYTES]: String(byteLength),
        },
      })
      await cache.put(cacheKey, resp)
    } catch {
      // Ignore quota or serialization errors
    }
  }

  async function getPreloadedPageBlobUrl(
    chapterId: string,
    quality: PageImageQuality,
    pageIndex: number,
  ): Promise<string | null> {
    if (!chapterId || pageIndex < 0 || !isCacheAvailable()) return null
    const config = CACHE_BUCKETS.preloadedPages
    const cacheKey = buildPreloadedPageKey(chapterId, quality, pageIndex)

    try {
      const cache = await window.caches.open(config.cacheName)
      const cached = await cache.match(cacheKey)
      if (!cached) return null

      if (isResponseExpired(cached, config.ttlMs)) {
        await cache.delete(cacheKey)
        return null
      }

      const blob = await cached.blob()
      if (blob.size === 0) {
        await cache.delete(cacheKey)
        return null
      }

      return URL.createObjectURL(blob)
    } catch {
      return null
    }
  }

  async function hasPreloadedPage(
    chapterId: string,
    quality: PageImageQuality,
    pageIndex: number,
  ): Promise<boolean> {
    if (!chapterId || pageIndex < 0 || !isCacheAvailable()) return false
    const config = CACHE_BUCKETS.preloadedPages
    const cacheKey = buildPreloadedPageKey(chapterId, quality, pageIndex)

    try {
      const cache = await window.caches.open(config.cacheName)
      const cached = await cache.match(cacheKey)
      if (!cached) return false
      if (isResponseExpired(cached, config.ttlMs)) {
        await cache.delete(cacheKey)
        return false
      }
      return true
    } catch {
      return false
    }
  }

  async function getPreloadedChapterPageCount(
    chapterId: string,
    quality: PageImageQuality,
  ): Promise<number | null> {
    if (!chapterId || !isCacheAvailable()) return null
    const config = CACHE_BUCKETS.preloadedPages

    try {
      const cache = await window.caches.open(config.cacheName)
      const firstResp = await cache.match(buildPreloadedPageKey(chapterId, quality, 0))
      if (!firstResp) return null
      if (isResponseExpired(firstResp, config.ttlMs)) {
        await cache.delete(buildPreloadedPageKey(chapterId, quality, 0))
        return null
      }

      const totalPages = Number.parseInt(firstResp.headers.get(HEADER_PAGE_COUNT) || '0', 10)
      if (!Number.isFinite(totalPages) || totalPages <= 0) return null

      for (let i = 1; i < totalPages; i++) {
        const key = buildPreloadedPageKey(chapterId, quality, i)
        const resp = await cache.match(key)
        if (!resp) return null
        if (isResponseExpired(resp, config.ttlMs)) {
          await cache.delete(key)
          return null
        }
      }

      return totalPages
    } catch {
      return null
    }
  }

  async function putPreloadedPageBlob(opts: {
    chapterId: string
    mangaId: string | null
    quality: PageImageQuality
    pageIndex: number
    totalPages: number
    blob: Blob
    contentType?: string
  }): Promise<void> {
    if (!opts.chapterId || opts.pageIndex < 0 || opts.blob.size === 0 || !isCacheAvailable()) return
    const config = CACHE_BUCKETS.preloadedPages
    const cacheKey = buildPreloadedPageKey(opts.chapterId, opts.quality, opts.pageIndex)

    try {
      const cache = await window.caches.open(config.cacheName)
      const cacheResp = new Response(opts.blob, {
        status: 200,
        headers: {
          'Content-Type': opts.blob.type || opts.contentType || 'image/jpeg',
          [HEADER_CACHED_AT]: String(Date.now()),
          [HEADER_BYTES]: String(opts.blob.size),
          [HEADER_MANGA_ID]: opts.mangaId || '',
          [HEADER_CHAPTER_ID]: opts.chapterId,
          [HEADER_PAGE_COUNT]: String(Math.max(0, opts.totalPages)),
        },
      })
      await cache.put(cacheKey, cacheResp)
    } catch {
      // Ignore quota errors so reading is never interrupted
    }
  }

  async function deletePreloadedPage(
    chapterId: string,
    quality: PageImageQuality,
    pageIndex: number,
  ): Promise<void> {
    if (!chapterId || pageIndex < 0 || !isCacheAvailable()) return
    const config = CACHE_BUCKETS.preloadedPages
    const cacheKey = buildPreloadedPageKey(chapterId, quality, pageIndex)
    try {
      const cache = await window.caches.open(config.cacheName)
      await cache.delete(cacheKey)
    } catch {
      // Ignore deletion errors
    }
  }

  async function evictPreloadedChapters(opts: {
    mangaId: string
    keepChapterIds: string[]
  }): Promise<number> {
    if (!isCacheAvailable()) return 0
    const config = CACHE_BUCKETS.preloadedPages
    const keepSet = new Set(opts.keepChapterIds.filter(Boolean))
    let removed = 0

    try {
      const cache = await window.caches.open(config.cacheName)
      const requests = await cache.keys()

      for (const req of requests) {
        const resp = await cache.match(req)
        if (!resp) continue

        if (isResponseExpired(resp, config.ttlMs)) {
          await cache.delete(req)
          removed += 1
          continue
        }

        if (!opts.mangaId) continue
        const cachedMangaId = resp.headers.get(HEADER_MANGA_ID)
        const cachedChapterId = resp.headers.get(HEADER_CHAPTER_ID)
        if (cachedMangaId === opts.mangaId && cachedChapterId && !keepSet.has(cachedChapterId)) {
          await cache.delete(req)
          removed += 1
        }
      }
    } catch {
      // Ignore storage access errors
    }

    return removed
  }

  async function refreshStats(): Promise<CacheBucketStat[]> {
    loadingStats.value = true
    try {
      const nextStats = await scanAndPurgeBuckets()
      stats.value = nextStats
      return nextStats
    } finally {
      loadingStats.value = false
    }
  }

  async function purgeExpired(): Promise<void> {
    const nextStats = await scanAndPurgeBuckets()
    stats.value = nextStats
  }

  async function clearCache(type: DeviceCacheType | 'all'): Promise<void> {
    if (isCacheAvailable()) {
      const targets: DeviceCacheType[] = type === 'all' ? BUCKET_ORDER : [type]
      try {
        await Promise.all(targets.map((t) => window.caches.delete(CACHE_BUCKETS[t].cacheName)))
      } catch {
        // Ignore deletion errors
      }
      if (type === 'all' || type === 'preloadedPages') {
        try {
          localStorage.removeItem('koma_preload_visit_history_v1')
        } catch {
          // Ignore storage access errors
        }
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('koma:cache-cleared', { detail: { type } }))
      }
    }
    await refreshStats()
  }

  return {
    stats,
    totalBytes,
    loadingStats,
    fetchCachedThumbnailUrl,
    getPreloadedPageBlobUrl,
    hasPreloadedPage,
    getPreloadedChapterPageCount,
    putPreloadedPageBlob,
    deletePreloadedPage,
    evictPreloadedChapters,
    getCachedJson,
    setCachedJson,
    refreshStats,
    clearCache,
    purgeExpired,
  }
}

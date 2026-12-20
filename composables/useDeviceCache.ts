import type { ComputedRef, Ref } from 'vue'

export type DeviceCacheType = 'pages' | 'thumbnails' | 'chapters'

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

const CACHE_BUCKETS: Record<DeviceCacheType, CacheBucketConfig> = {
  pages: {
    type: 'pages',
    cacheName: 'koma-cache-pages-v1',
    label: 'Chapter Pages',
    ttlLabel: 'Cached up to 7 days',
    ttlMs: SEVEN_DAYS_MS,
  },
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
}

const BUCKET_ORDER: DeviceCacheType[] = ['pages', 'thumbnails', 'chapters']
const HEADER_CACHED_AT = 'X-Koma-Cached-At'
const HEADER_BYTES = 'X-Koma-Bytes'

// Deduplicate simultaneous fetches for the same image cache key while still
// returning a fresh object URL per caller so independent revocations are safe.
const inflightImageFetches = new Map<string, Promise<Blob | null>>()

function isCacheAvailable(): boolean {
  return Boolean(import.meta.client && typeof window !== 'undefined' && 'caches' in window && window.caches)
}

function buildCacheKey(type: DeviceCacheType, rawKey: string): string {
  return `${window.location.origin}/__koma_cache__/${type}/${encodeURIComponent(rawKey)}`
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
  fetchCachedImageUrl(type: 'pages' | 'thumbnails', url: string): Promise<{ url: string; fromCache: boolean; isBlob: boolean }>
  getCachedJson<T>(key: string): Promise<T | null>
  setCachedJson(key: string, data: unknown): Promise<void>
  refreshStats(): Promise<CacheBucketStat[]>
  clearCache(type: DeviceCacheType | 'all'): Promise<void>
  purgeExpired(): Promise<void>
} {
  const stats = useState<CacheBucketStat[]>('koma:deviceCacheStats', () => buildEmptyStats())
  const loadingStats = useState<boolean>('koma:deviceCacheLoadingStats', () => false)

  const totalBytes = computed(() => stats.value.reduce((sum, bucket) => sum + bucket.bytes, 0))

  async function fetchCachedImageUrl(
    type: 'pages' | 'thumbnails',
    url: string,
  ): Promise<{ url: string; fromCache: boolean; isBlob: boolean }> {
    if (!url || url.startsWith('blob:') || url.startsWith('data:') || !isCacheAvailable()) {
      return { url, fromCache: false, isBlob: false }
    }

    const config = CACHE_BUCKETS[type]
    const cacheKey = buildCacheKey(type, url)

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
    fetchCachedImageUrl,
    getCachedJson,
    setCachedJson,
    refreshStats,
    clearCache,
    purgeExpired,
  }
}

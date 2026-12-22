import type { ContentRating } from '~/types/mangadex'

export interface CachedChapterMeta {
  chapterId: string
  mangaId: string
  mangaTitle: string
  mangaCoverUrl: string | null
  mangaContentRating: ContentRating
  chapterNumber: string | null
  chapterTitle: string | null
  pageKeys: string[]
  totalPages: number
  bytes: number
  cachedAt: string
}

export interface DownloadQueueJob {
  chapterId: string
  mangaId: string
  mangaTitle: string
  mangaCoverUrl: string | null
  mangaContentRating: ContentRating
  chapterNumber: string | null
  chapterTitle: string | null
  downloadedPages: number
  totalPages: number
  status: 'queued' | 'downloading' | 'paused' | 'error'
  errorMessage?: string
}

const META_STORAGE_KEY = 'koma_offline_meta_v1'
const CACHE_NAME = 'koma-offline-chapters-v1'
const STORAGE_BUDGET_BYTES = 2 * 1024 * 1024 * 1024 // 2.0 GB soft cap display

function loadMeta(): Record<string, CachedChapterMeta> {
  if (!import.meta.client) return {}
  try {
    const raw = localStorage.getItem(META_STORAGE_KEY)
    return raw ? (JSON.parse(raw) as Record<string, CachedChapterMeta>) : {}
  } catch {
    return {}
  }
}

export function useOfflineDownloads() {
  const cachedChapters = useState<Record<string, CachedChapterMeta>>('koma:offlineChapters', () => loadMeta())
  const queue = useState<DownloadQueueJob[]>('koma:downloadQueue', () => [])
  const isPaused = useState<boolean>('koma:downloadPaused', () => false)
  const activeWorker = useState<boolean>('koma:downloadWorkerRunning', () => false)

  const { fetchAtHomeServer } = useMangaDex()
  const { settings } = useKomaSettings()
  const { isChapterRead } = useKomaLibrary()

  function persistMeta() {
    if (!import.meta.client) return
    try {
      localStorage.setItem(META_STORAGE_KEY, JSON.stringify(cachedChapters.value))
    } catch {
      // Ignore quota errors
    }
  }

  function isChapterCached(chapterId: string): boolean {
    return Boolean(cachedChapters.value[chapterId])
  }

  function isMangaCached(mangaId: string): boolean {
    return Object.values(cachedChapters.value).some((c) => c.mangaId === mangaId)
  }

  function getJobForChapter(chapterId: string): DownloadQueueJob | null {
    return queue.value.find((j) => j.chapterId === chapterId) || null
  }

  async function enqueueChapterDownload(payload: {
    chapterId: string
    mangaId: string
    mangaTitle: string
    mangaCoverUrl: string | null
    mangaContentRating: ContentRating
    chapterNumber: string | null
    chapterTitle: string | null
    totalPages?: number
  }) {
    if (isChapterCached(payload.chapterId)) return
    if (queue.value.some((j) => j.chapterId === payload.chapterId)) return

    queue.value = [
      ...queue.value,
      {
        ...payload,
        downloadedPages: 0,
        totalPages: payload.totalPages || 0,
        status: isPaused.value ? 'paused' : 'queued',
      },
    ]

    if (!isPaused.value) {
      void processQueue()
    }
  }

  async function processQueue() {
    if (!import.meta.client || activeWorker.value || isPaused.value) return
    activeWorker.value = true

    try {
      while (!isPaused.value) {
        const nextIdx = queue.value.findIndex((j) => j.status === 'queued' || j.status === 'paused')
        if (nextIdx === -1) break

        const job = queue.value[nextIdx]
        job.status = 'downloading'

        try {
          const atHome = await fetchAtHomeServer(job.chapterId)
          const urls = settings.value.dataSaver && atHome.dataSaverPages.length
            ? atHome.dataSaverPages
            : atHome.pages

          job.totalPages = urls.length
          const cache = 'caches' in window ? await window.caches.open(CACHE_NAME) : null
          const pageKeys: string[] = []
          let totalBytes = 0

          for (let i = 0; i < urls.length; i++) {
            if (isPaused.value) {
              job.status = 'paused'
              break
            }
            const pageUrl = urls[i]
            const cacheKey = `${window.location.origin}/__koma_offline__/${job.chapterId}/${i}`
            // Saved to the offline cache below, so skip a second copy in the HTTP cache
            const resp = await fetch(pageUrl, { cache: 'no-store' })
            if (!resp.ok) throw new Error(`Failed to fetch page ${i + 1}`)
            const blob = await resp.blob()
            totalBytes += blob.size

            if (cache) {
              await cache.put(
                cacheKey,
                new Response(blob, {
                  headers: { 'Content-Type': blob.type || 'image/jpeg' },
                }),
              )
            }
            pageKeys.push(cacheKey)
            job.downloadedPages = i + 1
          }

          if (job.status === 'downloading') {
            cachedChapters.value[job.chapterId] = {
              chapterId: job.chapterId,
              mangaId: job.mangaId,
              mangaTitle: job.mangaTitle,
              mangaCoverUrl: job.mangaCoverUrl,
              mangaContentRating: job.mangaContentRating,
              chapterNumber: job.chapterNumber,
              chapterTitle: job.chapterTitle,
              pageKeys,
              totalPages: pageKeys.length,
              bytes: totalBytes,
              cachedAt: new Date().toISOString(),
            }
            persistMeta()
            queue.value = queue.value.filter((j) => j.chapterId !== job.chapterId)
          }
        } catch (err: any) {
          job.status = 'error'
          job.errorMessage = err?.message || 'Download failed'
        }
      }
    } finally {
      activeWorker.value = false
    }
  }

  function togglePause() {
    isPaused.value = !isPaused.value
    if (isPaused.value) {
      queue.value.forEach((j) => {
        if (j.status === 'queued' || j.status === 'downloading') j.status = 'paused'
      })
    } else {
      queue.value.forEach((j) => {
        if (j.status === 'paused' || j.status === 'error') j.status = 'queued'
      })
      void processQueue()
    }
  }

  function cancelJob(chapterId: string) {
    queue.value = queue.value.filter((j) => j.chapterId !== chapterId)
  }

  async function getOfflineChapterPages(chapterId: string): Promise<string[] | null> {
    if (!import.meta.client) return null
    const meta = cachedChapters.value[chapterId]
    if (!meta || !('caches' in window)) return null
    try {
      const cache = await window.caches.open(CACHE_NAME)
      const blobUrls: string[] = []
      for (const key of meta.pageKeys) {
        const match = await cache.match(key)
        if (!match) return null
        const blob = await match.blob()
        blobUrls.push(URL.createObjectURL(blob))
      }
      return blobUrls
    } catch {
      return null
    }
  }

  async function removeChapterCache(chapterId: string) {
    const meta = cachedChapters.value[chapterId]
    if (meta && import.meta.client && 'caches' in window) {
      try {
        const cache = await window.caches.open(CACHE_NAME)
        await Promise.all(meta.pageKeys.map((k) => cache.delete(k)))
      } catch {
        // Ignore
      }
    }
    delete cachedChapters.value[chapterId]
    persistMeta()
  }

  async function removeSeriesCache(mangaId: string) {
    const ids = Object.values(cachedChapters.value)
      .filter((c) => c.mangaId === mangaId)
      .map((c) => c.chapterId)
    for (const id of ids) {
      await removeChapterCache(id)
    }
  }

  async function clearReadChaptersCache(): Promise<number> {
    const readIds = Object.keys(cachedChapters.value).filter((id) => isChapterRead(id))
    for (const id of readIds) {
      await removeChapterCache(id)
    }
    return readIds.length
  }

  const totalCachedBytes = computed(() =>
    Object.values(cachedChapters.value).reduce((sum, c) => sum + (c.bytes || 0), 0),
  )

  const cacheUsagePercent = computed(() =>
    Math.min(100, Math.max(totalCachedBytes.value > 0 ? 4 : 0, Math.round((totalCachedBytes.value / STORAGE_BUDGET_BYTES) * 100))),
  )

  const cachedSeriesGroups = computed(() => {
    const map = new Map<
      string,
      {
        mangaId: string
        mangaTitle: string
        mangaCoverUrl: string | null
        mangaContentRating: ContentRating
        chapters: CachedChapterMeta[]
        totalBytes: number
        latestChapterId: string
      }
    >()

    for (const ch of Object.values(cachedChapters.value)) {
      const existing = map.get(ch.mangaId)
      if (existing) {
        existing.chapters.push(ch)
        existing.totalBytes += ch.bytes
      } else {
        map.set(ch.mangaId, {
          mangaId: ch.mangaId,
          mangaTitle: ch.mangaTitle,
          mangaCoverUrl: ch.mangaCoverUrl,
          mangaContentRating: ch.mangaContentRating,
          chapters: [ch],
          totalBytes: ch.bytes,
          latestChapterId: ch.chapterId,
        })
      }
    }

    return Array.from(map.values()).map((group) => {
      group.chapters.sort((a, b) => Number.parseFloat(a.chapterNumber || '0') - Number.parseFloat(b.chapterNumber || '0'))
      group.latestChapterId = group.chapters[group.chapters.length - 1]?.chapterId || group.latestChapterId
      return group
    })
  })

  return {
    cachedChapters,
    queue,
    isPaused,
    totalCachedBytes,
    cacheUsagePercent,
    cachedSeriesGroups,
    storageBudgetBytes: STORAGE_BUDGET_BYTES,
    isChapterCached,
    isMangaCached,
    getJobForChapter,
    enqueueChapterDownload,
    togglePause,
    cancelJob,
    getOfflineChapterPages,
    removeChapterCache,
    removeSeriesCache,
    clearReadChaptersCache,
  }
}

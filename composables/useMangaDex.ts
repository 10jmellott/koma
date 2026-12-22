import type {
  AtHomeResponse,
  ChapterListResponse,
  ChapterResponse,
  ChapterTimelineItem,
  ChapterVolumeGroup,
  ContentRating,
  Demographic,
  MangaDexChapter,
  MangaDexManga,
  MangaDexTag,
  MangaListResponse,
  MangaResponse,
  MangaStatisticsItem,
  MangaStatisticsResponse,
  NormalizedChapter,
  NormalizedManga,
  PublicationStatus,
  TagListResponse,
  VolumeTimelineEntry,
} from '~/types/mangadex'
import fetchWithProxy, { transformForProxy } from '~/utils/proxy'
import { cleanDescription, formatUtcDateParam, pickLocalized } from '~/utils/format'

const API_BASE = 'https://api.mangadex.org'
const UPLOADS_BASE = 'https://uploads.mangadex.org'

interface CacheEntry<T> {
  value: T
  expiresAt: number
}

const responseCache = new Map<string, CacheEntry<any>>()
const DEFAULT_TTL_MS = 2 * 60 * 1000 // 2 minutes

if (import.meta.client && typeof window !== 'undefined') {
  window.addEventListener('koma:cache-cleared', (event: Event) => {
    const detail = (event as CustomEvent<{ type?: string }>).detail
    if (!detail?.type || detail.type === 'chapters' || detail.type === 'all') {
      responseCache.clear()
    }
  })
}

interface DeviceJsonCache {
  getCachedJson<T>(key: string): Promise<T | null>
  setCachedJson(key: string, data: unknown): Promise<void>
}

function getCached<T>(key: string): T | null {
  const hit = responseCache.get(key)
  if (!hit) return null
  if (Date.now() > hit.expiresAt) {
    responseCache.delete(key)
    return null
  }
  return hit.value as T
}

function setCached<T>(key: string, value: T, ttlMs = DEFAULT_TTL_MS) {
  responseCache.set(key, { value, expiresAt: Date.now() + ttlMs })
}

async function apiGet<T>(
  path: string,
  params?: URLSearchParams,
  ttlMs = DEFAULT_TTL_MS,
  deviceCache?: DeviceJsonCache,
): Promise<T> {
  const query = params && params.toString() ? `?${params.toString()}` : ''
  const url = `${API_BASE}${path}${query}`

  if (ttlMs > 0) {
    const cached = getCached<T>(url)
    if (cached) return cached
  }

  if (deviceCache) {
    const persisted = await deviceCache.getCachedJson<T>(url)
    if (persisted !== null) {
      if (ttlMs > 0) {
        setCached(url, persisted, ttlMs)
      }
      return persisted
    }
  }

  const res = await fetchWithProxy(url, {
    headers: { Accept: 'application/json' },
  })
  if (!res.ok) {
    throw new Error(`MangaDex API error (${res.status}) for ${path}`)
  }
  const data = (await res.json()) as T
  if (ttlMs > 0) {
    setCached(url, data, ttlMs)
  }
  if (deviceCache) {
    await deviceCache.setCachedJson(url, data)
  }
  return data
}

export function buildCoverUrl(
  mangaId: string,
  fileName: string | null | undefined,
  size: '256' | '512' | 'original' = '256',
): string | null {
  if (!fileName) return null
  const suffix = size === 'original' ? '' : `.${size}.jpg`
  return transformForProxy(`${UPLOADS_BASE}/covers/${mangaId}/${fileName}${suffix}`)
}

export function buildChapterPageUrl(
  baseUrl: string,
  hash: string,
  fileName: string,
  dataSaver = false,
): string {
  const quality = dataSaver ? 'data-saver' : 'data'
  return transformForProxy(`${baseUrl.replace(/\/+$/, '')}/${quality}/${hash}/${fileName}`)
}

export function normalizeManga(
  raw: MangaDexManga,
  stats?: MangaStatisticsItem,
): NormalizedManga {
  const attr = raw.attributes
  const coverRel = raw.relationships.find((r) => r.type === 'cover_art')
  const coverFileName = (coverRel?.attributes?.fileName as string | undefined) || null

  const authors = raw.relationships
    .filter((r) => r.type === 'author' && r.attributes?.name)
    .map((r) => String(r.attributes!.name))

  const artists = raw.relationships
    .filter((r) => r.type === 'artist' && r.attributes?.name)
    .map((r) => String(r.attributes!.name))

  const title = pickLocalized(attr.title, 'en') || 'Untitled'
  const altTitle = attr.altTitles?.length ? pickLocalized(attr.altTitles[0], 'en') || null : null
  const description = cleanDescription(pickLocalized(attr.description, 'en'))
  const availableLanguages = (attr.availableTranslatedLanguages || []).filter(
    (l): l is string => Boolean(l),
  )

  return {
    id: raw.id,
    title,
    altTitle: altTitle && altTitle !== title ? altTitle : null,
    description,
    coverFileName,
    coverUrl: buildCoverUrl(raw.id, coverFileName, '256'),
    coverUrlLarge: buildCoverUrl(raw.id, coverFileName, '512'),
    authors: Array.from(new Set(authors)),
    artists: Array.from(new Set(artists)),
    year: attr.year ?? null,
    status: attr.status,
    contentRating: attr.contentRating,
    demographic: attr.publicationDemographic ?? null,
    originalLanguage: attr.originalLanguage,
    availableLanguages,
    lastChapter: attr.lastChapter ?? null,
    lastVolume: attr.lastVolume ?? null,
    updatedAt: attr.updatedAt,
    tags: (attr.tags || []).map((t) => ({
      id: t.id,
      name: pickLocalized(t.attributes?.name, 'en'),
      group: t.attributes?.group || 'genre',
    })),
    bayesianRating: stats?.rating?.bayesian ?? stats?.rating?.average ?? null,
    follows: stats?.follows ?? null,
  }
}

export function normalizeChapter(raw: MangaDexChapter): NormalizedChapter {
  const attr = raw.attributes
  const groupRel = raw.relationships.find((r) => r.type === 'scanlation_group')
  const mangaRel = raw.relationships.find((r) => r.type === 'manga')
  const parsedNum = attr.chapter !== null && attr.chapter !== '' ? Number.parseFloat(attr.chapter) : null

  return {
    id: raw.id,
    mangaId: mangaRel?.id ?? null,
    mangaTitle: mangaRel?.attributes?.title ? pickLocalized(mangaRel.attributes.title, 'en') : undefined,
    mangaContentRating: mangaRel?.attributes?.contentRating as ContentRating | undefined,
    volume: attr.volume ?? null,
    chapter: attr.chapter ?? null,
    chapterNumeric: parsedNum !== null && !Number.isNaN(parsedNum) ? parsedNum : null,
    title: attr.title ? attr.title.trim() || null : null,
    pages: attr.pages || 0,
    translatedLanguage: attr.translatedLanguage,
    externalUrl: attr.externalUrl ?? null,
    publishAt: attr.publishAt || attr.createdAt,
    readableAt: attr.readableAt || attr.publishAt || attr.createdAt,
    scanlationGroupId: groupRel?.id ?? null,
    scanlationGroupName:
      (groupRel?.attributes?.name as string | undefined) ||
      (attr.externalUrl ? 'Official Publisher' : 'Independent'),
  }
}

export function buildChapterTimeline(
  chapters: NormalizedChapter[],
  preferredGroupId?: string | null,
  languageLabel = 'English',
): ChapterTimelineItem[] {
  // Group chapters by chapter number (or unique id if oneshot/unnumbered)
  const buckets = new Map<string, NormalizedChapter[]>()
  for (const ch of chapters) {
    const key = ch.chapter !== null && ch.chapter !== '' ? ch.chapter : `id:${ch.id}`
    const existing = buckets.get(key)
    if (existing) {
      existing.push(ch)
    } else {
      buckets.set(key, [ch])
    }
  }

  // Sort buckets descending by numeric chapter
  const sortedEntries = Array.from(buckets.entries()).sort(([, listA], [, listB]) => {
    const numA = listA[0].chapterNumeric ?? -1
    const numB = listB[0].chapterNumeric ?? -1
    if (numA !== numB) return numB - numA
    return new Date(listB[0].publishAt).getTime() - new Date(listA[0].publishAt).getTime()
  })

  const timeline: ChapterTimelineItem[] = []
  let prevWholeChapter: number | null = null

  for (const [key, list] of sortedEntries) {
    // Pick preferred group first, else prefer readable non-external chapter with pages, else most recent
    const sortedGroupList = [...list].sort((a, b) => {
      if (preferredGroupId) {
        if (a.scanlationGroupId === preferredGroupId && b.scanlationGroupId !== preferredGroupId) return -1
        if (b.scanlationGroupId === preferredGroupId && a.scanlationGroupId !== preferredGroupId) return 1
      }
      const aReadable = !a.externalUrl && a.pages > 0 ? 1 : 0
      const bReadable = !b.externalUrl && b.pages > 0 ? 1 : 0
      if (aReadable !== bReadable) return bReadable - aReadable
      return new Date(b.publishAt).getTime() - new Date(a.publishAt).getTime()
    })

    const primary = sortedGroupList[0]
    const currentWhole =
      primary.chapterNumeric !== null && primary.chapterNumeric >= 1
        ? Math.floor(primary.chapterNumeric)
        : null

    // Detect integer gaps between consecutive chapters (descending)
    if (prevWholeChapter !== null && currentWhole !== null && prevWholeChapter - currentWhole > 1) {
      const gapFrom = currentWhole + 1
      const gapTo = prevWholeChapter - 1
      if (gapTo - gapFrom < 500) {
        timeline.push({
          kind: 'gap',
          from: gapFrom,
          to: gapTo,
          language: languageLabel,
        })
      }
    }

    timeline.push({
      kind: 'chapter',
      chapterKey: key,
      primary,
      alternatives: sortedGroupList.slice(1),
    })

    if (currentWhole !== null) {
      prevWholeChapter = currentWhole
    }
  }

  return timeline
}

function formatVolumeChapterRange(items: ChapterTimelineItem[]): string {
  const numbered = items
    .filter((item): item is Extract<ChapterTimelineItem, { kind: 'chapter' }> => item.kind === 'chapter')
    .map((item) => item.primary)
    .filter((ch) => Boolean(ch.chapter && ch.chapter.trim()))

  if (!numbered.length) {
    const chapterCount = items.filter((item) => item.kind === 'chapter').length
    return chapterCount === 1 ? 'Oneshot' : ''
  }

  let minCh = numbered[0]
  let maxCh = numbered[0]

  for (const ch of numbered) {
    const curNum = ch.chapterNumeric
    const minNum = minCh.chapterNumeric
    const maxNum = maxCh.chapterNumeric
    if (curNum !== null && minNum !== null) {
      if (curNum < minNum) minCh = ch
    }
    if (curNum !== null && maxNum !== null) {
      if (curNum > maxNum) maxCh = ch
    }
  }

  const minLabel = minCh.chapter!.trim()
  const maxLabel = maxCh.chapter!.trim()
  return minLabel === maxLabel ? `Ch. ${minLabel}` : `Ch. ${minLabel} – ${maxLabel}`
}

function parseVolumeNumeric(vol: string | null): number | null {
  if (!vol) return null
  const num = Number.parseFloat(vol)
  return Number.isNaN(num) ? null : num
}

function getMaxChapterNumeric(rows: Extract<ChapterTimelineItem, { kind: 'chapter' }>[]): number | null {
  let max: number | null = null
  for (const r of rows) {
    const n = r.primary.chapterNumeric
    if (n !== null && (max === null || n > max)) {
      max = n
    }
  }
  return max
}

function getMaxPublishTs(rows: Extract<ChapterTimelineItem, { kind: 'chapter' }>[]): number {
  let max = 0
  for (const r of rows) {
    const ts = new Date(r.primary.publishAt).getTime()
    if (!Number.isNaN(ts) && ts > max) max = ts
  }
  return max
}

function buildMissingGapItems(
  aWhole: number,
  bWhole: number,
  presentWholeChapters: Set<number>,
  reportedMissingChapters: Set<number>,
  reverse: boolean,
  languageLabel: string,
): ChapterTimelineItem[] {
  const delta = reverse ? bWhole - aWhole : aWhole - bWhole
  if (delta <= 1 || delta > 500) return []

  const rangeStart = Math.min(aWhole, bWhole) + 1
  const rangeEnd = Math.max(aWhole, bWhole) - 1
  const ranges: Array<{ from: number; to: number }> = []
  let currentStart: number | null = null
  let currentEnd: number | null = null

  for (let ch = rangeStart; ch <= rangeEnd; ch++) {
    if (!presentWholeChapters.has(ch) && !reportedMissingChapters.has(ch)) {
      reportedMissingChapters.add(ch)
      if (currentStart === null) {
        currentStart = ch
        currentEnd = ch
      } else {
        currentEnd = ch
      }
    } else if (currentStart !== null && currentEnd !== null) {
      ranges.push({ from: currentStart, to: currentEnd })
      currentStart = null
      currentEnd = null
    }
  }

  if (currentStart !== null && currentEnd !== null) {
    ranges.push({ from: currentStart, to: currentEnd })
  }

  if (!reverse) {
    ranges.reverse()
  }

  return ranges.map(({ from, to }) => ({
    kind: 'gap' as const,
    from,
    to,
    language: languageLabel,
  }))
}

function insertIntraVolumeGaps(
  rows: Extract<ChapterTimelineItem, { kind: 'chapter' }>[],
  presentWholeChapters: Set<number>,
  reportedMissingChapters: Set<number>,
  reverse: boolean,
  languageLabel: string,
): ChapterTimelineItem[] {
  const items: ChapterTimelineItem[] = []
  let prevWhole: number | null = null

  for (const row of rows) {
    const currentWhole =
      row.primary.chapterNumeric !== null && row.primary.chapterNumeric >= 1
        ? Math.floor(row.primary.chapterNumeric)
        : null

    if (prevWhole !== null && currentWhole !== null) {
      items.push(
        ...buildMissingGapItems(
          prevWhole,
          currentWhole,
          presentWholeChapters,
          reportedMissingChapters,
          reverse,
          languageLabel,
        ),
      )
    }

    items.push(row)
    if (currentWhole !== null) {
      prevWhole = currentWhole
    }
  }

  return items
}

export function groupTimelineByVolume(
  timeline: ChapterTimelineItem[],
  reverse = false,
  languageLabel = 'English',
): {
  entries: VolumeTimelineEntry[]
  hasNamedVolumes: boolean
} {
  if (!timeline.length) {
    return { entries: [], hasNamedVolumes: false }
  }

  const chapterRows = timeline.filter(
    (item): item is Extract<ChapterTimelineItem, { kind: 'chapter' }> => item.kind === 'chapter',
  )

  const hasNamedVolumes = chapterRows.some((row) => Boolean(row.primary.volume?.trim()))

  if (!hasNamedVolumes) {
    const orderedItems = reverse ? [...timeline].reverse() : timeline
    return {
      hasNamedVolumes: false,
      entries: [
        {
          kind: 'volume',
          key: 'vol:none',
          volume: null,
          label: 'No Volume',
          chapterRangeLabel: formatVolumeChapterRange(orderedItems),
          chapterCount: chapterRows.length,
          items: orderedItems,
        },
      ],
    }
  }

  const presentWholeChapters = new Set<number>()
  for (const row of chapterRows) {
    if (row.primary.chapterNumeric !== null && row.primary.chapterNumeric >= 1) {
      presentWholeChapters.add(Math.floor(row.primary.chapterNumeric))
    }
  }
  const reportedMissingChapters = new Set<number>()

  // Smooth isolated null-volume chapters strictly sandwiched between chapters of the same volume
  const rawVolumes = chapterRows.map((row) => row.primary.volume?.trim() || null)
  const effectiveVolumes: Array<string | null> = [...rawVolumes]
  for (let i = 0; i < chapterRows.length; i++) {
    if (effectiveVolumes[i] !== null) continue
    const prevVol = i > 0 ? effectiveVolumes[i - 1] : null
    const nextVol = i + 1 < chapterRows.length ? rawVolumes[i + 1] : null
    if (prevVol && nextVol && prevVol === nextVol) {
      effectiveVolumes[i] = prevVol
    }
  }

  // Merge all chapters with the same volume into a single bucket (prevents duplicate/interleaved volume cards)
  const buckets = new Map<string, { volume: string | null; rows: Extract<ChapterTimelineItem, { kind: 'chapter' }>[] }>()
  for (let i = 0; i < chapterRows.length; i++) {
    const vol = effectiveVolumes[i]
    const bucketKey = vol ? `vol:${vol}` : 'vol:none'
    const existing = buckets.get(bucketKey)
    if (existing) {
      existing.rows.push(chapterRows[i])
    } else {
      buckets.set(bucketKey, { volume: vol, rows: [chapterRows[i]] })
    }
  }

  const namedBuckets = Array.from(buckets.entries())
    .filter(([, b]) => b.volume !== null)
    .sort(([, a], [, b]) => {
      const numA = parseVolumeNumeric(a.volume)
      const numB = parseVolumeNumeric(b.volume)
      if (numA !== null && numB !== null && numA !== numB) return numB - numA
      if (numA !== null && numB === null) return -1
      if (numA === null && numB !== null) return 1
      const chA = getMaxChapterNumeric(a.rows) ?? -1
      const chB = getMaxChapterNumeric(b.rows) ?? -1
      if (chA !== chB) return chB - chA
      return (b.volume || '').localeCompare(a.volume || '', undefined, { numeric: true })
    })

  const noneBucket = buckets.get('vol:none')
  const orderedBuckets: Array<[string, { volume: string | null; rows: Extract<ChapterTimelineItem, { kind: 'chapter' }>[] }]> = [
    ...namedBuckets,
  ]

  if (noneBucket) {
    const highestNamed = namedBuckets[0]?.[1]
    const noneMaxCh = getMaxChapterNumeric(noneBucket.rows)
    const namedMaxCh = highestNamed ? getMaxChapterNumeric(highestNamed.rows) : null
    const noneIsLatest =
      !highestNamed ||
      (noneMaxCh !== null && namedMaxCh !== null
        ? noneMaxCh >= namedMaxCh
        : getMaxPublishTs(noneBucket.rows) >= getMaxPublishTs(highestNamed.rows))

    if (noneIsLatest) {
      orderedBuckets.unshift(['vol:none', noneBucket])
    } else {
      orderedBuckets.push(['vol:none', noneBucket])
    }
  }

  if (reverse) {
    orderedBuckets.reverse()
  }

  const volumeGroups: ChapterVolumeGroup[] = orderedBuckets.map(([key, bucket]) => {
    const sortedRows = [...bucket.rows].sort((a, b) => {
      const numA = a.primary.chapterNumeric ?? -1
      const numB = b.primary.chapterNumeric ?? -1
      if (numA !== numB) return reverse ? numA - numB : numB - numA
      const tsA = new Date(a.primary.publishAt).getTime()
      const tsB = new Date(b.primary.publishAt).getTime()
      return reverse ? tsA - tsB : tsB - tsA
    })

    const items = insertIntraVolumeGaps(
      sortedRows,
      presentWholeChapters,
      reportedMissingChapters,
      reverse,
      languageLabel,
    )
    return {
      kind: 'volume',
      key,
      volume: bucket.volume,
      label: bucket.volume ? `Vol. ${bucket.volume}` : 'No Volume',
      chapterRangeLabel: formatVolumeChapterRange(items),
      chapterCount: sortedRows.length,
      items,
    }
  })

  // Insert cross-volume missing chapter banners validated against the complete timeline
  const entries: VolumeTimelineEntry[] = []
  let prevEdgeWhole: number | null = null

  for (const group of volumeGroups) {
    // Unnumbered extras carry no position, so volume edges come from numbered chapters only
    const wholeNumbers = group.items.flatMap((item) =>
      item.kind === 'chapter' && item.primary.chapterNumeric !== null && item.primary.chapterNumeric >= 1
        ? [Math.floor(item.primary.chapterNumeric)]
        : [],
    )
    const firstWhole = wholeNumbers[0] ?? null
    const lastWhole = wholeNumbers[wholeNumbers.length - 1] ?? null

    if (prevEdgeWhole !== null && firstWhole !== null) {
      const crossGaps = buildMissingGapItems(
        prevEdgeWhole,
        firstWhole,
        presentWholeChapters,
        reportedMissingChapters,
        reverse,
        languageLabel,
      )
      for (const gap of crossGaps) {
        if (gap.kind === 'gap') entries.push(gap)
      }
    }

    entries.push(group)
    if (lastWhole !== null) {
      prevEdgeWhole = lastWhole
    }
  }

  return { entries, hasNamedVolumes: true }
}

export interface SearchMangaParams {
  title?: string
  limit?: number
  offset?: number
  contentRatings?: ContentRating[]
  statuses?: PublicationStatus[]
  demographics?: Demographic[]
  includedTagIds?: string[]
  includedTagsMode?: 'AND' | 'OR'
  excludedTagIds?: string[]
  excludedTagsMode?: 'AND' | 'OR'
  translatedLanguage?: string
  hasAvailableChapters?: boolean
  orderBy?: 'rating' | 'relevance' | 'latestUploadedChapter' | 'followedCount' | 'updatedAt'
  orderDir?: 'asc' | 'desc'
  updatedAtSince?: string
  createdAtSince?: string
  ids?: string[]
}

export type DiscoveryFeedTab = 'recent' | 'completed' | 'trending' | 'rising'

export function useMangaDex() {
  const { getCachedJson, setCachedJson } = useDeviceCache()
  const chaptersDeviceCache: DeviceJsonCache = { getCachedJson, setCachedJson }

  async function fetchStatistics(
    mangaIds: string[],
    persistToDeviceCache = false,
  ): Promise<Record<string, MangaStatisticsItem>> {
    if (!mangaIds.length) return {}
    const unique = Array.from(new Set(mangaIds)).slice(0, 100)
    const params = new URLSearchParams()
    unique.forEach((id) => params.append('manga[]', id))
    try {
      const res = await apiGet<MangaStatisticsResponse>(
        '/statistics/manga',
        params,
        5 * 60 * 1000,
        persistToDeviceCache ? chaptersDeviceCache : undefined,
      )
      return res.statistics || {}
    } catch {
      return {}
    }
  }

  async function fetchTags(): Promise<MangaDexTag[]> {
    const res = await apiGet<TagListResponse>('/manga/tag', undefined, 30 * 60 * 1000)
    return res.data || []
  }

  async function resolveTagIdsByNames(names: string[]): Promise<string[]> {
    if (!names.length) return []
    const allTags = await fetchTags()
    const wanted = new Set(names.map((n) => n.toLowerCase()))
    return allTags
      .filter((t) => wanted.has(pickLocalized(t.attributes.name, 'en').toLowerCase()))
      .map((t) => t.id)
  }

  async function searchManga(opts: SearchMangaParams): Promise<{
    items: NormalizedManga[]
    total: number
    limit: number
    offset: number
  }> {
    const params = new URLSearchParams()
    params.set('limit', String(opts.limit ?? 12))
    params.set('offset', String(opts.offset ?? 0))
    params.append('includes[]', 'cover_art')
    params.append('includes[]', 'author')
    params.append('includes[]', 'artist')

    if (opts.title?.trim()) {
      params.set('title', opts.title.trim())
    }
    if (opts.ids?.length) {
      opts.ids.slice(0, 100).forEach((id) => params.append('ids[]', id))
    }

    opts.contentRatings?.forEach((r) => params.append('contentRating[]', r))

    opts.statuses?.forEach((s) => params.append('status[]', s))
    opts.demographics?.forEach((d) => params.append('publicationDemographic[]', d))

    if (opts.includedTagIds?.length) {
      opts.includedTagIds.forEach((id) => params.append('includedTags[]', id))
      params.set('includedTagsMode', opts.includedTagsMode || 'AND')
    }
    if (opts.excludedTagIds?.length) {
      opts.excludedTagIds.forEach((id) => params.append('excludedTags[]', id))
      params.set('excludedTagsMode', opts.excludedTagsMode || 'OR')
    }

    if (opts.translatedLanguage && opts.hasAvailableChapters !== false) {
      params.append('availableTranslatedLanguage[]', opts.translatedLanguage)
      params.set('hasAvailableChapters', 'true')
    }

    if (opts.updatedAtSince) params.set('updatedAtSince', opts.updatedAtSince)
    if (opts.createdAtSince) params.set('createdAtSince', opts.createdAtSince)

    const orderBy = opts.orderBy || 'followedCount'
    const orderDir = opts.orderDir || 'desc'
    // MangaDex only supports order[relevance] when title is supplied
    const safeOrderBy = orderBy === 'relevance' && !opts.title?.trim() ? 'followedCount' : orderBy
    params.set(`order[${safeOrderBy}]`, orderDir)

    const res = await apiGet<MangaListResponse>('/manga', params)
    const ids = res.data.map((m) => m.id)
    const stats = await fetchStatistics(ids)
    const items = res.data.map((m) => normalizeManga(m, stats[m.id]))

    return {
      items,
      total: Math.min(res.total || 0, 10000),
      limit: res.limit,
      offset: res.offset,
    }
  }

  async function fetchRecentlyUpdatedFeed(
    page: number,
    pageSize: number,
    options: {
      contentRatings: ContentRating[]
      excludedTagIds?: string[]
      translatedLanguage?: string
      hideUntranslated?: boolean
      statuses?: PublicationStatus[]
    },
  ): Promise<{
    items: NormalizedManga[]
    total: number
    limit: number
    offset: number
  }> {
    const offset = (page - 1) * pageSize
    const neededCount = offset + pageSize
    const ratings = options.contentRatings ?? []
    const excludedSet = new Set(options.excludedTagIds || [])
    const requiredStatuses = new Set(options.statuses || [])
    const nowCutoff = Date.now() + 60 * 1000

    const seen = new Map<string, { mangaId: string; chapter: string | null; updatedAt: string }>()
    const maxChapterBatches = requiredStatuses.size > 0 ? 8 : 4
    let chapterOffset = 0
    let exhausted = false

    for (let batch = 0; batch < maxChapterBatches; batch++) {
      const params = new URLSearchParams()
      params.set('limit', '100')
      params.set('offset', String(chapterOffset))
      params.append('includes[]', 'manga')
      params.set('order[readableAt]', 'desc')
      params.set('includeFuturePublishAt', '0')
      ratings.forEach((r) => params.append('contentRating[]', r))
      if (options.translatedLanguage && options.hideUntranslated !== false) {
        params.append('translatedLanguage[]', options.translatedLanguage)
      }

      const res = await apiGet<ChapterListResponse>('/chapter', params, 60 * 1000)
      const list = res.data || []

      for (const rawCh of list) {
        const readableAt = rawCh.attributes.readableAt || rawCh.attributes.publishAt || rawCh.attributes.createdAt
        const ts = new Date(readableAt).getTime()
        if (!Number.isNaN(ts) && ts > nowCutoff) continue

        const mangaRel = rawCh.relationships.find((r) => r.type === 'manga')
        if (!mangaRel?.id || seen.has(mangaRel.id)) continue

        if (requiredStatuses.size > 0) {
          const relStatus = mangaRel.attributes?.status as PublicationStatus | undefined
          if (!relStatus || !requiredStatuses.has(relStatus)) continue
        }

        if (excludedSet.size > 0) {
          const relTags = (mangaRel.attributes?.tags as Array<{ id?: string }> | undefined) || []
          if (relTags.some((t) => t.id && excludedSet.has(t.id))) continue
        }

        const chNum = rawCh.attributes.chapter && rawCh.attributes.chapter.trim()
          ? rawCh.attributes.chapter.trim()
          : null

        seen.set(mangaRel.id, {
          mangaId: mangaRel.id,
          chapter: chNum,
          updatedAt: readableAt,
        })
      }

      chapterOffset += list.length
      if (list.length < 100 || chapterOffset >= (res.total || 0)) {
        exhausted = true
        break
      }
      if (seen.size > neededCount) {
        break
      }
    }

    const ordered = Array.from(seen.values())
    if (!ordered.length && requiredStatuses.size > 0) {
      return searchManga({
        limit: pageSize,
        offset,
        contentRatings: ratings,
        statuses: options.statuses,
        excludedTagIds: options.excludedTagIds,
        translatedLanguage: options.translatedLanguage,
        hasAvailableChapters: options.hideUntranslated,
        orderBy: 'latestUploadedChapter',
        orderDir: 'desc',
      })
    }

    const pageSlice = ordered.slice(offset, offset + pageSize)
    if (!pageSlice.length) {
      return {
        items: [],
        total: ordered.length,
        limit: pageSize,
        offset,
      }
    }

    const pageIds = pageSlice.map((entry) => entry.mangaId)
    const mangaParams = new URLSearchParams()
    mangaParams.set('limit', String(pageIds.length))
    pageIds.forEach((id) => mangaParams.append('ids[]', id))
    mangaParams.append('includes[]', 'cover_art')
    mangaParams.append('includes[]', 'author')
    mangaParams.append('includes[]', 'artist')
    ratings.forEach((r) => mangaParams.append('contentRating[]', r))

    const [mangaRes, stats] = await Promise.all([
      apiGet<MangaListResponse>('/manga', mangaParams, 2 * 60 * 1000),
      fetchStatistics(pageIds),
    ])

    const mangaById = new Map<string, NormalizedManga>()
    for (const rawManga of mangaRes.data || []) {
      mangaById.set(rawManga.id, normalizeManga(rawManga, stats[rawManga.id]))
    }

    const items: NormalizedManga[] = []
    for (const entry of pageSlice) {
      const m = mangaById.get(entry.mangaId)
      if (!m) continue
      if (requiredStatuses.size > 0 && !requiredStatuses.has(m.status)) continue
      items.push({
        ...m,
        lastChapter: entry.chapter || m.lastChapter,
        updatedAt: entry.updatedAt || m.updatedAt,
      })
    }

    const total = exhausted ? ordered.length : Math.max(ordered.length, offset + items.length)
    return {
      items,
      total,
      limit: pageSize,
      offset,
    }
  }

  async function fetchDiscoveryFeed(
    tab: DiscoveryFeedTab,
    page: number,
    pageSize: number,
    options: {
      contentRatings: ContentRating[]
      excludedTagIds?: string[]
      translatedLanguage?: string
      hideUntranslated?: boolean
    },
  ) {
    const offset = (page - 1) * pageSize
    if (tab === 'recent') {
      return fetchRecentlyUpdatedFeed(page, pageSize, options)
    }
    if (tab === 'completed') {
      return fetchRecentlyUpdatedFeed(page, pageSize, {
        ...options,
        statuses: ['completed'],
      })
    }
    if (tab === 'trending') {
      return searchManga({
        limit: pageSize,
        offset,
        contentRatings: options.contentRatings,
        excludedTagIds: options.excludedTagIds,
        translatedLanguage: options.translatedLanguage,
        hasAvailableChapters: options.hideUntranslated,
        updatedAtSince: formatUtcDateParam(7),
        orderBy: 'followedCount',
        orderDir: 'desc',
      })
    }
    return searchManga({
      limit: pageSize,
      offset,
      contentRatings: options.contentRatings,
      excludedTagIds: options.excludedTagIds,
      translatedLanguage: options.translatedLanguage,
      hasAvailableChapters: options.hideUntranslated,
      updatedAtSince: formatUtcDateParam(60),
      orderBy: 'rating',
      orderDir: 'desc',
    })
  }

  async function fetchRandomManga(options: {
    contentRatings: ContentRating[]
    excludedTagIds?: string[]
  }): Promise<NormalizedManga> {
    const params = new URLSearchParams()
    params.append('includes[]', 'cover_art')
    params.append('includes[]', 'author')
    params.append('includes[]', 'artist')
    options.contentRatings.forEach((r) => params.append('contentRating[]', r))
    options.excludedTagIds?.forEach((id) => params.append('excludedTags[]', id))

    const res = await apiGet<MangaResponse>('/manga/random', params, 0)
    const stats = await fetchStatistics([res.data.id])
    return normalizeManga(res.data, stats[res.data.id])
  }

  async function fetchMangaById(id: string): Promise<NormalizedManga> {
    const params = new URLSearchParams()
    params.append('includes[]', 'cover_art')
    params.append('includes[]', 'author')
    params.append('includes[]', 'artist')
    const [res, stats] = await Promise.all([
      apiGet<MangaResponse>(`/manga/${id}`, params, 5 * 60 * 1000, chaptersDeviceCache),
      fetchStatistics([id], true),
    ])
    return normalizeManga(res.data, stats[id])
  }

  async function fetchMangaFeed(
    mangaId: string,
    opts?: {
      translatedLanguage?: string
      limit?: number
      offset?: number
      orderBy?: 'chapter' | 'publishAt'
      orderDir?: 'asc' | 'desc'
      contentRatings?: ContentRating[]
      skipDeviceCache?: boolean
    },
  ): Promise<{ chapters: NormalizedChapter[]; total: number }> {
    const params = new URLSearchParams()
    params.set('limit', String(opts?.limit ?? 100))
    params.set('offset', String(opts?.offset ?? 0))
    params.append('includes[]', 'scanlation_group')
    params.set(`order[${opts?.orderBy ?? 'chapter'}]`, opts?.orderDir || 'desc')
    if (opts?.translatedLanguage) {
      params.append('translatedLanguage[]', opts.translatedLanguage)
    }
    // Omitted = all ratings (a single title's chapters should always list);
    // an explicit empty array sends no filter so MangaDex applies its defaults.
    const ratings: ContentRating[] = opts?.contentRatings
      ?? ['safe', 'suggestive', 'erotica', 'pornographic']
    ratings.forEach((r) => params.append('contentRating[]', r))

    const res = await apiGet<ChapterListResponse>(
      `/manga/${mangaId}/feed`,
      params,
      60 * 1000,
      opts?.skipDeviceCache ? undefined : chaptersDeviceCache,
    )
    const chapters = res.data.map((ch) => ({
      ...normalizeChapter(ch),
      mangaId,
    }))
    return { chapters, total: res.total || chapters.length }
  }

  async function fetchLatestUpdates(opts: {
    mangaIds?: string[]
    translatedLanguage?: string
    contentRatings?: ContentRating[]
    limit?: number
    offset?: number
  }): Promise<{ chapters: NormalizedChapter[]; total: number }> {
    const params = new URLSearchParams()
    params.set('limit', String(opts.limit ?? 12))
    params.set('offset', String(opts.offset ?? 0))
    params.append('includes[]', 'scanlation_group')
    params.append('includes[]', 'manga')
    params.set('order[publishAt]', 'desc')
    if (opts.translatedLanguage) {
      params.append('translatedLanguage[]', opts.translatedLanguage)
    }
    opts.contentRatings?.forEach((r) => params.append('contentRating[]', r))

    // If querying updates for user's library series (capped per request)
    if (opts.mangaIds?.length) {
      // MangaDex /chapter supports single `manga` param, so fetch feeds in parallel if multiple
      const targets = opts.mangaIds.slice(0, 12)
      const feedResults = await Promise.allSettled(
        targets.map((mid) =>
          fetchMangaFeed(mid, {
            translatedLanguage: opts.translatedLanguage || 'en',
            limit: 4,
            orderDir: 'desc',
            contentRatings: opts.contentRatings ?? [],
            skipDeviceCache: true,
          }),
        ),
      )
      const combined: NormalizedChapter[] = []
      for (const r of feedResults) {
        if (r.status === 'fulfilled') {
          combined.push(...r.value.chapters)
        }
      }
      combined.sort((a, b) => new Date(b.publishAt).getTime() - new Date(a.publishAt).getTime())
      const start = opts.offset ?? 0
      const limit = opts.limit ?? 12
      const sliced = combined.slice(start, start + limit)
      await hydrateChapterMangaCovers(sliced)
      return { chapters: sliced, total: combined.length }
    }

    const res = await apiGet<ChapterListResponse>('/chapter', params, 60 * 1000)
    const chapters = res.data.map(normalizeChapter)
    await hydrateChapterMangaCovers(chapters)
    return {
      chapters,
      total: Math.min(res.total || chapters.length, 500),
    }
  }

  async function fetchShelfFeeds(opts: {
    mangaIds: string[]
    // Series with no numbered baseline: new chapters are found by date, so fetch the latest published
    byPublishDateIds?: Set<string>
    isStale?: () => boolean
    translatedLanguage?: string
    perMangaLimit?: number
  }): Promise<Record<string, { chapters: NormalizedChapter[]; total: number; manga?: NormalizedManga }>> {
    const targets = Array.from(new Set(opts.mangaIds.filter(Boolean)))
    if (!targets.length) return {}

    // Larger shelves load in spaced batches to stay under MangaDex rate limits
    const batchSize = 24
    if (targets.length > batchSize) {
      const merged: Awaited<ReturnType<typeof fetchShelfFeeds>> = {}
      for (let i = 0; i < targets.length; i += batchSize) {
        if (i > 0) await new Promise((resolve) => setTimeout(resolve, 1000))
        if (opts.isStale?.()) break
        Object.assign(merged, await fetchShelfFeeds({ ...opts, mangaIds: targets.slice(i, i + batchSize) }))
      }
      return merged
    }

    const allRatings: ContentRating[] = ['safe', 'suggestive', 'erotica', 'pornographic']
    const lang = opts.translatedLanguage || 'en'
    const limit = opts.perMangaLimit ?? 100

    const [feedResults, mangaRes] = await Promise.all([
      Promise.allSettled(
        targets.map((mid) =>
          fetchMangaFeed(mid, {
            translatedLanguage: lang,
            limit,
            orderBy: opts.byPublishDateIds?.has(mid) ? 'publishAt' : 'chapter',
            orderDir: 'desc',
            contentRatings: allRatings,
            skipDeviceCache: true,
          }),
        ),
      ),
      (async () => {
        try {
          const params = new URLSearchParams()
          params.set('limit', String(Math.min(targets.length, 100)))
          targets.forEach((id) => params.append('ids[]', id))
          params.append('includes[]', 'cover_art')
          const res = await apiGet<MangaListResponse>('/manga', params, 5 * 60 * 1000)
          const map = new Map<string, NormalizedManga>()
          for (const m of res.data) {
            map.set(m.id, normalizeManga(m))
          }
          return map
        } catch {
          return new Map<string, NormalizedManga>()
        }
      })(),
    ])

    const output: Record<string, { chapters: NormalizedChapter[]; total: number; manga?: NormalizedManga }> = {}
    targets.forEach((mid, idx) => {
      const settled = feedResults[idx]
      const manga = mangaRes.get(mid)
      if (settled && settled.status === 'fulfilled') {
        const chapters = settled.value.chapters.map((ch) => ({
          ...ch,
          mangaId: mid,
          mangaTitle: manga?.title || ch.mangaTitle,
          mangaCoverUrl: manga?.coverUrl ?? ch.mangaCoverUrl,
          mangaContentRating: manga?.contentRating || ch.mangaContentRating,
        }))
        output[mid] = {
          chapters,
          total: settled.value.total,
          manga,
        }
      }
    })

    return output
  }

  async function hydrateChapterMangaCovers(chapters: NormalizedChapter[]) {
    const mangaIds = Array.from(new Set(chapters.map((c) => c.mangaId).filter((id): id is string => Boolean(id))))
    if (!mangaIds.length) return
    try {
      const params = new URLSearchParams()
      params.set('limit', String(Math.min(mangaIds.length, 100)))
      mangaIds.slice(0, 100).forEach((id) => params.append('ids[]', id))
      params.append('includes[]', 'cover_art')
      const res = await apiGet<MangaListResponse>('/manga', params, 5 * 60 * 1000)
      const map = new Map<string, NormalizedManga>()
      for (const m of res.data) {
        map.set(m.id, normalizeManga(m))
      }
      for (const ch of chapters) {
        if (!ch.mangaId) continue
        const m = map.get(ch.mangaId)
        if (m) {
          ch.mangaTitle = m.title
          ch.mangaCoverUrl = m.coverUrl
          ch.mangaContentRating = m.contentRating
        }
      }
    } catch {
      // Best-effort cover hydration
    }
  }

  async function fetchChapterById(chapterId: string): Promise<NormalizedChapter> {
    const params = new URLSearchParams()
    params.append('includes[]', 'manga')
    params.append('includes[]', 'scanlation_group')
    const res = await apiGet<ChapterResponse>(
      `/chapter/${chapterId}`,
      params,
      5 * 60 * 1000,
      chaptersDeviceCache,
    )
    return normalizeChapter(res.data)
  }

  async function fetchAtHomeServer(chapterId: string): Promise<{
    baseUrl: string
    hash: string
    pages: string[]
    dataSaverPages: string[]
  }> {
    // At-home URLs expire after 15 minutes; keep cache TTL short (5 min, in-memory only)
    const res = await apiGet<AtHomeResponse>(`/at-home/server/${chapterId}`, undefined, 5 * 60 * 1000)
    return {
      baseUrl: res.baseUrl,
      hash: res.chapter.hash,
      pages: res.chapter.data.map((file) => buildChapterPageUrl(res.baseUrl, res.chapter.hash, file, false)),
      dataSaverPages: res.chapter.dataSaver.map((file) => buildChapterPageUrl(res.baseUrl, res.chapter.hash, file, true)),
    }
  }

  async function fetchSimilarManga(
    manga: NormalizedManga,
    contentRatings: ContentRating[],
    translatedLanguage = 'en',
  ): Promise<NormalizedManga[]> {
    const genreTagIds = manga.tags
      .filter((t) => t.group === 'genre' || t.group === 'theme')
      .slice(0, 3)
      .map((t) => t.id)

    if (!genreTagIds.length) return []
    const res = await searchManga({
      limit: 6,
      includedTagIds: genreTagIds,
      includedTagsMode: 'OR',
      contentRatings,
      translatedLanguage,
      hasAvailableChapters: true,
      orderBy: 'rating',
      orderDir: 'desc',
    })
    return res.items.filter((m) => m.id !== manga.id).slice(0, 4)
  }

  return {
    fetchTags,
    resolveTagIdsByNames,
    searchManga,
    fetchDiscoveryFeed,
    fetchRandomManga,
    fetchMangaById,
    fetchMangaFeed,
    fetchLatestUpdates,
    fetchShelfFeeds,
    fetchChapterById,
    fetchAtHomeServer,
    fetchSimilarManga,
    buildCoverUrl,
    buildChapterPageUrl,
    buildChapterTimeline,
    groupTimelineByVolume,
  }
}

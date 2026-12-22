import type { ContentRating, NormalizedManga } from '~/types/mangadex'

export interface LibraryEntry {
  mangaId: string
  title: string
  coverUrl: string | null
  contentRating: ContentRating
  genres: string[]
  lastKnownChapter: string | null
  preferredGroupId: string | null
  preferredGroupName: string | null
  addedAt: string
  updatedAt: string
}

export interface ReadingProgress {
  mangaId: string
  mangaTitle: string
  coverUrl: string | null
  contentRating: ContentRating
  genres: string[]
  chapterId: string
  chapterNumber: string | null
  chapterTitle: string | null
  page: number
  totalPages: number
  scrollY?: number
  scrollRatio?: number
  updatedAt: string
}

export interface ChapterScrollState {
  chapterId: string
  page: number
  scrollY: number
  scrollRatio: number
  anchorPageIndex: number
  anchorPageOffsetRatio: number
  totalPages: number
  updatedAt: string
}

export interface ReadChapterRecord {
  chapterId: string
  mangaId: string
  mangaTitle: string
  chapterNumber: string | null
  pagesRead: number
  genres: string[]
  readAt: string
}

interface PersistedLibraryState {
  entries: Record<string, LibraryEntry>
  progress: Record<string, ReadingProgress>
  readChapters: Record<string, ReadChapterRecord>
  chapterScroll: Record<string, ChapterScrollState>
}

const STORAGE_KEY = 'koma_library_v1'

function emptyState(): PersistedLibraryState {
  return {
    entries: {},
    progress: {},
    readChapters: {},
    chapterScroll: {},
  }
}

// Older saves carried a status and custom shelves per series; every saved series now sits on the one shelf
function toShelfEntry(saved: LibraryEntry & { status?: unknown; shelfIds?: unknown }): LibraryEntry {
  const { status: _status, shelfIds: _shelfIds, ...entry } = saved
  return entry
}

function loadState(): PersistedLibraryState {
  if (!import.meta.client) return emptyState()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return emptyState()
    const parsed = JSON.parse(raw) as Partial<PersistedLibraryState>
    return {
      entries: Object.fromEntries(
        Object.entries(parsed.entries || {}).map(([id, entry]) => [id, toShelfEntry(entry)]),
      ),
      progress: parsed.progress || {},
      readChapters: parsed.readChapters || {},
      chapterScroll: parsed.chapterScroll || {},
    }
  } catch {
    return emptyState()
  }
}

export function useKomaLibrary() {
  const state = useState<PersistedLibraryState>('koma:library', () => loadState())

  function persist() {
    if (!import.meta.client) return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.value))
    } catch {
      // Ignore quota errors
    }
  }

  function getEntry(mangaId: string): LibraryEntry | null {
    return state.value.entries[mangaId] || null
  }

  function toggleShelf(
    manga: Pick<NormalizedManga, 'id' | 'title' | 'coverUrl' | 'contentRating' | 'tags' | 'lastChapter'>,
  ) {
    if (state.value.entries[manga.id]) {
      delete state.value.entries[manga.id]
      persist()
      return
    }
    const now = new Date().toISOString()
    state.value.entries[manga.id] = {
      mangaId: manga.id,
      title: manga.title,
      coverUrl: manga.coverUrl,
      contentRating: manga.contentRating,
      genres: manga.tags.filter((t) => t.group === 'genre' || t.group === 'theme').slice(0, 5).map((t) => t.name),
      lastKnownChapter: manga.lastChapter ?? null,
      preferredGroupId: null,
      preferredGroupName: null,
      addedAt: now,
      updatedAt: now,
    }
    persist()
  }

  function setPreferredGroup(mangaId: string, groupId: string | null, groupName: string | null) {
    const existing = state.value.entries[mangaId]
    if (!existing) return
    state.value.entries[mangaId] = {
      ...existing,
      preferredGroupId: groupId,
      preferredGroupName: groupName,
      updatedAt: new Date().toISOString(),
    }
    persist()
  }

  function recordProgress(payload: Omit<ReadingProgress, 'updatedAt'>) {
    const now = new Date().toISOString()
    state.value.progress[payload.mangaId] = {
      ...payload,
      updatedAt: now,
    }

    // Mark chapter read when user reaches >= 80% or the last page
    const isNearEnd = payload.totalPages > 0 && payload.page >= Math.max(1, Math.floor(payload.totalPages * 0.8))
    if (isNearEnd || payload.totalPages === 1) {
      markChapterRead({
        chapterId: payload.chapterId,
        mangaId: payload.mangaId,
        mangaTitle: payload.mangaTitle,
        chapterNumber: payload.chapterNumber,
        pagesRead: payload.totalPages || payload.page,
        genres: payload.genres,
      })
    } else {
      persist()
    }
  }

  function markChapterRead(payload: Omit<ReadChapterRecord, 'readAt'>) {
    state.value.readChapters[payload.chapterId] = {
      ...payload,
      readAt: new Date().toISOString(),
    }
    persist()
  }

  function isChapterRead(chapterId: string): boolean {
    return Boolean(state.value.readChapters[chapterId])
  }

  function getProgress(mangaId: string): ReadingProgress | null {
    return state.value.progress[mangaId] || null
  }

  // Drops a manga from Recently Read. Chapters already marked read are kept.
  function removeProgress(mangaId: string) {
    delete state.value.progress[mangaId]
    persist()
  }

  function restoreProgress(progress: ReadingProgress) {
    state.value.progress[progress.mangaId] = progress
    persist()
  }

  function saveChapterScroll(payload: Omit<ChapterScrollState, 'updatedAt'>) {
    if (!payload.chapterId) return
    if (!state.value.chapterScroll) {
      state.value.chapterScroll = {}
    }
    state.value.chapterScroll[payload.chapterId] = {
      ...payload,
      updatedAt: new Date().toISOString(),
    }
    persist()
  }

  function getChapterScroll(chapterId: string): ChapterScrollState | null {
    return state.value.chapterScroll?.[chapterId] || null
  }

  function clearReadingHistory() {
    state.value.progress = {}
    state.value.readChapters = {}
    state.value.chapterScroll = {}
    persist()
  }

  // Derived lists
  const allEntries = computed(() =>
    Object.values(state.value.entries).sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    ),
  )

  // Full list of recently read manga (includes all ratings, for Library view)
  const recentlyReadList = computed(() =>
    Object.values(state.value.progress).sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    ),
  )

  const continueReadingList = computed(() => recentlyReadList.value.slice(0, 6))

  const shelfMangaIds = computed(() => allEntries.value.map((e) => e.mangaId))

  const readChaptersByManga = computed(() => {
    const byManga = new Map<string, ReadChapterRecord[]>()
    for (const rec of Object.values(state.value.readChapters)) {
      const records = byManga.get(rec.mangaId)
      if (records) records.push(rec)
      else byManga.set(rec.mangaId, [rec])
    }
    return byManga
  })

  function getMangaReadBaseline(mangaId: string): {
    readChapterIds: Set<string>
    readChapterNumbers: Set<string>
    highestNumericChapter: number | null
    newSince: number
  } {
    const readChapterIds = new Set<string>()
    const readChapterNumbers = new Set<string>()
    let highestNumericChapter: number | null = null
    let lastReadAt = 0

    const recordNumber = (raw: string | null | undefined) => {
      if (raw === null || raw === undefined || raw === '') return
      readChapterNumbers.add(raw)
      const parsed = Number.parseFloat(raw)
      if (!Number.isNaN(parsed)) {
        highestNumericChapter =
          highestNumericChapter === null ? parsed : Math.max(highestNumericChapter, parsed)
      }
    }

    const prog = state.value.progress[mangaId]
    if (prog) {
      readChapterIds.add(prog.chapterId)
      recordNumber(prog.chapterNumber)
      lastReadAt = Math.max(lastReadAt, new Date(prog.updatedAt).getTime() || 0)
    }

    for (const rec of readChaptersByManga.value.get(mangaId) ?? []) {
      readChapterIds.add(rec.chapterId)
      recordNumber(rec.chapterNumber)
      lastReadAt = Math.max(lastReadAt, new Date(rec.readAt).getTime() || 0)
    }

    return {
      readChapterIds,
      readChapterNumbers,
      highestNumericChapter,
      // Nothing read yet: only chapters published since the series was shelved count as new
      newSince: lastReadAt || new Date(state.value.entries[mangaId]?.addedAt ?? 0).getTime() || 0,
    }
  }

  // Private Local Reading Insights (zero telemetry, 100% computed on-device)
  const insights = computed(() => {
    const records = Object.values(state.value.readChapters)
    const now = new Date()

    // Unique reading days (YYYY-MM-DD local)
    const dayKey = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

    const activeDaySet = new Set<string>()
    for (const r of records) {
      activeDaySet.add(dayKey(new Date(r.readAt)))
    }
    for (const p of Object.values(state.value.progress)) {
      activeDaySet.add(dayKey(new Date(p.updatedAt)))
    }

    // Current streak
    let currentStreak = 0
    const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    if (!activeDaySet.has(dayKey(cursor))) {
      cursor.setDate(cursor.getDate() - 1)
    }
    while (activeDaySet.has(dayKey(cursor))) {
      currentStreak += 1
      cursor.setDate(cursor.getDate() - 1)
    }

    // Best streak
    const sortedDays = Array.from(activeDaySet).sort()
    let bestStreak = currentStreak
    let run = 0
    let prevTime: number | null = null
    for (const dk of sortedDays) {
      const [y, m, d] = dk.split('-').map(Number)
      const t = new Date(y, m - 1, d).getTime()
      if (prevTime !== null && t - prevTime === 24 * 60 * 60 * 1000) {
        run += 1
      } else {
        run = 1
      }
      if (run > bestStreak) bestStreak = run
      prevTime = t
    }

    // This month chapters & series
    const thisYear = now.getFullYear()
    const thisMonth = now.getMonth()
    const monthRecords = records.filter((r) => {
      const dt = new Date(r.readAt)
      return dt.getFullYear() === thisYear && dt.getMonth() === thisMonth
    })
    const seriesReadThisMonth = new Set(monthRecords.map((r) => r.mangaId)).size

    // Last 6 months bar chart
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    const monthlyChapters: Array<{ label: string; count: number; isCurrent: boolean }> = []
    for (let i = 5; i >= 0; i--) {
      const dt = new Date(thisYear, thisMonth - i, 1)
      const yr = dt.getFullYear()
      const mo = dt.getMonth()
      const count = records.filter((r) => {
        const rd = new Date(r.readAt)
        return rd.getFullYear() === yr && rd.getMonth() === mo
      }).length
      monthlyChapters.push({
        label: monthNames[mo],
        count,
        isCurrent: i === 0,
      })
    }

    // Favorite genres breakdown (from read chapters + library entries)
    const genreCounts: Record<string, number> = {}
    for (const r of records) {
      for (const g of r.genres || []) {
        genreCounts[g] = (genreCounts[g] || 0) + 1
      }
    }
    if (Object.keys(genreCounts).length === 0) {
      for (const e of Object.values(state.value.entries)) {
        for (const g of e.genres || []) {
          genreCounts[g] = (genreCounts[g] || 0) + 1
        }
      }
    }
    const totalGenreHits = Object.values(genreCounts).reduce((a, b) => a + b, 0)
    const favoriteGenres = Object.entries(genreCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([name, count]) => ({
        name,
        count,
        percent: totalGenreHits > 0 ? Math.round((count / totalGenreHits) * 100) : 0,
      }))

    let totalPagesRead = records.reduce((sum, r) => sum + (r.pagesRead || 0), 0)
    for (const p of Object.values(state.value.progress)) {
      if (!state.value.readChapters[p.chapterId]) {
        totalPagesRead += Math.max(0, p.page || 0)
      }
    }

    return {
      currentStreak,
      bestStreak,
      chaptersThisMonth: monthRecords.length,
      seriesReadThisMonth,
      monthlyChapters,
      monthRangeLabel: `${monthlyChapters[0]?.label} – ${monthlyChapters[monthlyChapters.length - 1]?.label}`,
      favoriteGenres,
      totalChaptersRead: records.length,
      totalPagesRead,
      totalLibrarySeries: Object.keys(state.value.entries).length,
    }
  })

  return {
    state,
    allEntries,
    recentlyReadList,
    shelfMangaIds,
    continueReadingList,
    insights,
    getEntry,
    toggleShelf,
    setPreferredGroup,
    recordProgress,
    markChapterRead,
    isChapterRead,
    getProgress,
    removeProgress,
    restoreProgress,
    getMangaReadBaseline,
    saveChapterScroll,
    getChapterScroll,
    clearReadingHistory,
  }
}

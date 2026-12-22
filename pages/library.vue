<template>
  <div>
    <KomaTopBar title="Library" :subtitle="headerSubtitle">
      <template #actions>
        <NuxtLink
          to="/downloads"
          aria-label="Offline downloads"
          class="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container-low text-on-surface border border-outline-variant active:scale-95 transition-all duration-state-change ease-state-change"
        >
          <KomaIcon name="download_for_offline" size-class="text-title-md" />
        </NuxtLink>
        <NuxtLink
          to="/insights"
          aria-label="Private reading insights"
          class="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container-low text-on-surface border border-outline-variant active:scale-95 transition-all duration-state-change ease-state-change"
        >
          <KomaIcon name="bar_chart" size-class="text-title-md" />
        </NuxtLink>
      </template>
    </KomaTopBar>

    <main class="px-page-margin pt-gutter-md flex flex-col gap-gutter-lg">
      <KomaTabs
        v-model="activeTab"
        :tabs="libraryTabs"
        aria-label="Library views"
      />

      <Transition name="tab-panel" mode="out-in">
        <!-- Recently Read Panel (Default, includes all ratings including Erotica & 18+) -->
        <div
          v-if="activeTab === 'recent'"
          key="recent"
          role="tabpanel"
          aria-labelledby="tab-recent"
          class="flex flex-col gap-gutter-sm"
        >
          <KomaEmptyState
            v-if="!paginatedRecentList.length"
            icon="history"
            title="No recently read manga yet"
            description="Open any chapter from Reading Desk or Search and your reading history will appear here."
          >
            <template #action>
              <NuxtLink
                to="/search"
                class="rounded-full bg-primary border border-primary text-on-primary px-gutter-lg py-gutter-xs font-label text-label-sm transition-colors duration-state-change"
              >
                Browse catalog
              </NuxtLink>
            </template>
          </KomaEmptyState>

          <template v-else>
            <KomaSwipeRow
              v-for="(item, idx) in paginatedRecentList"
              :key="item.mangaId"
              :open="swipedMangaId === item.mangaId"
              :action-label="`Remove ${item.mangaTitle} from Recently Read`"
              action-text="Delete"
              action-icon="delete"
              :style="{ '--stagger-index': idx }"
              class="stagger-item"
              :data-recent-id="item.mangaId"
              @update:open="setRecentOpen(item.mangaId, $event)"
              @action="removeRecent(item, $event)"
            >
              <div class="group koma-card-hover rounded-lg bg-surface-container-lowest border border-outline-variant overflow-hidden flex items-stretch justify-between gap-gutter-sm pr-gutter-md">
                <NuxtLink
                  :to="`/manga/${item.mangaId}`"
                  class="flex items-stretch gap-gutter-md min-w-0 flex-1"
                >
                  <KomaCoverImage
                    :src="item.coverUrl"
                    :alt="`${item.mangaTitle} cover`"
                    container-class="w-20 min-h-[112px] border-r border-outline-variant"
                  />
                  <div class="py-gutter-sm flex flex-col justify-between gap-gutter-xs min-w-0 flex-1">
                    <div class="flex flex-col gap-gutter-xs min-w-0">
                      <h3 class="font-title text-title-sm text-on-surface line-clamp-2 transition-colors duration-state-change">
                        {{ item.mangaTitle }}
                      </h3>
                      <span class="font-body text-body-sm text-on-surface-variant truncate">
                        {{ buildRecentSubtitle(item) }}
                      </span>
                    </div>

                    <div class="flex flex-wrap items-center gap-1">
                      <KomaRatingBadge :rating="resolveProgressRating(item)" />
                      <span
                        v-for="tag in item.genres.slice(0, 2)"
                        :key="tag"
                        class="font-label text-label-sm px-gutter-sm py-0.5 rounded-full bg-surface-container-low border border-outline-variant text-on-surface-variant"
                      >
                        {{ tag }}
                      </span>
                    </div>
                  </div>
                </NuxtLink>

                <div class="py-gutter-sm self-center flex flex-col items-end gap-gutter-xs shrink-0">
                  <NuxtLink
                    :to="`/read/${item.chapterId}`"
                    class="inline-flex items-center rounded-full bg-primary border border-primary text-on-primary px-gutter-sm py-1 font-label text-label-sm active:scale-95 transition-all duration-state-change"
                    @click="setActiveReaderMangaId(item.mangaId)"
                  >
                    Resume
                  </NuxtLink>
                  <span class="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                    {{ formatRelativeTime(item.updatedAt, true) }}
                  </span>
                </div>

                <button
                  type="button"
                  :aria-label="`Remove ${item.mangaTitle} from Recently Read`"
                  class="hidden md:inline-flex self-center shrink-0 items-center justify-center w-9 h-9 rounded-full text-on-surface-variant active:scale-95 transition-all duration-state-change ease-state-change"
                  @click="removeRecent(item, $event)"
                >
                  <KomaIcon name="delete" size-class="text-title-md" />
                </button>
              </div>
            </KomaSwipeRow>

            <KomaPagination
              :page="recentPage"
              :page-size="recentPageSize"
              :total="recentlyReadList.length"
              aria-label="Recently read pages"
              @update:page="recentPage = $event"
            />
          </template>
        </div>

        <!-- Shelf Panel -->
        <div
          v-else-if="activeTab === 'shelf'"
          key="shelf"
          role="tabpanel"
          aria-labelledby="tab-shelf"
          class="flex flex-col gap-gutter-sm"
        >
          <KomaEmptyState
            v-if="!allEntries.length"
            icon="collections_bookmark"
            title="Your shelf is empty"
            description="Open any series and tap Add to shelf to keep it here and get its updates."
          >
            <template #action>
              <NuxtLink
                to="/search"
                class="rounded-full bg-primary border border-primary text-on-primary px-gutter-lg py-gutter-xs font-label text-label-sm transition-colors duration-state-change"
              >
                Browse catalog
              </NuxtLink>
            </template>
          </KomaEmptyState>

          <template v-else>
            <KomaMangaRowCard
              v-for="(entry, idx) in paginatedShelf"
              :key="entry.mangaId"
              :to="`/manga/${entry.mangaId}`"
              :title="entry.title"
              :cover-url="entry.coverUrl"
              :subtitle="buildShelfSubtitle(entry)"
              :content-rating="entry.contentRating"
              :tags="entry.genres"
              :max-tags="2"
              :style="{ '--stagger-index': idx }"
              class="stagger-item"
            />

            <KomaPagination
              :page="shelfPage"
              :page-size="shelfPageSize"
              :total="allEntries.length"
              aria-label="Shelf pages"
              @update:page="shelfPage = $event"
            />
          </template>
        </div>

        <!-- Updates Panel (Shelf Only, Merged per Manga with Unread Chapter Count) -->
        <div
          v-else
          key="updates"
          role="tabpanel"
          aria-labelledby="tab-updates"
          class="flex flex-col gap-gutter-lg"
        >
          <div
            v-if="shelfMangaIds.length"
            class="flex items-center justify-between gap-gutter-sm"
          >
            <span class="font-body text-body-sm text-on-surface-variant">
              Tracking {{ shelfMangaIds.length }} series on your shelf
              <template v-if="libraryState.uncheckedCount && !loadingUpdates">
                · {{ libraryState.uncheckedCount }} couldn't be checked
              </template>
            </span>
            <button
              type="button"
              :disabled="loadingUpdates"
              class="group inline-flex items-center gap-gutter-xs rounded-full bg-surface-container-low border border-outline-variant px-gutter-md py-gutter-xs font-label text-label-sm text-on-surface active:scale-95 transition-all duration-state-change disabled:opacity-50"
              @click="loadUpdates(true)"
            >
              <KomaSpinner v-if="loadingUpdates" size="sm" class="text-primary" />
              <KomaIcon v-else name="refresh" size-class="text-body-sm transition-transform duration-surface-enter" />
              <span>Refresh</span>
            </button>
          </div>

          <KomaEmptyState
            v-if="!shelfMangaIds.length"
            icon="notifications_none"
            title="No updates yet"
            description="Updates are tracked for manga on your shelf. Add a series to see its new chapters here."
          >
            <template #action>
              <NuxtLink
                to="/search"
                class="rounded-full bg-primary border border-primary text-on-primary px-gutter-lg py-gutter-xs font-label text-label-sm transition-colors duration-state-change"
              >
                Browse catalog
              </NuxtLink>
            </template>
          </KomaEmptyState>

          <template v-else-if="loadingUpdates">
            <div class="flex flex-col gap-gutter-sm">
              <div class="flex items-center px-gutter-xs py-gutter-xs">
                <KomaSpinner size="sm" label="Checking for new chapters…" class="text-primary" />
              </div>
              <KomaSkeletonRow v-for="n in 4" :key="n" />
            </div>
          </template>

          <KomaEmptyState
            v-else-if="updatesError"
            icon="cloud_off"
            title="Could not load updates"
            :description="updatesError"
          >
            <template #action>
              <button
                type="button"
                class="rounded-full bg-primary border border-primary text-on-primary px-gutter-lg py-gutter-xs font-label text-label-sm"
                @click="loadUpdates(true)"
              >
                Retry
              </button>
            </template>
          </KomaEmptyState>

          <KomaEmptyState
            v-else-if="!mergedUpdates.length"
            icon="done_all"
            :title="libraryState.uncheckedCount ? 'No new chapters found' : 'You\'re all caught up'"
            :description="`No unread new chapters across the ${shelfMangaIds.length} series on your shelf.`"
          >
            <template #action>
              <button
                type="button"
                class="rounded-full bg-primary border border-primary text-on-primary px-gutter-lg py-gutter-xs font-label text-label-sm"
                @click="loadUpdates(true)"
              >
                Check again
              </button>
            </template>
          </KomaEmptyState>

          <template v-else>
            <section
              v-for="group in groupedUpdates"
              :key="group.bucket"
              class="flex flex-col gap-gutter-sm"
            >
              <h2 class="font-title text-title-md text-on-surface">{{ group.bucket }}</h2>

              <div class="flex flex-col gap-gutter-sm">
                <NuxtLink
                  v-for="(item, idx) in group.items"
                  :key="item.mangaId"
                  :to="`/manga/${item.mangaId}`"
                  :style="{ '--stagger-index': idx }"
                  class="stagger-item group koma-card-hover rounded-lg bg-surface-container-lowest border border-outline-variant overflow-hidden flex items-stretch justify-between gap-gutter-md pr-gutter-md"
                >
                  <div class="flex items-stretch gap-gutter-md min-w-0 flex-1">
                    <KomaCoverImage
                      :src="item.coverUrl"
                      :alt="`${item.mangaTitle} cover`"
                      container-class="w-20 min-h-[112px] border-r border-outline-variant"
                    />
                    <div class="py-gutter-sm flex flex-col justify-center gap-gutter-xs min-w-0 flex-1">
                      <span class="font-title text-title-sm text-on-surface line-clamp-2 transition-colors duration-state-change">
                        {{ item.mangaTitle }}
                      </span>
                      <span class="font-body text-body-sm text-on-surface-variant truncate">
                        {{ item.chapterRangeLabel }} · {{ item.latestGroupName }}
                      </span>
                      <div class="flex flex-wrap items-center gap-1.5">
                        <KomaRatingBadge v-if="item.contentRating" :rating="item.contentRating" />
                        <span
                          class="badge-pop inline-flex items-center font-label text-label-sm px-gutter-sm py-0.5 rounded-full bg-primary border border-primary text-on-primary tabular-nums"
                        >
                          {{ item.unreadCountLabel }}
                        </span>
                      </div>
                    </div>
                  </div>
                  <span class="py-gutter-sm self-center font-mono text-mono-sm text-on-surface-variant tabular-nums shrink-0">
                    {{ formatRelativeTime(item.latestPublishAt, true) }}
                  </span>
                </NuxtLink>
              </div>
            </section>

            <KomaPagination
              :page="updatesPage"
              :page-size="updatesPageSize"
              :total="mergedUpdates.length"
              aria-label="Updates pages"
              @update:page="onUpdatesPageChange"
            />
          </template>
        </div>
      </Transition>
    </main>

    <div
      role="status"
      class="fixed bottom-24 inset-x-0 max-w-md mx-auto px-page-margin z-40 pointer-events-none"
    >
      <Transition name="fade-scale">
        <div
          v-if="removedRecent"
          class="pointer-events-auto rounded-lg bg-inverse-surface text-inverse-on-surface pl-gutter-lg pr-gutter-sm py-gutter-xs flex items-center justify-between gap-gutter-md shadow-md"
        >
          <span class="font-body text-body-sm truncate">Removed {{ removedRecent.mangaTitle }}</span>
          <button
            ref="undoButtonRef"
            type="button"
            class="shrink-0 rounded-full px-gutter-md py-gutter-sm font-label text-label-lg text-inverse-primary active:scale-95 transition-transform duration-state-change"
            @focus="stopUndoTimer"
            @blur="startUndoTimer"
            @click="undoRemoveRecent"
          >
            Undo
          </button>
        </div>
      </Transition>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { ContentRating, NormalizedChapter, NormalizedManga } from '~/types/mangadex'
import type { LibraryEntry, ReadingProgress } from '~/composables/useKomaLibrary'
import {
  formatChapterLabel,
  formatRelativeTime,
  getDayBucket,
} from '~/utils/format'

useHead({
  title: 'Koma — Library',
})

const { settings } = useKomaSettings()
const {
  allEntries,
  recentlyReadList,
  shelfMangaIds,
  getEntry,
  getProgress,
  removeProgress,
  restoreProgress,
  getMangaReadBaseline,
} = useKomaLibrary()
const { isMangaCached } = useOfflineDownloads()
const { fetchShelfFeeds } = useMangaDex()
const { setActiveReaderMangaId } = useAppNavigation()

interface FetchedMangaFeed {
  chapters: NormalizedChapter[]
  total: number
  manga?: NormalizedManga
}

interface MergedMangaUpdate {
  mangaId: string
  mangaTitle: string
  coverUrl: string | null
  contentRating?: ContentRating
  unreadCount: number
  hasMore: boolean
  unreadCountLabel: string
  chapterRangeLabel: string
  latestGroupName: string
  latestPublishAt: string
}

interface LibraryPageState {
  activeTab: 'recent' | 'shelf' | 'updates'
  recentPage: number
  shelfPage: number
  updatesPage: number
  shelfFeeds: Record<string, FetchedMangaFeed>
  loadedUpdatesKey: string
  updatesRequestId: number
  uncheckedCount: number
}

const libraryState = useState<LibraryPageState>('koma:libraryPageState', () => ({
  activeTab: 'recent',
  recentPage: 1,
  shelfPage: 1,
  updatesPage: 1,
  shelfFeeds: {},
  loadedUpdatesKey: '',
  updatesRequestId: 0,
  uncheckedCount: 0,
}))

const activeTab = computed({
  get: () => libraryState.value.activeTab,
  set: (val: 'recent' | 'shelf' | 'updates') => {
    libraryState.value.activeTab = val
  },
})
const recentPage = computed({
  get: () => libraryState.value.recentPage,
  set: (val: number) => {
    libraryState.value.recentPage = val
  },
})
const recentPageSize = 8

const shelfPageSize = 8
const shelfPage = computed({
  // Clamp so removing the last series on the final page falls back to the previous page
  get: () => Math.min(libraryState.value.shelfPage, Math.max(1, Math.ceil(allEntries.value.length / shelfPageSize))),
  set: (val: number) => {
    libraryState.value.shelfPage = val
  },
})

const updatesPage = computed({
  get: () => Math.min(libraryState.value.updatesPage, Math.max(1, Math.ceil(mergedUpdates.value.length / updatesPageSize))),
  set: (val: number) => {
    libraryState.value.updatesPage = val
  },
})
const updatesPageSize = 10
const loadingUpdates = ref(false)
const updatesError = ref('')

// Series with no numbered chapter read yet find new chapters by date rather than chapter number
const byPublishDateIds = computed(
  () => new Set(shelfMangaIds.value.filter((id) => getMangaReadBaseline(id).highestNumericChapter === null)),
)

const currentUpdatesKey = computed(() =>
  [
    [...shelfMangaIds.value].sort().join(','),
    [...byPublishDateIds.value].sort().join(','),
    settings.value.chapterLanguage,
  ].join('|'),
)

// Merge unread updates per shelved manga (deduplicated across multiple scanlation groups)
const mergedUpdates = computed<MergedMangaUpdate[]>(() => {
  const results: MergedMangaUpdate[] = []

  for (const mangaId of shelfMangaIds.value) {
    const feed = libraryState.value.shelfFeeds[mangaId]
    if (!feed || !feed.chapters.length) continue

    const baseline = getMangaReadBaseline(mangaId)
    const entry = getEntry(mangaId)
    const prog = getProgress(mangaId)

    // Deduplicate chapters by chapter number (or id when unnumbered), keeping preferred/readable/newest release
    const byChapterKey = new Map<string, NormalizedChapter>()
    for (const ch of feed.chapters) {
      const key = ch.chapter !== null && ch.chapter !== '' ? ch.chapter : `id:${ch.id}`
      const existing = byChapterKey.get(key)
      if (!existing) {
        byChapterKey.set(key, ch)
        continue
      }
      const prefId = entry?.preferredGroupId
      if (prefId && ch.scanlationGroupId === prefId && existing.scanlationGroupId !== prefId) {
        byChapterKey.set(key, ch)
        continue
      }
      const chReadable = !ch.externalUrl && ch.pages > 0
      const exReadable = !existing.externalUrl && existing.pages > 0
      if (chReadable && !exReadable) {
        byChapterKey.set(key, ch)
      }
    }

    const unreadNew: NormalizedChapter[] = []
    for (const ch of byChapterKey.values()) {
      if (baseline.readChapterIds.has(ch.id)) continue
      if (ch.chapter !== null && ch.chapter !== '' && baseline.readChapterNumbers.has(ch.chapter)) continue

      if (ch.chapterNumeric !== null && baseline.highestNumericChapter !== null) {
        if (ch.chapterNumeric > baseline.highestNumericChapter) {
          unreadNew.push(ch)
        }
      } else {
        const pubTime = new Date(ch.publishAt).getTime() || 0
        if (pubTime > baseline.newSince) {
          unreadNew.push(ch)
        }
      }
    }

    if (!unreadNew.length) continue

    // Sort unread chapters newest publishAt first (tie-break by numeric chapter desc)
    unreadNew.sort((a, b) => {
      const timeDiff = new Date(b.publishAt).getTime() - new Date(a.publishAt).getTime()
      if (timeDiff !== 0) return timeDiff
      return (b.chapterNumeric ?? -1) - (a.chapterNumeric ?? -1)
    })

    const latest = unreadNew[0]
    const numericUnread = unreadNew
      .filter((c) => c.chapterNumeric !== null)
      .sort((a, b) => (a.chapterNumeric ?? 0) - (b.chapterNumeric ?? 0))

    let chapterRangeLabel: string
    if (unreadNew.length === 1) {
      chapterRangeLabel = formatChapterLabel(latest.volume, latest.chapter)
    } else if (numericUnread.length >= 2) {
      const oldestNum = numericUnread[0]
      const newestNum = numericUnread[numericUnread.length - 1]
      chapterRangeLabel = `Ch. ${oldestNum.chapter} – Ch. ${newestNum.chapter}`
    } else {
      chapterRangeLabel = `Latest: ${formatChapterLabel(latest.volume, latest.chapter)}`
    }

    const hasMore = feed.total > feed.chapters.length && unreadNew.length >= byChapterKey.size
    const unreadCount = unreadNew.length
    const unreadCountLabel = hasMore
      ? `${unreadCount}+ new chapters`
      : `${unreadCount} new ${unreadCount === 1 ? 'chapter' : 'chapters'}`

    results.push({
      mangaId,
      mangaTitle: feed.manga?.title || prog?.mangaTitle || entry?.title || latest.mangaTitle || 'Manga',
      coverUrl: feed.manga?.coverUrl ?? prog?.coverUrl ?? entry?.coverUrl ?? latest.mangaCoverUrl ?? null,
      contentRating: feed.manga?.contentRating || prog?.contentRating || entry?.contentRating || latest.mangaContentRating,
      unreadCount,
      hasMore,
      unreadCountLabel,
      chapterRangeLabel,
      latestGroupName: latest.scanlationGroupName,
      latestPublishAt: latest.publishAt,
    })
  }

  return results.sort(
    (a, b) => new Date(b.latestPublishAt).getTime() - new Date(a.latestPublishAt).getTime(),
  )
})

const totalUnreadChaptersCount = computed(() =>
  mergedUpdates.value.reduce((sum, item) => sum + item.unreadCount, 0),
)

const updatesBadge = computed(() => {
  const total = totalUnreadChaptersCount.value
  if (!total) return null
  return mergedUpdates.value.some((item) => item.hasMore) ? `${total}+` : total
})

const libraryTabs = computed(() => [
  { id: 'recent', label: 'Recently Read' },
  { id: 'shelf', label: 'Shelf' },
  { id: 'updates', label: 'Updates', badge: updatesBadge.value },
])

const paginatedRecentList = computed(() => {
  const start = (recentPage.value - 1) * recentPageSize
  return recentlyReadList.value.slice(start, start + recentPageSize)
})

const swipedMangaId = ref<string | null>(null)
const removedRecent = ref<ReadingProgress | null>(null)
const undoButtonRef = ref<HTMLButtonElement | null>(null)
let undoTimer: ReturnType<typeof setTimeout> | undefined

function setRecentOpen(mangaId: string, open: boolean) {
  if (open) swipedMangaId.value = mangaId
  else if (swipedMangaId.value === mangaId) swipedMangaId.value = null
}

function stopUndoTimer() {
  clearTimeout(undoTimer)
}

function startUndoTimer() {
  stopUndoTimer()
  undoTimer = setTimeout(() => {
    removedRecent.value = null
  }, 5000)
}

// Keyboard clicks report detail 0. Their focused button goes away with the row, so move focus on.
async function removeRecent(item: ReadingProgress, ev: MouseEvent) {
  swipedMangaId.value = null
  removeProgress(item.mangaId)
  removedRecent.value = item
  startUndoTimer()
  if (ev.detail === 0) {
    await nextTick()
    undoButtonRef.value?.focus()
  }
}

async function undoRemoveRecent(ev: MouseEvent) {
  const item = removedRecent.value
  if (!item) return
  restoreProgress(item)
  removedRecent.value = null
  const index = recentlyReadList.value.findIndex((p) => p.mangaId === item.mangaId)
  recentPage.value = Math.floor(index / recentPageSize) + 1
  if (ev.detail === 0) {
    await nextTick()
    const row = document.querySelector<HTMLElement>(`[data-recent-id="${item.mangaId}"] a`)
    const target = row ?? document.getElementById(`tab-${activeTab.value}`)
    target?.focus()
  }
}

watch([activeTab, recentPage], () => {
  swipedMangaId.value = null
})

// Step back when the last row on the final page is removed
watch(
  () => recentlyReadList.value.length,
  (count) => {
    recentPage.value = Math.min(recentPage.value, Math.max(1, Math.ceil(count / recentPageSize)))
  },
)

onBeforeUnmount(stopUndoTimer)

const paginatedShelf = computed(() => {
  const start = (shelfPage.value - 1) * shelfPageSize
  return allEntries.value.slice(start, start + shelfPageSize)
})

const paginatedMergedUpdates = computed(() => {
  const start = (updatesPage.value - 1) * updatesPageSize
  return mergedUpdates.value.slice(start, start + updatesPageSize)
})

const headerSubtitle = computed(() => {
  const upd = totalUnreadChaptersCount.value
  if (activeTab.value === 'recent') {
    const count = recentlyReadList.value.length
    return `Recently Read · ${count} series${upd ? ` · ${upd} new` : ''}`
  }
  if (activeTab.value === 'updates') {
    const seriesCount = mergedUpdates.value.length
    if (!shelfMangaIds.value.length) return 'Updates · Nothing on your shelf yet'
    if (!seriesCount) return `All caught up · ${shelfMangaIds.value.length} series on your shelf`
    return `${seriesCount} series · ${upd} unread ${upd === 1 ? 'chapter' : 'chapters'}`
  }
  const count = allEntries.value.length
  return `Shelf · ${count} series${upd ? ` · ${upd} new` : ''}`
})

function resolveProgressRating(item: ReadingProgress): ContentRating {
  return item.contentRating || getEntry(item.mangaId)?.contentRating || 'safe'
}

function buildRecentSubtitle(item: ReadingProgress): string {
  const chPart = `Ch. ${item.chapterNumber || '1'}`
  const pagePart = item.totalPages > 0 ? `p. ${item.page}/${item.totalPages}` : `p. ${item.page}`
  return `${chPart} · ${pagePart}`
}

function buildShelfSubtitle(entry: LibraryEntry): string {
  const prog = getProgress(entry.mangaId)
  const cachedLabel = isMangaCached(entry.mangaId) ? 'Cached offline' : 'Online only'
  if (prog) {
    const last = entry.lastKnownChapter ? ` of ${entry.lastKnownChapter}` : ''
    return `Ch. ${prog.chapterNumber || '1'}${last} · ${cachedLabel}`
  }
  if (entry.lastKnownChapter) {
    return `${entry.lastKnownChapter} chapters · ${cachedLabel}`
  }
  return cachedLabel
}

const groupedUpdates = computed(() => {
  const buckets: Record<'Today' | 'Yesterday' | 'Earlier', MergedMangaUpdate[]> = {
    Today: [],
    Yesterday: [],
    Earlier: [],
  }
  paginatedMergedUpdates.value.forEach((item) => {
    const b = getDayBucket(item.latestPublishAt)
    buckets[b].push(item)
  })
  return (['Today', 'Yesterday', 'Earlier'] as const)
    .filter((b) => buckets[b].length > 0)
    .map((bucket) => ({ bucket, items: buckets[bucket] }))
})

async function loadUpdates(force = false) {
  if (!shelfMangaIds.value.length) {
    libraryState.value.updatesRequestId += 1
    libraryState.value.uncheckedCount = 0
    libraryState.value.shelfFeeds = {}
    libraryState.value.loadedUpdatesKey = currentUpdatesKey.value
    loadingUpdates.value = false
    updatesError.value = ''
    return
  }
  if (!force && libraryState.value.loadedUpdatesKey === currentUpdatesKey.value && Object.keys(libraryState.value.shelfFeeds).length) {
    libraryState.value.updatesRequestId += 1
    return
  }

  loadingUpdates.value = true
  updatesError.value = ''
  const reqKey = currentUpdatesKey.value
  // Shared across page instances so a slow, superseded check can't overwrite a newer one
  const requestId = ++libraryState.value.updatesRequestId
  const isCurrent = () => libraryState.value.updatesRequestId === requestId
  try {
    const mangaIds = [...shelfMangaIds.value]
    const request = {
      byPublishDateIds: byPublishDateIds.value,
      isStale: () => !isCurrent(),
      translatedLanguage: settings.value.chapterLanguage,
      perMangaLimit: 100,
    }
    const feeds = await fetchShelfFeeds({ ...request, mangaIds })
    const failedIds = mangaIds.filter((id) => !feeds[id])
    if (failedIds.length && isCurrent()) {
      await new Promise((resolve) => setTimeout(resolve, 2000))
      Object.assign(feeds, await fetchShelfFeeds({ ...request, mangaIds: failedIds }))
    }
    if (!isCurrent()) return

    const uncheckedCount = mangaIds.filter((id) => !feeds[id]).length
    libraryState.value.uncheckedCount = uncheckedCount
    // An incomplete check isn't cached, so the next visit tries again
    libraryState.value.loadedUpdatesKey = uncheckedCount ? '' : reqKey
    if (uncheckedCount === mangaIds.length) throw new Error('Unable to load latest updates.')
    libraryState.value.shelfFeeds = feeds
  } catch (err: any) {
    if (isCurrent()) updatesError.value = err?.message || 'Unable to load latest updates.'
  } finally {
    if (isCurrent()) loadingUpdates.value = false
  }
}

function onUpdatesPageChange(next: number) {
  updatesPage.value = next
  if (import.meta.client) window.scrollTo({ top: 0, behavior: 'smooth' })
}

watch(currentUpdatesKey, (nextKey, prevKey) => {
  if (nextKey !== prevKey) {
    updatesPage.value = 1
    loadUpdates(true)
  }
})

onMounted(() => {
  loadUpdates()
})
</script>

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

        <!-- Shelves Panel -->
        <div
          v-else-if="activeTab === 'shelves'"
          key="shelves"
          role="tabpanel"
          aria-labelledby="tab-shelves"
          class="flex flex-col gap-gutter-lg"
        >
          <!-- Custom Shelves Pill Row -->
          <section aria-label="Custom shelves" class="flex flex-col gap-gutter-sm">
            <div class="flex flex-wrap items-center gap-gutter-sm">
              <KomaChip
                interactive
                :active="selectedShelfId === 'all'"
                :variant="selectedShelfId === 'all' ? 'primary' : 'default'"
                @click="selectShelf('all')"
              >
                All ({{ allEntries.length }})
              </KomaChip>

              <KomaChip
                v-for="shelf in shelves"
                :key="shelf.id"
                interactive
                :active="selectedShelfId === shelf.id"
                :variant="selectedShelfId === shelf.id ? 'primary' : 'default'"
                @click="selectShelf(shelf.id)"
              >
                {{ shelf.name }} ({{ getEntriesForShelf(shelf.id).length }})
              </KomaChip>

              <KomaChip
                interactive
                variant="secondary"
                @click="showNewShelfForm = !showNewShelfForm"
              >
                <KomaIcon
                  name="add"
                  size-class="text-body-sm transition-transform duration-surface-enter ease-spring"
                  :class="showNewShelfForm ? 'rotate-45' : ''"
                />
                <span>New Shelf</span>
              </KomaChip>
            </div>

            <KomaCollapse :open="showNewShelfForm">
              <form
                class="rounded-lg bg-surface-container-low border border-outline-variant p-gutter-sm flex items-center gap-gutter-sm"
                @submit.prevent="handleCreateShelf"
              >
                <input
                  v-model="newShelfName"
                  type="text"
                  maxlength="32"
                  placeholder="Shelf name (e.g. Late Night Reads)"
                  class="flex-1 rounded-sm bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-xs font-body text-body-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-1 focus:ring-primary"
                >
                <button
                  type="submit"
                  :disabled="!newShelfName.trim()"
                  class="rounded-full bg-primary border border-primary text-on-primary px-gutter-md py-gutter-xs font-label text-label-sm active:scale-95 transition-transform duration-state-change disabled:opacity-40"
                >
                  Create
                </button>
              </form>
            </KomaCollapse>
          </section>

          <!-- Shelf Series List -->
          <section aria-label="Shelf series" class="flex flex-col gap-gutter-sm">
            <KomaEmptyState
              v-if="!paginatedShelfEntries.length"
              icon="collections_bookmark"
              :title="allEntries.length ? 'This shelf is empty' : 'Your reading shelf is quiet'"
              :description="
                allEntries.length
                  ? 'Open any series in your library to assign it to this shelf.'
                  : 'Bookmark series from Reading Desk or Search to organize them into custom shelves.'
              "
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
                v-for="(entry, idx) in paginatedShelfEntries"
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
              >
                <template #right>
                  <span
                    class="inline-flex items-center font-mono text-mono-sm px-gutter-sm py-0.5 rounded-full tabular-nums"
                    :class="
                      entry.status === 'reading'
                        ? 'bg-primary border border-primary text-on-primary'
                        : 'bg-surface-container border border-surface-container text-on-surface-variant'
                    "
                  >
                    {{ statusShortBadge(entry.status) }}
                  </span>
                </template>
              </KomaMangaRowCard>

              <KomaPagination
                :page="shelfPage"
                :page-size="shelfPageSize"
                :total="shelfEntries.length"
                aria-label="Library pages"
                @update:page="shelfPage = $event"
              />
            </template>
          </section>
        </div>

        <!-- Updates Panel (Read Manga Only, Merged per Manga with Unread Chapter Count) -->
        <div
          v-else
          key="updates"
          role="tabpanel"
          aria-labelledby="tab-updates"
          class="flex flex-col gap-gutter-lg"
        >
          <div
            v-if="readMangaIds.length"
            class="flex items-center justify-between gap-gutter-sm"
          >
            <span class="font-body text-body-sm text-on-surface-variant">
              Tracking {{ readMangaIds.length }} read {{ readMangaIds.length === 1 ? 'series' : 'series' }}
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
            v-if="!readMangaIds.length"
            icon="notifications_none"
            title="No updates yet"
            description="Updates are tracked for manga you've read. Start reading a series to see new unread chapters here."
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
            title="You're all caught up"
            :description="`No unread new chapters across the ${readMangaIds.length} ${readMangaIds.length === 1 ? 'series' : 'series'} you've read.`"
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
import type { LibraryEntry, LibraryStatus, ReadingProgress } from '~/composables/useKomaLibrary'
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
  shelves,
  allEntries,
  recentlyReadList,
  readMangaIds,
  getEntry,
  getEntriesForShelf,
  getProgress,
  removeProgress,
  restoreProgress,
  getMangaReadBaseline,
  createShelf,
} = useKomaLibrary()
const { isMangaCached } = useOfflineDownloads()
const { fetchReadMangaFeeds } = useMangaDex()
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
  activeTab: 'recent' | 'shelves' | 'updates'
  recentPage: number
  selectedShelfId: string
  shelfPage: number
  updatesPage: number
  readFeeds: Record<string, FetchedMangaFeed>
  loadedUpdatesKey: string
}

const libraryState = useState<LibraryPageState>('koma:libraryPageState', () => ({
  activeTab: 'recent',
  recentPage: 1,
  selectedShelfId: 'all',
  shelfPage: 1,
  updatesPage: 1,
  readFeeds: {},
  loadedUpdatesKey: '',
}))

const activeTab = computed({
  get: () => libraryState.value.activeTab,
  set: (val: 'recent' | 'shelves' | 'updates') => {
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

const selectedShelfId = computed({
  get: () => libraryState.value.selectedShelfId,
  set: (val: string) => {
    libraryState.value.selectedShelfId = val
  },
})
const showNewShelfForm = ref(false)
const newShelfName = ref('')

const shelfPage = computed({
  get: () => libraryState.value.shelfPage,
  set: (val: number) => {
    libraryState.value.shelfPage = val
  },
})
const shelfPageSize = 8

const updatesPage = computed({
  get: () => libraryState.value.updatesPage,
  set: (val: number) => {
    libraryState.value.updatesPage = val
  },
})
const updatesPageSize = 10
const loadingUpdates = ref(false)
const updatesError = ref('')

const currentUpdatesKey = computed(() =>
  [
    [...readMangaIds.value].sort().join(','),
    settings.value.chapterLanguage,
  ].join('|'),
)

// Merge unread updates per read manga (deduplicated across multiple scanlation groups)
const mergedUpdates = computed<MergedMangaUpdate[]>(() => {
  const results: MergedMangaUpdate[] = []

  for (const mangaId of readMangaIds.value) {
    const feed = libraryState.value.readFeeds[mangaId]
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
        if (pubTime > baseline.lastReadAt) {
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
  { id: 'shelves', label: 'Shelves' },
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

const shelfEntries = computed(() => getEntriesForShelf(selectedShelfId.value))

const paginatedShelfEntries = computed(() => {
  const start = (shelfPage.value - 1) * shelfPageSize
  return shelfEntries.value.slice(start, start + shelfPageSize)
})

const paginatedMergedUpdates = computed(() => {
  const start = (updatesPage.value - 1) * updatesPageSize
  return mergedUpdates.value.slice(start, start + updatesPageSize)
})

const selectedShelfName = computed(() => {
  if (selectedShelfId.value === 'all') return 'All Shelves'
  return shelves.value.find((s) => s.id === selectedShelfId.value)?.name || 'Shelf'
})

const headerSubtitle = computed(() => {
  const upd = totalUnreadChaptersCount.value
  if (activeTab.value === 'recent') {
    const count = recentlyReadList.value.length
    return `Recently Read · ${count} series${upd ? ` · ${upd} new` : ''}`
  }
  if (activeTab.value === 'updates') {
    const seriesCount = mergedUpdates.value.length
    if (!readMangaIds.value.length) return 'Updates · No read series yet'
    if (!seriesCount) return `All caught up · ${readMangaIds.value.length} read series`
    return `${seriesCount} series · ${upd} unread ${upd === 1 ? 'chapter' : 'chapters'}`
  }
  const count = shelfEntries.value.length
  return `${selectedShelfName.value} · ${count} series${upd ? ` · ${upd} new` : ''}`
})

function resolveProgressRating(item: ReadingProgress): ContentRating {
  return item.contentRating || getEntry(item.mangaId)?.contentRating || 'safe'
}

function buildRecentSubtitle(item: ReadingProgress): string {
  const chPart = `Ch. ${item.chapterNumber || '1'}`
  const pagePart = item.totalPages > 0 ? `p. ${item.page}/${item.totalPages}` : `p. ${item.page}`
  return `${chPart} · ${pagePart}`
}

function selectShelf(id: string) {
  selectedShelfId.value = id
  shelfPage.value = 1
}

function handleCreateShelf() {
  const created = createShelf(newShelfName.value)
  if (created) {
    selectedShelfId.value = created.id
    newShelfName.value = ''
    showNewShelfForm.value = false
  }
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

function statusShortBadge(status: LibraryStatus): string {
  switch (status) {
    case 'reading':
      return 'Reading'
    case 'plan_to_read':
      return 'Planned'
    case 'completed':
      return 'Done'
    case 'on_hold':
      return 'Hold'
  }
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
  if (!readMangaIds.value.length) {
    libraryState.value.readFeeds = {}
    libraryState.value.loadedUpdatesKey = currentUpdatesKey.value
    loadingUpdates.value = false
    updatesError.value = ''
    return
  }
  if (!force && libraryState.value.loadedUpdatesKey === currentUpdatesKey.value && Object.keys(libraryState.value.readFeeds).length) {
    return
  }

  loadingUpdates.value = true
  updatesError.value = ''
  const reqKey = currentUpdatesKey.value
  try {
    const feeds = await fetchReadMangaFeeds({
      mangaIds: readMangaIds.value,
      translatedLanguage: settings.value.chapterLanguage,
      perMangaLimit: 100,
    })
    libraryState.value.readFeeds = feeds
    libraryState.value.loadedUpdatesKey = reqKey
  } catch (err: any) {
    updatesError.value = err?.message || 'Unable to load latest updates.'
  } finally {
    loadingUpdates.value = false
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

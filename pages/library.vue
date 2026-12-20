<template>
  <div>
    <KomaTopBar title="Library" :subtitle="headerSubtitle">
      <template #actions>
        <NuxtLink
          to="/downloads"
          aria-label="Offline downloads"
          class="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container-low text-on-surface border border-outline-variant hover:bg-surface-container active:scale-95 transition-all duration-state-change ease-state-change"
        >
          <KomaIcon name="download_for_offline" size-class="text-title-md" />
        </NuxtLink>
        <NuxtLink
          to="/insights"
          aria-label="Private reading insights"
          class="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container-low text-on-surface border border-outline-variant hover:bg-surface-container active:scale-95 transition-all duration-state-change ease-state-change"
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

      <!-- Shelves Panel -->
      <div
        v-if="activeTab === 'shelves'"
        role="tabpanel"
        aria-labelledby="tab-shelves"
        class="flex flex-col gap-gutter-lg panel-enter"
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
              <KomaIcon name="add" size-class="text-body-sm" />
              <span>New Shelf</span>
            </KomaChip>
          </div>

          <Transition name="collapse">
            <form
              v-if="showNewShelfForm"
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
                class="rounded-full bg-primary border border-primary text-on-primary px-gutter-md py-gutter-xs font-label text-label-sm disabled:opacity-40"
              >
                Create
              </button>
            </form>
          </Transition>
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
                : 'Bookmark series from Reading Desk or Search to organize shelves and track chapter updates.'
            "
          >
            <template #action>
              <NuxtLink
                to="/search"
                class="rounded-full bg-primary border border-primary text-on-primary px-gutter-lg py-gutter-xs font-label text-label-sm hover:bg-primary-container hover:border-primary-container transition-colors duration-state-change"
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

      <!-- Updates Panel -->
      <div
        v-else
        role="tabpanel"
        aria-labelledby="tab-updates"
        class="flex flex-col gap-gutter-xl panel-enter"
      >
        <div
          v-if="!allEntries.length && !loadingUpdates"
          class="rounded-lg bg-surface-container-low border border-outline-variant px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-sm"
        >
          <span class="font-body text-body-sm text-on-surface-variant">
            Showing latest {{ settings.chapterLanguage.toUpperCase() }} releases. Bookmark series to personalize this feed.
          </span>
        </div>

        <template v-if="loadingUpdates">
          <div class="flex flex-col gap-gutter-sm">
            <div class="flex items-center px-gutter-xs py-gutter-xs">
              <KomaSpinner size="sm" label="Fetching latest updates…" class="text-primary" />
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
              class="rounded-full bg-primary border border-primary text-on-primary px-gutter-lg py-gutter-xs font-label text-label-sm hover:bg-primary-container hover:border-primary-container"
              @click="loadUpdates"
            >
              Retry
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
              <component
                :is="ch.externalUrl ? 'a' : NuxtLinkComponent"
                v-for="(ch, idx) in group.items"
                :key="ch.id"
                :to="ch.externalUrl ? undefined : `/read/${ch.id}`"
                :href="ch.externalUrl || undefined"
                :target="ch.externalUrl ? '_blank' : undefined"
                :rel="ch.externalUrl ? 'noopener noreferrer' : undefined"
                :style="{ '--stagger-index': idx }"
                class="stagger-item rounded-lg bg-surface-container-lowest border border-outline-variant overflow-hidden flex items-stretch justify-between gap-gutter-md pr-gutter-md hover:bg-surface-container-low active:scale-[0.99] transition-all duration-state-change ease-state-change"
                @click="!ch.externalUrl && ch.mangaId ? setActiveReaderMangaId(ch.mangaId) : undefined"
              >
                <div class="flex items-stretch gap-gutter-md min-w-0 flex-1">
                  <KomaCoverImage
                    :src="ch.mangaCoverUrl"
                    :alt="`${ch.mangaTitle || 'Manga'} cover`"
                    container-class="w-20 min-h-[112px] border-r border-outline-variant"
                  />
                  <div class="py-gutter-sm flex flex-col justify-center gap-gutter-xs min-w-0 flex-1">
                    <span class="font-title text-title-sm text-on-surface line-clamp-2">
                      {{ ch.mangaTitle || 'Manga Chapter' }}
                    </span>
                    <span class="font-body text-body-sm text-on-surface-variant truncate">
                      {{ formatChapterLabel(ch.volume, ch.chapter) }} · {{ ch.scanlationGroupName }}
                    </span>
                    <div class="flex flex-wrap items-center gap-1.5">
                      <KomaRatingBadge v-if="ch.mangaContentRating" :rating="ch.mangaContentRating" />
                      <span
                        v-if="ch.externalUrl"
                        class="inline-flex items-center font-label text-label-sm px-gutter-sm py-0.5 rounded-full bg-secondary-container border border-secondary-container text-on-secondary-container"
                      >
                        External
                      </span>
                      <span
                        v-else-if="!isChapterRead(ch.id)"
                        class="font-label text-label-sm text-primary"
                      >
                        Unread
                      </span>
                      <span
                        v-else
                        class="font-label text-label-sm text-on-surface-variant"
                      >
                        Read
                      </span>
                    </div>
                  </div>
                </div>
                <span class="py-gutter-sm self-center font-mono text-mono-sm text-on-surface-variant tabular-nums shrink-0">
                  {{ formatRelativeTime(ch.publishAt, true) }}
                </span>
              </component>
            </div>
          </section>

          <KomaPagination
            :page="updatesPage"
            :page-size="updatesPageSize"
            :total="updatesTotal"
            aria-label="Updates pages"
            @update:page="onUpdatesPageChange"
          />
        </template>
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import type { NormalizedChapter } from '~/types/mangadex'
import type { LibraryEntry, LibraryStatus } from '~/composables/useKomaLibrary'
import {
  formatChapterLabel,
  formatRelativeTime,
  getDayBucket,
} from '~/utils/format'

useHead({
  title: 'Koma — Library',
})

const NuxtLinkComponent = resolveComponent('NuxtLink')

const { settings } = useKomaSettings()
const {
  shelves,
  allEntries,
  getEntriesForShelf,
  getProgress,
  isChapterRead,
  createShelf,
} = useKomaLibrary()
const { isMangaCached } = useOfflineDownloads()
const { fetchLatestUpdates } = useMangaDex()
const { setActiveReaderMangaId } = useAppNavigation()

interface LibraryPageState {
  activeTab: 'shelves' | 'updates'
  selectedShelfId: string
  shelfPage: number
  updates: NormalizedChapter[]
  updatesTotal: number
  updatesPage: number
  loadedUpdatesKey: string
}

const libraryState = useState<LibraryPageState>('koma:libraryPageState', () => ({
  activeTab: 'shelves',
  selectedShelfId: 'all',
  shelfPage: 1,
  updates: [],
  updatesTotal: 0,
  updatesPage: 1,
  loadedUpdatesKey: '',
}))

const activeTab = computed({
  get: () => libraryState.value.activeTab,
  set: (val: 'shelves' | 'updates') => {
    libraryState.value.activeTab = val
  },
})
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

const updates = computed({
  get: () => libraryState.value.updates,
  set: (val: NormalizedChapter[]) => {
    libraryState.value.updates = val
  },
})
const updatesTotal = computed({
  get: () => libraryState.value.updatesTotal,
  set: (val: number) => {
    libraryState.value.updatesTotal = val
  },
})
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
    allEntries.value.map((e) => e.mangaId).sort().join(','),
    settings.value.chapterLanguage,
    settings.value.contentRatings.join(','),
    updatesPage.value,
  ].join('|'),
)

const unreadUpdatesCount = computed(() => updates.value.filter((u) => !isChapterRead(u.id)).length)

const libraryTabs = computed(() => [
  { id: 'shelves', label: 'Shelves' },
  { id: 'updates', label: 'Updates', badge: unreadUpdatesCount.value || null },
])

const shelfEntries = computed(() => getEntriesForShelf(selectedShelfId.value))

const paginatedShelfEntries = computed(() => {
  const start = (shelfPage.value - 1) * shelfPageSize
  return shelfEntries.value.slice(start, start + shelfPageSize)
})

const selectedShelfName = computed(() => {
  if (selectedShelfId.value === 'all') return 'All Shelves'
  return shelves.value.find((s) => s.id === selectedShelfId.value)?.name || 'Shelf'
})

const headerSubtitle = computed(() => {
  const count = shelfEntries.value.length
  const upd = unreadUpdatesCount.value
  return `${selectedShelfName.value} · ${count} ${count === 1 ? 'series' : 'series'}${upd ? ` · ${upd} updates` : ''}`
})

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
  const buckets: Record<'Today' | 'Yesterday' | 'Earlier', NormalizedChapter[]> = {
    Today: [],
    Yesterday: [],
    Earlier: [],
  }
  updates.value.forEach((ch) => {
    const b = getDayBucket(ch.publishAt)
    buckets[b].push(ch)
  })
  return (['Today', 'Yesterday', 'Earlier'] as const)
    .filter((b) => buckets[b].length > 0)
    .map((bucket) => ({ bucket, items: buckets[bucket] }))
})

async function loadUpdates() {
  loadingUpdates.value = true
  updatesError.value = ''
  const reqKey = currentUpdatesKey.value
  try {
    const libraryIds = allEntries.value.map((e) => e.mangaId)
    const res = await fetchLatestUpdates({
      mangaIds: libraryIds.length ? libraryIds : undefined,
      translatedLanguage: settings.value.chapterLanguage,
      contentRatings: settings.value.contentRatings,
      limit: updatesPageSize,
      offset: (updatesPage.value - 1) * updatesPageSize,
    })
    updates.value = res.chapters
    updatesTotal.value = res.total
    libraryState.value.loadedUpdatesKey = reqKey
  } catch (err: any) {
    updatesError.value = err?.message || 'Unable to load latest updates.'
  } finally {
    loadingUpdates.value = false
  }
}

function onUpdatesPageChange(next: number) {
  updatesPage.value = next
  loadUpdates()
  if (import.meta.client) window.scrollTo({ top: 0, behavior: 'smooth' })
}

onMounted(() => {
  if (libraryState.value.loadedUpdatesKey !== currentUpdatesKey.value || !libraryState.value.updates.length) {
    loadUpdates()
  }
})
</script>

<template>
  <div>
    <KomaTopBar title="Reading Desk" :subtitle="headerSubtitle">
      <template #actions>
        <NuxtLink
          to="/search"
          aria-label="Search manga"
          class="koma-mobile-only inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container-low text-on-surface border border-outline-variant transition-all duration-state-change ease-state-change hover:bg-surface-container active:scale-95"
        >
          <KomaIcon name="search" size-class="text-title-md" />
        </NuxtLink>
      </template>
    </KomaTopBar>

    <main class="koma-main-inner pt-gutter-md flex flex-col gap-gutter-xl">
      <!-- Continue Reading / Featured Rail -->
      <section aria-labelledby="rail-heading" class="flex flex-col gap-gutter-sm">
        <div class="flex items-center justify-between gap-gutter-sm">
          <div class="flex items-center gap-gutter-sm min-w-0">
            <h2 id="rail-heading" class="font-title text-title-md text-on-surface">
              {{ homeContinueReading.length ? 'Pick up where you left off' : 'Featured on the desk' }}
            </h2>
            <KomaSpinner
              v-if="loading && !homeContinueReading.length && !featuredPicks.length"
              size="sm"
              class="text-primary"
            />
          </div>
          <NuxtLink
            to="/library"
            class="font-label text-label-sm text-primary hover:underline shrink-0"
          >
            Library
          </NuxtLink>
        </div>

        <!-- Real Continue Reading Progress (excludes Erotica & 18+) -->
        <div v-if="homeContinueReading.length" class="koma-featured-grid">
          <NuxtLink
            v-for="(item, idx) in homeContinueReading.slice(0, 4)"
            :key="item.mangaId"
            :to="`/read/${item.chapterId}`"
            :style="{ '--stagger-index': idx }"
            class="group koma-card-hover stagger-item h-full rounded-lg bg-surface-container-lowest border border-outline-variant overflow-hidden flex flex-col justify-between hover:bg-surface-container-low hover:border-outline/60"
            @click="setActiveReaderMangaId(item.mangaId)"
          >
            <KomaCoverImage
              :src="item.coverUrl"
              :alt="`${item.mangaTitle} cover`"
              container-class="w-full aspect-[4/3] border-b border-outline-variant"
            />
            <div class="p-gutter-sm flex flex-col justify-between gap-gutter-sm flex-1">
              <div class="flex flex-col gap-gutter-xs min-w-0">
                <h3 class="font-title text-title-sm text-on-surface leading-snug line-clamp-2 group-hover:text-primary transition-colors duration-state-change">
                  {{ item.mangaTitle }}
                </h3>
                <span class="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                  Ch. {{ item.chapterNumber || '1' }} · p. {{ item.page }}
                </span>
              </div>
              <div class="w-full h-1 rounded-full bg-surface-container overflow-hidden">
                <div
                  class="h-full rounded-full bg-primary bar-grow-x transition-all duration-surface-enter ease-surface-enter"
                  :style="{ width: `${progressPercent(item.page, item.totalPages)}%`, '--stagger-index': idx }"
                />
              </div>
            </div>
          </NuxtLink>
        </div>

        <!-- Curated Live Picks when no local reading history yet -->
        <div v-else-if="featuredPicks.length" class="koma-featured-grid">
          <NuxtLink
            v-for="(manga, idx) in featuredPicks"
            :key="manga.id"
            :to="`/manga/${manga.id}`"
            :style="{ '--stagger-index': idx }"
            class="group koma-card-hover stagger-item h-full rounded-lg bg-surface-container-lowest border border-outline-variant overflow-hidden flex flex-col justify-between hover:bg-surface-container-low hover:border-outline/60"
          >
            <KomaCoverImage
              :src="manga.coverUrlLarge || manga.coverUrl"
              :alt="`${manga.title} cover`"
              container-class="w-full aspect-[4/3] border-b border-outline-variant"
            />
            <div class="p-gutter-sm flex flex-col justify-between gap-gutter-sm flex-1">
              <div class="flex flex-col gap-gutter-xs min-w-0">
                <h3 class="font-title text-title-sm text-on-surface leading-snug line-clamp-2 group-hover:text-primary transition-colors duration-state-change">
                  {{ manga.title }}
                </h3>
                <div class="flex items-center justify-between gap-1">
                  <span class="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                    {{ manga.lastChapter ? `Ch. ${manga.lastChapter}` : formatStatus(manga.status) }}
                  </span>
                  <span class="font-mono text-mono-sm text-tertiary tabular-nums">
                    {{ formatRating(manga.bayesianRating) }} ★
                  </span>
                </div>
              </div>
              <div class="w-full h-1 rounded-full bg-surface-container overflow-hidden">
                <div class="h-full w-1/6 rounded-full bg-primary/50 bar-grow-x" :style="{ '--stagger-index': idx }" />
              </div>
            </div>
          </NuxtLink>
        </div>

        <!-- Skeletons for Featured Rail -->
        <div v-else class="koma-featured-grid">
          <div
            v-for="n in 4"
            :key="n"
            aria-hidden="true"
            class="rounded-lg bg-surface-container-lowest border border-outline-variant overflow-hidden"
          >
            <div class="w-full aspect-[4/3] bg-surface-container border-b border-outline-variant flex items-center justify-center koma-shimmer">
              <KomaSpinner size="sm" class="relative text-on-surface-variant/60" />
            </div>
            <div class="p-gutter-sm flex flex-col gap-gutter-sm">
              <div class="w-3/4 h-3.5 rounded-full bg-surface-container koma-shimmer" />
              <div class="w-1/2 h-2.5 rounded-full bg-surface-container-low koma-shimmer" />
              <div class="w-full h-1 rounded-full bg-surface-container koma-shimmer" />
            </div>
          </div>
        </div>
      </section>

      <!-- Time-Windowed Discovery Tabs -->
      <section class="flex flex-col gap-gutter-md">
        <KomaTabs
          v-model="activeTab"
          :tabs="discoveryTabs"
          aria-label="Discovery feeds"
        />

        <Transition name="tab-panel" mode="out-in">
          <div
            role="tabpanel"
            :aria-labelledby="`tab-${activeTab}`"
            class="flex flex-col gap-gutter-md"
            :key="`${activeTab}-${page}`"
          >
            <!-- Loading State -->
            <template v-if="loading">
              <div class="flex items-center px-gutter-xs py-gutter-xs">
                <KomaSpinner size="sm" label="Loading feed…" class="text-primary" />
              </div>
              <div class="koma-card-grid">
                <KomaSkeletonRow v-for="n in 6" :key="n" />
              </div>
            </template>

            <!-- Error State -->
            <KomaEmptyState
              v-else-if="errorMsg"
              icon="cloud_off"
              title="Could not reach MangaDex"
              :description="errorMsg"
            >
              <template #action>
                <button
                  type="button"
                  class="rounded-full bg-primary border border-primary text-on-primary px-gutter-lg py-gutter-xs font-label text-label-sm hover:bg-primary-container hover:border-primary-container active:scale-95 transition-all duration-state-change"
                  @click="loadFeed"
                >
                  Retry
                </button>
              </template>
            </KomaEmptyState>

            <!-- Empty State -->
            <KomaEmptyState
              v-else-if="!items.length"
              icon="menu_book"
              title="No series match your content filters"
              description="Adjust your visible content ratings or excluded tags in Settings."
            >
              <template #action>
                <NuxtLink
                  to="/settings"
                  class="rounded-full bg-primary border border-primary text-on-primary px-gutter-lg py-gutter-xs font-label text-label-sm hover:bg-primary-container hover:border-primary-container transition-colors duration-state-change"
                >
                  Open Settings
                </NuxtLink>
              </template>
            </KomaEmptyState>

            <!-- Results -->
            <template v-else>
              <div class="koma-card-grid">
                <KomaMangaRowCard
                  v-for="(manga, idx) in items"
                  :key="manga.id"
                  :to="`/manga/${manga.id}`"
                  :title="manga.title"
                  :cover-url="manga.coverUrl"
                  :subtitle="buildRowSubtitle(manga)"
                  :content-rating="manga.contentRating"
                  :tags="manga.tags.filter((t) => t.group === 'genre' || t.group === 'theme').map((t) => t.name)"
                  :max-tags="3"
                  :style="{ '--stagger-index': idx }"
                  class="stagger-item h-full"
                >
                  <template #right>
                    <span class="font-mono text-mono-sm text-tertiary tabular-nums">
                      {{ formatRating(manga.bayesianRating) }}
                    </span>
                  </template>
                </KomaMangaRowCard>
              </div>

              <KomaPagination
                :page="page"
                :page-size="pageSize"
                :total="total"
                aria-label="Discovery pages"
                @update:page="onPageChange"
              />
            </template>
          </div>
        </Transition>
      </section>

      <!-- Settings Link (mobile-only; desktop rail hosts Settings permanently) -->
      <section aria-label="Preferences" class="koma-mobile-only pb-gutter-sm">
        <NuxtLink
          to="/settings"
          class="group koma-card-hover rounded-lg bg-surface-container-low border border-outline-variant p-gutter-md flex items-center justify-between gap-gutter-md hover:bg-surface-container hover:border-outline/60"
        >
          <div class="flex items-center gap-gutter-md min-w-0">
            <KomaIcon name="tune" size-class="text-title-md text-primary shrink-0 transition-transform duration-surface-enter ease-spring group-hover:rotate-45" />
            <div class="flex flex-col min-w-0">
              <span class="font-title text-title-sm text-on-surface">Content &amp; Reader Settings</span>
              <span class="font-body text-body-sm text-on-surface-variant">
                Default ratings, preferred tags, theme, and reader mode
              </span>
            </div>
          </div>
          <KomaIcon name="chevron_right" size-class="text-title-md text-on-surface-variant shrink-0 transition-transform duration-state-change group-hover:translate-x-0.5" />
        </NuxtLink>
      </section>
    </main>
  </div>
</template>

<script setup lang="ts">
import type { NormalizedManga } from '~/types/mangadex'
import {
  formatLanguageCode,
  formatRating,
  formatRelativeTime,
  formatStatus,
} from '~/utils/format'

useHead({
  title: 'Koma — Reading Desk',
})

const { settings } = useKomaSettings()
const { recentlyReadList, allEntries, getEntry } = useKomaLibrary()
const { fetchDiscoveryFeed, resolveTagIdsByNames } = useMangaDex()
const { setActiveReaderMangaId } = useAppNavigation()

const homeContinueReading = computed(() =>
  recentlyReadList.value
    .filter((item) => {
      const rating = item.contentRating || getEntry(item.mangaId)?.contentRating
      return rating !== 'erotica' && rating !== 'pornographic'
    })
    .slice(0, 6),
)

const discoveryTabs = [
  { id: 'recent', label: 'Recently Updated' },
  { id: 'trending', label: 'Trending' },
  { id: 'rising', label: 'Rising' },
]

interface HomePageState {
  activeTab: 'recent' | 'trending' | 'rising'
  page: number
  items: NormalizedManga[]
  featuredPicks: NormalizedManga[]
  total: number
  loadedKey: string
}

const homeState = useState<HomePageState>('koma:homePageState', () => ({
  activeTab: 'recent',
  page: 1,
  items: [],
  featuredPicks: [],
  total: 0,
  loadedKey: '',
}))

const activeTab = computed({
  get: () => homeState.value.activeTab,
  set: (val: 'recent' | 'trending' | 'rising') => {
    homeState.value.activeTab = val
  },
})
const page = computed({
  get: () => homeState.value.page,
  set: (val: number) => {
    homeState.value.page = val
  },
})
const pageSize = 8
const items = computed({
  get: () => homeState.value.items,
  set: (val: NormalizedManga[]) => {
    homeState.value.items = val
  },
})
const featuredPicks = computed({
  get: () => homeState.value.featuredPicks,
  set: (val: NormalizedManga[]) => {
    homeState.value.featuredPicks = val
  },
})
const total = computed({
  get: () => homeState.value.total,
  set: (val: number) => {
    homeState.value.total = val
  },
})

const currentFeedKey = computed(() =>
  [
    homeState.value.activeTab,
    homeState.value.page,
    settings.value.contentRatings.join(','),
    settings.value.excludedTagNames.join(','),
    settings.value.chapterLanguage,
    settings.value.hideUntranslated,
  ].join('|'),
)

const loading = ref(homeState.value.loadedKey !== currentFeedKey.value || homeState.value.items.length === 0)
const errorMsg = ref('')

const headerSubtitle = computed(() => {
  const langLabel = settings.value.chapterLanguage === 'en'
    ? 'English catalog'
    : `${formatLanguageCode(settings.value.chapterLanguage)} catalog`
  const savedCount = allEntries.value.length
  return savedCount > 0
    ? `${langLabel} · ${savedCount} in library`
    : `${langLabel} · Live MangaDex feed`
})

function progressPercent(curr: number, totalPages: number): number {
  if (!totalPages || totalPages <= 0) return 25
  return Math.min(100, Math.max(8, Math.round((curr / totalPages) * 100)))
}

function buildRowSubtitle(manga: NormalizedManga): string {
  const parts: string[] = []
  if (manga.lastChapter) parts.push(`Ch. ${manga.lastChapter}`)
  else parts.push(formatStatus(manga.status))
  const rel = formatRelativeTime(manga.updatedAt)
  if (rel) parts.push(`Updated ${rel}`)
  return parts.join(' · ')
}

async function loadFeed() {
  loading.value = true
  errorMsg.value = ''
  const requestKey = currentFeedKey.value
  try {
    const excludedIds = await resolveTagIdsByNames(settings.value.excludedTagNames)
    const res = await fetchDiscoveryFeed(activeTab.value, page.value, pageSize, {
      contentRatings: settings.value.contentRatings,
      excludedTagIds: excludedIds,
      translatedLanguage: settings.value.chapterLanguage,
      hideUntranslated: settings.value.hideUntranslated,
    })
    items.value = res.items
    total.value = res.total
    homeState.value.loadedKey = requestKey
    if (page.value === 1 && res.items.length >= 2 && !featuredPicks.value.length) {
      featuredPicks.value = res.items.slice(0, 4)
    }
  } catch (err: any) {
    errorMsg.value = err?.message || 'Unable to load discovery feed.'
  } finally {
    loading.value = false
  }
}

function onPageChange(nextPage: number) {
  page.value = nextPage
  loadFeed()
  if (import.meta.client) {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

watch(activeTab, () => {
  page.value = 1
  loadFeed()
})

watch(
  () => [
    settings.value.contentRatings.join(','),
    settings.value.excludedTagNames.join(','),
    settings.value.chapterLanguage,
    settings.value.hideUntranslated,
  ],
  () => {
    page.value = 1
    featuredPicks.value = []
    homeState.value.loadedKey = ''
    loadFeed()
  },
)

onMounted(() => {
  if (homeState.value.loadedKey !== currentFeedKey.value || !homeState.value.items.length) {
    loadFeed()
  } else {
    loading.value = false
  }
})
</script>

<template>
  <div>
    <KomaTopBar
      title="Series Details"
      heading-tag="h2"
      show-back
      back-to="/"
      back-label="Go back"
    >
      <template #actions>
        <button
          v-if="manga"
          type="button"
          class="inline-flex items-center gap-gutter-xs rounded-full px-gutter-md py-gutter-xs font-label text-label-sm active:scale-95 transition-all duration-state-change shrink-0"
          :class="
            libraryEntry
              ? 'bg-secondary-container border border-secondary-container text-on-secondary-container hover:bg-surface-variant hover:border-surface-variant'
              : 'bg-primary border border-primary text-on-primary hover:bg-primary-container hover:border-primary-container'
          "
          @click="handleStatusCycle"
        >
          <Transition name="icon-swap" mode="out-in">
            <KomaIcon
              :key="libraryEntry ? libraryEntry.status : 'unsaved'"
              :name="libraryEntry ? 'bookmark_added' : 'bookmark_add'"
              size-class="text-body-sm"
            />
          </Transition>
          <span>{{ libraryEntry ? LIBRARY_STATUS_LABELS[libraryEntry.status] : 'Save' }}</span>
        </button>
      </template>
    </KomaTopBar>

    <main class="koma-main-inner pt-gutter-md flex flex-col gap-gutter-xl">
      <!-- Loading Skeleton -->
      <template v-if="loadingManga">
        <div class="flex items-center px-gutter-xs">
          <KomaSpinner size="sm" label="Loading series details…" class="text-primary" />
        </div>
        <div class="koma-split-layout">
          <div class="koma-split-aside rounded-lg bg-surface-container-lowest border border-outline-variant overflow-hidden koma-series-hero animate-pulse">
            <div class="koma-series-hero-cover min-h-[176px] bg-surface-container border-r border-outline-variant flex items-center justify-center">
              <KomaSpinner size="md" class="text-on-surface-variant/60" />
            </div>
            <div class="p-gutter-md flex flex-col justify-between gap-gutter-sm">
              <div class="flex flex-col gap-gutter-xs">
                <div class="w-4/5 h-5 rounded-full bg-surface-container" />
                <div class="w-1/2 h-3 rounded-full bg-surface-container-low" />
              </div>
              <div class="w-3/5 h-3 rounded-full bg-surface-container" />
              <div class="w-full h-9 rounded-full bg-surface-container" />
            </div>
          </div>
          <div class="koma-split-main flex flex-col gap-gutter-sm">
            <KomaSkeletonRow v-for="n in 4" :key="n" cover-width-class="w-0" />
          </div>
        </div>
      </template>

      <!-- Error State -->
      <KomaEmptyState
        v-else-if="errorMsg || !manga"
        icon="error_outline"
        title="Series unavailable"
        :description="errorMsg || 'We could not load this title from MangaDex.'"
      >
        <template #action>
          <button
            type="button"
            class="rounded-full bg-primary border border-primary text-on-primary px-gutter-lg py-gutter-xs font-label text-label-sm hover:bg-primary-container hover:border-primary-container"
            @click="loadAll(true)"
          >
            Try again
          </button>
        </template>
      </KomaEmptyState>

      <!-- Loaded Series -->
      <template v-else>
        <div class="koma-split-layout">
          <!-- Hero Metadata Dossier (sticky left column on desktop, stacked on mobile) -->
          <section aria-label="Series overview" class="koma-split-aside flex flex-col gap-gutter-md panel-enter">
            <div class="rounded-lg bg-surface-container-lowest border border-outline-variant overflow-hidden koma-series-hero">
              <KomaCoverImage
                :src="manga.coverUrlLarge || manga.coverUrl"
                :alt="`${manga.title} cover`"
                container-class="koma-series-hero-cover w-full h-full min-h-[176px] border-r border-outline-variant"
              />

              <div class="p-gutter-md flex flex-col justify-between gap-gutter-sm min-w-0">
                <div class="flex flex-col gap-gutter-xs">
                  <h1 class="font-headline text-headline-md text-on-surface leading-tight">
                    {{ manga.title }}
                  </h1>
                  <p class="font-body text-body-sm text-on-surface-variant line-clamp-1">
                    {{ creatorLine }}
                  </p>
                </div>

                <div class="flex flex-wrap items-center gap-gutter-sm">
                  <span class="font-mono text-mono-sm text-tertiary tabular-nums">
                    {{ formatRating(manga.bayesianRating) }} ★
                  </span>
                  <span class="font-label text-label-sm text-on-surface-variant">
                    {{ statusAndLangs }}
                  </span>
                </div>

                <NuxtLink
                  v-if="primaryReadChapter"
                  :to="`/read/${primaryReadChapter.id}`"
                  class="inline-flex items-center justify-center gap-gutter-xs rounded-full bg-primary border border-primary text-on-primary px-gutter-md py-gutter-xs font-label text-label-lg hover:bg-primary-container hover:border-primary-container active:scale-95 transition-all duration-state-change"
                  @click="setActiveReaderMangaId(mangaId)"
                >
                  <KomaIcon name="menu_book" size-class="text-body-md" />
                  <span>{{ primaryCtaLabel }}</span>
                </NuxtLink>
                <a
                  v-else-if="firstExternalChapter?.externalUrl"
                  :href="firstExternalChapter.externalUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="inline-flex items-center justify-center gap-gutter-xs rounded-full bg-secondary-container border border-secondary-container text-on-secondary-container px-gutter-md py-gutter-xs font-label text-label-lg hover:bg-surface-variant hover:border-surface-variant active:scale-95 transition-all duration-state-change"
                >
                  <span>Read External</span>
                  <KomaIcon name="open_in_new" size-class="text-body-sm" />
                </a>
                <span
                  v-else-if="loadingChapters"
                  class="inline-flex items-center justify-center gap-gutter-xs rounded-full bg-surface-container border border-surface-container text-on-surface-variant px-gutter-md py-gutter-xs font-label text-label-sm"
                >
                  <KomaSpinner size="sm" class="text-primary" />
                  <span>Loading chapters…</span>
                </span>
                <span
                  v-else
                  class="inline-flex items-center justify-center rounded-full bg-surface-container border border-surface-container text-on-surface-variant px-gutter-md py-gutter-xs font-label text-label-sm"
                >
                  No readable chapters yet
                </span>
              </div>
            </div>

            <!-- Synopsis -->
            <div
              v-if="manga.description"
              class="rounded-lg bg-surface-container-low border border-outline-variant p-gutter-md flex flex-col gap-gutter-xs"
            >
              <p
                class="font-body text-body-md text-on-surface-variant leading-relaxed"
                :class="synopsisExpanded ? '' : 'line-clamp-3'"
              >
                {{ manga.description }}
              </p>
              <button
                v-if="manga.description.length > 180"
                type="button"
                class="self-start font-label text-label-sm text-primary hover:underline"
                @click="synopsisExpanded = !synopsisExpanded"
              >
                {{ synopsisExpanded ? 'Show less' : 'Read full synopsis' }}
              </button>
            </div>

            <!-- Tags (Clickable to Search) -->
            <div class="koma-chip-row items-center">
              <KomaRatingBadge :rating="manga.contentRating" />
              <NuxtLink
                v-for="tag in manga.tags.slice(0, 10)"
                :key="tag.id"
                :to="{ path: '/search', query: { tag: tag.name } }"
                class="inline-flex items-center font-label text-label-sm px-gutter-md py-gutter-xs rounded-full bg-surface-container-low border border-outline-variant text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors duration-state-change"
              >
                {{ tag.name }}
              </NuxtLink>
            </div>

            <!-- Shelf Assignment Bar (smoothly opens once saved to Library) -->
            <KomaCollapse :open="Boolean(libraryEntry)">
              <div
                v-if="libraryEntry"
                class="rounded-lg bg-surface-container-low border border-outline-variant p-gutter-sm flex flex-col gap-gutter-xs"
              >
                <div class="flex items-center justify-between">
                  <span class="font-label text-label-sm text-on-surface-variant">Assigned shelves</span>
                  <button
                    type="button"
                    class="font-label text-label-sm text-error hover:underline active:scale-95 transition-transform duration-state-change"
                    @click="removeFromLibrary(manga.id)"
                  >
                    Remove
                  </button>
                </div>
                <div class="koma-chip-row">
                  <KomaChip
                    v-for="shelf in shelves"
                    :key="shelf.id"
                    interactive
                    size="compact"
                    :active="libraryEntry.shelfIds.includes(shelf.id)"
                    :variant="libraryEntry.shelfIds.includes(shelf.id) ? 'primary' : 'default'"
                    @click="toggleMangaShelf(manga.id, shelf.id)"
                  >
                    {{ shelf.name }}
                  </KomaChip>
                </div>
              </div>
            </KomaCollapse>
          </section>

          <!-- Chapter List with Group Deduplication & Gap Detection -->
          <section aria-labelledby="chapters-heading" class="koma-split-main flex flex-col gap-gutter-sm">
            <div class="flex items-baseline justify-between gap-gutter-sm flex-wrap">
              <div class="flex items-center gap-gutter-sm">
                <h2 id="chapters-heading" class="font-title text-title-md text-on-surface">
                  {{ chapterLanguageName }} Chapters
                </h2>
                <KomaSpinner v-if="loadingChapters" size="sm" class="text-primary" />
                <span v-else class="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                  ({{ chapterCount }})
                </span>
              </div>

              <div class="flex items-center gap-gutter-sm">
                <button
                  v-if="availableGroups.length > 1"
                  type="button"
                  class="font-label text-label-sm text-primary hover:underline truncate max-w-[180px] active:scale-95 transition-transform duration-state-change"
                  @click="cyclePreferredGroup"
                >
                  Preferred: {{ preferredGroupName || 'Auto' }}
                </button>
                <button
                  type="button"
                  class="inline-flex items-center gap-1 rounded-full bg-surface-container-low border border-outline-variant px-gutter-sm py-0.5 font-label text-label-sm text-on-surface-variant hover:text-on-surface active:scale-95 transition-all duration-state-change"
                  @click="reverseChapters = !reverseChapters"
                >
                  <KomaIcon
                    name="swap_vert"
                    size-class="text-body-sm transition-transform duration-surface-enter ease-spring"
                    :class="reverseChapters ? 'rotate-180' : ''"
                  />
                  <span>{{ reverseChapters ? 'Oldest' : 'Newest' }}</span>
                </button>
              </div>
            </div>

            <!-- Language Filter Pills if multiple available -->
            <div v-if="manga.availableLanguages.length > 1" class="koma-chip-row">
              <KomaChip
                v-for="lang in manga.availableLanguages.slice(0, 8)"
                :key="lang"
                interactive
                size="compact"
                :active="selectedLang === lang"
                :variant="selectedLang === lang ? 'secondary' : 'default'"
                @click="changeLanguage(lang)"
              >
                {{ formatLanguageCode(lang) }}
              </KomaChip>
            </div>

            <!-- Chapter Skeleton -->
            <div
              v-if="loadingChapters"
              class="flex flex-col divide-y divide-outline-variant border-y border-outline-variant"
            >
              <div class="py-gutter-sm px-gutter-xs flex items-center">
                <KomaSpinner size="sm" label="Loading chapter list…" class="text-primary" />
              </div>
              <div
                v-for="n in 5"
                :key="n"
                aria-hidden="true"
                class="py-gutter-md px-gutter-xs flex items-center justify-between gap-gutter-md"
              >
                <div class="flex flex-col gap-gutter-xs flex-1">
                  <div class="w-32 h-3.5 rounded-full bg-surface-container koma-shimmer" />
                  <div class="w-44 h-2.5 rounded-full bg-surface-container-low koma-shimmer" />
                </div>
                <div class="w-10 h-3 rounded-full bg-surface-container koma-shimmer" />
              </div>
            </div>

            <KomaEmptyState
              v-else-if="!displayedTimeline.length"
              icon="translate"
              :title="`No ${chapterLanguageName} chapters found`"
              description="Try selecting another available translation language above."
            />

            <div
              v-else
              class="flex flex-col divide-y divide-outline-variant border-y border-outline-variant"
            >
              <template v-for="(item, idx) in visibleTimeline" :key="item.kind === 'gap' ? `gap-${item.from}-${item.to}` : item.chapterKey">
                <!-- Inline Chapter Gap Warning -->
                <div
                  v-if="item.kind === 'gap'"
                  class="py-gutter-sm px-gutter-md bg-tertiary-container text-on-tertiary-container flex items-center gap-gutter-sm"
                >
                  <KomaIcon name="warning" size-class="text-title-sm shrink-0" />
                  <span class="font-label text-label-sm">
                    {{
                      item.from === item.to
                        ? `Missing Chapter ${item.from} in ${item.language}`
                        : `Missing Chapters ${item.from}–${item.to} in ${item.language}`
                    }}
                  </span>
                </div>

                <!-- Chapter Row -->
                <div
                  v-else
                  :style="idx < 10 ? { '--stagger-index': idx } : undefined"
                  :class="idx < 10 ? 'stagger-item' : ''"
                  class="flex flex-col"
                >
                  <div class="py-gutter-md px-gutter-xs flex items-center justify-between gap-gutter-sm hover:bg-surface-container-low transition-colors duration-state-change">
                    <component
                      :is="item.primary.externalUrl ? 'a' : NuxtLinkComponent"
                      :to="item.primary.externalUrl ? undefined : `/read/${item.primary.id}`"
                      :href="item.primary.externalUrl || undefined"
                      :target="item.primary.externalUrl ? '_blank' : undefined"
                      :rel="item.primary.externalUrl ? 'noopener noreferrer' : undefined"
                      class="flex-1 flex flex-col gap-gutter-xs min-w-0"
                      @click="!item.primary.externalUrl ? setActiveReaderMangaId(mangaId) : undefined"
                    >
                      <div class="flex flex-wrap items-center gap-gutter-sm">
                        <span
                          class="font-title text-title-sm"
                          :class="isChapterRead(item.primary.id) ? 'text-on-surface-variant' : 'text-on-surface'"
                        >
                          {{ formatChapterLabel(item.primary.volume, item.primary.chapter) }}
                        </span>

                        <span
                          v-if="progressForChapter(item.primary.id)"
                          class="font-mono text-mono-sm text-tertiary tabular-nums"
                        >
                          {{ progressForChapter(item.primary.id) }}
                        </span>
                        <span
                          v-else-if="isChapterRead(item.primary.id)"
                          class="font-label text-label-sm text-on-surface-variant"
                        >
                          Read
                        </span>

                        <span
                          v-if="item.primary.externalUrl"
                          class="inline-flex items-center font-label text-label-sm px-gutter-sm py-0.5 rounded-full bg-secondary-container border border-secondary-container text-on-secondary-container"
                        >
                          External
                        </span>
                      </div>

                      <span class="font-body text-body-sm text-on-surface-variant truncate">
                        {{ item.primary.title ? `${item.primary.title} · ` : '' }}{{ item.primary.scanlationGroupName }}
                      </span>
                    </component>

                    <div class="flex items-center gap-gutter-sm shrink-0">
                      <!-- Multi-group toggle chip -->
                      <button
                        v-if="item.alternatives.length"
                        type="button"
                        class="inline-flex items-center font-label text-label-sm px-gutter-sm py-0.5 rounded-full bg-surface-container border border-surface-container text-on-surface-variant hover:bg-surface-container-high hover:border-surface-container-high active:scale-95 transition-all duration-state-change"
                        @click="toggleAltGroups(item.chapterKey)"
                      >
                        {{ item.alternatives.length + 1 }} groups
                      </button>

                      <!-- Offline Cache Action -->
                      <button
                        v-if="!item.primary.externalUrl && item.primary.pages > 0"
                        type="button"
                        :aria-label="
                          isChapterCached(item.primary.id)
                            ? 'Cached offline'
                            : 'Download chapter offline'
                        "
                        class="inline-flex items-center justify-center w-8 h-8 rounded-full active:scale-90 transition-all duration-state-change"
                        :class="
                          isChapterCached(item.primary.id)
                            ? 'text-primary'
                            : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                        "
                        @click="handleDownloadChapter(item.primary)"
                      >
                        <KomaSpinner
                          v-if="!isChapterCached(item.primary.id) && getJobForChapter(item.primary.id)"
                          size="sm"
                          class="text-primary"
                        />
                        <KomaIcon
                          v-else
                          :name="isChapterCached(item.primary.id) ? 'offline_pin' : 'download'"
                          size-class="text-title-sm"
                        />
                      </button>

                      <span class="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                        {{ formatRelativeTime(item.primary.publishAt) }}
                      </span>
                    </div>
                  </div>

                  <!-- Alternative Scanlation Groups Accordion -->
                  <KomaCollapse v-if="item.alternatives.length" :open="expandedGroupKeys.has(item.chapterKey)">
                    <div
                      class="bg-surface-container-low border-t border-outline-variant/60 px-gutter-md py-gutter-xs flex flex-col divide-y divide-outline-variant/60"
                    >
                      <NuxtLink
                        v-for="alt in item.alternatives"
                        :key="alt.id"
                        :to="alt.externalUrl ? '#' : `/read/${alt.id}`"
                        class="py-gutter-xs flex items-center justify-between gap-gutter-sm text-on-surface-variant hover:text-primary transition-colors duration-state-change"
                        @click="alt.externalUrl ? openExternal(alt.externalUrl, $event) : setActiveReaderMangaId(mangaId)"
                      >
                        <span class="font-body text-body-sm truncate">
                          {{ alt.scanlationGroupName }} · {{ alt.pages }}p
                        </span>
                        <span class="font-mono text-mono-sm tabular-nums shrink-0">
                          {{ formatRelativeTime(alt.publishAt) }}
                        </span>
                      </NuxtLink>
                    </div>
                  </KomaCollapse>
                </div>
              </template>
            </div>

            <button
              v-if="displayedTimeline.length > visibleLimit"
              type="button"
              class="self-center rounded-full bg-surface-container-low border border-outline-variant px-gutter-lg py-gutter-xs font-label text-label-sm text-on-surface hover:bg-surface-container active:scale-95 transition-all duration-state-change"
              @click="visibleLimit += 30"
            >
              Show more chapters ({{ displayedTimeline.length - visibleLimit }} remaining)
            </button>
          </section>
        </div>

        <!-- Similar Manga Rail -->
        <section v-if="similarManga.length" aria-labelledby="similar-heading" class="flex flex-col gap-gutter-sm">
          <h2 id="similar-heading" class="font-title text-title-md text-on-surface">Similar Manga</h2>
          <div class="koma-similar-grid">
            <NuxtLink
              v-for="(sim, idx) in similarManga"
              :key="sim.id"
              :to="`/manga/${sim.id}`"
              replace
              :style="{ '--stagger-index': idx }"
              class="group koma-card-hover stagger-item h-full rounded-lg bg-surface-container-lowest border border-outline-variant overflow-hidden flex flex-col hover:bg-surface-container-low hover:border-outline/60"
            >
              <KomaCoverImage
                :src="sim.coverUrlLarge || sim.coverUrl"
                :alt="`${sim.title} cover`"
                container-class="w-full aspect-[2/3] border-b border-outline-variant"
              />
              <div class="p-gutter-sm flex flex-col justify-between gap-gutter-xs flex-1">
                <h3 class="font-title text-title-sm text-on-surface line-clamp-2 group-hover:text-primary transition-colors duration-state-change">
                  {{ sim.title }}
                </h3>
                <span class="font-mono text-mono-sm text-tertiary tabular-nums">
                  {{ formatRating(sim.bayesianRating) }} · {{ formatContentRating(sim.contentRating) }}
                </span>
              </div>
            </NuxtLink>
          </div>
        </section>
      </template>
    </main>
  </div>
</template>

<script setup lang="ts">
import type { NormalizedChapter, NormalizedManga } from '~/types/mangadex'
import { LIBRARY_STATUS_LABELS } from '~/composables/useKomaLibrary'
import {
  formatChapterLabel,
  formatContentRating,
  formatLanguageCode,
  formatRating,
  formatRelativeTime,
  formatStatus,
} from '~/utils/format'

const NuxtLinkComponent = resolveComponent('NuxtLink')

const route = useRoute()
const mangaId = computed(() => String(route.params.id))

const { settings } = useKomaSettings()
const {
  shelves,
  getEntry,
  cycleStatus,
  removeFromLibrary,
  toggleMangaShelf,
  setPreferredGroup,
  getProgress,
  isChapterRead,
} = useKomaLibrary()
const { isChapterCached, getJobForChapter, enqueueChapterDownload } = useOfflineDownloads()
const { fetchMangaById, fetchMangaFeed, fetchSimilarManga, buildChapterTimeline } = useMangaDex()
const { setActiveReaderMangaId } = useAppNavigation()

interface SeriesPageSnapshot {
  manga: NormalizedManga | null
  chapters: NormalizedChapter[]
  similarManga: NormalizedManga[]
  selectedLang: string
  reverseChapters: boolean
  visibleLimit: number
  synopsisExpanded: boolean
  localPreferredGroupId: string | null
  expandedGroupKeys: string[]
}

const snapshots = useState<Record<string, SeriesPageSnapshot>>('koma:seriesPageSnapshots', () => ({}))

const manga = ref<NormalizedManga | null>(null)
const chapters = ref<NormalizedChapter[]>([])
const similarManga = ref<NormalizedManga[]>([])
const loadingManga = ref(true)
const loadingChapters = ref(true)
const errorMsg = ref('')
const synopsisExpanded = ref(false)
const reverseChapters = ref(false)
const visibleLimit = ref(25)
const selectedLang = ref(settings.value.chapterLanguage || 'en')
const localPreferredGroupId = ref<string | null>(null)
const expandedGroupKeys = ref<Set<string>>(new Set())

function saveSnapshot(id: string) {
  if (!id || !manga.value) return
  snapshots.value[id] = {
    manga: manga.value,
    chapters: chapters.value,
    similarManga: similarManga.value,
    selectedLang: selectedLang.value,
    reverseChapters: reverseChapters.value,
    visibleLimit: visibleLimit.value,
    synopsisExpanded: synopsisExpanded.value,
    localPreferredGroupId: localPreferredGroupId.value,
    expandedGroupKeys: Array.from(expandedGroupKeys.value),
  }
}

function restoreSnapshot(id: string): boolean {
  const snap = snapshots.value[id]
  if (!snap || !snap.manga) return false
  manga.value = snap.manga
  chapters.value = snap.chapters
  similarManga.value = snap.similarManga
  selectedLang.value = snap.selectedLang
  reverseChapters.value = snap.reverseChapters
  visibleLimit.value = snap.visibleLimit
  synopsisExpanded.value = snap.synopsisExpanded
  localPreferredGroupId.value = snap.localPreferredGroupId
  expandedGroupKeys.value = new Set(snap.expandedGroupKeys)
  loadingManga.value = false
  loadingChapters.value = false
  errorMsg.value = ''
  return true
}

const libraryEntry = computed(() => (manga.value ? getEntry(manga.value.id) : null))
const readingProgress = computed(() => (manga.value ? getProgress(manga.value.id) : null))

const preferredGroupId = computed(
  () => localPreferredGroupId.value ?? libraryEntry.value?.preferredGroupId ?? null,
)

const availableGroups = computed(() => {
  const map = new Map<string, string>()
  for (const ch of chapters.value) {
    if (ch.scanlationGroupId) {
      map.set(ch.scanlationGroupId, ch.scanlationGroupName)
    }
  }
  return Array.from(map.entries()).map(([id, name]) => ({ id, name }))
})

const preferredGroupName = computed(() => {
  if (!preferredGroupId.value) return null
  return (
    availableGroups.value.find((g) => g.id === preferredGroupId.value)?.name ||
    libraryEntry.value?.preferredGroupName ||
    null
  )
})

const chapterLanguageName = computed(() => {
  const names: Record<string, string> = {
    en: 'English',
    ja: 'Japanese',
    es: 'Spanish',
    fr: 'French',
    'pt-br': 'Portuguese',
    de: 'German',
    ko: 'Korean',
  }
  return names[selectedLang.value] || formatLanguageCode(selectedLang.value)
})

const timeline = computed(() =>
  buildChapterTimeline(chapters.value, preferredGroupId.value, chapterLanguageName.value),
)

const displayedTimeline = computed(() =>
  reverseChapters.value ? [...timeline.value].reverse() : timeline.value,
)

const visibleTimeline = computed(() => displayedTimeline.value.slice(0, visibleLimit.value))

const chapterCount = computed(() => timeline.value.filter((i) => i.kind === 'chapter').length)

const readableChaptersAsc = computed(() => {
  const rows = timeline.value
    .filter((i): i is Extract<typeof i, { kind: 'chapter' }> => i.kind === 'chapter')
    .map((r) => r.primary)
    .filter((c) => !c.externalUrl && c.pages > 0)
  return [...rows].reverse()
})

const primaryReadChapter = computed(() => {
  if (readingProgress.value) {
    const match = chapters.value.find((c) => c.id === readingProgress.value!.chapterId)
    if (match && !match.externalUrl) return match
  }
  return readableChaptersAsc.value[0] || null
})

const firstExternalChapter = computed(() => chapters.value.find((c) => Boolean(c.externalUrl)) || null)

const primaryCtaLabel = computed(() => {
  if (readingProgress.value) {
    return `Resume Ch. ${readingProgress.value.chapterNumber || '1'}`
  }
  if (primaryReadChapter.value?.chapter) {
    return `Start Ch. ${primaryReadChapter.value.chapter}`
  }
  return 'Start Reading'
})

const creatorLine = computed(() => {
  if (!manga.value) return ''
  const parts: string[] = []
  if (manga.value.authors.length) parts.push(manga.value.authors[0])
  if (manga.value.year) parts.push(String(manga.value.year))
  return parts.join(' · ') || 'Unknown creator'
})

const statusAndLangs = computed(() => {
  if (!manga.value) return ''
  const pref = settings.value.chapterLanguage || 'en'
  const sorted = [...manga.value.availableLanguages].sort((a, b) => {
    if (a === pref) return -1
    if (b === pref) return 1
    if (a === 'en') return -1
    if (b === 'en') return 1
    return 0
  })
  const langs = sorted.slice(0, 3).map(formatLanguageCode).join(', ')
  return langs ? `${formatStatus(manga.value.status)} · ${langs}` : formatStatus(manga.value.status)
})

useHead(() => ({
  title: manga.value ? `${manga.value.title} — Koma` : 'Series Details — Koma',
}))

function handleStatusCycle() {
  if (!manga.value) return
  cycleStatus(manga.value)
}

function cyclePreferredGroup() {
  const groups = availableGroups.value
  if (!groups.length) return
  const currIdx = groups.findIndex((g) => g.id === preferredGroupId.value)
  const next = currIdx === groups.length - 1 ? null : groups[currIdx + 1]
  localPreferredGroupId.value = next?.id ?? null
  if (manga.value && libraryEntry.value) {
    setPreferredGroup(manga.value.id, next?.id ?? null, next?.name ?? null)
  }
  saveSnapshot(mangaId.value)
}

function toggleAltGroups(key: string) {
  const next = new Set(expandedGroupKeys.value)
  if (next.has(key)) next.delete(key)
  else next.add(key)
  expandedGroupKeys.value = next
  saveSnapshot(mangaId.value)
}

function progressForChapter(chapterId: string): string {
  const p = readingProgress.value
  if (!p || p.chapterId !== chapterId) return ''
  return `p. ${p.page}/${p.totalPages || '?'}`
}

function openExternal(url: string, ev: Event) {
  ev.preventDefault()
  window.open(url, '_blank', 'noopener,noreferrer')
}

async function handleDownloadChapter(ch: NormalizedChapter) {
  if (!manga.value) return
  await enqueueChapterDownload({
    chapterId: ch.id,
    mangaId: manga.value.id,
    mangaTitle: manga.value.title,
    mangaCoverUrl: manga.value.coverUrl,
    mangaContentRating: manga.value.contentRating,
    chapterNumber: ch.chapter,
    chapterTitle: ch.title,
    totalPages: ch.pages,
  })
}

async function loadChapters() {
  loadingChapters.value = true
  try {
    const first = await fetchMangaFeed(mangaId.value, {
      translatedLanguage: selectedLang.value,
      limit: 100,
      offset: 0,
      orderDir: 'desc',
    })
    let all = [...first.chapters]
    // Fetch second page if series has > 100 chapters (up to 300 for snappy mobile load)
    if (first.total > 100) {
      const second = await fetchMangaFeed(mangaId.value, {
        translatedLanguage: selectedLang.value,
        limit: 100,
        offset: 100,
        orderDir: 'desc',
      })
      all = [...all, ...second.chapters]
    }
    chapters.value = all
    saveSnapshot(mangaId.value)
  } catch {
    chapters.value = []
  } finally {
    loadingChapters.value = false
  }
}

async function changeLanguage(lang: string) {
  selectedLang.value = lang
  visibleLimit.value = 25
  await loadChapters()
}

async function loadAll(force = false) {
  if (!force && restoreSnapshot(mangaId.value)) {
    return
  }

  loadingManga.value = true
  errorMsg.value = ''
  similarManga.value = []
  chapters.value = []
  synopsisExpanded.value = false
  reverseChapters.value = false
  visibleLimit.value = 25
  selectedLang.value = settings.value.chapterLanguage || 'en'
  localPreferredGroupId.value = null
  expandedGroupKeys.value = new Set()

  try {
    const m = await fetchMangaById(mangaId.value)
    manga.value = m
    // Ensure selectedLang exists in availableLanguages, else pick first available
    if (m.availableLanguages.length && !m.availableLanguages.includes(selectedLang.value)) {
      selectedLang.value = m.availableLanguages.includes('en') ? 'en' : m.availableLanguages[0]
    }
    loadingManga.value = false

    await Promise.all([
      loadChapters(),
      fetchSimilarManga(m, settings.value.contentRatings, settings.value.chapterLanguage)
        .then((sim) => {
          similarManga.value = sim
          saveSnapshot(mangaId.value)
        })
        .catch(() => {}),
    ])
    saveSnapshot(mangaId.value)
  } catch (err: any) {
    errorMsg.value = err?.message || 'Unable to load series.'
    loadingManga.value = false
    loadingChapters.value = false
  }
}

watch([synopsisExpanded, reverseChapters, visibleLimit], () => {
  saveSnapshot(mangaId.value)
})

watch(mangaId, (nextId, prevId) => {
  if (prevId) saveSnapshot(prevId)
  if (nextId) loadAll()
})

onMounted(() => {
  loadAll()
})

onBeforeUnmount(() => {
  saveSnapshot(mangaId.value)
})
</script>

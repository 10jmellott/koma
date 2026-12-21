<template>
  <div>
    <KomaTopBar show-back back-to="/" back-label="Go back" />

    <main class="px-page-margin pt-gutter-lg flex flex-col gap-gutter-xl">
      <!-- Loading Skeleton -->
      <template v-if="loadingManga">
        <div class="flex items-center px-gutter-xs">
          <KomaSpinner size="sm" label="Loading series details…" class="text-primary" />
        </div>
        <div class="rounded-lg bg-surface-container-lowest border border-outline-variant overflow-hidden grid grid-cols-[120px_1fr] animate-pulse">
          <div class="min-h-[176px] bg-surface-container border-r border-outline-variant flex items-center justify-center">
            <KomaSpinner size="md" class="text-on-surface-variant/60" />
          </div>
          <div class="p-gutter-md flex flex-col justify-between gap-gutter-sm">
            <div class="flex flex-col gap-gutter-xs">
              <div class="w-4/5 h-5 rounded-full bg-surface-container" />
              <div class="w-1/2 h-3 rounded-full bg-surface-container-low" />
            </div>
            <div class="w-3/5 h-3 rounded-full bg-surface-container" />
            <div class="flex flex-col gap-gutter-xs">
              <div class="w-full h-9 rounded-full bg-surface-container-low" />
              <div class="w-full h-9 rounded-full bg-surface-container" />
            </div>
          </div>
        </div>
        <div class="flex flex-col gap-gutter-sm">
          <KomaSkeletonRow v-for="n in 4" :key="n" cover-width-class="w-0" />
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
            class="rounded-full bg-primary border border-primary text-on-primary px-gutter-lg py-gutter-xs font-label text-label-sm"
            @click="loadAll(true)"
          >
            Try again
          </button>
        </template>
      </KomaEmptyState>

      <!-- Loaded Series -->
      <template v-else>
        <!-- Hero Metadata Card -->
        <section aria-label="Series overview" class="flex flex-col gap-gutter-md panel-enter">
          <div class="rounded-lg bg-surface-container-lowest border border-outline-variant overflow-hidden grid grid-cols-[120px_1fr] sm:grid-cols-[148px_1fr]">
            <KomaCoverImage
              :src="manga.coverUrlLarge || manga.coverUrl"
              :alt="`${manga.title} cover`"
              container-class="w-full h-full min-h-[176px] border-r border-outline-variant"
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
                  {{ formatStatus(manga.status) }}
                </span>
              </div>

              <div class="flex flex-col gap-gutter-xs">
                <button
                  type="button"
                  class="inline-flex items-center justify-center gap-gutter-xs rounded-full px-gutter-md py-gutter-xs font-label text-label-lg active:scale-95 transition-all duration-state-change"
                  :class="
                    libraryEntry
                      ? 'bg-secondary-container border border-secondary-container text-on-secondary-container'
                      : 'bg-surface-container-low border border-outline-variant text-primary'
                  "
                  @click="handleStatusCycle"
                >
                  <Transition name="icon-swap" mode="out-in">
                    <KomaIcon
                      :key="libraryEntry ? libraryEntry.status : 'unsaved'"
                      :name="libraryEntry ? 'bookmark_added' : 'bookmark_add'"
                      size-class="text-body-md"
                    />
                  </Transition>
                  <span>{{ libraryEntry ? LIBRARY_STATUS_LABELS[libraryEntry.status] : 'Save' }}</span>
                </button>

                <NuxtLink
                  v-if="primaryReadChapter"
                  :to="`/read/${primaryReadChapter.id}`"
                  class="inline-flex items-center justify-center gap-gutter-xs rounded-full bg-primary border border-primary text-on-primary px-gutter-md py-gutter-xs font-label text-label-lg active:scale-95 transition-all duration-state-change"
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
                  class="inline-flex items-center justify-center gap-gutter-xs rounded-full bg-secondary-container border border-secondary-container text-on-secondary-container px-gutter-md py-gutter-xs font-label text-label-lg active:scale-95 transition-all duration-state-change"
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
              class="self-start font-label text-label-sm text-primary"
              @click="synopsisExpanded = !synopsisExpanded"
            >
              {{ synopsisExpanded ? 'Show less' : 'Read full synopsis' }}
            </button>
          </div>

          <!-- Tags (Clickable to Search) -->
          <div class="flex flex-wrap items-center gap-gutter-xs">
            <KomaRatingBadge :rating="manga.contentRating" />
            <NuxtLink
              v-for="tag in manga.tags.slice(0, 10)"
              :key="tag.id"
              :to="{ path: '/search', query: { tag: tag.name } }"
              class="inline-flex items-center font-label text-label-sm px-gutter-md py-gutter-xs rounded-full bg-surface-container-low border border-outline-variant text-on-surface-variant transition-colors duration-state-change"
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
                  class="font-label text-label-sm text-error active:scale-95 transition-transform duration-state-change"
                  @click="removeFromLibrary(manga.id)"
                >
                  Remove
                </button>
              </div>
              <div class="flex flex-wrap gap-1.5">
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

        <!-- Volume-Grouped Chapter Section with Compact Group/Sort Controls -->
        <KomaChapterSection
          :loading="loadingChapters"
          :entries="groupedVolumes.entries"
          :has-named-volumes="groupedVolumes.hasNamedVolumes"
          :chapter-count="chapterCount"
          :available-groups="availableGroups"
          :preferred-group-id="preferredGroupId"
          :preferred-group-name="preferredGroupName"
          :reverse-chapters="reverseChapters"
          :expanded-volume-keys="expandedVolumeKeys"
          :expanded-group-keys="expandedGroupKeys"
          :visible-volume-limit="visibleVolumeLimit"
          :visible-flat-limit="visibleLimit"
          :is-chapter-read="isChapterRead"
          :progress-for-chapter="progressForChapter"
          :is-chapter-cached="isChapterCached"
          :is-chapter-downloading="isChapterDownloading"
          @select-group="handleSelectPreferredGroup"
          @toggle-sort="toggleChapterSort"
          @toggle-volume="handleToggleVolume"
          @toggle-alt-groups="toggleAltGroups"
          @open-chapter="setActiveReaderMangaId(mangaId)"
          @open-external="openExternal"
          @download-chapter="handleDownloadChapter"
          @load-more-volumes="visibleVolumeLimit += 15"
          @load-more-flat="visibleLimit += 30"
        />

        <!-- Similar Manga Rail -->
        <section v-if="similarManga.length" aria-labelledby="similar-heading" class="flex flex-col gap-gutter-sm">
          <h2 id="similar-heading" class="font-title text-title-md text-on-surface">Similar Manga</h2>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-gutter-md items-stretch">
            <NuxtLink
              v-for="(sim, idx) in similarManga"
              :key="sim.id"
              :to="`/manga/${sim.id}`"
              replace
              :style="{ '--stagger-index': idx }"
              class="group koma-card-hover stagger-item h-full rounded-lg bg-surface-container-lowest border border-outline-variant overflow-hidden flex flex-col"
            >
              <KomaCoverImage
                :src="sim.coverUrlLarge || sim.coverUrl"
                :alt="`${sim.title} cover`"
                container-class="w-full aspect-[2/3] border-b border-outline-variant"
              />
              <div class="p-gutter-sm flex flex-col justify-between gap-gutter-xs flex-1">
                <h3 class="font-title text-title-sm text-on-surface line-clamp-2 transition-colors duration-state-change">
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
import type { ChapterVolumeGroup, NormalizedChapter, NormalizedManga } from '~/types/mangadex'
import { LIBRARY_STATUS_LABELS } from '~/composables/useKomaLibrary'
import {
  formatContentRating,
  formatLanguageCode,
  formatRating,
  formatStatus,
} from '~/utils/format'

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
const {
  fetchMangaById,
  fetchMangaFeed,
  fetchSimilarManga,
  buildChapterTimeline,
  groupTimelineByVolume,
} = useMangaDex()
const { setActiveReaderMangaId } = useAppNavigation()

interface SeriesPageSnapshot {
  manga: NormalizedManga | null
  chapters: NormalizedChapter[]
  similarManga: NormalizedManga[]
  selectedLang: string
  reverseChapters: boolean
  visibleLimit: number
  visibleVolumeLimit: number
  synopsisExpanded: boolean
  localPreferredGroupId: string | null
  expandedVolumeKeys: string[]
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
const visibleLimit = ref(30)
const visibleVolumeLimit = ref(20)
const selectedLang = ref(settings.value.chapterLanguage || 'en')
const localPreferredGroupId = ref<string | null>(null)
const expandedVolumeKeys = ref<Set<string>>(new Set())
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
    visibleVolumeLimit: visibleVolumeLimit.value,
    synopsisExpanded: synopsisExpanded.value,
    localPreferredGroupId: localPreferredGroupId.value,
    expandedVolumeKeys: Array.from(expandedVolumeKeys.value),
    expandedGroupKeys: Array.from(expandedGroupKeys.value),
  }
}

function restoreSnapshot(id: string): boolean {
  const snap = snapshots.value[id]
  if (!snap || !snap.manga) return false
  // Language is driven by Settings only; drop snapshots taken under a different preference
  if (snap.selectedLang !== (settings.value.chapterLanguage || 'en')) return false
  manga.value = snap.manga
  chapters.value = snap.chapters
  similarManga.value = snap.similarManga
  selectedLang.value = snap.selectedLang
  reverseChapters.value = snap.reverseChapters
  visibleLimit.value = snap.visibleLimit
  visibleVolumeLimit.value = snap.visibleVolumeLimit ?? 20
  synopsisExpanded.value = snap.synopsisExpanded
  localPreferredGroupId.value = snap.localPreferredGroupId
  expandedVolumeKeys.value = new Set(snap.expandedVolumeKeys ?? [])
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
  const map = new Map<string, { id: string; name: string; count: number }>()
  for (const ch of chapters.value) {
    if (!ch.scanlationGroupId) continue
    const existing = map.get(ch.scanlationGroupId)
    if (existing) {
      existing.count += 1
    } else {
      map.set(ch.scanlationGroupId, {
        id: ch.scanlationGroupId,
        name: ch.scanlationGroupName,
        count: 1,
      })
    }
  }
  return Array.from(map.values()).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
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

const groupedVolumes = computed(() =>
  groupTimelineByVolume(timeline.value, reverseChapters.value, chapterLanguageName.value),
)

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

useHead(() => ({
  title: manga.value ? `${manga.value.title} — Koma` : 'Series Details — Koma',
}))

function expandDefaultVolume() {
  const firstVolume = groupedVolumes.value.entries.find(
    (entry): entry is ChapterVolumeGroup => entry.kind === 'volume',
  )
  expandedVolumeKeys.value = firstVolume ? new Set([firstVolume.key]) : new Set()
}

function handleStatusCycle() {
  if (!manga.value) return
  cycleStatus(manga.value)
}

function handleSelectPreferredGroup(groupId: string | null, groupName: string | null) {
  localPreferredGroupId.value = groupId
  if (manga.value && libraryEntry.value) {
    setPreferredGroup(manga.value.id, groupId, groupName)
  }
  saveSnapshot(mangaId.value)
}

function toggleChapterSort() {
  reverseChapters.value = !reverseChapters.value
  expandDefaultVolume()
  saveSnapshot(mangaId.value)
}

function handleToggleVolume(volumeKey: string, open: boolean) {
  if (expandedVolumeKeys.value.has(volumeKey) === open) return
  const next = new Set(expandedVolumeKeys.value)
  if (open) next.add(volumeKey)
  else next.delete(volumeKey)
  expandedVolumeKeys.value = next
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

function isChapterDownloading(chapterId: string): boolean {
  return Boolean(getJobForChapter(chapterId))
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
    expandDefaultVolume()
    saveSnapshot(mangaId.value)
  } catch {
    chapters.value = []
    expandedVolumeKeys.value = new Set()
  } finally {
    loadingChapters.value = false
  }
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
  visibleLimit.value = 30
  visibleVolumeLimit.value = 20
  selectedLang.value = settings.value.chapterLanguage || 'en'
  localPreferredGroupId.value = null
  expandedVolumeKeys.value = new Set()
  expandedGroupKeys.value = new Set()

  try {
    const m = await fetchMangaById(mangaId.value)
    manga.value = m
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

watch([synopsisExpanded, reverseChapters, visibleLimit, visibleVolumeLimit], () => {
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

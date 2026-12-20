<template>
  <div
    class="min-h-screen overflow-x-clip transition-colors duration-surface-enter ease-surface-enter select-none"
    :class="canvasRootClass"
    :style="canvasBgStyle"
  >
    <div
      class="min-h-screen mx-auto flex flex-col justify-between transition-all duration-surface-enter"
      :class="isDoubleSpreadActive ? 'max-w-5xl' : 'max-w-md sm:max-w-xl md:max-w-3xl'"
    >
      <!-- Minimalist Top HUD -->
      <header
        data-reader-hud="top"
        :data-hud-visible="hudVisible"
        class="px-page-margin py-gutter-md flex items-center justify-between gap-gutter-sm border-b sticky top-0 z-30 transition-all duration-surface-enter ease-surface-enter"
        :class="[hudSurfaceClass, hudVisible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-full pointer-events-none']"
      >
        <div class="flex items-center gap-gutter-sm min-w-0">
          <NuxtLink
            :to="mangaId ? `/manga/${mangaId}` : '/'"
            aria-label="Back to series"
            class="inline-flex items-center justify-center w-9 h-9 rounded-full active:scale-95 transition-all duration-state-change shrink-0"
            :class="hudBtnClass"
          >
            <KomaIcon name="arrow_back" size-class="text-title-md" />
          </NuxtLink>
          <NuxtLink to="/" aria-label="Koma home" class="shrink-0">
            <KomaLogo size="sm" />
          </NuxtLink>
          <div class="flex flex-col min-w-0">
            <h1 class="font-title text-title-sm line-clamp-1" :class="hudTextClass">
              {{ headerTitle }}
            </h1>
            <span class="font-body text-body-sm line-clamp-1" :class="hudMutedClass">
              {{ headerSubtitle }}
            </span>
          </div>
        </div>

        <div class="flex items-center gap-gutter-xs shrink-0">
          <button
            type="button"
            class="rounded-full border px-gutter-sm py-gutter-xs font-label text-label-sm transition-colors duration-state-change"
            :class="hudPillClass"
            @click="toggleVerticalMode"
          >
            {{ isVertical ? 'Paged' : 'Vertical' }}
          </button>

          <button
            v-if="!isVertical"
            type="button"
            class="rounded-full border px-gutter-sm py-gutter-xs font-label text-label-sm transition-colors duration-state-change"
            :class="hudPillClass"
            @click="toggleDirection"
          >
            {{ isRtl ? 'RTL' : 'LTR' }}
          </button>

          <button
            type="button"
            :aria-expanded="ergonomicsOpen"
            aria-controls="ergonomics-sheet"
            aria-label="Reader ergonomics settings"
            class="inline-flex items-center justify-center w-9 h-9 rounded-full active:scale-95 transition-all duration-state-change"
            :class="ergonomicsOpen ? hudActiveBtnClass : hudBtnClass"
            @click="ergonomicsOpen = !ergonomicsOpen"
          >
            <KomaIcon name="tune" size-class="text-title-sm" />
          </button>
        </div>
      </header>

      <!-- Main Reading Canvas -->
      <main class="flex-1 flex flex-col justify-center relative">
        <!-- Night Tint / Dimming Overlay -->
        <div
          v-if="dimOverlayOpacity > 0"
          aria-hidden="true"
          class="fixed inset-0 pointer-events-none z-20 transition-opacity duration-state-change"
          :style="{
            backgroundColor: '#1a1208',
            opacity: dimOverlayOpacity,
          }"
        />

        <!-- Loading Chapter State -->
        <div v-if="loading" class="px-page-margin py-section flex flex-col items-center justify-center gap-gutter-md">
          <div class="w-full aspect-[3/4] max-w-md rounded-sm border flex flex-col items-center justify-center gap-gutter-md animate-pulse" :class="skeletonBoxClass">
            <KomaIcon name="auto_stories" size-class="text-headline-lg opacity-60" />
            <span class="font-mono text-mono-sm tabular-nums opacity-75">Loading chapter pages…</span>
          </div>
        </div>

        <!-- External Chapter Notice -->
        <div v-else-if="chapter?.externalUrl" class="px-page-margin py-section">
          <KomaEmptyState
            icon="open_in_new"
            title="Hosted on official publisher"
            :description="`This chapter is licensed and hosted externally by ${chapter.scanlationGroupName}.`"
          >
            <template #action>
              <a
                :href="chapter.externalUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center gap-gutter-xs rounded-full bg-primary text-on-primary px-gutter-lg py-gutter-xs font-label text-label-sm"
              >
                <span>Open Publisher Chapter</span>
                <KomaIcon name="open_in_new" size-class="text-body-sm" />
              </a>
            </template>
          </KomaEmptyState>
        </div>

        <!-- Error State -->
        <div v-else-if="errorMsg || !pageUrls.length" class="px-page-margin py-section">
          <KomaEmptyState
            icon="broken_image"
            title="Could not load pages"
            :description="errorMsg || 'This chapter returned zero pages from MangaDex@Home.'"
          >
            <template #action>
              <button
                type="button"
                class="rounded-full bg-primary text-on-primary px-gutter-lg py-gutter-xs font-label text-label-sm"
                @click="loadChapter"
              >
                Retry chapter
              </button>
            </template>
          </KomaEmptyState>
        </div>

        <!-- CONTINUOUS VERTICAL SCROLL MODE -->
        <div
          v-else-if="isVertical"
          class="flex-1 flex flex-col px-gutter-xs py-gutter-sm"
          :class="settings.verticalPageGap === 'seamless' ? 'gap-0' : 'gap-gutter-xs'"
          @click="toggleHud"
        >
          <div
            v-for="(url, idx) in pageUrls"
            :key="`${chapterId}-v-${idx}-${retryNonce[idx] || 0}`"
            :ref="(el) => setVerticalPageRef(el as HTMLElement | null, idx)"
            :data-page-index="idx"
            class="w-full overflow-hidden flex items-center justify-center relative"
            :class="[
              settings.verticalPageGap === 'seamless' ? '' : 'rounded-sm border',
              skeletonBoxClass,
              !loadedPages.has(idx) && !failedPages.has(idx) ? 'min-h-[340px]' : '',
            ]"
          >
            <img
              v-if="!failedPages.has(idx)"
              :src="url"
              :alt="`${headerTitle} Page ${idx + 1}`"
              loading="lazy"
              decoding="async"
              referrerpolicy="no-referrer"
              class="transition-all duration-surface-enter"
              :class="[
                pageFitImgClass,
                settings.autoCropMargins ? 'scale-[1.03]' : '',
                loadedPages.has(idx) ? 'opacity-100' : 'opacity-0',
              ]"
              @load="onPageLoaded(idx)"
              @error="onPageError(idx)"
            >

            <!-- Lazy Skeleton Overlay -->
            <div
              v-if="!loadedPages.has(idx) && !failedPages.has(idx)"
              class="absolute inset-0 flex flex-col items-center justify-center gap-gutter-sm animate-pulse p-gutter-xl"
            >
              <KomaIcon name="image" size-class="text-headline-lg opacity-50" />
              <div class="w-2/3 h-2.5 rounded-full bg-current opacity-15" />
              <span class="font-mono text-mono-sm tabular-nums opacity-70">
                Loading page {{ idx + 1 }} / {{ pageUrls.length }}…
              </span>
            </div>

            <!-- Failed Page Retry -->
            <div
              v-if="failedPages.has(idx)"
              class="py-section px-gutter-md flex flex-col items-center gap-gutter-sm"
              @click.stop
            >
              <KomaIcon name="broken_image" size-class="text-headline-md opacity-70" />
              <span class="font-mono text-mono-sm">Page {{ idx + 1 }} failed to load</span>
              <button
                type="button"
                class="rounded-full px-gutter-md py-gutter-xs font-label text-label-sm"
                :class="hudActiveBtnClass"
                @click="retryPage(idx)"
              >
                Retry page
              </button>
            </div>
          </div>

          <!-- End-of-Chapter Banner in Vertical Mode -->
          <div class="py-gutter-xl px-gutter-md flex flex-col items-center gap-gutter-md text-center" @click.stop>
            <span class="font-mono text-mono-sm opacity-70">
              End of {{ chapter?.chapter ? `Ch. ${chapter.chapter}` : 'Chapter' }}
            </span>
            <div class="flex items-center gap-gutter-sm">
              <NuxtLink
                v-if="prevChapter"
                :to="`/read/${prevChapter.id}`"
                class="rounded-full border px-gutter-md py-gutter-xs font-label text-label-sm"
                :class="hudPillClass"
              >
                Prev Ch. {{ prevChapter.chapter || '' }}
              </NuxtLink>
              <NuxtLink
                v-if="nextChapter"
                :to="`/read/${nextChapter.id}`"
                class="rounded-full px-gutter-lg py-gutter-xs font-label text-label-sm"
                :class="hudActiveBtnClass"
                @click="onNextChapterNavigate"
              >
                Next Ch. {{ nextChapter.chapter || '' }}
              </NuxtLink>
              <NuxtLink
                v-else-if="mangaId"
                :to="`/manga/${mangaId}`"
                class="rounded-full px-gutter-lg py-gutter-xs font-label text-label-sm"
                :class="hudActiveBtnClass"
              >
                Back to Series
              </NuxtLink>
            </div>
          </div>
        </div>

        <!-- PAGED MODE (RTL / LTR + Optional Double-Page Spread) -->
        <div
          v-else
          class="flex-1 flex flex-col justify-center gap-gutter-md px-gutter-xs py-gutter-md relative"
          @click="toggleHud"
          @touchstart.passive="onTouchStart"
          @touchend.passive="onTouchEnd"
        >
          <div
            class="w-full relative rounded-sm overflow-hidden border flex items-center justify-center min-h-[60vh]"
            :class="[skeletonBoxClass, isRtl && displayedPagedIndices.length > 1 ? 'flex-row-reverse' : 'flex-row']"
            @click.stop="onPagedCanvasTap"
          >
            <template v-for="idx in displayedPagedIndices" :key="`${chapterId}-p-${idx}-${retryNonce[idx] || 0}`">
              <div class="relative flex items-center justify-center flex-1 overflow-hidden">
                <img
                  v-if="!failedPages.has(idx)"
                  :src="pageUrls[idx]"
                  :alt="`${headerTitle} Page ${idx + 1}`"
                  decoding="async"
                  referrerpolicy="no-referrer"
                  class="transition-all duration-surface-enter ease-surface-enter"
                  :class="[
                    pageFitImgClass,
                    settings.autoCropMargins ? 'scale-[1.03]' : '',
                    loadedPages.has(idx) ? 'opacity-100' : 'opacity-0',
                  ]"
                  @load="onPageLoaded(idx)"
                  @error="onPageError(idx)"
                >

                <div
                  v-if="!loadedPages.has(idx) && !failedPages.has(idx)"
                  class="absolute inset-0 flex flex-col items-center justify-center gap-gutter-sm animate-pulse p-gutter-xl"
                >
                  <KomaIcon name="image" size-class="text-headline-lg opacity-50" />
                  <span class="font-mono text-mono-sm tabular-nums opacity-70">
                    Loading page {{ idx + 1 }} / {{ pageUrls.length }}…
                  </span>
                </div>

                <div
                  v-if="failedPages.has(idx)"
                  class="py-section px-gutter-md flex flex-col items-center gap-gutter-sm"
                  @click.stop
                >
                  <KomaIcon name="broken_image" size-class="text-headline-md opacity-70" />
                  <span class="font-mono text-mono-sm">Page {{ idx + 1 }} failed to load</span>
                  <button
                    type="button"
                    class="rounded-full px-gutter-md py-gutter-xs font-label text-label-sm"
                    :class="hudActiveBtnClass"
                    @click="retryPage(idx)"
                  >
                    Retry page
                  </button>
                </div>
              </div>
            </template>
          </div>
        </div>

        <!-- Ergonomics Controls Sheet -->
        <Transition name="sheet">
          <section
            v-if="ergonomicsOpen"
            id="ergonomics-sheet"
            aria-labelledby="ergonomics-heading"
            class="mx-gutter-sm mb-gutter-md rounded-lg border p-gutter-md flex flex-col gap-gutter-md z-30"
            :class="hudSurfaceClass"
          >
            <div class="flex items-center justify-between border-b pb-gutter-sm" :class="hudBorderClass">
              <h2 id="ergonomics-heading" class="font-title text-title-sm" :class="hudTextClass">
                {{ isVertical ? 'Vertical Ergonomics' : 'Reader Ergonomics' }}
              </h2>
              <span class="font-mono text-mono-sm" :class="hudAccentClass">
                {{ isOfflineMode ? 'Offline mode' : isVertical ? 'Continuous' : isRtl ? 'Right to Left' : 'Left to Right' }}
              </span>
            </div>

            <!-- Background Color -->
            <div class="flex items-center justify-between gap-gutter-sm">
              <span class="font-label text-label-sm" :class="hudMutedClass">Background</span>
              <div class="flex items-center gap-gutter-xs">
                <button
                  v-for="bg in bgOptions"
                  :key="bg.value"
                  type="button"
                  class="rounded-full px-gutter-md py-gutter-xs font-label text-label-sm transition-colors duration-state-change"
                  :class="settings.readerBackground === bg.value ? hudActiveBtnClass : hudPillClass"
                  @click="updateSetting('readerBackground', bg.value)"
                >
                  {{ bg.label }}
                </button>
              </div>
            </div>

            <!-- Vertical Page Gap (Vertical Mode) -->
            <div v-if="isVertical" class="flex items-center justify-between gap-gutter-sm">
              <span class="font-label text-label-sm" :class="hudMutedClass">Page gap</span>
              <div class="flex items-center gap-gutter-xs">
                <button
                  type="button"
                  class="rounded-full px-gutter-md py-gutter-xs font-label text-label-sm transition-colors duration-state-change"
                  :class="settings.verticalPageGap === 'tight' ? hudActiveBtnClass : hudPillClass"
                  @click="updateSetting('verticalPageGap', 'tight')"
                >
                  Tight
                </button>
                <button
                  type="button"
                  class="rounded-full px-gutter-md py-gutter-xs font-label text-label-sm transition-colors duration-state-change"
                  :class="settings.verticalPageGap === 'seamless' ? hudActiveBtnClass : hudPillClass"
                  @click="updateSetting('verticalPageGap', 'seamless')"
                >
                  Seamless
                </button>
              </div>
            </div>

            <!-- Spread & Margins -->
            <div class="flex flex-col divide-y" :class="hudDivideClass">
              <div class="py-gutter-xs flex items-center justify-between gap-gutter-sm">
                <div class="flex flex-col">
                  <span class="font-label text-label-lg" :class="hudTextClass">Auto-crop white margins</span>
                  <span class="font-body text-body-sm" :class="hudMutedClass">Trim scanner borders automatically</span>
                </div>
                <button
                  type="button"
                  class="rounded-full border px-gutter-sm py-0.5 font-mono text-mono-sm transition-colors duration-state-change"
                  :class="settings.autoCropMargins ? hudAccentPillClass : hudPillClass"
                  @click="updateSetting('autoCropMargins', !settings.autoCropMargins)"
                >
                  {{ settings.autoCropMargins ? 'ON' : 'OFF' }}
                </button>
              </div>

              <div v-if="!isVertical" class="py-gutter-xs flex items-center justify-between gap-gutter-sm">
                <div class="flex flex-col">
                  <span class="font-label text-label-lg" :class="hudTextClass">Double-page spread (Tablet)</span>
                  <span class="font-body text-body-sm" :class="hudMutedClass">Side-by-side pages on wide screens</span>
                </div>
                <button
                  type="button"
                  class="rounded-full border px-gutter-sm py-0.5 font-mono text-mono-sm uppercase transition-colors duration-state-change"
                  :class="settings.doublePageSpread !== 'off' ? hudAccentPillClass : hudPillClass"
                  @click="cycleDoubleSpread"
                >
                  {{ settings.doublePageSpread }}
                </button>
              </div>

              <div class="py-gutter-xs flex items-center justify-between gap-gutter-sm">
                <div class="flex flex-col">
                  <span class="font-label text-label-lg" :class="hudTextClass">Data saver images</span>
                  <span class="font-body text-body-sm" :class="hudMutedClass">Lower bandwidth MangaDex@Home pages</span>
                </div>
                <button
                  type="button"
                  class="rounded-full border px-gutter-sm py-0.5 font-mono text-mono-sm transition-colors duration-state-change"
                  :class="settings.dataSaver ? hudAccentPillClass : hudPillClass"
                  @click="toggleDataSaver"
                >
                  {{ settings.dataSaver ? 'ON' : 'OFF' }}
                </button>
              </div>
            </div>

            <!-- Night Brightness Tint Slider -->
            <div class="flex flex-col gap-gutter-xs">
              <div class="flex items-center justify-between">
                <span class="font-label text-label-sm" :class="hudMutedClass">Night tint &amp; brightness</span>
                <span class="font-mono text-mono-sm tabular-nums" :class="hudTextClass">
                  {{ settings.nightBrightness }}%
                </span>
              </div>
              <input
                type="range"
                min="40"
                max="100"
                step="5"
                :value="settings.nightBrightness"
                aria-label="Night tint and brightness"
                class="w-full accent-[#F5BC72] cursor-pointer"
                @input="updateSetting('nightBrightness', Number(($event.target as HTMLInputElement).value))"
              >
            </div>

            <!-- Offline Cache Action -->
            <div class="pt-gutter-xs border-t flex items-center justify-between gap-gutter-sm" :class="hudBorderClass">
              <span class="font-body text-body-sm" :class="hudMutedClass">
                {{ isOfflineMode ? 'This chapter is stored offline' : 'Save this chapter for offline reading' }}
              </span>
              <button
                type="button"
                :disabled="isOfflineMode || Boolean(currentDownloadJob)"
                class="rounded-full px-gutter-md py-gutter-xs font-label text-label-sm disabled:opacity-60"
                :class="hudActiveBtnClass"
                @click="downloadCurrentChapter"
              >
                {{
                  isOfflineMode
                    ? 'Cached'
                    : currentDownloadJob
                      ? `${currentDownloadJob.downloadedPages}/${currentDownloadJob.totalPages || '?'}`
                      : 'Cache Offline'
                }}
              </button>
            </div>
          </section>
        </Transition>
      </main>

      <!-- Minimalist Bottom HUD -->
      <footer
        data-reader-hud="bottom"
        :data-hud-visible="hudVisible"
        class="px-page-margin py-gutter-md border-t flex items-center gap-gutter-md sticky bottom-0 z-30 pb-safe transition-all duration-surface-enter ease-surface-enter"
        :class="[hudSurfaceClass, hudVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-full pointer-events-none']"
      >
        <template v-if="!isVertical">
          <button
            type="button"
            aria-label="Previous page"
            :disabled="!canGoLeft"
            class="inline-flex items-center justify-center w-9 h-9 rounded-full active:scale-95 transition-all duration-state-change shrink-0 disabled:opacity-35"
            :class="hudBtnClass"
            @click="stepLeft"
          >
            <KomaIcon name="chevron_left" size-class="text-title-md" />
          </button>

          <div class="flex-1 flex flex-col gap-gutter-xs">
            <div
              class="w-full h-2 rounded-full overflow-hidden cursor-pointer relative"
              :class="progressTrackClass"
              @click="scrubToPosition"
            >
              <div
                class="h-full rounded-full transition-all duration-state-change"
                :class="progressFillClass"
                :style="{ width: `${progressPercent}%` }"
              />
            </div>
            <div class="flex items-center justify-between gap-2">
              <span class="font-mono text-mono-sm tabular-nums" :class="hudMutedClass">
                Page {{ currentPage }} / {{ pageUrls.length || 1 }}
              </span>
              <div class="flex items-center gap-gutter-sm">
                <button
                  type="button"
                  class="font-label text-label-sm hover:underline"
                  :class="hudMutedClass"
                  @click="retryPage(currentPage - 1)"
                >
                  Retry page
                </button>
                <NuxtLink
                  v-if="nextChapter && currentPage >= pageUrls.length"
                  :to="`/read/${nextChapter.id}`"
                  class="font-label text-label-sm hover:underline"
                  :class="hudAccentClass"
                  @click="onNextChapterNavigate"
                >
                  Next Ch. {{ nextChapter.chapter || '' }}
                </NuxtLink>
              </div>
            </div>
          </div>

          <button
            type="button"
            aria-label="Next page"
            :disabled="!canGoRight"
            class="inline-flex items-center justify-center w-9 h-9 rounded-full active:scale-95 transition-all duration-state-change shrink-0 disabled:opacity-35"
            :class="hudBtnClass"
            @click="stepRight"
          >
            <KomaIcon name="chevron_right" size-class="text-title-md" />
          </button>
        </template>

        <!-- Vertical Bottom HUD -->
        <template v-else>
          <div class="flex-1 flex flex-col gap-gutter-xs">
            <div class="w-full h-1.5 rounded-full overflow-hidden" :class="progressTrackClass">
              <div
                class="h-full rounded-full transition-all duration-state-change"
                :class="progressFillClass"
                :style="{ width: `${progressPercent}%` }"
              />
            </div>
            <div class="flex items-center justify-between">
              <span class="font-mono text-mono-sm tabular-nums" :class="hudMutedClass">
                Page {{ currentPage }} / {{ pageUrls.length || 1 }}
              </span>
              <span class="font-label text-label-sm" :class="hudMutedClass">
                Scroll to read
              </span>
            </div>
          </div>

          <NuxtLink
            v-if="nextChapter"
            :to="`/read/${nextChapter.id}`"
            class="rounded-full px-gutter-md py-gutter-xs font-label text-label-sm hover:opacity-90 transition-opacity duration-state-change shrink-0"
            :class="hudActiveBtnClass"
            @click="onNextChapterNavigate"
          >
            Next Ch. {{ nextChapter.chapter || '' }}
          </NuxtLink>
          <NuxtLink
            v-else-if="mangaId"
            :to="`/manga/${mangaId}`"
            class="rounded-full px-gutter-md py-gutter-xs font-label text-label-sm hover:opacity-90 transition-opacity duration-state-change shrink-0"
            :class="hudActiveBtnClass"
          >
            Series
          </NuxtLink>
        </template>
      </footer>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { NormalizedChapter, NormalizedManga } from '~/types/mangadex'

definePageMeta({
  layout: 'reader',
})

const route = useRoute()
const router = useRouter()
const chapterId = computed(() => String(route.params.chapterId))

const { settings, resolvedTheme, updateSetting } = useKomaSettings()
const { recordProgress, getProgress } = useKomaLibrary()
const {
  isChapterCached,
  getJobForChapter,
  getOfflineChapterPages,
  enqueueChapterDownload,
} = useOfflineDownloads()
const { fetchChapterById, fetchMangaById, fetchMangaFeed, fetchAtHomeServer } = useMangaDex()

const chapter = ref<NormalizedChapter | null>(null)
const manga = ref<NormalizedManga | null>(null)
const siblingChapters = ref<NormalizedChapter[]>([])
const pageUrls = ref<string[]>([])
const rawAtHome = ref<{ pages: string[]; dataSaverPages: string[] } | null>(null)
const isOfflineMode = ref(false)
const blobUrlsToRevoke = ref<string[]>([])

const loading = ref(true)
const errorMsg = ref('')
const currentPage = ref(1)
const hudVisible = ref(true)
const ergonomicsOpen = ref(false)
const loadedPages = ref<Set<number>>(new Set())
const failedPages = ref<Set<number>>(new Set())
const retryNonce = ref<Record<number, number>>({})
const viewportWidth = ref(import.meta.client ? window.innerWidth : 390)

const bgOptions = [
  { value: 'dark' as const, label: 'Dark' },
  { value: 'gray' as const, label: 'Gray' },
  { value: 'sepia' as const, label: 'Sepia' },
]

const mangaId = computed(() => chapter.value?.mangaId || manga.value?.id || null)
const isVertical = computed(() => settings.value.readerMode === 'vertical')
const isRtl = computed(() => settings.value.readerMode === 'paged-rtl')

const isDarkCanvas = computed(
  () => settings.value.darkReaderCanvas || resolvedTheme.value === 'dark',
)

const isDoubleSpreadActive = computed(() => {
  if (isVertical.value) return false
  if (settings.value.doublePageSpread === 'off') return false
  if (settings.value.doublePageSpread === 'on') return viewportWidth.value >= 640
  return viewportWidth.value >= 900
})

const displayedPagedIndices = computed(() => {
  if (!pageUrls.value.length) return []
  const firstIdx = Math.max(0, Math.min(pageUrls.value.length - 1, currentPage.value - 1))
  if (isDoubleSpreadActive.value && firstIdx + 1 < pageUrls.value.length) {
    return [firstIdx, firstIdx + 1]
  }
  return [firstIdx]
})

const progressPercent = computed(() => {
  if (!pageUrls.value.length) return 0
  return Math.min(100, Math.round((currentPage.value / pageUrls.value.length) * 100))
})

const dimOverlayOpacity = computed(() => {
  const b = settings.value.nightBrightness
  if (b >= 100) return 0
  return Number(((100 - b) / 140).toFixed(2))
})

const currentDownloadJob = computed(() => getJobForChapter(chapterId.value))

// Prev / Next chapter calculation (ascending order)
const currentSiblingIdx = computed(() =>
  siblingChapters.value.findIndex((c) => c.id === chapterId.value),
)
const prevChapter = computed(() =>
  currentSiblingIdx.value > 0 ? siblingChapters.value[currentSiblingIdx.value - 1] : null,
)
const nextChapter = computed(() =>
  currentSiblingIdx.value >= 0 && currentSiblingIdx.value < siblingChapters.value.length - 1
    ? siblingChapters.value[currentSiblingIdx.value + 1]
    : null,
)

const headerTitle = computed(() => {
  const mTitle = manga.value?.title || chapter.value?.mangaTitle || 'Reader'
  const chPart = chapter.value?.chapter ? `Ch. ${chapter.value.chapter}` : 'Oneshot'
  return `${mTitle} · ${chPart}`
})

const headerSubtitle = computed(() => {
  const parts: string[] = []
  if (isOfflineMode.value) parts.push('Cached offline')
  else if (isVertical.value) parts.push('Vertical scroll')
  else parts.push(settings.value.dataSaver ? 'Data saver' : 'Paged')
  parts.push(`Auto-crop ${settings.value.autoCropMargins ? 'ON' : 'OFF'}`)
  return parts.join(' · ')
})

useHead(() => ({
  title: `${headerTitle.value} — Koma`,
}))

// Theme-adaptive Reader Canvas classes
const canvasBgStyle = computed(() => {
  if (!isDarkCanvas.value) return {}
  if (settings.value.readerBackground === 'gray') return { backgroundColor: '#222428' }
  if (settings.value.readerBackground === 'sepia') return { backgroundColor: '#241E18' }
  return { backgroundColor: '#111316' }
})

const canvasRootClass = computed(() =>
  isDarkCanvas.value ? 'text-[#E2E2E6]' : 'bg-surface text-on-surface',
)
const hudSurfaceClass = computed(() =>
  isDarkCanvas.value
    ? 'bg-[#1A1C1F]/95 backdrop-blur-sm border-[#42474F]'
    : 'bg-surface-container-low/95 backdrop-blur-sm border-outline-variant',
)
const hudBorderClass = computed(() =>
  isDarkCanvas.value ? 'border-[#42474F]' : 'border-outline-variant',
)
const hudDivideClass = computed(() =>
  isDarkCanvas.value ? 'divide-[#42474F]' : 'divide-outline-variant',
)
const hudTextClass = computed(() => (isDarkCanvas.value ? 'text-[#E2E2E6]' : 'text-on-surface'))
const hudMutedClass = computed(() =>
  isDarkCanvas.value ? 'text-[#C2C7D0]' : 'text-on-surface-variant',
)
const hudAccentClass = computed(() => (isDarkCanvas.value ? 'text-[#A0CAFC]' : 'text-primary'))
const hudBtnClass = computed(() =>
  isDarkCanvas.value
    ? 'bg-[#1E2023] text-[#E2E2E6] hover:bg-[#282A2D]'
    : 'bg-surface-container text-on-surface hover:bg-surface-container-high',
)
const hudActiveBtnClass = computed(() =>
  isDarkCanvas.value ? 'bg-[#A0CAFC] text-[#003257]' : 'bg-primary text-on-primary',
)
const hudPillClass = computed(() =>
  isDarkCanvas.value
    ? 'bg-[#1E2023] border-[#42474F] text-[#E2E2E6] hover:bg-[#282A2D]'
    : 'bg-surface-container border-outline-variant text-on-surface hover:bg-surface-container-high',
)
const hudAccentPillClass = computed(() =>
  isDarkCanvas.value
    ? 'bg-[#A0CAFC]/15 text-[#A0CAFC] border-[#A0CAFC]/35'
    : 'bg-primary/15 text-primary border-primary/35',
)
const skeletonBoxClass = computed(() =>
  isDarkCanvas.value
    ? 'border-[#42474F] bg-[#1E2023]'
    : 'border-outline-variant bg-surface-container',
)
const progressTrackClass = computed(() =>
  isDarkCanvas.value ? 'bg-[#333538]' : 'bg-surface-container-highest',
)
const progressFillClass = computed(() => (isDarkCanvas.value ? 'bg-[#A0CAFC]' : 'bg-primary'))

const pageFitImgClass = computed(() => {
  if (settings.value.pageFit === 'height') return 'max-h-[82vh] w-auto object-contain mx-auto'
  if (settings.value.pageFit === 'original') return 'max-w-none w-auto mx-auto'
  return 'w-full h-auto object-contain'
})

const pendingAutoHide = useState<boolean>('koma:readerAutoHideNext', () => false)

let lastScrollY = 0
let scrollAccum = 0
let lastScrollDir: 'up' | 'down' | null = null
let wasAtBottom = false
let suppressScrollUntil = 0

const HIDE_SCROLL_THRESHOLD = 44
const SHOW_SCROLL_THRESHOLD = 36
const BOTTOM_THRESHOLD = 64

function setHudVisible(visible: boolean) {
  hudVisible.value = visible
  if (!visible) {
    ergonomicsOpen.value = false
  }
}

function toggleHud() {
  setHudVisible(!hudVisible.value)
  scrollAccum = 0
  lastScrollDir = null
  if (import.meta.client) {
    lastScrollY = Math.max(0, window.scrollY)
  }
}

function onNextChapterNavigate() {
  pendingAutoHide.value = true
  setHudVisible(false)
  scrollAccum = 0
  lastScrollDir = null
  wasAtBottom = false
  suppressScrollUntil = Date.now() + 500
}

function handleScroll() {
  if (!import.meta.client) return
  const y = Math.max(0, window.scrollY)

  if (Date.now() < suppressScrollUntil) {
    lastScrollY = y
    return
  }

  const docHeight = document.documentElement.scrollHeight
  const viewportHeight = window.innerHeight
  const maxScroll = Math.max(0, docHeight - viewportHeight)
  const atBottom = maxScroll > 40 && y >= maxScroll - BOTTOM_THRESHOLD

  // Auto-show when reaching the bottom of the page
  if (atBottom && !wasAtBottom && !loading.value) {
    wasAtBottom = true
    scrollAccum = 0
    lastScrollDir = null
    setHudVisible(true)
    lastScrollY = y
    return
  }
  if (!atBottom) {
    wasAtBottom = false
  }

  // Keep HUD visible while user is adjusting the ergonomics sheet
  if (ergonomicsOpen.value) {
    lastScrollY = y
    return
  }

  const dy = y - lastScrollY
  lastScrollY = y

  if (Math.abs(dy) < 1) return

  const dir: 'up' | 'down' = dy > 0 ? 'down' : 'up'
  if (dir !== lastScrollDir) {
    lastScrollDir = dir
    scrollAccum = 0
  }
  scrollAccum += Math.abs(dy)

  if (dir === 'down' && y > 48 && scrollAccum >= HIDE_SCROLL_THRESHOLD) {
    if (hudVisible.value) setHudVisible(false)
    scrollAccum = 0
  } else if (dir === 'up' && (scrollAccum >= SHOW_SCROLL_THRESHOLD || y <= 8)) {
    if (!hudVisible.value) setHudVisible(true)
    scrollAccum = 0
  }
}

// Navigation honoring RTL/LTR
const pageStep = computed(() => (isDoubleSpreadActive.value ? 2 : 1))

function goNextPage() {
  if (currentPage.value + pageStep.value <= pageUrls.value.length) {
    currentPage.value += pageStep.value
  } else if (currentPage.value < pageUrls.value.length) {
    currentPage.value = pageUrls.value.length
  } else if (nextChapter.value) {
    onNextChapterNavigate()
    router.push(`/read/${nextChapter.value.id}`)
  }
}

function goPrevPage() {
  if (currentPage.value - pageStep.value >= 1) {
    currentPage.value -= pageStep.value
  } else if (currentPage.value > 1) {
    currentPage.value = 1
  } else if (prevChapter.value) {
    router.push(`/read/${prevChapter.value.id}`)
  }
}

const canGoLeft = computed(() =>
  isRtl.value
    ? currentPage.value < pageUrls.value.length || Boolean(nextChapter.value)
    : currentPage.value > 1 || Boolean(prevChapter.value),
)
const canGoRight = computed(() =>
  isRtl.value
    ? currentPage.value > 1 || Boolean(prevChapter.value)
    : currentPage.value < pageUrls.value.length || Boolean(nextChapter.value),
)

function stepLeft() {
  if (isRtl.value) goNextPage()
  else goPrevPage()
}

function stepRight() {
  if (isRtl.value) goPrevPage()
  else goNextPage()
}

function onPagedCanvasTap(ev: MouseEvent) {
  const rect = (ev.currentTarget as HTMLElement).getBoundingClientRect()
  const relX = (ev.clientX - rect.left) / rect.width
  if (relX < 0.3) {
    stepLeft()
  } else if (relX > 0.7) {
    stepRight()
  } else {
    toggleHud()
  }
}

function scrubToPosition(ev: MouseEvent) {
  if (!pageUrls.value.length) return
  const rect = (ev.currentTarget as HTMLElement).getBoundingClientRect()
  const ratio = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width))
  currentPage.value = Math.max(1, Math.min(pageUrls.value.length, Math.round(ratio * (pageUrls.value.length - 1)) + 1))
}

// Swipe support
let touchStartX = 0
let touchStartY = 0
function onTouchStart(ev: TouchEvent) {
  touchStartX = ev.changedTouches[0]?.clientX || 0
  touchStartY = ev.changedTouches[0]?.clientY || 0
}
function onTouchEnd(ev: TouchEvent) {
  const dx = (ev.changedTouches[0]?.clientX || 0) - touchStartX
  const dy = (ev.changedTouches[0]?.clientY || 0) - touchStartY
  if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
    if (dx < 0) stepRight()
    else stepLeft()
  }
}

function toggleVerticalMode() {
  updateSetting('readerMode', isVertical.value ? 'paged-rtl' : 'vertical')
}

function toggleDirection() {
  updateSetting('readerMode', isRtl.value ? 'paged-ltr' : 'paged-rtl')
}

function cycleDoubleSpread() {
  const order = ['auto', 'on', 'off'] as const
  const next = order[(order.indexOf(settings.value.doublePageSpread) + 1) % order.length]
  updateSetting('doublePageSpread', next)
}

function toggleDataSaver() {
  const next = !settings.value.dataSaver
  updateSetting('dataSaver', next)
  if (!isOfflineMode.value && rawAtHome.value) {
    pageUrls.value = next && rawAtHome.value.dataSaverPages.length
      ? rawAtHome.value.dataSaverPages
      : rawAtHome.value.pages
    loadedPages.value = new Set()
    failedPages.value = new Set()
  }
}

function onPageLoaded(idx: number) {
  const next = new Set(loadedPages.value)
  next.add(idx)
  loadedPages.value = next
}

function onPageError(idx: number) {
  const next = new Set(failedPages.value)
  next.add(idx)
  failedPages.value = next
}

function retryPage(idx: number) {
  const nextFailed = new Set(failedPages.value)
  nextFailed.delete(idx)
  failedPages.value = nextFailed
  const nextLoaded = new Set(loadedPages.value)
  nextLoaded.delete(idx)
  loadedPages.value = nextLoaded
  retryNonce.value = {
    ...retryNonce.value,
    [idx]: (retryNonce.value[idx] || 0) + 1,
  }
}

async function downloadCurrentChapter() {
  if (!chapter.value || !mangaId.value) return
  await enqueueChapterDownload({
    chapterId: chapterId.value,
    mangaId: mangaId.value,
    mangaTitle: manga.value?.title || chapter.value.mangaTitle || 'Manga',
    mangaCoverUrl: manga.value?.coverUrl || null,
    mangaContentRating: manga.value?.contentRating || 'safe',
    chapterNumber: chapter.value.chapter,
    chapterTitle: chapter.value.title,
    totalPages: pageUrls.value.length,
  })
}

// Preload next 3 pages in paged mode
function preloadUpcomingPages() {
  if (!import.meta.client || !settings.value.preloadPages || isVertical.value) return
  for (let i = currentPage.value; i < Math.min(pageUrls.value.length, currentPage.value + 3); i++) {
    const img = new Image()
    img.referrerPolicy = 'no-referrer'
    img.src = pageUrls.value[i]
  }
}

// Track reading progress locally
function saveReadingProgress() {
  if (!chapter.value || !mangaId.value || !pageUrls.value.length) return
  recordProgress({
    mangaId: mangaId.value,
    mangaTitle: manga.value?.title || chapter.value.mangaTitle || 'Manga',
    coverUrl: manga.value?.coverUrl || null,
    contentRating: manga.value?.contentRating || 'safe',
    genres: (manga.value?.tags || [])
      .filter((t) => t.group === 'genre' || t.group === 'theme')
      .slice(0, 5)
      .map((t) => t.name),
    chapterId: chapter.value.id,
    chapterNumber: chapter.value.chapter,
    chapterTitle: chapter.value.title,
    page: currentPage.value,
    totalPages: pageUrls.value.length,
  })
}

watch(currentPage, () => {
  preloadUpcomingPages()
  saveReadingProgress()
})

// Vertical Scroll IntersectionObserver
let observer: IntersectionObserver | null = null
const verticalRefs = new Map<number, HTMLElement>()

function setVerticalPageRef(el: HTMLElement | null, idx: number) {
  if (!import.meta.client) return
  if (el) {
    verticalRefs.set(idx, el)
    observer?.observe(el)
  } else {
    const existing = verticalRefs.get(idx)
    if (existing) {
      observer?.unobserve(existing)
      verticalRefs.delete(idx)
    }
  }
}

function setupObserver() {
  if (!import.meta.client) return
  observer?.disconnect()
  observer = new IntersectionObserver(
    (entries) => {
      let bestIdx: number | null = null
      let bestRatio = 0
      for (const e of entries) {
        if (e.isIntersecting && e.intersectionRatio >= bestRatio) {
          bestRatio = e.intersectionRatio
          bestIdx = Number((e.target as HTMLElement).dataset.pageIndex)
        }
      }
      if (bestIdx !== null && !Number.isNaN(bestIdx)) {
        currentPage.value = bestIdx + 1
      }
    },
    { threshold: [0.25, 0.5, 0.75] },
  )
  verticalRefs.forEach((el) => observer?.observe(el))
}

function revokeBlobs() {
  for (const url of blobUrlsToRevoke.value) {
    URL.revokeObjectURL(url)
  }
  blobUrlsToRevoke.value = []
}

async function loadChapter() {
  revokeBlobs()
  loading.value = true
  errorMsg.value = ''
  pageUrls.value = []
  loadedPages.value = new Set()
  failedPages.value = new Set()
  isOfflineMode.value = false

  try {
    // 1. Check offline cache first
    const offlinePages = await getOfflineChapterPages(chapterId.value)
    if (offlinePages && offlinePages.length) {
      isOfflineMode.value = true
      blobUrlsToRevoke.value = offlinePages
      pageUrls.value = offlinePages
    }

    // 2. Fetch chapter metadata (best-effort if offline)
    try {
      chapter.value = await fetchChapterById(chapterId.value)
    } catch (err) {
      if (!isOfflineMode.value) throw err
    }

    // 3. If not offline, fetch At-Home server pages
    if (!isOfflineMode.value && !chapter.value?.externalUrl) {
      const atHome = await fetchAtHomeServer(chapterId.value)
      rawAtHome.value = { pages: atHome.pages, dataSaverPages: atHome.dataSaverPages }
      pageUrls.value =
        settings.value.dataSaver && atHome.dataSaverPages.length
          ? atHome.dataSaverPages
          : atHome.pages
    }

    // 4. Hydrate parent manga & sibling chapter list for prev/next chapter links
    if (chapter.value?.mangaId) {
      const mid = chapter.value.mangaId
      const existingProgress = getProgress(mid)
      if (existingProgress && existingProgress.chapterId === chapterId.value) {
        currentPage.value = Math.max(1, Math.min(pageUrls.value.length || 1, existingProgress.page))
      } else {
        currentPage.value = 1
      }

      Promise.allSettled([
        fetchMangaById(mid).then((m) => {
          manga.value = m
          saveReadingProgress()
        }),
        fetchMangaFeed(mid, {
          translatedLanguage: chapter.value.translatedLanguage || settings.value.chapterLanguage,
          limit: 100,
          orderDir: 'asc',
        }).then((feed) => {
          // Deduplicate by chapter number for clean prev/next traversal
          const seen = new Set<string>()
          siblingChapters.value = feed.chapters.filter((c) => {
            if (c.externalUrl || c.pages <= 0) return false
            const key = c.chapter || c.id
            if (seen.has(key) && c.id !== chapterId.value) return false
            seen.add(key)
            return true
          })
        }),
      ])
    } else {
      currentPage.value = 1
    }

    loading.value = false
    nextTick(() => {
      if (isVertical.value) setupObserver()
      preloadUpcomingPages()
      saveReadingProgress()
    })
  } catch (err: any) {
    errorMsg.value = err?.message || 'Unable to load chapter from MangaDex.'
    loading.value = false
  }
}

function handleKeydown(ev: KeyboardEvent) {
  if (isVertical.value) return
  if (ev.key === 'ArrowLeft') {
    ev.preventDefault()
    stepLeft()
  } else if (ev.key === 'ArrowRight') {
    ev.preventDefault()
    stepRight()
  }
}

function handleResize() {
  viewportWidth.value = window.innerWidth
}

watch(chapterId, (newId, oldId) => {
  if (oldId && newId !== oldId) {
    if (pendingAutoHide.value) {
      setHudVisible(false)
      pendingAutoHide.value = false
    }
    scrollAccum = 0
    lastScrollDir = null
    wasAtBottom = false
    suppressScrollUntil = Date.now() + 500
    lastScrollY = 0
  }
  loadChapter()
  if (import.meta.client) window.scrollTo({ top: 0 })
})

watch(isVertical, (val) => {
  if (val) nextTick(() => setupObserver())
  else observer?.disconnect()
})

onMounted(() => {
  if (pendingAutoHide.value) {
    setHudVisible(false)
    pendingAutoHide.value = false
    suppressScrollUntil = Date.now() + 500
  }
  lastScrollY = Math.max(0, window.scrollY)
  window.addEventListener('keydown', handleKeydown)
  window.addEventListener('resize', handleResize)
  window.addEventListener('scroll', handleScroll, { passive: true })
  loadChapter()
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown)
  window.removeEventListener('resize', handleResize)
  window.removeEventListener('scroll', handleScroll)
  observer?.disconnect()
  revokeBlobs()
})
</script>

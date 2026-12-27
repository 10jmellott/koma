<template>
  <div
    class="min-h-screen overflow-x-clip transition-colors duration-surface-enter ease-surface-enter select-none koma-no-callout"
    :class="canvasRootClass"
    :style="canvasBgStyle"
  >
    <div
      class="min-h-screen mx-auto flex flex-col justify-between transition-all duration-surface-enter"
      :class="readerWidthClass"
    >
      <!-- Keyboard-accessible reveal control when HUD is hidden -->
      <button
        v-if="!hudVisible"
        type="button"
        class="sr-only focus:not-sr-only focus:fixed focus:top-gutter-sm focus:left-1/2 focus:-translate-x-1/2 focus:z-50 rounded-full border px-gutter-md py-gutter-xs font-label text-label-sm shadow-md"
        :class="hudActiveBtnClass"
        @click="revealHudWithFocus"
      >
        Show reader controls
      </button>

      <!-- Minimalist Top HUD -->
      <header
        ref="topHudRef"
        data-reader-hud="top"
        :data-hud-visible="hudVisible"
        :inert="!hudVisible"
        class="reader-float reader-hud reader-hud-top p-gutter-sm flex items-center justify-between gap-gutter-sm z-30"
        :class="[readerWidthClass, hudGlassClass]"
      >
        <button
          ref="backBtnRef"
          type="button"
          aria-label="Back to chapter select"
          class="inline-flex items-center justify-center w-9 h-9 rounded-full active:scale-95 transition-all duration-state-change shrink-0"
          :class="hudBtnClass"
          @click="goUp()"
        >
          <KomaIcon name="arrow_back" size-class="text-title-md" />
        </button>

        <h1 class="flex-1 min-w-0 font-title text-title-sm line-clamp-2" :class="hudTextClass">
          {{ headerTitle }}
        </h1>

        <button
          ref="settingsBtnRef"
          type="button"
          :aria-expanded="readerSettingsOpen"
          aria-controls="reader-settings-sheet"
          aria-label="Reader settings"
          class="inline-flex items-center justify-center w-9 h-9 rounded-full active:scale-95 transition-all duration-state-change shrink-0"
          :class="readerSettingsOpen ? hudActiveBtnClass : hudBtnClass"
          @click="readerSettingsOpen = !readerSettingsOpen"
        >
          <KomaIcon name="tune" size-class="text-title-sm" />
        </button>
      </header>

      <!-- Main Reading Canvas -->
      <main class="flex-1 flex flex-col justify-center relative">
        <!-- Chapter Loader: stays up until the first page in view has image data, then fades off -->
        <Transition name="reader-loader">
          <div
            v-if="chapterLoaderVisible"
            class="fixed inset-0 z-10 flex flex-col items-center justify-center gap-gutter-md pointer-events-none"
          >
            <KomaSpinner size="lg" :class="hudAccentClass" />
            <span class="font-mono text-mono-sm tabular-nums opacity-75">Loading chapter pages…</span>
          </div>
        </Transition>

        <template v-if="loading" />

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
                @click="loadChapter()"
              >
                Retry chapter
              </button>
            </template>
          </KomaEmptyState>
        </div>

        <!-- CONTINUOUS VERTICAL SCROLL MODE -->
        <div
          v-else-if="isVertical"
          class="flex-1 flex flex-col px-0 koma-no-callout transition-[padding-bottom,opacity] duration-surface-enter ease-surface-enter"
          :class="[
            settings.verticalPageGap === 'seamless' ? 'gap-0 pt-0' : 'gap-gutter-xs pt-gutter-xs',
            chapterLoaderVisible ? 'opacity-0' : 'opacity-100',
          ]"
          :style="verticalContainerStyle"
          @click="toggleHud"
          @contextmenu.prevent
        >
          <div
            v-for="(_, idx) in pageUrls"
            :key="`${chapterId}-v-${idx}-${retryNonce[idx] || 0}`"
            :ref="(el) => setVerticalPageRef(el as HTMLElement | null, idx)"
            :data-page-index="idx"
            class="w-full overflow-hidden flex items-center justify-center relative"
            :class="!loadedPages.has(idx) && !failedPages.has(idx) ? 'min-h-[340px]' : ''"
          >
            <img
              v-if="!failedPages.has(idx) && resolvedPageUrls[idx]"
              :src="resolvedPageUrls[idx]"
              :alt="`${headerTitle} Page ${idx + 1}`"
              :loading="shouldLoadEagerly(idx) ? 'eager' : 'lazy'"
              decoding="async"
              draggable="false"
              referrerpolicy="no-referrer"
              class="block koma-protected-img transition-all duration-surface-enter"
              :class="[
                pageFitImgClass,
                loadedPages.has(idx) ? 'opacity-100' : 'opacity-0',
              ]"
              @load="onPageLoaded(idx)"
              @error="onPageError(idx)"
            >

            <!-- Per-page loader, once the chapter loader is gone -->
            <div
              v-if="!chapterLoaderVisible && !loadedPages.has(idx) && !failedPages.has(idx)"
              class="absolute inset-0 flex flex-col items-center justify-center gap-gutter-sm p-gutter-xl"
            >
              <KomaSpinner size="lg" :class="hudAccentClass" />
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
                class="rounded-full border px-gutter-md py-gutter-xs font-label text-label-sm"
                :class="hudActiveBtnClass"
                @click="retryPage(idx)"
              >
                Retry page
              </button>
            </div>
          </div>

          <!-- End-of-Chapter Banner in Vertical Mode -->
          <div class="py-gutter-xl px-page-margin flex flex-col items-center gap-gutter-md text-center" @click.stop>
            <span class="font-mono text-mono-sm opacity-70">
              End of {{ chapter?.chapter ? `Ch. ${chapter.chapter}` : 'Chapter' }}
            </span>
            <NuxtLink
              v-if="nextChapter"
              :to="`/read/${nextChapter.id}`"
              replace
              class="w-full max-w-xs mx-auto inline-flex items-center justify-center gap-gutter-xs rounded-full border px-gutter-xl py-gutter-md font-label text-title-sm shadow-sm active:scale-[0.98] transition-all duration-state-change"
              :class="hudActiveBtnClass"
              @click="onNextChapterNavigate"
            >
              <span>Next Ch. {{ nextChapter.chapter || '' }}</span>
              <KomaIcon name="chevron_right" size-class="text-title-md" />
            </NuxtLink>
            <NuxtLink
              v-else-if="mangaId"
              :to="`/manga/${mangaId}`"
              class="w-full max-w-xs mx-auto inline-flex items-center justify-center gap-gutter-xs rounded-full border px-gutter-xl py-gutter-md font-label text-title-sm shadow-sm active:scale-[0.98] transition-all duration-state-change"
              :class="hudActiveBtnClass"
            >
              <span>Back to Series</span>
            </NuxtLink>
          </div>
        </div>

        <!-- PAGED MODE (RTL / LTR + Optional Double-Page Spread) -->
        <div
          v-else
          class="flex-1 flex flex-col justify-center px-0 py-0 relative koma-no-callout"
          @click="toggleHud"
          @contextmenu.prevent
          @touchstart.passive="onTouchStart"
          @touchend.passive="onTouchEnd"
        >
          <div
            class="w-full relative overflow-hidden flex items-center justify-center min-h-[60vh]"
            :class="isRtl && displayedPagedIndices.length > 1 ? 'flex-row-reverse' : 'flex-row'"
            @click.stop="onPagedCanvasTap"
          >
            <template v-for="idx in displayedPagedIndices" :key="`${chapterId}-p-${idx}-${retryNonce[idx] || 0}`">
              <div class="relative flex items-center justify-center flex-1 overflow-hidden">
                <img
                  v-if="!failedPages.has(idx) && resolvedPageUrls[idx]"
                  :src="resolvedPageUrls[idx]"
                  :alt="`${headerTitle} Page ${idx + 1}`"
                  decoding="async"
                  draggable="false"
                  referrerpolicy="no-referrer"
                  class="block koma-protected-img transition-all duration-surface-enter ease-surface-enter"
                  :class="[
                    pageFitImgClass,
                    loadedPages.has(idx) ? 'opacity-100' : 'opacity-0',
                  ]"
                  @load="onPageLoaded(idx)"
                  @error="onPageError(idx)"
                >

                <div
                  v-if="!chapterLoaderVisible && !loadedPages.has(idx) && !failedPages.has(idx)"
                  class="absolute inset-0 flex flex-col items-center justify-center gap-gutter-sm p-gutter-xl"
                >
                  <KomaSpinner size="lg" :class="hudAccentClass" />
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
                    class="rounded-full border px-gutter-md py-gutter-xs font-label text-label-sm"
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

        <!-- Reader Settings Sheet -->
        <Transition name="sheet">
          <div
            v-if="readerSettingsOpen"
            class="reader-float z-40 pointer-events-none"
            :class="readerWidthClass"
            :style="{ top: `${topHudExtent + 8}px` }"
          >
            <section
              id="reader-settings-sheet"
              aria-labelledby="reader-settings-heading"
              class="pointer-events-auto rounded-lg border p-gutter-md flex flex-col gap-gutter-md shadow-lg max-h-[calc(100dvh-160px)] overflow-y-auto reader-no-scrollbar"
              :class="hudSurfaceClass"
              @click.stop
            >
            <div class="border-b pb-gutter-sm" :class="hudBorderClass">
              <h2 id="reader-settings-heading" class="font-title text-title-sm" :class="hudTextClass">
                Reader settings
              </h2>
            </div>

            <!-- Reading Mode -->
            <div class="flex items-center justify-between gap-gutter-sm">
              <span class="font-label text-label-sm" :class="hudMutedClass">Reading mode</span>
              <div class="flex items-center gap-gutter-xs">
                <button
                  v-for="mode in readerModeOptions"
                  :key="mode.value"
                  type="button"
                  class="rounded-full border px-gutter-md py-gutter-xs font-label text-label-sm transition-colors duration-state-change"
                  :class="settings.readerMode === mode.value ? hudActiveBtnClass : hudPillClass"
                  @click="updateSetting('readerMode', mode.value)"
                >
                  {{ mode.label }}
                </button>
              </div>
            </div>

            <!-- Background Color -->
            <div class="flex items-center justify-between gap-gutter-sm">
              <span class="font-label text-label-sm" :class="hudMutedClass">Background</span>
              <div class="flex items-center gap-gutter-xs">
                <button
                  v-for="bg in bgOptions"
                  :key="bg.value"
                  type="button"
                  class="rounded-full border px-gutter-md py-gutter-xs font-label text-label-sm transition-colors duration-state-change"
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
                  class="rounded-full border px-gutter-md py-gutter-xs font-label text-label-sm transition-colors duration-state-change"
                  :class="settings.verticalPageGap === 'tight' ? hudActiveBtnClass : hudPillClass"
                  @click="updateSetting('verticalPageGap', 'tight')"
                >
                  Tight
                </button>
                <button
                  type="button"
                  class="rounded-full border px-gutter-md py-gutter-xs font-label text-label-sm transition-colors duration-state-change"
                  :class="settings.verticalPageGap === 'seamless' ? hudActiveBtnClass : hudPillClass"
                  @click="updateSetting('verticalPageGap', 'seamless')"
                >
                  Seamless
                </button>
              </div>
            </div>

            <!-- Spread & Data Saver -->
            <div class="flex flex-col divide-y" :class="hudDivideClass">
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

            <!-- Offline Cache Action -->
            <div class="pt-gutter-xs border-t flex items-center justify-between gap-gutter-sm" :class="hudBorderClass">
              <span class="font-body text-body-sm" :class="hudMutedClass">
                {{ isOfflineMode ? 'This chapter is stored offline' : 'Save this chapter for offline reading' }}
              </span>
              <button
                type="button"
                :disabled="isOfflineMode || Boolean(currentDownloadJob)"
                class="rounded-full border px-gutter-md py-gutter-xs font-label text-label-sm disabled:opacity-60"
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
          </div>
        </Transition>
      </main>

      <!-- Minimalist Bottom HUD -->
      <footer
        ref="bottomHudRef"
        data-reader-hud="bottom"
        :data-hud-visible="hudVisible"
        :inert="!hudVisible"
        class="reader-float reader-hud reader-hud-bottom px-page-margin py-gutter-md flex items-center gap-gutter-md z-30"
        :class="[readerWidthClass, hudGlassClass]"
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
                class="h-full rounded-full transition-[width] duration-150 ease-out"
                :class="progressFillClass"
                :style="{ width: `${progressPercent}%` }"
              />
            </div>
            <div class="flex items-center justify-between gap-2">
              <span class="font-mono text-mono-sm tabular-nums" :class="hudMutedClass">
                Page {{ currentPage }} / {{ pageUrls.length || 1 }}
              </span>
              <div class="flex items-center gap-gutter-sm">
                <NuxtLink
                  v-if="prevChapter"
                  :to="`/read/${prevChapter.id}`"
                  replace
                  class="font-label text-label-sm whitespace-nowrap"
                  :class="hudMutedClass"
                >
                  Prev Ch. {{ prevChapter.chapter || '' }}
                </NuxtLink>
                <button
                  type="button"
                  class="font-label text-label-sm whitespace-nowrap"
                  :class="hudMutedClass"
                  @click="retryPage(currentPage - 1)"
                >
                  Retry
                </button>
                <NuxtLink
                  v-if="nextChapter && currentPage >= pageUrls.length"
                  :to="`/read/${nextChapter.id}`"
                  replace
                  class="font-label text-label-sm whitespace-nowrap"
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
          <div class="flex-1 flex flex-col gap-gutter-sm min-w-0">
            <div
              class="w-full h-2 rounded-full overflow-hidden cursor-pointer relative"
              :class="progressTrackClass"
              @click="scrubVerticalToPosition"
            >
              <div
                class="h-full rounded-full transition-none will-change-[width]"
                :class="progressFillClass"
                :style="{ width: `${progressPercent}%` }"
              />
            </div>
            <div class="flex items-center justify-between gap-gutter-sm">
              <NuxtLink
                v-if="prevChapter"
                :to="`/read/${prevChapter.id}`"
                replace
                class="rounded-full border px-gutter-md py-gutter-xs font-label text-label-sm active:scale-95 transition-all duration-state-change shrink-0 whitespace-nowrap"
                :class="hudPillClass"
              >
                Prev Ch. {{ prevChapter.chapter || '' }}
              </NuxtLink>
              <span
                class="font-mono text-mono-sm tabular-nums min-w-0 truncate"
                :class="[hudMutedClass, prevChapter ? 'text-center' : 'text-left']"
              >
                Page {{ currentPage }} / {{ pageUrls.length || 1 }}
              </span>
              <NuxtLink
                v-if="nextChapter"
                :to="`/read/${nextChapter.id}`"
                replace
                class="rounded-full border px-gutter-md py-gutter-xs font-label text-label-sm active:scale-95 transition-all duration-state-change shrink-0 whitespace-nowrap"
                :class="hudActiveBtnClass"
                @click="onNextChapterNavigate"
              >
                Next Ch. {{ nextChapter.chapter || '' }}
              </NuxtLink>
              <NuxtLink
                v-else-if="mangaId"
                :to="`/manga/${mangaId}`"
                class="rounded-full border px-gutter-md py-gutter-xs font-label text-label-sm active:scale-95 transition-all duration-state-change shrink-0 whitespace-nowrap"
                :class="hudActiveBtnClass"
              >
                Series
              </NuxtLink>
            </div>
          </div>
        </template>
      </footer>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeRouteLeave } from 'vue-router'
import type { PageImageQuality } from '~/composables/useDeviceCache'
import type { ChapterScrollState } from '~/composables/useKomaLibrary'
import type { NormalizedChapter, NormalizedManga } from '~/types/mangadex'

definePageMeta({
  layout: 'reader',
})

const route = useRoute()
const router = useRouter()
const chapterId = computed(() => String(route.params.chapterId))

const { goUp, setActiveReaderMangaId } = useAppNavigation()
const { settings, resolvedTheme, updateSetting } = useKomaSettings()
const { recordProgress, getProgress, saveChapterScroll, getChapterScroll } = useKomaLibrary()
const {
  isChapterCached,
  getJobForChapter,
  getOfflineChapterPages,
  enqueueChapterDownload,
} = useOfflineDownloads()
const {
  getPreloadedPageBlobUrl,
  hasPreloadedPage,
  getPreloadedChapterPageCount,
  putPreloadedPageBlob,
  deletePreloadedPage,
  evictPreloadedChapters,
} = useDeviceCache()
const { fetchChapterById, fetchMangaById, fetchMangaFeed, fetchAtHomeServer } = useMangaDex()

const chapter = ref<NormalizedChapter | null>(null)
const manga = ref<NormalizedManga | null>(null)
const siblingChapters = ref<NormalizedChapter[]>([])
const siblingChaptersMangaId = ref<string | null>(null)
const pageUrls = ref<string[]>([])
const resolvedPageUrls = ref<string[]>([])
const rawAtHome = ref<{ pages: string[]; dataSaverPages: string[] } | null>(null)
const isOfflineMode = ref(false)
const blobUrlsToRevoke = ref<string[]>([])

const loading = ref(true)
const errorMsg = ref('')
const currentPage = ref(1)
const pendingAutoHide = useState<boolean>('koma:readerAutoHideNext', () => false)
const hudVisible = ref(!pendingAutoHide.value)
const readerSettingsOpen = ref(false)
const topHudRef = ref<HTMLElement | null>(null)
const bottomHudRef = ref<HTMLElement | null>(null)
const backBtnRef = ref<HTMLButtonElement | null>(null)
const settingsBtnRef = ref<HTMLButtonElement | null>(null)
// Space each floating menu takes up from its screen edge, including the gap to that edge
const topHudExtent = ref(0)
const bottomHudExtent = ref(0)
const loadedPages = ref<Set<number>>(new Set())
const chapterRevealed = ref(false)
const failedPages = ref<Set<number>>(new Set())
const retryNonce = ref<Record<number, number>>({})
const viewportWidth = ref(import.meta.client ? window.innerWidth : 390)

const readerModeOptions = [
  { value: 'vertical' as const, label: 'Vertical' },
  { value: 'paged-rtl' as const, label: 'RTL' },
  { value: 'paged-ltr' as const, label: 'LTR' },
]

const bgOptions = [
  { value: 'dark' as const, label: 'Dark' },
  { value: 'gray' as const, label: 'Gray' },
  { value: 'sepia' as const, label: 'Sepia' },
]

const mangaId = computed(() => chapter.value?.mangaId || manga.value?.id || null)
watch(
  mangaId,
  (id) => {
    if (id) setActiveReaderMangaId(id)
  },
  { immediate: true },
)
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

const readerWidthClass = computed(() =>
  isDoubleSpreadActive.value ? 'max-w-5xl' : 'max-w-md sm:max-w-xl md:max-w-3xl',
)

const verticalContainerStyle = computed(() => {
  const baseBottom = settings.value.verticalPageGap === 'seamless' ? 0 : 4
  if (hudVisible.value && bottomHudExtent.value > 0) {
    return { paddingBottom: `${baseBottom + bottomHudExtent.value}px` }
  }
  return { paddingBottom: `calc(${baseBottom}px + env(safe-area-inset-bottom))` }
})

const displayedPagedIndices = computed(() => {
  if (!pageUrls.value.length) return []
  const firstIdx = Math.max(0, Math.min(pageUrls.value.length - 1, currentPage.value - 1))
  if (isDoubleSpreadActive.value && firstIdx + 1 < pageUrls.value.length) {
    return [firstIdx, firstIdx + 1]
  }
  return [firstIdx]
})

const verticalScrollPercent = ref(0)

const progressPercent = computed(() => {
  if (!pageUrls.value.length) return 0
  if (isVertical.value) return verticalScrollPercent.value
  return Math.min(100, Math.round((currentPage.value / pageUrls.value.length) * 100))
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
const hudGlassClass = computed(() => (isDarkCanvas.value ? 'reader-hud-dark' : 'reader-hud-light'))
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
    ? 'bg-white/10 border border-transparent text-[#E2E2E6]'
    : 'bg-on-surface/[0.07] border border-transparent text-on-surface',
)
const hudActiveBtnClass = computed(() =>
  isDarkCanvas.value
    ? 'bg-[#A0CAFC] border border-[#A0CAFC] text-[#003257]'
    : 'bg-primary border border-primary text-on-primary',
)
const hudPillClass = computed(() =>
  isDarkCanvas.value
    ? 'bg-[#1E2023] border border-[#42474F] text-[#E2E2E6]'
    : 'bg-surface-container border border-outline-variant text-on-surface',
)
const hudAccentPillClass = computed(() =>
  isDarkCanvas.value
    ? 'bg-[#A0CAFC]/15 text-[#A0CAFC] border border-[#A0CAFC]/35'
    : 'bg-primary/15 text-primary border border-primary/35',
)
const progressTrackClass = computed(() =>
  isDarkCanvas.value ? 'bg-white/20' : 'bg-on-surface/15',
)
const progressFillClass = computed(() => (isDarkCanvas.value ? 'bg-[#A0CAFC]' : 'bg-primary'))

const pageFitImgClass = computed(() => {
  if (settings.value.pageFit === 'height') return 'max-h-[82vh] w-auto object-contain mx-auto'
  if (settings.value.pageFit === 'original') return 'max-w-none w-auto mx-auto'
  return 'w-full h-auto object-contain'
})

let suppressScrollUntil = 0

// Scrolling down this far hides the menus; only a tap (or keyboard shortcut) brings them back
const HIDE_SCROLL_THRESHOLD = 44
let lastScrollY = 0
let downScrollAccum = 0

// Exact scroll depth recording & anchor-locked restoration state
const SCROLL_SAVE_THROTTLE_MS = 150
let activeLoadedChapterId: string | null = null
const pendingRestore = ref<ChapterScrollState | null>(null)
let pendingRestoreNeedsMoreHeight = false
let restoreRafId: number | null = null
let restoreSafetyTimer: ReturnType<typeof setTimeout> | null = null
let lastProgrammaticScrollY = 0
let scrollSaveTimer: ReturnType<typeof setTimeout> | null = null
let lastScrollSaveAt = 0

function shouldLoadEagerly(idx: number): boolean {
  if (idx <= 1) return true
  if (pendingRestore.value && idx <= pendingRestore.value.anchorPageIndex + 1) {
    return true
  }
  const curIdx = currentPage.value - 1
  if (idx >= curIdx - 1 && idx <= curIdx + 2) {
    return true
  }
  return false
}

function captureVerticalScrollSnapshot(): Omit<ChapterScrollState, 'updatedAt'> | null {
  if (!import.meta.client || !isVertical.value || loading.value) return null
  if (!activeLoadedChapterId || !pageUrls.value.length) return null

  const scrollY = Math.max(0, Math.round(window.scrollY))
  const docHeight = document.documentElement.scrollHeight
  const maxScroll = Math.max(0, docHeight - window.innerHeight)
  const scrollRatio = maxScroll > 0 ? Number(Math.max(0, Math.min(1, scrollY / maxScroll)).toFixed(6)) : 0

  let anchorPageIndex = 0
  let anchorPageOffsetRatio = 0
  let found = false

  for (let idx = 0; idx < pageUrls.value.length; idx++) {
    const el = verticalRefs.get(idx)
    if (!el) continue
    const rect = el.getBoundingClientRect()
    if (rect.top <= 0 && rect.bottom > 0) {
      anchorPageIndex = idx
      anchorPageOffsetRatio = Number(
        Math.max(0, Math.min(1, -rect.top / Math.max(1, rect.height))).toFixed(6),
      )
      found = true
      break
    }
    if (rect.bottom > 0) {
      anchorPageIndex = idx
      anchorPageOffsetRatio = 0
      found = true
      break
    }
  }

  if (!found && pageUrls.value.length > 0) {
    anchorPageIndex = pageUrls.value.length - 1
    anchorPageOffsetRatio = 1
  }

  return {
    chapterId: activeLoadedChapterId,
    page: Math.max(1, Math.min(pageUrls.value.length, anchorPageIndex + 1)),
    scrollY,
    scrollRatio,
    anchorPageIndex,
    anchorPageOffsetRatio,
    totalPages: pageUrls.value.length,
  }
}

function persistScrollStateNow() {
  if (pendingRestore.value) return
  const snap = captureVerticalScrollSnapshot()
  if (!snap) return
  lastScrollSaveAt = Date.now()
  saveChapterScroll(snap)
}

function scheduleScrollPersist() {
  if (!import.meta.client || !isVertical.value || loading.value || pendingRestore.value) return
  const now = Date.now()
  const elapsed = now - lastScrollSaveAt
  if (elapsed >= SCROLL_SAVE_THROTTLE_MS) {
    if (scrollSaveTimer) {
      clearTimeout(scrollSaveTimer)
      scrollSaveTimer = null
    }
    persistScrollStateNow()
  } else if (!scrollSaveTimer) {
    scrollSaveTimer = setTimeout(() => {
      scrollSaveTimer = null
      persistScrollStateNow()
    }, SCROLL_SAVE_THROTTLE_MS - elapsed)
  }
}

function flushScrollState() {
  if (scrollSaveTimer) {
    clearTimeout(scrollSaveTimer)
    scrollSaveTimer = null
  }
  if (!pendingRestore.value) {
    persistScrollStateNow()
    saveReadingProgress()
  }
}

function cancelPendingRestore() {
  pendingRestore.value = null
  pendingRestoreNeedsMoreHeight = false
  if (restoreRafId !== null && import.meta.client) {
    cancelAnimationFrame(restoreRafId)
    restoreRafId = null
  }
  if (restoreSafetyTimer) {
    clearTimeout(restoreSafetyTimer)
    restoreSafetyTimer = null
  }
}

let progressRafId: number | null = null

function getVerticalScrollMetrics() {
  const docHeight = document.documentElement.scrollHeight
  const viewportHeight = window.innerHeight
  const maxScroll = Math.max(0, docHeight - viewportHeight)
  const reservedBottom = isVertical.value && hudVisible.value ? bottomHudExtent.value : 0
  const baseMaxScroll = Math.max(0, maxScroll - reservedBottom)
  return { docHeight, viewportHeight, maxScroll, baseMaxScroll }
}

function updateVerticalProgress() {
  if (!import.meta.client || !isVertical.value || loading.value || !pageUrls.value.length) return
  const y = Math.max(0, window.scrollY)
  const { viewportHeight: vh, maxScroll, baseMaxScroll } = getVerticalScrollMetrics()

  if (maxScroll <= 0) {
    verticalScrollPercent.value = 100
  } else if (y >= maxScroll - 2) {
    verticalScrollPercent.value = 100
  } else {
    verticalScrollPercent.value = Number(Math.max(0, Math.min(100, (y / maxScroll) * 100)).toFixed(2))
  }

  if (pendingRestore.value) return

  if (baseMaxScroll > 0 && y >= baseMaxScroll - 24) {
    currentPage.value = pageUrls.value.length
    return
  }
  if (y <= 8) {
    currentPage.value = 1
    return
  }

  const anchorY = vh * 0.35
  let detectedIdx: number | null = null
  let closestIdx = 0
  let closestDist = Number.POSITIVE_INFINITY

  for (let idx = 0; idx < pageUrls.value.length; idx++) {
    const el = verticalRefs.get(idx)
    if (!el) continue
    const rect = el.getBoundingClientRect()
    if (rect.top <= anchorY && rect.bottom >= anchorY) {
      detectedIdx = idx
      break
    }
    const dist = rect.top > anchorY ? rect.top - anchorY : anchorY - rect.bottom
    if (dist < closestDist) {
      closestDist = dist
      closestIdx = idx
    }
  }

  const resolvedIdx = detectedIdx !== null ? detectedIdx : closestIdx
  currentPage.value = Math.max(1, Math.min(pageUrls.value.length, resolvedIdx + 1))
}

function scheduleProgressUpdate() {
  if (!import.meta.client || !isVertical.value) return
  if (progressRafId !== null) return
  progressRafId = requestAnimationFrame(() => {
    progressRafId = null
    updateVerticalProgress()
  })
}

function completePendingRestore() {
  const target = pendingRestore.value
  cancelPendingRestore()
  if (import.meta.client) {
    suppressScrollUntil = Date.now() + 250
  }
  if (target) {
    currentPage.value = Math.max(
      1,
      Math.min(pageUrls.value.length || 1, target.page || target.anchorPageIndex + 1),
    )
  }
  scheduleProgressUpdate()
}

function areRestorePagesSettled(target: ChapterScrollState): boolean {
  if (!pageUrls.value.length) return true
  const lastIdx = Math.min(
    pageUrls.value.length - 1,
    pendingRestoreNeedsMoreHeight ? target.anchorPageIndex + 1 : target.anchorPageIndex,
  )
  for (let i = 0; i <= lastIdx; i++) {
    if (!loadedPages.value.has(i) && !failedPages.value.has(i)) {
      return false
    }
  }
  return true
}

function computeRestoreTargetY(target: ChapterScrollState): { desiredY: number; maxScroll: number } {
  const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
  if (target.anchorPageIndex === 0 && target.anchorPageOffsetRatio <= 0 && target.scrollY > 0) {
    return { desiredY: Math.round(target.scrollY), maxScroll }
  }
  const clampedIdx = Math.max(0, Math.min(pageUrls.value.length - 1, target.anchorPageIndex))
  const el = verticalRefs.get(clampedIdx)
  if (el) {
    const rect = el.getBoundingClientRect()
    const elDocTop = rect.top + window.scrollY
    let desiredY = Math.round(elDocTop + target.anchorPageOffsetRatio * rect.height)
    if (
      clampedIdx === pageUrls.value.length - 1 &&
      target.anchorPageOffsetRatio >= 0.99 &&
      target.scrollY > desiredY
    ) {
      desiredY = Math.round(target.scrollY)
    }
    return { desiredY, maxScroll }
  }
  if (target.scrollY > 0) {
    return { desiredY: Math.round(target.scrollY), maxScroll }
  }
  return { desiredY: Math.round(target.scrollRatio * maxScroll), maxScroll }
}

function applyPendingRestore() {
  if (!import.meta.client || !pendingRestore.value || !isVertical.value) return
  const target = pendingRestore.value
  const { desiredY, maxScroll } = computeRestoreTargetY(target)
  pendingRestoreNeedsMoreHeight = desiredY > maxScroll + 2
  const clampedY = Math.max(0, Math.min(maxScroll, desiredY))

  suppressScrollUntil = Date.now() + 350
  lastProgrammaticScrollY = clampedY
  window.scrollTo({ top: clampedY, behavior: 'auto' })

  if (areRestorePagesSettled(target)) {
    if (restoreRafId !== null) cancelAnimationFrame(restoreRafId)
    restoreRafId = requestAnimationFrame(() => {
      restoreRafId = null
      if (!pendingRestore.value) return
      const { desiredY: finalDesired, maxScroll: finalMax } = computeRestoreTargetY(pendingRestore.value)
      const finalY = Math.max(0, Math.min(finalMax, finalDesired))
      suppressScrollUntil = Date.now() + 300
      lastProgrammaticScrollY = finalY
      window.scrollTo({ top: finalY, behavior: 'auto' })
      completePendingRestore()
    })
  }
}

function scheduleRestoreRealign() {
  if (!import.meta.client || !pendingRestore.value) return
  if (restoreRafId !== null) cancelAnimationFrame(restoreRafId)
  nextTick(() => {
    if (!pendingRestore.value) return
    restoreRafId = requestAnimationFrame(() => {
      restoreRafId = null
      applyPendingRestore()
    })
  })
}

function startPendingRestore(saved: ChapterScrollState) {
  cancelPendingRestore()
  pendingRestore.value = saved
  suppressScrollUntil = Date.now() + 1000
  restoreSafetyTimer = setTimeout(() => {
    if (pendingRestore.value) {
      applyPendingRestore()
      completePendingRestore()
    }
  }, 8000)
}

function handleUserScrollIntent() {
  if (pendingRestore.value) {
    cancelPendingRestore()
  }
}

function handleVisibilityChange() {
  if (import.meta.client && document.visibilityState === 'hidden') {
    flushScrollState()
  }
}

function handlePageHide() {
  flushScrollState()
}

function setHudVisible(visible: boolean) {
  const changed = hudVisible.value !== visible
  if (changed && import.meta.client && isVertical.value) {
    const y = Math.max(0, window.scrollY)
    const { baseMaxScroll } = getVerticalScrollMetrics()
    if (y >= baseMaxScroll - bottomHudExtent.value - 24) {
      suppressScrollUntil = Math.max(suppressScrollUntil, Date.now() + 300)
    }
  }
  hudVisible.value = visible
  downScrollAccum = 0
  if (!visible) {
    readerSettingsOpen.value = false
  }
}

function toggleHud() {
  setHudVisible(!hudVisible.value)
}

function onNextChapterNavigate() {
  pendingAutoHide.value = true
  setHudVisible(false)
  suppressScrollUntil = Date.now() + 600
}

function handleScroll() {
  if (!import.meta.client) return
  const y = Math.max(0, window.scrollY)
  const dy = y - lastScrollY
  lastScrollY = y

  if (pendingRestore.value) {
    scheduleProgressUpdate()
    if (Date.now() < suppressScrollUntil) return
    if (Math.abs(y - lastProgrammaticScrollY) <= 24) return
    cancelPendingRestore()
  }

  scheduleProgressUpdate()

  if (Date.now() < suppressScrollUntil) return

  // Record exact scroll depth continuously in vertical mode
  scheduleScrollPersist()

  // Keep the menus up while the settings sheet is open
  if (!hudVisible.value || readerSettingsOpen.value) return

  downScrollAccum = dy > 0 ? downScrollAccum + dy : 0
  if (y > 48 && downScrollAccum >= HIDE_SCROLL_THRESHOLD) setHudVisible(false)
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
    router.replace(`/read/${nextChapter.value.id}`)
  }
}

function goPrevPage() {
  if (currentPage.value - pageStep.value >= 1) {
    currentPage.value -= pageStep.value
  } else if (currentPage.value > 1) {
    currentPage.value = 1
  } else if (prevChapter.value) {
    router.replace(`/read/${prevChapter.value.id}`)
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

function scrubVerticalToPosition(ev: MouseEvent) {
  if (!import.meta.client || !isVertical.value || !pageUrls.value.length) return
  const rect = (ev.currentTarget as HTMLElement).getBoundingClientRect()
  const ratio = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width))
  const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
  cancelPendingRestore()
  suppressScrollUntil = Date.now() + 250
  const targetY = Math.round(ratio * maxScroll)
  window.scrollTo({ top: targetY, behavior: 'smooth' })
  verticalScrollPercent.value = Number((ratio * 100).toFixed(2))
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

function cycleDoubleSpread() {
  const order = ['auto', 'on', 'off'] as const
  const next = order[(order.indexOf(settings.value.doublePageSpread) + 1) % order.length]
  updateSetting('doublePageSpread', next)
}

async function toggleDataSaver() {
  const next = !settings.value.dataSaver
  updateSetting('dataSaver', next)
  if (isOfflineMode.value || !pageUrls.value.length) return

  const session = ++loadSessionId
  resetChapterLoadingState()
  cancelNextChapterPreload()
  revokeBlobs()

  const targetChapterId = chapterId.value
  const quality: PageImageQuality = next ? 'data-saver' : 'data'

  if (!rawAtHome.value) {
    const preloadedCount = await getPreloadedChapterPageCount(targetChapterId, quality)
    if (session !== loadSessionId) return
    if (preloadedCount && preloadedCount > 0) {
      pageUrls.value = Array.from(
        { length: preloadedCount },
        (_, i) => `preloaded://${targetChapterId}/${quality}/${i}`,
      )
      resolvedPageUrls.value = Array(preloadedCount).fill('')
      loadedPages.value = new Set()
      failedPages.value = new Set()
      pumpCurrentChapterLoader()
      return
    }
    const hydrated = await ensureAtHomeUrlsLoaded(session, targetChapterId)
    if (!hydrated || session !== loadSessionId) return
  }

  if (rawAtHome.value) {
    const nextPages = next && rawAtHome.value.dataSaverPages.length
      ? rawAtHome.value.dataSaverPages
      : rawAtHome.value.pages
    pageUrls.value = nextPages
    resolvedPageUrls.value = Array(nextPages.length).fill('')
    loadedPages.value = new Set()
    failedPages.value = new Set()
    pumpCurrentChapterLoader()
  }
}

// Pages the chapter opens on: the visible spread in paged mode, or the resume/current
// page in vertical mode (later ones are prefetched and may be below the fold).
const openingPageIndices = computed(() => {
  if (!isVertical.value) return displayedPagedIndices.value
  return [pendingRestore.value?.anchorPageIndex ?? currentPage.value - 1]
})

// Latches per chapter so later pages use their own loader instead of the chapter one
watch(
  () => openingPageIndices.value.some((idx) => loadedPages.value.has(idx) || failedPages.value.has(idx)),
  (ready) => {
    if (ready) chapterRevealed.value = true
  },
)

const chapterLoaderVisible = computed(() => {
  if (loading.value) return true
  if (errorMsg.value || chapter.value?.externalUrl || !pageUrls.value.length) return false
  return !chapterRevealed.value
})

function onPageLoaded(idx: number) {
  const next = new Set(loadedPages.value)
  next.add(idx)
  loadedPages.value = next
  if (
    pendingRestore.value &&
    (idx <= pendingRestore.value.anchorPageIndex || pendingRestoreNeedsMoreHeight)
  ) {
    scheduleRestoreRealign()
  }
  scheduleProgressUpdate()
}

function onPageError(idx: number) {
  const next = new Set(failedPages.value)
  next.add(idx)
  failedPages.value = next
  if (
    pendingRestore.value &&
    (idx <= pendingRestore.value.anchorPageIndex || pendingRestoreNeedsMoreHeight)
  ) {
    scheduleRestoreRealign()
  }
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
  if (!isOfflineMode.value) {
    const existingUrl = resolvedPageUrls.value[idx]
    if (existingUrl && existingUrl.startsWith('blob:')) {
      URL.revokeObjectURL(existingUrl)
      blobUrlsToRevoke.value = blobUrlsToRevoke.value.filter((u) => u !== existingUrl)
    }
    const nextResolved = resolvedPageUrls.value.slice()
    nextResolved[idx] = ''
    resolvedPageUrls.value = nextResolved
    resolvingIndices.delete(idx)
    void deletePreloadedPage(chapterId.value, currentQuality.value, idx).finally(() => {
      void ensurePageResolved(idx, { priority: 'high', bypassCache: true })
    })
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

// Priority page loading & bounded preload caching:
// - 'no-store' keeps large page images out of the unmanaged HTTP cache.
// - When preloadPages is ON, pages are cached in Cache Storage (24h max TTL)
//   and evicted as soon as the user views the "next-next" chapter (2 ahead).
// - Priority order: visible/restore pages -> next 4 pages -> rest of current chapter -> next chapter.
const PRIORITY_AHEAD_COUNT = 4
const CURRENT_CHAPTER_CONCURRENCY = 3
const NEXT_CHAPTER_CONCURRENCY = 2
const PRELOAD_HISTORY_KEY = 'koma_preload_visit_history_v1'

const currentQuality = computed<PageImageQuality>(() =>
  settings.value.dataSaver ? 'data-saver' : 'data',
)

let loadSessionId = 0
let activeCurrentWorkers = 0
let chapterAbortController: AbortController | null = null
let inflightAtHomeFetch: Promise<boolean> | null = null
const resolvingIndices = new Set<number>()
const visibleIntersectingIndices = new Set<number>()

let nextPreloadSessionId = 0
let nextPreloadAbortController: AbortController | null = null
let nextPreloadActiveKey: string | null = null
let nextPreloadCompletedKey: string | null = null

const isCurrentChapterPagesSettled = computed(() => {
  const total = pageUrls.value.length
  if (!total) return false
  if (isOfflineMode.value) return true
  for (let i = 0; i < total; i++) {
    if (!resolvedPageUrls.value[i] && !failedPages.value.has(i)) return false
  }
  return true
})

function resetChapterLoadingState() {
  chapterAbortController?.abort()
  chapterAbortController = typeof AbortController !== 'undefined' ? new AbortController() : null
  inflightAtHomeFetch = null
  resolvingIndices.clear()
  visibleIntersectingIndices.clear()
  activeCurrentWorkers = 0
}

function cancelNextChapterPreload() {
  nextPreloadSessionId += 1
  nextPreloadAbortController?.abort()
  nextPreloadAbortController = null
  nextPreloadActiveKey = null
}

function recordMangaChapterVisit(mid: string, cid: string): string[] {
  if (!import.meta.client || !mid || !cid) return [cid].filter(Boolean)
  try {
    const raw = localStorage.getItem(PRELOAD_HISTORY_KEY)
    const map: Record<string, string[]> = raw ? JSON.parse(raw) : {}
    const list = Array.isArray(map[mid]) ? map[mid].filter((id) => id !== cid) : []
    list.push(cid)
    const trimmed = list.slice(-2)
    map[mid] = trimmed
    localStorage.setItem(PRELOAD_HISTORY_KEY, JSON.stringify(map))
    return trimmed
  } catch {
    return [cid]
  }
}

function evictStalePreloadedForCurrentChapter() {
  if (!import.meta.client) return
  const mid = mangaId.value
  const cid = chapterId.value
  if (!mid || !cid) return

  const recentWindow = recordMangaChapterVisit(mid, cid)
  const hasMatchingSiblings =
    siblingChaptersMangaId.value === mid && currentSiblingIdx.value >= 0

  const keepChapterIds = hasMatchingSiblings
    ? [prevChapter.value?.id, cid, nextChapter.value?.id].filter((id): id is string => Boolean(id))
    : recentWindow

  void evictPreloadedChapters({
    mangaId: mid,
    keepChapterIds,
  })
}

async function fetchPageBlob(
  url: string,
  options?: { priority?: 'high' | 'low' | 'auto'; signal?: AbortSignal },
): Promise<{ blob: Blob; contentType: string }> {
  const init: RequestInit & { priority?: 'high' | 'low' | 'auto' } = {
    cache: 'no-store',
    referrerPolicy: 'no-referrer',
    signal: options?.signal,
  }
  if (options?.priority) {
    init.priority = options.priority
  }
  const resp = await fetch(url, init)
  if (!resp.ok) throw new Error(`Failed to fetch page (${resp.status})`)
  const blob = await resp.blob()
  if (blob.size === 0) throw new Error('Empty page image')
  return {
    blob,
    contentType: blob.type || resp.headers.get('Content-Type') || 'image/jpeg',
  }
}

async function ensureAtHomeUrlsLoaded(session: number, targetChapterId: string): Promise<boolean> {
  if (rawAtHome.value) return true
  if (inflightAtHomeFetch) return inflightAtHomeFetch

  inflightAtHomeFetch = (async () => {
    try {
      const atHome = await fetchAtHomeServer(targetChapterId)
      if (session !== loadSessionId) return false
      rawAtHome.value = { pages: atHome.pages, dataSaverPages: atHome.dataSaverPages }
      const rawPages =
        settings.value.dataSaver && atHome.dataSaverPages.length
          ? atHome.dataSaverPages
          : atHome.pages
      if (rawPages.length) {
        pageUrls.value = rawPages
        if (resolvedPageUrls.value.length !== rawPages.length) {
          const resized = Array(rawPages.length).fill('')
          for (let i = 0; i < Math.min(rawPages.length, resolvedPageUrls.value.length); i++) {
            resized[i] = resolvedPageUrls.value[i]
          }
          resolvedPageUrls.value = resized
        }
      }
      return true
    } catch {
      return false
    } finally {
      inflightAtHomeFetch = null
    }
  })()

  return inflightAtHomeFetch
}

function setResolvedPageBlob(idx: number, blobUrl: string) {
  blobUrlsToRevoke.value.push(blobUrl)
  const next = resolvedPageUrls.value.slice()
  next[idx] = blobUrl
  resolvedPageUrls.value = next
  if (failedPages.value.has(idx)) {
    const nextFailed = new Set(failedPages.value)
    nextFailed.delete(idx)
    failedPages.value = nextFailed
  }
}

function warmDecodedImage(url: string) {
  if (!import.meta.client || !url) return
  const img = new Image()
  img.referrerPolicy = 'no-referrer'
  img.src = url
}

async function ensurePageResolved(
  idx: number,
  options?: { priority?: 'high' | 'auto' | 'low'; bypassCache?: boolean },
): Promise<string | null> {
  if (!import.meta.client) return null
  if (idx < 0 || idx >= pageUrls.value.length) return null
  if (isOfflineMode.value) return resolvedPageUrls.value[idx] || pageUrls.value[idx] || null
  if (resolvedPageUrls.value[idx]) return resolvedPageUrls.value[idx]
  if (resolvingIndices.has(idx)) return null

  const session = loadSessionId
  const targetChapterId = chapterId.value
  const quality = currentQuality.value
  const totalPages = pageUrls.value.length
  const signal = chapterAbortController?.signal

  resolvingIndices.add(idx)
  try {
    // 1. Check bounded preload cache first unless explicitly retrying
    if (!options?.bypassCache) {
      const cachedBlobUrl = await getPreloadedPageBlobUrl(targetChapterId, quality, idx)
      if (cachedBlobUrl) {
        if (session !== loadSessionId) {
          URL.revokeObjectURL(cachedBlobUrl)
          return null
        }
        setResolvedPageBlob(idx, cachedBlobUrl)
        return cachedBlobUrl
      }
    }

    // 2. Ensure real At-Home URLs exist (e.g. if chapter opened from cache and cache was cleared)
    let rawUrl = pageUrls.value[idx]
    if (!rawUrl || rawUrl.startsWith('preloaded://')) {
      const hydrated = await ensureAtHomeUrlsLoaded(session, targetChapterId)
      if (!hydrated || session !== loadSessionId) return null
      rawUrl = pageUrls.value[idx]
    }
    if (!rawUrl || rawUrl.startsWith('preloaded://')) return null

    // 3. Fetch from network with one automatic retry before showing retry UI
    const fetched = await fetchPageBlob(rawUrl, { priority: options?.priority, signal }).catch((err) => {
      if (session !== loadSessionId || err?.name === 'AbortError') throw err
      return fetchPageBlob(rawUrl, { priority: options?.priority, signal })
    })

    if (session !== loadSessionId) return null

    if (settings.value.preloadPages) {
      void putPreloadedPageBlob({
        chapterId: targetChapterId,
        mangaId: mangaId.value,
        quality,
        pageIndex: idx,
        totalPages,
        blob: fetched.blob,
        contentType: fetched.contentType,
      })
    }

    const blobUrl = URL.createObjectURL(fetched.blob)
    setResolvedPageBlob(idx, blobUrl)
    return blobUrl
  } catch (err: any) {
    // Don't fall back to raw URL: an <img> request would go through the browser's HTTP cache
    if (session === loadSessionId && err?.name !== 'AbortError') {
      onPageError(idx)
    }
    return null
  } finally {
    if (session === loadSessionId) {
      resolvingIndices.delete(idx)
    }
  }
}

function pickNextPageTask(): { idx: number; priority: 'high' | 'auto' | 'low' } | null {
  const total = pageUrls.value.length
  if (!total || isOfflineMode.value) return null

  const isPending = (idx: number) =>
    idx >= 0 &&
    idx < total &&
    !resolvedPageUrls.value[idx] &&
    !resolvingIndices.has(idx) &&
    !failedPages.value.has(idx)

  // Tier 1: Currently visible / restore-critical pages
  if (isVertical.value) {
    if (pendingRestore.value) {
      const anchor = Math.max(0, Math.min(total - 1, pendingRestore.value.anchorPageIndex))
      if (isPending(anchor)) return { idx: anchor, priority: 'high' }
      for (let i = 0; i <= Math.min(total - 1, anchor + 1); i++) {
        if (isPending(i)) return { idx: i, priority: 'high' }
      }
    } else {
      const curIdx = Math.max(0, Math.min(total - 1, currentPage.value - 1))
      if (isPending(curIdx)) return { idx: curIdx, priority: 'high' }
      for (const idx of Array.from(visibleIntersectingIndices).sort((a, b) => a - b)) {
        if (isPending(idx)) return { idx, priority: 'high' }
      }
    }
  } else {
    for (const idx of displayedPagedIndices.value) {
      if (isPending(idx)) return { idx, priority: 'high' }
    }
  }

  // Tier 2: Next few pages immediately ahead of the current reading position
  const anchorIdx = isVertical.value
    ? Math.max(0, Math.min(total - 1, pendingRestore.value?.anchorPageIndex ?? currentPage.value - 1))
    : (displayedPagedIndices.value[displayedPagedIndices.value.length - 1] ?? Math.max(0, currentPage.value - 1))

  if (settings.value.preloadPages || isVertical.value) {
    const aheadCount = settings.value.preloadPages ? PRIORITY_AHEAD_COUNT : 2
    const aheadEnd = Math.min(total - 1, anchorIdx + aheadCount)
    for (let i = anchorIdx + 1; i <= aheadEnd; i++) {
      if (isPending(i)) return { idx: i, priority: 'auto' }
    }
    if (isVertical.value && isPending(anchorIdx - 1)) {
      return { idx: anchorIdx - 1, priority: 'auto' }
    }
  }

  // Tier 3: Preload all remaining pages of the current chapter when enabled
  if (settings.value.preloadPages) {
    for (let i = anchorIdx + PRIORITY_AHEAD_COUNT + 1; i < total; i++) {
      if (isPending(i)) return { idx: i, priority: 'low' }
    }
    for (let i = anchorIdx - 1; i >= 0; i--) {
      if (isPending(i)) return { idx: i, priority: 'low' }
    }
  }

  return null
}

function pumpCurrentChapterLoader() {
  if (!import.meta.client || isOfflineMode.value || !pageUrls.value.length) {
    maybePreloadNextChapter()
    return
  }

  const session = loadSessionId
  while (activeCurrentWorkers < CURRENT_CHAPTER_CONCURRENCY) {
    const task = pickNextPageTask()
    if (!task) {
      if (activeCurrentWorkers === 0) {
        maybePreloadNextChapter()
      }
      break
    }

    activeCurrentWorkers += 1
    const isPagedPriorityAhead = !isVertical.value && task.priority === 'auto'
    void ensurePageResolved(task.idx, { priority: task.priority })
      .then((blobUrl) => {
        if (session === loadSessionId && isPagedPriorityAhead && blobUrl) {
          warmDecodedImage(blobUrl)
        }
      })
      .finally(() => {
        if (session !== loadSessionId) return
        activeCurrentWorkers = Math.max(0, activeCurrentWorkers - 1)
        pumpCurrentChapterLoader()
      })
  }
}

function hydratePagesForCurrentPosition() {
  pumpCurrentChapterLoader()
}

function maybePreloadNextChapter() {
  if (!import.meta.client) return
  if (!settings.value.preloadPages) return
  if (loading.value || errorMsg.value || chapter.value?.externalUrl) return
  if (!chapterRevealed.value || !isCurrentChapterPagesSettled.value) return

  const mid = mangaId.value
  const nextCh = nextChapter.value
  if (!mid || !nextCh || nextCh.externalUrl || nextCh.pages <= 0) return
  if (siblingChaptersMangaId.value !== mid) return
  if (isChapterCached(nextCh.id)) return

  const quality = currentQuality.value
  const preloadKey = `${nextCh.id}:${quality}`
  if (nextPreloadActiveKey === preloadKey || nextPreloadCompletedKey === preloadKey) return

  cancelNextChapterPreload()
  const preloadSession = nextPreloadSessionId
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null
  nextPreloadAbortController = controller
  nextPreloadActiveKey = preloadKey

  void (async () => {
    try {
      // Skip network calls if next chapter is already completely cached
      const cachedCount = await getPreloadedChapterPageCount(nextCh.id, quality)
      if (preloadSession !== nextPreloadSessionId || controller?.signal.aborted) return
      if (cachedCount && cachedCount > 0) {
        nextPreloadCompletedKey = preloadKey
        return
      }

      const atHome = await fetchAtHomeServer(nextCh.id)
      if (preloadSession !== nextPreloadSessionId || controller?.signal.aborted) return

      const urls =
        quality === 'data-saver' && atHome.dataSaverPages.length
          ? atHome.dataSaverPages
          : atHome.pages
      if (!urls.length) return

      let cursor = 0
      let completedCount = 0

      const workers = Array.from(
        { length: Math.min(NEXT_CHAPTER_CONCURRENCY, urls.length) },
        async () => {
          while (cursor < urls.length) {
            if (
              preloadSession !== nextPreloadSessionId ||
              controller?.signal.aborted ||
              !settings.value.preloadPages
            ) {
              return
            }

            const idx = cursor++
            const alreadyCached = await hasPreloadedPage(nextCh.id, quality, idx)
            if (alreadyCached) {
              completedCount += 1
              continue
            }

            try {
              const fetched = await fetchPageBlob(urls[idx], {
                priority: 'low',
                signal: controller?.signal,
              }).catch((err) => {
                if (
                  preloadSession !== nextPreloadSessionId ||
                  controller?.signal.aborted ||
                  err?.name === 'AbortError'
                ) {
                  throw err
                }
                return fetchPageBlob(urls[idx], {
                  priority: 'low',
                  signal: controller?.signal,
                })
              })

              if (preloadSession !== nextPreloadSessionId || controller?.signal.aborted) return

              await putPreloadedPageBlob({
                chapterId: nextCh.id,
                mangaId: mid,
                quality,
                pageIndex: idx,
                totalPages: urls.length,
                blob: fetched.blob,
                contentType: fetched.contentType,
              })
              completedCount += 1
            } catch {
              // Ignore individual background preload failures; chapter load will fetch on demand
            }
          }
        },
      )

      await Promise.all(workers)
      if (
        preloadSession === nextPreloadSessionId &&
        !controller?.signal.aborted &&
        completedCount >= urls.length
      ) {
        nextPreloadCompletedKey = preloadKey
      }
    } catch {
      // Ignore background next-chapter preload errors
    } finally {
      if (nextPreloadActiveKey === preloadKey) {
        nextPreloadActiveKey = null
      }
    }
  })()
}

// Track reading progress locally
function saveReadingProgress() {
  if (!chapter.value || !mangaId.value || !pageUrls.value.length) return
  let scrollY: number | undefined
  let scrollRatio: number | undefined
  if (isVertical.value && import.meta.client) {
    if (pendingRestore.value) {
      scrollY = pendingRestore.value.scrollY
      scrollRatio = pendingRestore.value.scrollRatio
    } else {
      scrollY = Math.max(0, Math.round(window.scrollY))
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
      scrollRatio = maxScroll > 0 ? Number(Math.max(0, Math.min(1, scrollY / maxScroll)).toFixed(6)) : 0
    }
  }
  recordProgress({
    mangaId: mangaId.value,
    mangaTitle: manga.value?.title || chapter.value.mangaTitle || 'Manga',
    coverUrl: manga.value?.coverUrl || null,
    contentRating: manga.value?.contentRating || chapter.value.mangaContentRating || 'safe',
    genres: (manga.value?.tags || [])
      .filter((t) => t.group === 'genre' || t.group === 'theme')
      .slice(0, 5)
      .map((t) => t.name),
    chapterId: chapter.value.id,
    chapterNumber: chapter.value.chapter,
    chapterTitle: chapter.value.title,
    page: currentPage.value,
    totalPages: pageUrls.value.length,
    scrollY,
    scrollRatio,
  })
}

watch(currentPage, () => {
  hydratePagesForCurrentPosition()
  if (!pendingRestore.value) {
    saveReadingProgress()
  }
})

watch(displayedPagedIndices, () => {
  if (!isVertical.value) {
    hydratePagesForCurrentPosition()
  }
})

watch(
  [isCurrentChapterPagesSettled, chapterRevealed, nextChapter, () => settings.value.preloadPages, currentQuality],
  ([settled, revealed, _next, preloadEnabled]) => {
    if (!preloadEnabled) {
      cancelNextChapterPreload()
      return
    }
    if (settled && revealed) {
      maybePreloadNextChapter()
    } else {
      pumpCurrentChapterLoader()
    }
  },
)

// Vertical Scroll IntersectionObserver for progressive page loading
let resolveObserver: IntersectionObserver | null = null
const verticalRefs = new Map<number, HTMLElement>()

function setVerticalPageRef(el: HTMLElement | null, idx: number) {
  if (!import.meta.client) return
  if (el) {
    verticalRefs.set(idx, el)
    resolveObserver?.observe(el)
  } else {
    const existing = verticalRefs.get(idx)
    if (existing) {
      resolveObserver?.unobserve(existing)
      verticalRefs.delete(idx)
    }
    visibleIntersectingIndices.delete(idx)
  }
}

function setupObserver() {
  if (!import.meta.client) return
  resolveObserver?.disconnect()
  visibleIntersectingIndices.clear()

  resolveObserver = new IntersectionObserver(
    (entries) => {
      if (isOfflineMode.value) return
      let sawIntersecting = false
      for (const e of entries) {
        const idx = Number((e.target as HTMLElement).dataset.pageIndex)
        if (Number.isNaN(idx)) continue
        if (e.isIntersecting) {
          visibleIntersectingIndices.add(idx)
          sawIntersecting = true
        } else {
          visibleIntersectingIndices.delete(idx)
        }
      }
      if (sawIntersecting) {
        pumpCurrentChapterLoader()
      }
    },
    { rootMargin: '1400px 0px', threshold: 0 },
  )

  verticalRefs.forEach((el) => {
    resolveObserver?.observe(el)
  })
}

function revokeBlobs() {
  for (const url of blobUrlsToRevoke.value) {
    URL.revokeObjectURL(url)
  }
  blobUrlsToRevoke.value = []
}

function handleCacheCleared(event: Event) {
  const detail = (event as CustomEvent<{ type?: string }>).detail
  if (!detail?.type || detail.type === 'preloadedPages' || detail.type === 'all') {
    nextPreloadCompletedKey = null
  }
}

async function loadChapter(skipScrollRestore = false) {
  const session = ++loadSessionId
  cancelPendingRestore()
  resetChapterLoadingState()
  cancelNextChapterPreload()
  activeLoadedChapterId = null
  rawAtHome.value = null
  revokeBlobs()

  loading.value = true
  errorMsg.value = ''
  pageUrls.value = []
  resolvedPageUrls.value = []
  loadedPages.value = new Set()
  failedPages.value = new Set()
  chapterRevealed.value = false
  isOfflineMode.value = false
  verticalScrollPercent.value = 0

  const targetChapterId = chapterId.value

  try {
    // 1. Check offline cache first
    const offlinePages = await getOfflineChapterPages(targetChapterId)
    if (session !== loadSessionId) {
      if (offlinePages) {
        for (const url of offlinePages) URL.revokeObjectURL(url)
      }
      return
    }
    if (offlinePages && offlinePages.length) {
      isOfflineMode.value = true
      blobUrlsToRevoke.value = [...offlinePages]
      pageUrls.value = offlinePages
      resolvedPageUrls.value = [...offlinePages]
    }

    // 2. Fetch chapter metadata (best-effort if offline)
    try {
      const ch = await fetchChapterById(targetChapterId)
      if (session !== loadSessionId) return
      chapter.value = ch
      if (ch.mangaId && siblingChaptersMangaId.value && siblingChaptersMangaId.value !== ch.mangaId) {
        siblingChapters.value = []
        siblingChaptersMangaId.value = null
      }
    } catch (err) {
      if (session !== loadSessionId) return
      if (!isOfflineMode.value) throw err
    }

    // 3. If not offline, check complete preload cache first before hitting At-Home
    if (!isOfflineMode.value && !chapter.value?.externalUrl) {
      const quality = currentQuality.value
      const preloadedCount = await getPreloadedChapterPageCount(targetChapterId, quality)
      if (session !== loadSessionId) return

      if (preloadedCount && preloadedCount > 0) {
        pageUrls.value = Array.from(
          { length: preloadedCount },
          (_, i) => `preloaded://${targetChapterId}/${quality}/${i}`,
        )
        resolvedPageUrls.value = Array(preloadedCount).fill('')
      } else {
        const atHome = await fetchAtHomeServer(targetChapterId)
        if (session !== loadSessionId) return
        rawAtHome.value = { pages: atHome.pages, dataSaverPages: atHome.dataSaverPages }
        const rawPages =
          settings.value.dataSaver && atHome.dataSaverPages.length
            ? atHome.dataSaverPages
            : atHome.pages
        pageUrls.value = rawPages
        resolvedPageUrls.value = Array(rawPages.length).fill('')
      }
    }

    // 4. Determine initial page & optional exact scroll restoration target
    const savedScroll = !skipScrollRestore ? getChapterScroll(targetChapterId) : null
    const shouldRestoreScroll =
      !skipScrollRestore &&
      isVertical.value &&
      Boolean(savedScroll && (savedScroll.scrollY > 0 || savedScroll.anchorPageIndex > 0)) &&
      pageUrls.value.length > 0

    if (shouldRestoreScroll && savedScroll) {
      currentPage.value = Math.max(
        1,
        Math.min(pageUrls.value.length || 1, savedScroll.page || savedScroll.anchorPageIndex + 1),
      )
      startPendingRestore(savedScroll)
    } else if (!skipScrollRestore && chapter.value?.mangaId) {
      const existingProgress = getProgress(chapter.value.mangaId)
      if (existingProgress && existingProgress.chapterId === targetChapterId) {
        currentPage.value = Math.max(1, Math.min(pageUrls.value.length || 1, existingProgress.page))
      } else {
        currentPage.value = 1
      }
    } else {
      currentPage.value = 1
    }

    // 5. Hydrate parent manga & sibling chapter list for prev/next links, eviction & preloading
    if (chapter.value?.mangaId) {
      const mid = chapter.value.mangaId
      const lang = chapter.value.translatedLanguage || settings.value.chapterLanguage
      if (siblingChaptersMangaId.value === mid && currentSiblingIdx.value >= 0) {
        evictStalePreloadedForCurrentChapter()
      }
      Promise.allSettled([
        fetchMangaById(mid).then((m) => {
          if (session !== loadSessionId) return
          manga.value = m
          saveReadingProgress()
        }),
        fetchMangaFeed(mid, {
          translatedLanguage: lang,
          limit: 100,
          orderDir: 'asc',
        })
          .then((feed) => {
            if (session !== loadSessionId) return
            // Deduplicate by chapter number for clean prev/next traversal
            const seen = new Set<string>()
            siblingChapters.value = feed.chapters.filter((c) => {
              if (c.externalUrl || c.pages <= 0) return false
              const key = c.chapter || c.id
              if (seen.has(key) && c.id !== targetChapterId) return false
              seen.add(key)
              return true
            })
            siblingChaptersMangaId.value = mid
          })
          .finally(() => {
            if (session !== loadSessionId) return
            evictStalePreloadedForCurrentChapter()
            maybePreloadNextChapter()
          }),
      ])
    }

    activeLoadedChapterId = targetChapterId
    loading.value = false

    nextTick(() => {
      if (session !== loadSessionId) return
      if (isVertical.value) {
        setupObserver()
        hydratePagesForCurrentPosition()
        if (pendingRestore.value) {
          applyPendingRestore()
        } else if (skipScrollRestore && import.meta.client) {
          suppressScrollUntil = Date.now() + 500
          window.scrollTo({ top: 0, behavior: 'auto' })
        }
        scheduleProgressUpdate()
      } else {
        hydratePagesForCurrentPosition()
      }
      if (!pendingRestore.value) {
        saveReadingProgress()
      }
    })
  } catch (err: any) {
    if (session !== loadSessionId) return
    errorMsg.value = err?.message || 'Unable to load chapter from MangaDex.'
    loading.value = false
  }
}

function revealHudWithFocus() {
  setHudVisible(true)
  nextTick(() => {
    backBtnRef.value?.focus()
  })
}

function handleKeydown(ev: KeyboardEvent) {
  if (ev.key === 'Escape') {
    if (readerSettingsOpen.value) {
      ev.preventDefault()
      readerSettingsOpen.value = false
      nextTick(() => {
        settingsBtnRef.value?.focus()
      })
      return
    }
    if (!hudVisible.value) {
      ev.preventDefault()
      revealHudWithFocus()
      return
    }
    ev.preventDefault()
    setHudVisible(false)
    return
  }

  const target = ev.target as HTMLElement | null
  const isTyping =
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    Boolean(target?.isContentEditable)

  if (!isTyping && !ev.metaKey && !ev.ctrlKey && !ev.altKey && (ev.key === 'h' || ev.key === 'H')) {
    ev.preventDefault()
    if (hudVisible.value) {
      setHudVisible(false)
    } else {
      revealHudWithFocus()
    }
    return
  }

  if (isVertical.value) {
    if (
      pendingRestore.value &&
      ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ', 'Home', 'End'].includes(ev.key)
    ) {
      cancelPendingRestore()
    }
    return
  }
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
  scheduleProgressUpdate()
}

watch(chapterId, (newId, oldId) => {
  let isNextChapterNav = false
  if (oldId && newId !== oldId) {
    flushScrollState()
    isNextChapterNav = pendingAutoHide.value
    if (isNextChapterNav) {
      setHudVisible(false)
      pendingAutoHide.value = false
    }
    suppressScrollUntil = Date.now() + 600
  }
  if (import.meta.client) window.scrollTo({ top: 0, behavior: 'auto' })
  void loadChapter(isNextChapterNav)
})

watch(isVertical, (val) => {
  if (val) {
    nextTick(() => {
      setupObserver()
      hydratePagesForCurrentPosition()
      scheduleProgressUpdate()
    })
  } else {
    flushScrollState()
    cancelPendingRestore()
    resolveObserver?.disconnect()
    visibleIntersectingIndices.clear()
    hydratePagesForCurrentPosition()
  }
})

let hudResizeObserver: ResizeObserver | null = null

function measureHudExtents() {
  if (!import.meta.client) return
  if (topHudRef.value) {
    topHudExtent.value = Math.ceil(topHudRef.value.offsetHeight + parseFloat(getComputedStyle(topHudRef.value).top))
  }
  if (bottomHudRef.value) {
    bottomHudExtent.value = Math.ceil(bottomHudRef.value.offsetHeight + parseFloat(getComputedStyle(bottomHudRef.value).bottom))
  }
}

onBeforeRouteLeave(() => {
  flushScrollState()
})

onMounted(() => {
  const isNextChapterNav = pendingAutoHide.value
  if (isNextChapterNav) {
    setHudVisible(false)
    pendingAutoHide.value = false
    suppressScrollUntil = Date.now() + 600
  }
  measureHudExtents()
  if (typeof ResizeObserver !== 'undefined') {
    hudResizeObserver = new ResizeObserver(() => {
      measureHudExtents()
    })
    if (topHudRef.value) hudResizeObserver.observe(topHudRef.value)
    if (bottomHudRef.value) hudResizeObserver.observe(bottomHudRef.value)
  }
  window.addEventListener('keydown', handleKeydown)
  window.addEventListener('resize', handleResize)
  window.addEventListener('scroll', handleScroll, { passive: true })
  window.addEventListener('wheel', handleUserScrollIntent, { passive: true })
  window.addEventListener('touchmove', handleUserScrollIntent, { passive: true })
  window.addEventListener('pagehide', handlePageHide)
  window.addEventListener('koma:cache-cleared', handleCacheCleared)
  document.addEventListener('visibilitychange', handleVisibilityChange)
  void loadChapter(isNextChapterNav)
})

onBeforeUnmount(() => {
  flushScrollState()
  loadSessionId += 1
  cancelPendingRestore()
  resetChapterLoadingState()
  cancelNextChapterPreload()
  if (progressRafId !== null && import.meta.client) {
    cancelAnimationFrame(progressRafId)
    progressRafId = null
  }
  if (scrollSaveTimer) {
    clearTimeout(scrollSaveTimer)
    scrollSaveTimer = null
  }
  window.removeEventListener('keydown', handleKeydown)
  window.removeEventListener('resize', handleResize)
  window.removeEventListener('scroll', handleScroll)
  window.removeEventListener('wheel', handleUserScrollIntent)
  window.removeEventListener('touchmove', handleUserScrollIntent)
  window.removeEventListener('pagehide', handlePageHide)
  window.removeEventListener('koma:cache-cleared', handleCacheCleared)
  document.removeEventListener('visibilitychange', handleVisibilityChange)
  hudResizeObserver?.disconnect()
  hudResizeObserver = null
  resolveObserver?.disconnect()
  revokeBlobs()
})
</script>

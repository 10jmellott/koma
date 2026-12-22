<template>
  <div
    class="min-h-screen overflow-x-clip transition-colors duration-surface-enter ease-surface-enter select-none"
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
        class="fixed top-0 inset-x-0 mx-auto px-page-margin py-gutter-md flex items-center justify-between gap-gutter-sm border-b z-30 transition-all duration-surface-enter ease-surface-enter"
        :class="[readerWidthClass, hudSurfaceClass, hudVisible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-full pointer-events-none']"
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
          :aria-expanded="ergonomicsOpen"
          aria-controls="ergonomics-sheet"
          aria-label="Reader ergonomics settings"
          class="inline-flex items-center justify-center w-9 h-9 rounded-full active:scale-95 transition-all duration-state-change shrink-0"
          :class="ergonomicsOpen ? hudActiveBtnClass : hudBtnClass"
          @click="ergonomicsOpen = !ergonomicsOpen"
        >
          <KomaIcon name="tune" size-class="text-title-sm" />
        </button>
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
          <div
            class="w-full aspect-[3/4] max-w-md rounded-sm border flex flex-col items-center justify-center gap-gutter-md relative overflow-hidden p-gutter-xl"
            :class="skeletonBoxClass"
          >
            <div class="absolute inset-0 animate-pulse bg-current opacity-[0.04] pointer-events-none" />
            <KomaSpinner size="lg" :class="hudAccentClass" />
            <div class="w-1/2 h-2 rounded-full bg-current opacity-15 animate-pulse" />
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
          class="flex-1 flex flex-col px-0 transition-[padding-bottom] duration-surface-enter ease-surface-enter"
          :class="settings.verticalPageGap === 'seamless' ? 'gap-0 pt-0' : 'gap-gutter-xs pt-gutter-xs'"
          :style="verticalContainerStyle"
          @click="toggleHud"
        >
          <div
            v-for="(_, idx) in pageUrls"
            :key="`${chapterId}-v-${idx}-${retryNonce[idx] || 0}`"
            :ref="(el) => setVerticalPageRef(el as HTMLElement | null, idx)"
            :data-page-index="idx"
            class="w-full overflow-hidden flex items-center justify-center relative"
            :class="[
              !loadedPages.has(idx) ? pageSkeletonBgClass : '',
              !loadedPages.has(idx) && !failedPages.has(idx) ? 'min-h-[340px]' : '',
            ]"
          >
            <img
              v-if="!failedPages.has(idx) && resolvedPageUrls[idx]"
              :src="resolvedPageUrls[idx]"
              :alt="`${headerTitle} Page ${idx + 1}`"
              :loading="shouldLoadEagerly(idx) ? 'eager' : 'lazy'"
              decoding="async"
              referrerpolicy="no-referrer"
              class="block transition-all duration-surface-enter"
              :class="[
                pageFitImgClass,
                settings.autoCropMargins ? 'scale-[1.03]' : '',
                loadedPages.has(idx) ? 'opacity-100' : 'opacity-0',
              ]"
              @load="onPageLoaded(idx)"
              @error="onPageError(idx)"
            >

            <!-- Lazy Skeleton + Spinner Overlay -->
            <div
              v-if="!loadedPages.has(idx) && !failedPages.has(idx)"
              class="absolute inset-0 flex flex-col items-center justify-center gap-gutter-sm p-gutter-xl"
            >
              <div class="absolute inset-0 animate-pulse bg-current opacity-[0.04] pointer-events-none" />
              <KomaSpinner size="lg" :class="hudAccentClass" />
              <div class="w-1/2 h-2 rounded-full bg-current opacity-15 animate-pulse" />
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
          class="flex-1 flex flex-col justify-center px-0 py-0 relative"
          @click="toggleHud"
          @touchstart.passive="onTouchStart"
          @touchend.passive="onTouchEnd"
        >
          <div
            class="w-full relative overflow-hidden flex items-center justify-center min-h-[60vh]"
            :class="[
              displayedPagedIndices.some((idx) => !loadedPages.has(idx)) ? pageSkeletonBgClass : '',
              isRtl && displayedPagedIndices.length > 1 ? 'flex-row-reverse' : 'flex-row',
            ]"
            @click.stop="onPagedCanvasTap"
          >
            <template v-for="idx in displayedPagedIndices" :key="`${chapterId}-p-${idx}-${retryNonce[idx] || 0}`">
              <div class="relative flex items-center justify-center flex-1 overflow-hidden">
                <img
                  v-if="!failedPages.has(idx) && resolvedPageUrls[idx]"
                  :src="resolvedPageUrls[idx]"
                  :alt="`${headerTitle} Page ${idx + 1}`"
                  decoding="async"
                  referrerpolicy="no-referrer"
                  class="block transition-all duration-surface-enter ease-surface-enter"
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
                  class="absolute inset-0 flex flex-col items-center justify-center gap-gutter-sm p-gutter-xl"
                >
                  <div class="absolute inset-0 animate-pulse bg-current opacity-[0.04] pointer-events-none" />
                  <KomaSpinner size="lg" :class="hudAccentClass" />
                  <div class="w-1/2 h-2 rounded-full bg-current opacity-15 animate-pulse" />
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

        <!-- Ergonomics Controls Sheet -->
        <Transition name="sheet">
          <div
            v-if="ergonomicsOpen"
            class="fixed inset-x-0 mx-auto px-gutter-sm z-40 pointer-events-none"
            :class="readerWidthClass"
            :style="{ top: `${topHudHeight + 8}px` }"
          >
            <section
              id="ergonomics-sheet"
              aria-labelledby="ergonomics-heading"
              class="pointer-events-auto rounded-lg border p-gutter-md flex flex-col gap-gutter-md shadow-lg max-h-[calc(100dvh-160px)] overflow-y-auto"
              :class="hudSurfaceClass"
              @click.stop
            >
            <div class="flex items-center justify-between border-b pb-gutter-sm" :class="hudBorderClass">
              <h2 id="ergonomics-heading" class="font-title text-title-sm" :class="hudTextClass">
                {{ isVertical ? 'Vertical Ergonomics' : 'Reader Ergonomics' }}
              </h2>
              <span class="font-mono text-mono-sm" :class="hudAccentClass">
                {{ isOfflineMode ? 'Offline mode' : isVertical ? 'Continuous' : isRtl ? 'Right to Left' : 'Left to Right' }}
              </span>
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
        class="fixed bottom-0 inset-x-0 mx-auto px-page-margin py-gutter-md border-t flex items-center gap-gutter-md z-30 pb-safe transition-all duration-surface-enter ease-surface-enter"
        :class="[readerWidthClass, hudSurfaceClass, hudVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-full pointer-events-none']"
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
const { fetchChapterById, fetchMangaById, fetchMangaFeed, fetchAtHomeServer } = useMangaDex()

const chapter = ref<NormalizedChapter | null>(null)
const manga = ref<NormalizedManga | null>(null)
const siblingChapters = ref<NormalizedChapter[]>([])
const pageUrls = ref<string[]>([])
const resolvedPageUrls = ref<string[]>([])
const rawAtHome = ref<{ pages: string[]; dataSaverPages: string[] } | null>(null)
const isOfflineMode = ref(false)
const blobUrlsToRevoke = ref<string[]>([])

const loading = ref(true)
const errorMsg = ref('')
const currentPage = ref(1)
const hudVisible = ref(true)
const ergonomicsOpen = ref(false)
const topHudRef = ref<HTMLElement | null>(null)
const bottomHudRef = ref<HTMLElement | null>(null)
const backBtnRef = ref<HTMLButtonElement | null>(null)
const settingsBtnRef = ref<HTMLButtonElement | null>(null)
const topHudHeight = ref(0)
const bottomHudHeight = ref(0)
const loadedPages = ref<Set<number>>(new Set())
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
  if (hudVisible.value && bottomHudHeight.value > 0) {
    return { paddingBottom: `${baseBottom + bottomHudHeight.value}px` }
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
    ? 'bg-[#1E2023] border border-transparent text-[#E2E2E6]'
    : 'bg-surface-container border border-transparent text-on-surface',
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
const skeletonBoxClass = computed(() =>
  isDarkCanvas.value
    ? 'border-[#42474F] bg-[#1E2023]'
    : 'border-outline-variant bg-surface-container',
)
const pageSkeletonBgClass = computed(() =>
  isDarkCanvas.value ? 'bg-[#1E2023]' : 'bg-surface-container',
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
let suppressScrollUntil = 0

const HIDE_SCROLL_THRESHOLD = 44
const SHOW_SCROLL_THRESHOLD = 36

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
  const reservedBottom = isVertical.value && hudVisible.value ? bottomHudHeight.value : 0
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
    lastScrollY = Math.max(0, window.scrollY)
    scrollAccum = 0
    lastScrollDir = null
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
  lastScrollY = clampedY
  scrollAccum = 0
  lastScrollDir = null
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
      lastScrollY = finalY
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
    if (y >= baseMaxScroll - bottomHudHeight.value - 24) {
      suppressScrollUntil = Math.max(suppressScrollUntil, Date.now() + 300)
    }
  }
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
  suppressScrollUntil = Date.now() + 600
}

function handleScroll() {
  if (!import.meta.client) return
  const y = Math.max(0, window.scrollY)

  if (pendingRestore.value) {
    scheduleProgressUpdate()
    if (Date.now() < suppressScrollUntil) {
      lastScrollY = y
      return
    }
    if (Math.abs(y - lastProgrammaticScrollY) > 24) {
      cancelPendingRestore()
    } else {
      lastScrollY = y
      return
    }
  }

  scheduleProgressUpdate()

  if (Date.now() < suppressScrollUntil) {
    lastScrollY = y
    return
  }

  // Record exact scroll depth continuously in vertical mode
  scheduleScrollPersist()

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
  lastScrollY = targetY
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

function toggleDataSaver() {
  const next = !settings.value.dataSaver
  updateSetting('dataSaver', next)
  if (!isOfflineMode.value && rawAtHome.value) {
    loadSessionId += 1
    resolvingIndices.clear()
    revokeBlobs()
    const nextPages = next && rawAtHome.value.dataSaverPages.length
      ? rawAtHome.value.dataSaverPages
      : rawAtHome.value.pages
    pageUrls.value = nextPages
    resolvedPageUrls.value = Array(nextPages.length).fill('')
    loadedPages.value = new Set()
    failedPages.value = new Set()
    hydratePagesForCurrentPosition()
  }
}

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
    void ensurePageResolved(idx)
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

// Progressive page loading. Pages are held in memory for the open chapter only:
// 'no-store' keeps these large images out of the browser's HTTP cache too.
let loadSessionId = 0
const resolvingIndices = new Set<number>()

async function fetchPageBlobUrl(url: string): Promise<string> {
  const resp = await fetch(url, { cache: 'no-store', referrerPolicy: 'no-referrer' })
  if (!resp.ok) throw new Error(`Failed to fetch page (${resp.status})`)
  const blob = await resp.blob()
  if (blob.size === 0) throw new Error('Empty page image')
  return URL.createObjectURL(blob)
}

async function ensurePageResolved(idx: number): Promise<string | null> {
  if (!import.meta.client) return null
  if (idx < 0 || idx >= pageUrls.value.length) return null
  if (isOfflineMode.value) return resolvedPageUrls.value[idx] || pageUrls.value[idx] || null
  if (resolvedPageUrls.value[idx]) return resolvedPageUrls.value[idx]
  if (resolvingIndices.has(idx)) return null

  const rawUrl = pageUrls.value[idx]
  if (!rawUrl) return null

  const session = loadSessionId
  resolvingIndices.add(idx)
  try {
    // One automatic retry covers transient failures before showing the retry UI
    const blobUrl = await fetchPageBlobUrl(rawUrl).catch(() => {
      if (session !== loadSessionId) throw new Error('Chapter changed')
      return fetchPageBlobUrl(rawUrl)
    })
    if (session !== loadSessionId) {
      URL.revokeObjectURL(blobUrl)
      return null
    }
    blobUrlsToRevoke.value.push(blobUrl)
    const next = resolvedPageUrls.value.slice()
    next[idx] = blobUrl
    resolvedPageUrls.value = next
    if (failedPages.value.has(idx)) {
      const nextFailed = new Set(failedPages.value)
      nextFailed.delete(idx)
      failedPages.value = nextFailed
    }
    return blobUrl
  } catch {
    // Don't fall back to the raw URL: an <img> request would go through the HTTP cache
    if (session === loadSessionId) onPageError(idx)
    return null
  } finally {
    if (session === loadSessionId) {
      resolvingIndices.delete(idx)
    }
  }
}

async function resolvePagesBatch(indices: number[], concurrency = 4) {
  if (!import.meta.client || isOfflineMode.value) return
  const session = loadSessionId
  const queue = Array.from(new Set(indices)).filter(
    (idx) =>
      idx >= 0 &&
      idx < pageUrls.value.length &&
      !resolvedPageUrls.value[idx] &&
      !resolvingIndices.has(idx),
  )
  if (!queue.length) return

  let cursor = 0
  const workers = Array.from({ length: Math.min(concurrency, queue.length) }, async () => {
    while (cursor < queue.length && session === loadSessionId) {
      const idx = queue[cursor++]
      await ensurePageResolved(idx)
    }
  })
  await Promise.all(workers)
}

function hydratePagesForCurrentPosition() {
  if (!import.meta.client || isOfflineMode.value || !pageUrls.value.length) return

  if (isVertical.value) {
    if (pendingRestore.value) {
      const anchor = Math.max(0, Math.min(pageUrls.value.length - 1, pendingRestore.value.anchorPageIndex))
      const targetIndices: number[] = []
      // Resolve anchor and all preceding pages so exact layout heights settle quickly
      for (let i = 0; i <= Math.min(pageUrls.value.length - 1, anchor + 2); i++) {
        targetIndices.push(i)
      }
      void resolvePagesBatch(targetIndices, 5)
    } else {
      const start = Math.max(0, currentPage.value - 2)
      const end = Math.min(pageUrls.value.length - 1, Math.max(4, currentPage.value + 3))
      const targetIndices: number[] = []
      for (let i = start; i <= end; i++) targetIndices.push(i)
      void resolvePagesBatch(targetIndices, 4)
    }
    return
  }

  // Paged mode: immediately resolve visible pages, then load + warm next 3 pages
  const visible = displayedPagedIndices.value
  for (const idx of visible) {
    void ensurePageResolved(idx)
  }
  if (settings.value.preloadPages) {
    const lastVisible = visible[visible.length - 1] ?? Math.max(0, currentPage.value - 1)
    const upcoming: number[] = []
    for (let i = lastVisible + 1; i < Math.min(pageUrls.value.length, lastVisible + 4); i++) {
      upcoming.push(i)
    }
    void resolvePagesBatch(upcoming, 3).then(() => {
      for (const idx of upcoming) {
        const url = resolvedPageUrls.value[idx]
        if (url) {
          const img = new Image()
          img.referrerPolicy = 'no-referrer'
          img.src = url
        }
      }
    })
  }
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
  }
}

function setupObserver() {
  if (!import.meta.client) return
  resolveObserver?.disconnect()

  resolveObserver = new IntersectionObserver(
    (entries) => {
      if (isOfflineMode.value) return
      const toResolve: number[] = []
      for (const e of entries) {
        if (e.isIntersecting) {
          const idx = Number((e.target as HTMLElement).dataset.pageIndex)
          if (!Number.isNaN(idx)) {
            toResolve.push(idx, idx + 1, idx + 2)
          }
        }
      }
      if (toResolve.length) {
        void resolvePagesBatch(toResolve, 4)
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

async function loadChapter(skipScrollRestore = false) {
  const session = ++loadSessionId
  cancelPendingRestore()
  activeLoadedChapterId = null
  resolvingIndices.clear()
  revokeBlobs()

  loading.value = true
  errorMsg.value = ''
  pageUrls.value = []
  resolvedPageUrls.value = []
  loadedPages.value = new Set()
  failedPages.value = new Set()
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
    } catch (err) {
      if (session !== loadSessionId) return
      if (!isOfflineMode.value) throw err
    }

    // 3. If not offline, fetch At-Home server pages
    if (!isOfflineMode.value && !chapter.value?.externalUrl) {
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

    // 5. Hydrate parent manga & sibling chapter list for prev/next chapter links
    if (chapter.value?.mangaId) {
      const mid = chapter.value.mangaId
      const lang = chapter.value.translatedLanguage || settings.value.chapterLanguage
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
        }).then((feed) => {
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
          lastScrollY = 0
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
  scrollAccum = 0
  lastScrollDir = null
  if (import.meta.client) {
    lastScrollY = Math.max(0, window.scrollY)
  }
  nextTick(() => {
    backBtnRef.value?.focus()
  })
}

function handleKeydown(ev: KeyboardEvent) {
  if (ev.key === 'Escape') {
    if (ergonomicsOpen.value) {
      ev.preventDefault()
      ergonomicsOpen.value = false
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
    scrollAccum = 0
    lastScrollDir = null
    suppressScrollUntil = Date.now() + 600
    lastScrollY = 0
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
    hydratePagesForCurrentPosition()
  }
})

let hudResizeObserver: ResizeObserver | null = null

function measureHudHeights() {
  if (!import.meta.client) return
  if (topHudRef.value) {
    topHudHeight.value = Math.ceil(topHudRef.value.getBoundingClientRect().height)
  }
  if (bottomHudRef.value) {
    bottomHudHeight.value = Math.ceil(bottomHudRef.value.getBoundingClientRect().height)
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
  measureHudHeights()
  if (typeof ResizeObserver !== 'undefined') {
    hudResizeObserver = new ResizeObserver(() => {
      measureHudHeights()
    })
    if (topHudRef.value) hudResizeObserver.observe(topHudRef.value)
    if (bottomHudRef.value) hudResizeObserver.observe(bottomHudRef.value)
  }
  lastScrollY = Math.max(0, window.scrollY)
  window.addEventListener('keydown', handleKeydown)
  window.addEventListener('resize', handleResize)
  window.addEventListener('scroll', handleScroll, { passive: true })
  window.addEventListener('wheel', handleUserScrollIntent, { passive: true })
  window.addEventListener('touchmove', handleUserScrollIntent, { passive: true })
  window.addEventListener('pagehide', handlePageHide)
  document.addEventListener('visibilitychange', handleVisibilityChange)
  void loadChapter(isNextChapterNav)
})

onBeforeUnmount(() => {
  flushScrollState()
  loadSessionId += 1
  cancelPendingRestore()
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
  document.removeEventListener('visibilitychange', handleVisibilityChange)
  hudResizeObserver?.disconnect()
  hudResizeObserver = null
  resolveObserver?.disconnect()
  revokeBlobs()
})
</script>

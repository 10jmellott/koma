<template>
  <div>
    <KomaTopBar
      title="Settings"
      :subtitle="lastSavedLabel"
      show-back
      back-to="/"
      back-label="Back to Home"
      mono-subtitle
    >
      <template #actions>
        <button
          type="button"
          class="rounded-full bg-surface-container-low border border-outline-variant px-gutter-md py-gutter-xs font-label text-label-sm text-on-surface hover:bg-surface-container active:scale-95 transition-all duration-state-change ease-state-change"
          @click="resetDefaults"
        >
          Reset
        </button>
      </template>
    </KomaTopBar>

    <main class="koma-main-inner pt-gutter-md flex flex-col gap-gutter-xl">
      <!-- Top Row: Appearance & Default Content (side-by-side on desktop) -->
      <div class="koma-two-col-grid">
        <!-- 0. Appearance & Install -->
        <section aria-labelledby="appearance-heading" class="flex flex-col gap-gutter-sm panel-enter">
          <div class="flex items-baseline justify-between gap-gutter-sm">
            <h2 id="appearance-heading" class="font-title text-title-md text-on-surface">Appearance</h2>
            <span class="font-mono text-mono-sm text-on-surface-variant capitalize">
              {{ resolvedTheme }} active
            </span>
          </div>

          <div class="rounded-lg bg-surface-container-lowest border border-outline-variant p-gutter-md flex flex-col gap-gutter-md">
            <div class="flex flex-col gap-gutter-xs">
              <span class="font-label text-label-lg text-on-surface">Color theme</span>
              <span class="font-body text-body-sm text-on-surface-variant">
                Switch between crisp paper light and deep charcoal dark
              </span>
              <div class="grid grid-cols-3 gap-gutter-xs pt-gutter-xs" role="radiogroup" aria-label="Color theme">
                <button
                  v-for="opt in themeOptions"
                  :key="opt.value"
                  type="button"
                  role="radio"
                  :aria-checked="settings.theme === opt.value"
                  class="rounded-lg py-gutter-sm px-gutter-xs font-label text-label-sm inline-flex items-center justify-center gap-gutter-xs transition-all duration-state-change ease-state-change active:scale-[0.98]"
                  :class="
                    settings.theme === opt.value
                      ? 'bg-primary border border-primary text-on-primary'
                      : 'bg-surface-container-low border border-outline-variant text-on-surface-variant hover:bg-surface-container'
                  "
                  @click="updateSetting('theme', opt.value, `Theme · ${opt.label}`)"
                >
                  <KomaIcon :name="opt.icon" size-class="text-body-md" />
                  <span>{{ opt.label }}</span>
                </button>
              </div>
            </div>

            <!-- PWA Install Prompt -->
            <div
              v-if="$pwa?.showInstallPrompt || isStandalone"
              class="pt-gutter-sm border-t border-outline-variant flex items-center justify-between gap-gutter-md"
            >
              <div class="flex flex-col min-w-0">
                <span class="font-label text-label-lg text-on-surface">Install Koma App</span>
                <span class="font-body text-body-sm text-on-surface-variant">
                  {{ isStandalone ? 'Running as installed web app' : 'Add to home screen for fullscreen offline reading' }}
                </span>
              </div>
              <button
                v-if="!isStandalone && $pwa?.showInstallPrompt"
                type="button"
                class="rounded-full bg-secondary-container border border-secondary-container text-on-secondary-container px-gutter-md py-gutter-xs font-label text-label-sm hover:bg-surface-variant hover:border-surface-variant shrink-0"
                @click="$pwa.install()"
              >
                Install
              </button>
              <span
                v-else
                class="font-mono text-mono-sm px-gutter-sm py-0.5 rounded-full bg-secondary-container border border-secondary-container text-on-secondary-container shrink-0"
              >
                Installed
              </span>
            </div>
          </div>
        </section>

        <!-- 1. Default Content Settings -->
        <section aria-labelledby="content-heading" class="flex flex-col gap-gutter-sm">
          <div class="flex items-baseline justify-between gap-gutter-sm">
            <h2 id="content-heading" class="font-title text-title-md text-on-surface">Default Content</h2>
            <span class="font-mono text-mono-sm text-on-surface-variant">Catalog scope</span>
          </div>

          <div class="rounded-lg bg-surface-container-lowest border border-outline-variant p-gutter-md flex flex-col gap-gutter-md">
            <!-- Content Rating Filter -->
            <div class="flex flex-col gap-gutter-xs">
              <span class="font-label text-label-lg text-on-surface">Visible content ratings</span>
              <span class="font-body text-body-sm text-on-surface-variant">
                Applied by default across Home, Search, and Updates
              </span>
              <div class="pt-gutter-xs koma-chip-row" role="group" aria-label="Visible content ratings">
                <button
                  v-for="opt in ratingOptions"
                  :key="opt.value"
                  type="button"
                  :aria-pressed="settings.contentRatings.includes(opt.value)"
                  class="rounded-full px-gutter-md py-1 font-label text-label-sm transition-all duration-state-change ease-state-change active:scale-95"
                  :class="ratingPillClass(opt.value)"
                  @click="toggleContentRating(opt.value)"
                >
                  {{ opt.label }}
                </button>
              </div>
            </div>

            <!-- Language & Chapter Availability -->
            <div class="flex flex-col divide-y divide-outline-variant border-t border-outline-variant pt-gutter-sm">
              <div class="py-gutter-sm flex items-center justify-between gap-gutter-md">
                <div class="flex flex-col min-w-0">
                  <span class="font-label text-label-lg text-on-surface">Default chapter language</span>
                  <span class="font-body text-body-sm text-on-surface-variant">
                    Filter release feeds and chapter lists
                  </span>
                </div>
                <button
                  type="button"
                  class="rounded-full bg-secondary-container border border-secondary-container text-on-secondary-container px-gutter-sm py-0.5 font-mono text-mono-sm hover:bg-surface-variant hover:border-surface-variant transition-colors duration-state-change shrink-0"
                  @click="cycleLanguage"
                >
                  {{ formatLanguageCode(settings.chapterLanguage) }}
                </button>
              </div>

              <div class="pt-gutter-sm flex items-center justify-between gap-gutter-md">
                <div class="flex flex-col min-w-0">
                  <span class="font-label text-label-lg text-on-surface">Hide untranslated series</span>
                  <span class="font-body text-body-sm text-on-surface-variant">
                    Omit titles with zero {{ formatLanguageCode(settings.chapterLanguage) }} chapters
                  </span>
                </div>
                <KomaSwitch
                  :model-value="settings.hideUntranslated"
                  label="Hide untranslated series"
                  @update:model-value="updateSetting('hideUntranslated', $event)"
                />
              </div>
            </div>
          </div>
        </section>
      </div>

      <!-- 2. Preferred Tags & Filters (Full width for comfortable tag browsing) -->
      <section aria-labelledby="tags-heading" class="flex flex-col gap-gutter-sm">
        <div class="flex items-baseline justify-between gap-gutter-sm">
          <h2 id="tags-heading" class="font-title text-title-md text-on-surface">
            Preferred Tags &amp; Filters
          </h2>
          <span class="font-mono text-mono-sm text-on-surface-variant tabular-nums">
            {{ settings.preferredTagNames.length }} included · {{ settings.excludedTagNames.length }} muted
          </span>
        </div>

        <div class="rounded-lg bg-surface-container-lowest border border-outline-variant p-gutter-md flex flex-col gap-gutter-md">
          <span class="font-body text-body-sm text-on-surface-variant">
            Tap once to prefer (+), tap again to mute (−) across discovery rails, tap again to clear.
          </span>

          <!-- All Genres -->
          <div class="flex flex-col gap-gutter-xs">
            <div class="flex items-baseline justify-between">
              <span class="font-label text-label-lg text-on-surface">Genres</span>
              <span class="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                {{ genreOptions.length }}
              </span>
            </div>
            <div class="pt-gutter-xs koma-chip-row" role="group" aria-label="Genre preferences">
              <KomaChip
                v-for="tag in genreOptions"
                :key="tag"
                interactive
                :active="tagState(tag) !== 'none'"
                :variant="tagChipVariant(tag)"
                @click="cycleTagPreference(tag)"
              >
                <span>{{ tagStatePrefix(tag) }}{{ tag }}</span>
                <KomaIcon
                  v-if="tagState(tag) === 'excluded'"
                  name="block"
                  size-class="text-label-sm"
                />
              </KomaChip>
            </div>
          </div>

          <!-- All Formats -->
          <div class="flex flex-col gap-gutter-xs border-t border-outline-variant pt-gutter-sm">
            <div class="flex items-baseline justify-between">
              <span class="font-label text-label-lg text-on-surface">Formats</span>
              <span class="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                {{ formatOptions.length }}
              </span>
            </div>
            <div class="pt-gutter-xs koma-chip-row" role="group" aria-label="Format preferences">
              <KomaChip
                v-for="tag in formatOptions"
                :key="tag"
                interactive
                :active="tagState(tag) !== 'none'"
                :variant="tagChipVariant(tag)"
                @click="cycleTagPreference(tag)"
              >
                <span>{{ tagStatePrefix(tag) }}{{ tag }}</span>
                <KomaIcon
                  v-if="tagState(tag) === 'excluded'"
                  name="block"
                  size-class="text-label-sm"
                />
              </KomaChip>
            </div>
          </div>

          <!-- Content Warnings -->
          <div class="flex flex-col gap-gutter-xs border-t border-outline-variant pt-gutter-sm">
            <span class="font-label text-label-lg text-on-surface">Content warnings</span>
            <span class="font-body text-body-sm text-on-surface-variant">
              Muted tags stay hidden from discovery rails unless explicitly searched
            </span>
            <div class="pt-gutter-xs koma-chip-row" role="group" aria-label="Muted content warnings">
              <KomaChip
                v-for="tag in contentWarningOptions"
                :key="tag"
                interactive
                :active="settings.excludedTagNames.includes(tag)"
                :variant="settings.excludedTagNames.includes(tag) ? 'exclude' : 'default'"
                @click="toggleExcludedTag(tag)"
              >
                <span>{{ tag }}</span>
                <KomaIcon
                  v-if="settings.excludedTagNames.includes(tag)"
                  name="block"
                  size-class="text-label-sm"
                />
              </KomaChip>
            </div>
          </div>

          <!-- Default Sort -->
          <div class="pt-gutter-sm border-t border-outline-variant flex items-center justify-between gap-gutter-md">
            <div class="flex flex-col min-w-0">
              <span class="font-label text-label-lg text-on-surface">Default search sort</span>
              <span class="font-body text-body-sm text-on-surface-variant">Ordering for new queries</span>
            </div>
            <button
              type="button"
              class="rounded-full bg-surface-container-low border border-outline-variant px-gutter-md py-1 font-label text-label-sm text-on-surface hover:bg-surface-container transition-colors duration-state-change shrink-0"
              @click="cycleDefaultSort"
            >
              {{ defaultSortLabel }}
            </button>
          </div>
        </div>
      </section>

      <!-- Bottom Row: Default Reader & Storage/Privacy (side-by-side on desktop) -->
      <div class="koma-two-col-grid">
        <!-- 3. Default Reader Settings -->
        <section aria-labelledby="reader-heading" class="flex flex-col gap-gutter-sm">
          <div class="flex items-baseline justify-between gap-gutter-sm">
            <h2 id="reader-heading" class="font-title text-title-md text-on-surface">Default Reader</h2>
            <NuxtLink
              v-if="continueReadingList.length"
              :to="`/read/${continueReadingList[0].chapterId}`"
              class="font-label text-label-sm text-primary hover:underline shrink-0"
              @click="setActiveReaderMangaId(continueReadingList[0].mangaId)"
            >
              Preview reader
            </NuxtLink>
          </div>

          <div class="rounded-lg bg-surface-container-lowest border border-outline-variant p-gutter-md flex flex-col gap-gutter-md">
            <!-- Reading Mode -->
            <div class="flex flex-col gap-gutter-xs">
              <span class="font-label text-label-lg text-on-surface">Reading mode</span>
              <div class="grid grid-cols-3 gap-gutter-xs pt-gutter-xs" role="radiogroup" aria-label="Default reading mode">
                <button
                  v-for="opt in readerModeOptions"
                  :key="opt.value"
                  type="button"
                  role="radio"
                  :aria-checked="settings.readerMode === opt.value"
                  class="rounded-lg py-gutter-sm px-gutter-xs font-label text-label-sm text-center transition-colors duration-state-change ease-state-change"
                  :class="
                    settings.readerMode === opt.value
                      ? 'bg-primary border border-primary text-on-primary'
                      : 'bg-surface-container-low border border-outline-variant text-on-surface-variant hover:bg-surface-container'
                  "
                  @click="updateSetting('readerMode', opt.value, 'Reader defaults · Updated')"
                >
                  {{ opt.label }}
                </button>
              </div>
            </div>

            <!-- Page Fit -->
            <div class="flex flex-col gap-gutter-xs border-t border-outline-variant pt-gutter-sm">
              <span class="font-label text-label-lg text-on-surface">Page fit &amp; canvas</span>
              <div class="grid grid-cols-3 gap-gutter-xs pt-gutter-xs" role="radiogroup" aria-label="Default page fit">
                <button
                  v-for="opt in pageFitOptions"
                  :key="opt.value"
                  type="button"
                  role="radio"
                  :aria-checked="settings.pageFit === opt.value"
                  class="rounded-lg py-gutter-sm px-gutter-xs font-label text-label-sm text-center transition-colors duration-state-change ease-state-change"
                  :class="
                    settings.pageFit === opt.value
                      ? 'bg-secondary-container border border-secondary-container text-on-secondary-container'
                      : 'bg-surface-container-low border border-outline-variant text-on-surface-variant hover:bg-surface-container'
                  "
                  @click="updateSetting('pageFit', opt.value, 'Reader defaults · Updated')"
                >
                  {{ opt.label }}
                </button>
              </div>
            </div>

            <!-- Reader Switches -->
            <div class="flex flex-col divide-y divide-outline-variant border-t border-outline-variant pt-gutter-sm">
              <div class="py-gutter-sm flex items-center justify-between gap-gutter-md">
                <div class="flex flex-col min-w-0">
                  <span class="font-label text-label-lg text-on-surface">Preload next 3 pages</span>
                  <span class="font-body text-body-sm text-on-surface-variant">
                    Eliminate page-turn wait on slow links
                  </span>
                </div>
                <KomaSwitch
                  :model-value="settings.preloadPages"
                  label="Preload next 3 pages"
                  @update:model-value="updateSetting('preloadPages', $event, 'Reader defaults · Updated')"
                />
              </div>

              <div class="py-gutter-sm flex items-center justify-between gap-gutter-md">
                <div class="flex flex-col min-w-0">
                  <span class="font-label text-label-lg text-on-surface">Dark reader canvas</span>
                  <span class="font-body text-body-sm text-on-surface-variant">
                    Use deep charcoal backdrop in Reader
                  </span>
                </div>
                <KomaSwitch
                  :model-value="settings.darkReaderCanvas"
                  label="Dark reader canvas"
                  @update:model-value="updateSetting('darkReaderCanvas', $event, 'Reader defaults · Updated')"
                />
              </div>

              <div class="pt-gutter-sm flex items-center justify-between gap-gutter-md">
                <div class="flex flex-col min-w-0">
                  <span class="font-label text-label-lg text-on-surface">Data saver mode</span>
                  <span class="font-body text-body-sm text-on-surface-variant">
                    Request compressed MangaDex@Home pages
                  </span>
                </div>
                <KomaSwitch
                  :model-value="settings.dataSaver"
                  label="Data saver mode"
                  @update:model-value="updateSetting('dataSaver', $event, 'Reader defaults · Updated')"
                />
              </div>
            </div>
          </div>
        </section>

        <!-- 4. Storage, Privacy & Data -->
        <section aria-labelledby="data-heading" class="flex flex-col gap-gutter-sm">
          <div class="flex items-baseline justify-between gap-gutter-sm">
            <h2 id="data-heading" class="font-title text-title-md text-on-surface">Storage &amp; Privacy</h2>
            <span class="font-mono text-mono-sm text-on-surface-variant tabular-nums inline-flex items-center gap-gutter-xs">
              <KomaSpinner v-if="loadingStats" size="sm" class="text-primary" />
              <span>{{ formatBytes(totalDeviceCacheBytes) }} cached</span>
            </span>
          </div>

          <!-- Device Cache Card -->
          <div class="rounded-lg bg-surface-container-lowest border border-outline-variant p-gutter-md flex flex-col gap-gutter-md">
            <div class="flex items-start justify-between gap-gutter-md">
              <div class="flex items-start gap-gutter-sm min-w-0">
                <KomaIcon name="cached" size-class="text-title-md text-primary shrink-0 mt-0.5" />
                <div class="flex flex-col min-w-0">
                  <span class="font-label text-label-lg text-on-surface">Device Cache</span>
                  <span class="font-body text-body-sm text-on-surface-variant">
                    {{ cacheStatusMessage || 'Stored locally in browser cache · Expired entries auto-purge' }}
                  </span>
                </div>
              </div>
              <div class="flex items-center gap-gutter-xs shrink-0">
                <KomaSpinner v-if="loadingStats" size="sm" class="text-primary" />
                <span
                  v-else
                  class="font-mono text-mono-sm text-on-surface tabular-nums"
                >
                  {{ formatBytes(totalDeviceCacheBytes) }}
                </span>
              </div>
            </div>

            <div class="flex flex-col divide-y divide-outline-variant border-t border-outline-variant">
              <div
                v-for="stat in deviceCacheStats"
                :key="stat.type"
                class="py-gutter-sm flex items-center justify-between gap-gutter-md"
              >
                <div class="flex flex-col min-w-0">
                  <span class="font-label text-label-lg text-on-surface">{{ stat.label }}</span>
                  <span class="font-body text-body-sm text-on-surface-variant tabular-nums">
                    {{ stat.ttlLabel }} · {{ stat.entries }} {{ stat.entries === 1 ? 'item' : 'items' }}
                  </span>
                </div>
                <div class="flex items-center gap-gutter-sm shrink-0">
                  <span class="font-mono text-mono-sm text-on-surface-variant tabular-nums min-w-[54px] text-right">
                    {{ formatBytes(stat.bytes) }}
                  </span>
                  <button
                    type="button"
                    :disabled="clearingTarget !== null || loadingStats || (stat.entries === 0 && stat.bytes === 0)"
                    class="rounded-full px-gutter-md py-1 font-label text-label-sm border inline-flex items-center justify-center gap-gutter-xs transition-all duration-state-change ease-state-change active:scale-95 shrink-0"
                    :class="
                      clearingTarget !== null || loadingStats || (stat.entries === 0 && stat.bytes === 0)
                        ? 'bg-surface-container-low/60 border-outline-variant/60 text-on-surface-variant/50 cursor-not-allowed'
                        : 'bg-surface-container-low border-outline-variant text-on-surface hover:bg-surface-container'
                    "
                    @click="handleClearCache(stat.type)"
                  >
                    <KomaSpinner v-if="clearingTarget === stat.type" size="sm" />
                    <span>{{ clearingTarget === stat.type ? 'Clearing' : 'Clear' }}</span>
                  </button>
                </div>
              </div>
            </div>

            <div class="pt-gutter-sm border-t border-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
              <div class="flex flex-col min-w-0">
                <span class="font-label text-label-sm text-on-surface">Total device cache</span>
                <span class="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                  {{ formatBytes(totalDeviceCacheBytes) }} · {{ totalDeviceCacheEntries }} {{ totalDeviceCacheEntries === 1 ? 'item' : 'items' }}
                </span>
              </div>
              <button
                type="button"
                :disabled="clearingTarget !== null || loadingStats || (totalDeviceCacheEntries === 0 && totalDeviceCacheBytes === 0)"
                class="rounded-full px-gutter-md py-1.5 font-label text-label-sm border inline-flex items-center justify-center gap-gutter-xs transition-all duration-state-change ease-state-change active:scale-95 shrink-0"
                :class="
                  clearingTarget !== null || loadingStats || (totalDeviceCacheEntries === 0 && totalDeviceCacheBytes === 0)
                    ? 'bg-surface-container-low/60 border-outline-variant/60 text-on-surface-variant/50 cursor-not-allowed'
                    : 'bg-secondary-container border-secondary-container text-on-secondary-container hover:bg-surface-variant hover:border-surface-variant'
                "
                @click="handleClearCache('all')"
              >
                <KomaSpinner v-if="clearingTarget === 'all'" size="sm" />
                <span>{{ clearingTarget === 'all' ? 'Clearing…' : 'Clear all cache' }}</span>
              </button>
            </div>
          </div>

          <div class="rounded-lg bg-surface-container-lowest border border-outline-variant overflow-hidden flex flex-col divide-y divide-outline-variant">
            <NuxtLink
              to="/downloads"
              class="group p-gutter-md flex items-center justify-between gap-gutter-md hover:bg-surface-container-low active:scale-[0.99] transition-all duration-state-change ease-state-change"
            >
              <div class="flex items-center gap-gutter-md min-w-0">
                <KomaIcon name="download_for_offline" size-class="text-title-md text-primary shrink-0 transition-transform duration-surface-enter ease-spring group-hover:scale-110" />
                <div class="flex flex-col min-w-0">
                  <span class="font-label text-label-lg text-on-surface">Offline Downloads &amp; Cache</span>
                  <span class="font-body text-body-sm text-on-surface-variant">
                    {{ formatBytes(totalCachedBytes) }} / 2.0 GB cached · {{ settings.wifiOnlyDownloads ? 'Wi-Fi only' : 'Any network' }}
                  </span>
                </div>
              </div>
              <KomaIcon name="chevron_right" size-class="text-title-md text-on-surface-variant shrink-0 transition-transform duration-state-change group-hover:translate-x-0.5" />
            </NuxtLink>

            <NuxtLink
              to="/insights"
              class="group p-gutter-md flex items-center justify-between gap-gutter-md hover:bg-surface-container-low active:scale-[0.99] transition-all duration-state-change ease-state-change"
            >
              <div class="flex items-center gap-gutter-md min-w-0">
                <KomaIcon name="bar_chart" size-class="text-title-md text-primary shrink-0 transition-transform duration-surface-enter ease-spring group-hover:scale-110" />
                <div class="flex flex-col min-w-0">
                  <span class="font-label text-label-lg text-on-surface">Private Reading Insights</span>
                  <span class="font-body text-body-sm text-on-surface-variant">
                    On-device only · No telemetry
                  </span>
                </div>
              </div>
              <KomaIcon name="chevron_right" size-class="text-title-md text-on-surface-variant shrink-0 transition-transform duration-state-change group-hover:translate-x-0.5" />
            </NuxtLink>
          </div>
        </section>
      </div>

      <!-- Isolated Destructive Action -->
      <section aria-label="Reset local data" class="pt-gutter-xs pb-gutter-md">
        <button
          type="button"
          class="w-[min(100%,24rem)] rounded-lg bg-error-container text-on-error-container py-gutter-sm px-gutter-md font-label text-label-lg flex items-center justify-center gap-gutter-sm hover:opacity-90 active:scale-[0.99] transition-all duration-state-change ease-state-change"
          @click="handleClearHistory"
        >
          <KomaIcon name="delete_outline" size-class="text-title-md" />
          <span>
            {{
              clearState === 'confirm'
                ? 'Tap again to confirm clearing history'
                : clearState === 'done'
                  ? 'Reading history cleared'
                  : 'Clear local reading history'
            }}
          </span>
        </button>
      </section>
    </main>
  </div>
</template>

<script setup lang="ts">
import type { ContentRating } from '~/types/mangadex'
import type { DeviceCacheType } from '~/composables/useDeviceCache'
import type { PageFitMode, ReaderMode, SearchSortKey, ThemeMode } from '~/composables/useKomaSettings'
import { formatBytes, formatLanguageCode, pickLocalized } from '~/utils/format'
import { FALLBACK_CONTENT_TAGS, FALLBACK_FORMATS, FALLBACK_GENRES } from '~/utils/tags'

useHead({
  title: 'Koma — Settings',
})

const { $pwa } = useNuxtApp() as { $pwa?: { showInstallPrompt?: boolean; install: () => Promise<void> } }

const {
  settings,
  resolvedTheme,
  lastSavedLabel,
  updateSetting,
  toggleContentRating,
  toggleExcludedTag,
  cycleTagPreference,
  resetDefaults,
} = useKomaSettings()

const { continueReadingList, clearReadingHistory } = useKomaLibrary()
const { setActiveReaderMangaId } = useAppNavigation()
const { totalCachedBytes } = useOfflineDownloads()
const {
  stats: deviceCacheStats,
  totalBytes: totalDeviceCacheBytes,
  loadingStats,
  refreshStats,
  clearCache,
} = useDeviceCache()
const { fetchTags } = useMangaDex()

const totalDeviceCacheEntries = computed(() =>
  deviceCacheStats.value.reduce((sum, bucket) => sum + bucket.entries, 0),
)
const clearingTarget = ref<DeviceCacheType | 'all' | null>(null)
const cacheStatusMessage = ref('')
let cacheStatusTimer: ReturnType<typeof setTimeout> | null = null

async function handleClearCache(target: DeviceCacheType | 'all') {
  if (clearingTarget.value !== null) return
  clearingTarget.value = target
  if (cacheStatusTimer) {
    clearTimeout(cacheStatusTimer)
    cacheStatusTimer = null
  }
  try {
    const label =
      target === 'all'
        ? 'all device caches'
        : deviceCacheStats.value.find((s) => s.type === target)?.label || target
    await clearCache(target)
    await refreshStats()
    cacheStatusMessage.value = target === 'all' ? 'Cleared all device caches' : `Cleared ${label}`
    lastSavedLabel.value = target === 'all' ? 'Device cache · Cleared' : `${label} · Cleared`
    cacheStatusTimer = setTimeout(() => {
      cacheStatusMessage.value = ''
      cacheStatusTimer = null
    }, 3500)
  } finally {
    clearingTarget.value = null
  }
}

onBeforeUnmount(() => {
  if (cacheStatusTimer) {
    clearTimeout(cacheStatusTimer)
    cacheStatusTimer = null
  }
})

const isStandalone = computed(() => {
  if (!import.meta.client) return false
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as any).standalone === true
  )
})

const themeOptions: Array<{ value: ThemeMode; label: string; icon: string }> = [
  { value: 'light', label: 'Light', icon: 'light_mode' },
  { value: 'dark', label: 'Dark', icon: 'dark_mode' },
  { value: 'system', label: 'System', icon: 'contrast' },
]

const ratingOptions: Array<{ value: ContentRating; label: string }> = [
  { value: 'safe', label: 'Safe' },
  { value: 'suggestive', label: 'Suggestive' },
  { value: 'erotica', label: 'Erotica' },
  { value: 'pornographic', label: '18+' },
]

const genreOptions = ref<string[]>([...FALLBACK_GENRES])
const formatOptions = ref<string[]>([...FALLBACK_FORMATS])
const contentWarningOptions = ref<string[]>([...FALLBACK_CONTENT_TAGS])
const languages = ['en', 'es', 'fr', 'pt-br', 'ja']

function tagState(tag: string): 'preferred' | 'excluded' | 'none' {
  if (settings.value.preferredTagNames.includes(tag)) return 'preferred'
  if (settings.value.excludedTagNames.includes(tag)) return 'excluded'
  return 'none'
}

function tagChipVariant(tag: string): 'primary' | 'exclude' | 'default' {
  const s = tagState(tag)
  if (s === 'preferred') return 'primary'
  if (s === 'excluded') return 'exclude'
  return 'default'
}

function tagStatePrefix(tag: string): string {
  const s = tagState(tag)
  if (s === 'preferred') return '+ '
  if (s === 'excluded') return '− '
  return ''
}

onMounted(async () => {
  void refreshStats()
  try {
    const rawTags = await fetchTags()
    const genres = rawTags
      .filter((t) => t.attributes.group === 'genre')
      .map((t) => pickLocalized(t.attributes.name, 'en'))
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b))
    const formats = rawTags
      .filter((t) => t.attributes.group === 'format')
      .map((t) => pickLocalized(t.attributes.name, 'en'))
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b))
    const contentTags = rawTags
      .filter((t) => t.attributes.group === 'content')
      .map((t) => pickLocalized(t.attributes.name, 'en'))
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b))

    if (genres.length) genreOptions.value = genres
    if (formats.length) formatOptions.value = formats
    if (contentTags.length) {
      contentWarningOptions.value = Array.from(new Set([...contentTags, 'Harem']))
    }
  } catch {
    // Fallback lists are already populated
  }
})

const sortCycle: Array<{ value: SearchSortKey; label: string }> = [
  { value: 'rating', label: 'Bayesian Rating' },
  { value: 'relevance', label: 'Relevance' },
  { value: 'latestUploadedChapter', label: 'Latest Update' },
  { value: 'followedCount', label: 'Most Followed' },
]

const readerModeOptions: Array<{ value: ReaderMode; label: string }> = [
  { value: 'paged-rtl', label: 'Paged (RTL)' },
  { value: 'paged-ltr', label: 'Paged (LTR)' },
  { value: 'vertical', label: 'Vertical' },
]

const pageFitOptions: Array<{ value: PageFitMode; label: string }> = [
  { value: 'width', label: 'Fit Width' },
  { value: 'height', label: 'Fit Height' },
  { value: 'original', label: 'Original' },
]

const defaultSortLabel = computed(
  () => sortCycle.find((s) => s.value === settings.value.defaultSort)?.label || 'Bayesian Rating',
)

function ratingPillClass(rating: ContentRating): string {
  const active = settings.value.contentRatings.includes(rating)
  if (!active) {
    return 'bg-surface-container-low border border-outline-variant text-on-surface-variant hover:bg-surface-container'
  }
  if (rating === 'safe') return 'bg-primary border border-primary text-on-primary'
  if (rating === 'suggestive') return 'bg-tertiary-container border border-tertiary-container text-on-tertiary-container'
  return 'bg-error-container border border-error-container text-on-error-container'
}

function cycleLanguage() {
  const idx = languages.indexOf(settings.value.chapterLanguage)
  const next = languages[(idx + 1) % languages.length]
  updateSetting('chapterLanguage', next, `Language · ${formatLanguageCode(next)}`)
}

function cycleDefaultSort() {
  const idx = sortCycle.findIndex((s) => s.value === settings.value.defaultSort)
  const next = sortCycle[(idx + 1) % sortCycle.length]
  updateSetting('defaultSort', next.value, `Sort · ${next.label}`)
}

const clearState = ref<'idle' | 'confirm' | 'done'>('idle')
function handleClearHistory() {
  if (clearState.value === 'idle') {
    clearState.value = 'confirm'
    setTimeout(() => {
      if (clearState.value === 'confirm') clearState.value = 'idle'
    }, 3500)
    return
  }
  if (clearState.value === 'confirm') {
    clearReadingHistory()
    clearState.value = 'done'
    lastSavedLabel.value = 'Local history · Cleared'
    setTimeout(() => {
      clearState.value = 'idle'
    }, 3000)
  }
}
</script>

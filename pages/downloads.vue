<template>
  <div>
    <KomaTopBar
      title="Offline Downloads"
      :subtitle="`${formatBytes(totalCachedBytes)} / 2.0 GB cached`"
      show-back
      back-to="/"
      back-label="Back to Home"
      mono-subtitle
    >
      <template #actions>
        <button
          type="button"
          class="rounded-full bg-surface-container-low border border-outline-variant px-gutter-md py-gutter-xs font-label text-label-sm text-on-surface hover:bg-surface-container active:scale-95 transition-all duration-state-change"
          @click="togglePause"
        >
          {{ isPaused ? 'Resume' : 'Pause' }}
        </button>
      </template>
    </KomaTopBar>

    <main class="koma-main-inner pt-gutter-md">
      <div class="koma-split-layout">
        <!-- Storage & Auto-Cache Rules (sticky left column on desktop) -->
        <section
          aria-labelledby="cache-heading"
          class="koma-split-aside rounded-lg bg-surface-container-low border border-outline-variant p-gutter-md flex flex-col gap-gutter-md panel-enter"
        >
          <div class="flex items-center justify-between gap-gutter-sm">
            <h2 id="cache-heading" class="font-title text-title-sm text-on-surface">
              Cache Management
            </h2>
            <button
              type="button"
              class="font-label text-label-sm text-primary hover:underline"
              @click="handleClearRead"
            >
              {{ clearFeedback || 'Clear read chapters' }}
            </button>
          </div>

          <div class="w-full h-2 rounded-full bg-surface-container overflow-hidden">
            <div
              class="h-full rounded-full bg-primary bar-grow-x transition-all duration-surface-enter"
              :style="{ width: `${cacheUsagePercent}%` }"
            />
          </div>

          <div class="flex flex-col divide-y divide-outline-variant">
            <div class="py-gutter-sm flex items-center justify-between gap-gutter-md">
              <div class="flex flex-col">
                <span class="font-label text-label-lg text-on-surface">Auto-delete read chapters</span>
                <span class="font-body text-body-sm text-on-surface-variant">
                  Remove local cache 24h after finishing
                </span>
              </div>
              <button
                type="button"
                class="rounded-full px-gutter-sm py-0.5 font-mono text-mono-sm active:scale-95 transition-all duration-state-change"
                :class="
                  settings.autoDeleteReadCache
                    ? 'bg-primary border border-primary text-on-primary'
                    : 'bg-surface-container border border-outline-variant text-on-surface-variant'
                "
                @click="updateSetting('autoDeleteReadCache', !settings.autoDeleteReadCache)"
              >
                {{ settings.autoDeleteReadCache ? 'ON' : 'OFF' }}
              </button>
            </div>

            <div class="pt-gutter-sm flex items-center justify-between gap-gutter-md">
              <div class="flex flex-col">
                <span class="font-label text-label-lg text-on-surface">Wi-Fi only downloads</span>
                <span class="font-body text-body-sm text-on-surface-variant">
                  Pause queue on cellular data
                </span>
              </div>
              <button
                type="button"
                class="rounded-full px-gutter-sm py-0.5 font-mono text-mono-sm active:scale-95 transition-all duration-state-change"
                :class="
                  settings.wifiOnlyDownloads
                    ? 'bg-primary border border-primary text-on-primary'
                    : 'bg-surface-container border border-outline-variant text-on-surface-variant'
                "
                @click="updateSetting('wifiOnlyDownloads', !settings.wifiOnlyDownloads)"
              >
                {{ settings.wifiOnlyDownloads ? 'ON' : 'OFF' }}
              </button>
            </div>
          </div>
        </section>

        <div class="koma-split-main flex flex-col gap-gutter-xl">
          <!-- Active Download Queue -->
          <section aria-labelledby="queue-heading" class="flex flex-col gap-gutter-sm">
            <div class="flex items-baseline justify-between">
              <h2 id="queue-heading" class="font-title text-title-md text-on-surface">Download Queue</h2>
              <span class="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                {{ queue.length }} {{ queue.length === 1 ? 'active' : 'queued' }}
              </span>
            </div>

            <div
              v-if="!queue.length"
              class="rounded-lg bg-surface-container-lowest border border-outline-variant p-gutter-md flex items-center justify-between gap-gutter-md panel-enter"
            >
              <div class="flex items-center gap-gutter-sm">
                <KomaIcon name="check_circle" size-class="text-title-md text-on-surface-variant" />
                <span class="font-body text-body-sm text-on-surface-variant">
                  Queue is clear. Tap the download icon on any chapter to cache it offline.
                </span>
              </div>
            </div>

            <TransitionGroup v-else name="list" tag="div" class="flex flex-col gap-gutter-sm">
              <div
                v-for="job in queue"
                :key="job.chapterId"
                class="rounded-lg bg-surface-container-lowest border border-outline-variant overflow-hidden flex items-stretch gap-gutter-md pr-gutter-md"
              >
                <KomaCoverImage
                  :src="job.mangaCoverUrl"
                  :alt="`${job.mangaTitle} cover`"
                  container-class="w-20 min-h-[112px] border-r border-outline-variant"
                />
                <div class="py-gutter-sm flex flex-col justify-between gap-gutter-xs flex-1 min-w-0">
                  <div class="flex items-start justify-between gap-gutter-sm">
                    <div class="flex flex-col gap-gutter-xs min-w-0">
                      <h3 class="font-title text-title-sm text-on-surface line-clamp-2">
                        {{ job.mangaTitle }}
                      </h3>
                      <span class="font-body text-body-sm text-on-surface-variant">
                        Ch. {{ job.chapterNumber || '1' }} · {{ job.downloadedPages }} / {{ job.totalPages || '…' }} pages
                        <template v-if="job.status === 'paused'"> · Paused</template>
                        <template v-else-if="job.status === 'error'"> · Failed</template>
                      </span>
                    </div>
                    <div class="flex items-center gap-gutter-xs shrink-0">
                      <span class="font-mono text-mono-sm text-primary tabular-nums">
                        {{ jobPercent(job.downloadedPages, job.totalPages) }}%
                      </span>
                      <button
                        type="button"
                        aria-label="Cancel download"
                        class="inline-flex items-center justify-center w-6 h-6 rounded-full text-on-surface-variant hover:bg-surface-container active:scale-90 transition-all duration-state-change"
                        @click="cancelJob(job.chapterId)"
                      >
                        <KomaIcon name="close" size-class="text-body-sm" />
                      </button>
                    </div>
                  </div>
                  <div class="w-full h-1.5 rounded-full bg-surface-container overflow-hidden">
                    <div
                      class="h-full rounded-full bg-primary transition-all duration-state-change"
                      :style="{ width: `${jobPercent(job.downloadedPages, job.totalPages)}%` }"
                    />
                  </div>
                </div>
              </div>
            </TransitionGroup>
          </section>

          <!-- Cached Offline Series -->
          <section aria-labelledby="cached-heading" class="flex flex-col gap-gutter-sm">
            <div class="flex items-baseline justify-between">
              <h2 id="cached-heading" class="font-title text-title-md text-on-surface">Ready Offline</h2>
              <span class="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                {{ cachedSeriesGroups.length }} {{ cachedSeriesGroups.length === 1 ? 'series' : 'series' }}
              </span>
            </div>

            <KomaEmptyState
              v-if="!cachedSeriesGroups.length"
              icon="download_for_offline"
              title="No chapters cached offline yet"
              description="Cached chapters stay in local device storage so you can read on flights or subways without a connection."
            >
              <template #action>
                <NuxtLink
                  to="/"
                  class="rounded-full bg-primary border border-primary text-on-primary px-gutter-lg py-gutter-xs font-label text-label-sm hover:bg-primary-container hover:border-primary-container"
                >
                  Find a chapter to cache
                </NuxtLink>
              </template>
            </KomaEmptyState>

            <TransitionGroup v-else name="list" tag="div" class="koma-card-grid-compact">
              <div
                v-for="(group, idx) in cachedSeriesGroups"
                :key="group.mangaId"
                :style="{ '--stagger-index': idx }"
                class="stagger-item group koma-card-hover h-full rounded-lg bg-surface-container-lowest border border-outline-variant overflow-hidden flex items-stretch justify-between gap-gutter-md pr-gutter-md hover:bg-surface-container-low hover:border-outline/60"
              >
                <NuxtLink
                  :to="`/read/${group.latestChapterId}`"
                  class="flex items-stretch gap-gutter-md min-w-0 flex-1"
                  @click="setActiveReaderMangaId(group.mangaId)"
                >
                  <KomaCoverImage
                    :src="group.mangaCoverUrl"
                    :alt="`${group.mangaTitle} cover`"
                    container-class="w-20 min-h-[112px] border-r border-outline-variant"
                  />
                  <div class="py-gutter-sm flex flex-col justify-center gap-gutter-xs min-w-0">
                    <h3 class="font-title text-title-sm text-on-surface line-clamp-2 group-hover:text-primary transition-colors duration-state-change">
                      {{ group.mangaTitle }}
                    </h3>
                    <span class="font-body text-body-sm text-on-surface-variant">
                      {{ formatChapterRange(group.chapters) }} · {{ formatBytes(group.totalBytes) }}
                    </span>
                    <div class="flex flex-wrap items-center gap-1">
                      <KomaRatingBadge :rating="group.mangaContentRating" />
                      <span class="inline-flex items-center font-label text-label-sm px-gutter-sm py-0.5 rounded-full bg-surface-container-low border border-outline-variant text-on-surface-variant">
                        Offline ready
                      </span>
                    </div>
                  </div>
                </NuxtLink>

                <div class="flex items-center gap-gutter-xs self-center shrink-0">
                  <KomaIcon name="offline_pin" size-class="text-title-md text-primary" />
                  <button
                    type="button"
                    aria-label="Remove cached series"
                    class="inline-flex items-center justify-center w-8 h-8 rounded-full text-on-surface-variant hover:bg-error-container hover:text-on-error-container active:scale-90 transition-all duration-state-change"
                    @click="removeSeriesCache(group.mangaId)"
                  >
                    <KomaIcon name="delete_outline" size-class="text-title-sm" />
                  </button>
                </div>
              </div>
            </TransitionGroup>
          </section>
        </div>
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import type { CachedChapterMeta } from '~/composables/useOfflineDownloads'
import { formatBytes } from '~/utils/format'

useHead({
  title: 'Koma — Offline Downloads',
})

const { settings, updateSetting } = useKomaSettings()
const { setActiveReaderMangaId } = useAppNavigation()
const {
  queue,
  isPaused,
  totalCachedBytes,
  cacheUsagePercent,
  cachedSeriesGroups,
  togglePause,
  cancelJob,
  removeSeriesCache,
  clearReadChaptersCache,
} = useOfflineDownloads()

const clearFeedback = ref('')

function jobPercent(done: number, total: number): number {
  if (!total || total <= 0) return 0
  return Math.min(100, Math.round((done / total) * 100))
}

function formatChapterRange(chapters: CachedChapterMeta[]): string {
  if (!chapters.length) return ''
  if (chapters.length === 1) return `Ch. ${chapters[0].chapterNumber || '1'}`
  const first = chapters[0].chapterNumber || '1'
  const last = chapters[chapters.length - 1].chapterNumber || String(chapters.length)
  return `Ch. ${first}–${last} (${chapters.length} ch.)`
}

async function handleClearRead() {
  const removed = await clearReadChaptersCache()
  clearFeedback.value = removed > 0 ? `Cleared ${removed} read` : 'No read cache to clear'
  setTimeout(() => {
    clearFeedback.value = ''
  }, 2400)
}
</script>

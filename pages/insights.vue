<template>
  <div>
    <KomaTopBar
      title="Reading Insights"
      subtitle="Local-only · Private to this device"
      show-back
      back-to="/"
      back-label="Back to Home"
    >
      <template #actions>
        <span
          aria-label="Private on-device storage"
          class="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container-low text-primary border border-outline-variant"
        >
          <KomaIcon name="lock" size-class="text-title-md" />
        </span>
      </template>
    </KomaTopBar>

    <main class="koma-main-inner pt-gutter-md flex flex-col gap-gutter-xl">
      <!-- Key Private Metrics -->
      <section aria-label="Reading summary" class="koma-metric-grid">
        <div
          class="stagger-item h-full rounded-lg bg-surface-container-lowest border border-outline-variant p-gutter-md flex flex-col justify-between gap-gutter-sm"
          style="--stagger-index: 0"
        >
          <span class="font-label text-label-sm text-on-surface-variant">Current Streak</span>
          <div class="flex items-baseline gap-gutter-xs">
            <span class="font-headline koma-metric-value text-primary tabular-nums">
              {{ insights.currentStreak }}
            </span>
            <span class="font-body text-body-sm text-on-surface-variant">
              {{ insights.currentStreak === 1 ? 'day' : 'days' }}
            </span>
          </div>
          <span class="font-mono text-mono-sm text-tertiary tabular-nums">
            Best: {{ insights.bestStreak }} {{ insights.bestStreak === 1 ? 'day' : 'days' }}
          </span>
        </div>

        <div
          class="stagger-item h-full rounded-lg bg-surface-container-lowest border border-outline-variant p-gutter-md flex flex-col justify-between gap-gutter-sm"
          style="--stagger-index: 1"
        >
          <span class="font-label text-label-sm text-on-surface-variant">Chapters This Month</span>
          <div class="flex items-baseline gap-gutter-xs">
            <span class="font-headline koma-metric-value text-on-surface tabular-nums">
              {{ insights.chaptersThisMonth }}
            </span>
            <span class="font-body text-body-sm text-on-surface-variant">chapters</span>
          </div>
          <span class="font-mono text-mono-sm text-on-surface-variant tabular-nums">
            {{ insights.seriesReadThisMonth }} series read
          </span>
        </div>
      </section>

      <!-- Charts Pair (Stacked on mobile, Side-by-side on desktop) -->
      <div class="koma-two-col-grid-stretch">
        <!-- Chapters Read Per Month -->
        <section
          aria-labelledby="monthly-heading"
          class="stagger-item h-full rounded-lg bg-surface-container-lowest border border-outline-variant p-gutter-md flex flex-col justify-between gap-gutter-md"
          style="--stagger-index: 2"
        >
          <div class="flex items-baseline justify-between">
            <h2 id="monthly-heading" class="font-title text-title-sm text-on-surface">
              Chapters per Month
            </h2>
            <span class="font-mono text-mono-sm text-on-surface-variant tabular-nums">
              {{ insights.monthRangeLabel }}
            </span>
          </div>

          <div class="grid grid-cols-6 gap-gutter-sm items-end h-36 pt-gutter-sm">
            <div
              v-for="(bar, idx) in insights.monthlyChapters"
              :key="bar.label"
              class="flex flex-col items-center gap-gutter-xs h-full justify-end"
            >
              <span class="font-mono text-[11px] text-on-surface-variant tabular-nums">
                {{ bar.count }}
              </span>
              <div
                class="w-full rounded-sm bar-grow transition-all duration-surface-enter"
                :class="bar.isCurrent ? 'bg-primary' : 'bg-secondary-container'"
                :style="{
                  height: `${barHeightPx(bar.count)}px`,
                  '--stagger-index': idx,
                }"
              />
              <span
                class="font-mono text-mono-sm"
                :class="bar.isCurrent ? 'text-primary' : 'text-on-surface-variant'"
              >
                {{ bar.label }}
              </span>
            </div>
          </div>
        </section>

        <!-- Favorite Genres -->
        <section
          aria-labelledby="genres-heading"
          class="stagger-item h-full rounded-lg bg-surface-container-lowest border border-outline-variant p-gutter-md flex flex-col gap-gutter-md"
          style="--stagger-index: 3"
        >
          <h2 id="genres-heading" class="font-title text-title-sm text-on-surface">Favorite Genres</h2>

          <div v-if="insights.favoriteGenres.length" class="flex flex-col gap-gutter-sm">
            <div
              v-for="(genre, idx) in insights.favoriteGenres"
              :key="genre.name"
              class="flex flex-col gap-gutter-xs"
            >
              <div class="flex items-center justify-between">
                <span class="font-label text-label-sm text-on-surface">{{ genre.name }}</span>
                <span class="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                  {{ genre.percent }}%
                </span>
              </div>
              <div class="w-full h-1.5 rounded-full bg-surface-container overflow-hidden">
                <div
                  class="h-full rounded-full bar-grow-x transition-all duration-surface-enter"
                  :class="genreBarColor(idx)"
                  :style="{ width: `${Math.max(4, genre.percent)}%`, '--stagger-index': idx }"
                />
              </div>
            </div>
          </div>

          <p v-else class="font-body text-body-sm text-on-surface-variant">
            Read chapters or bookmark series to build your private genre profile on this device.
          </p>
        </section>
      </div>

      <!-- Local Pace Summary -->
      <section
        aria-labelledby="pace-heading"
        class="stagger-item rounded-lg bg-surface-container-lowest border border-outline-variant p-gutter-md flex flex-col gap-gutter-md"
        style="--stagger-index: 4"
      >
        <div class="flex items-center justify-between">
          <h2 id="pace-heading" class="font-title text-title-sm text-on-surface">Local Pace Index</h2>
          <span class="font-mono text-mono-sm text-on-surface-variant">Zero telemetry</span>
        </div>

        <div class="grid grid-cols-3 gap-gutter-sm divide-x divide-outline-variant">
          <div class="flex flex-col gap-gutter-xs pr-gutter-xs">
            <span class="font-mono text-title-md text-on-surface tabular-nums">
              {{ insights.totalChaptersRead }}
            </span>
            <span class="font-body text-body-sm text-on-surface-variant">Chapters read</span>
          </div>
          <div class="flex flex-col gap-gutter-xs px-gutter-sm">
            <span class="font-mono text-title-md text-on-surface tabular-nums">
              {{ insights.totalPagesRead }}
            </span>
            <span class="font-body text-body-sm text-on-surface-variant">Pages turned</span>
          </div>
          <div class="flex flex-col gap-gutter-xs pl-gutter-sm">
            <span class="font-mono text-title-md text-on-surface tabular-nums">
              {{ insights.totalLibrarySeries }}
            </span>
            <span class="font-body text-body-sm text-on-surface-variant">Saved series</span>
          </div>
        </div>
      </section>
    </main>
  </div>
</template>

<script setup lang="ts">
useHead({
  title: 'Koma — Reading Insights',
})

const { insights } = useKomaLibrary()

const maxMonthly = computed(() =>
  Math.max(1, ...insights.value.monthlyChapters.map((m) => m.count)),
)

function barHeightPx(count: number): number {
  if (count <= 0) return 8
  return Math.max(14, Math.round((count / maxMonthly.value) * 88))
}

function genreBarColor(idx: number): string {
  if (idx === 0) return 'bg-primary'
  if (idx === 1) return 'bg-secondary'
  if (idx === 2) return 'bg-tertiary'
  return 'bg-outline'
}
</script>

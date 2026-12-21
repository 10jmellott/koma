<template>
  <div>
    <KomaTopBar title="Search" subtitle="Filters · Sort &amp; rating options">
      <template #actions>
        <button
          type="button"
          :disabled="loadingRandom"
          class="group inline-flex items-center gap-gutter-xs rounded-full bg-secondary-container border border-secondary-container text-on-secondary-container px-gutter-md py-gutter-xs font-label text-label-sm active:scale-95 transition-all duration-state-change ease-state-change disabled:opacity-60"
          @click="handleSurpriseMe"
        >
          <KomaSpinner v-if="loadingRandom" size="sm" />
          <KomaIcon v-else name="shuffle" size-class="text-body-sm transition-transform duration-surface-enter ease-spring" />
          <span>{{ loadingRandom ? 'Picking…' : 'Surprise Me' }}</span>
        </button>
      </template>
    </KomaTopBar>

    <main class="px-page-margin pt-gutter-md flex flex-col gap-gutter-lg">
      <!-- Search Input, Quick Filters & Collapsible Filter Options -->
      <section aria-label="Advanced filters" class="flex flex-col gap-gutter-md">
        <!-- Search Input & Exposed Quick Filters -->
        <div class="flex flex-col gap-gutter-sm">
          <div class="relative flex items-center">
            <KomaIcon
              name="search"
              size-class="text-title-md text-on-surface-variant absolute left-3 pointer-events-none"
            />
            <input
              id="search-input"
              v-model="query"
              type="search"
              aria-label="Search manga titles"
              placeholder="Search titles or filter by tags..."
              class="w-full rounded-lg bg-surface-container-lowest border border-outline-variant pl-10 pr-10 py-gutter-sm font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-1 focus:ring-primary transition-all duration-state-change"
              @keydown.enter="runSearch(1)"
            >
            <Transition name="fade-scale">
              <button
                v-if="query"
                type="button"
                aria-label="Clear search query"
                class="absolute right-2.5 inline-flex items-center justify-center w-6 h-6 rounded-full text-on-surface-variant active:scale-90 transition-all duration-state-change"
                @click="query = ''; runSearch(1)"
              >
                <KomaIcon name="close" size-class="text-body-md" />
              </button>
            </Transition>
          </div>

          <div
            role="group"
            aria-label="Quick filters"
            class="flex flex-wrap items-center gap-1.5"
          >
            <KomaChip
              interactive
              :active="isCompletedSelected"
              :variant="isCompletedSelected ? 'primary' : 'default'"
              @click="toggleCompletedFilter"
            >
              <KomaIcon name="task_alt" :filled="isCompletedSelected" size-class="text-body-sm" />
              <span>Completed</span>
            </KomaChip>
          </div>
        </div>

        <!-- Filter Options Panel (starts collapsed; embeds Filters / Tags as a section) -->
        <div
          aria-labelledby="filter-options-heading"
          class="rounded-lg bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm flex flex-col transition-colors duration-state-change"
        >
          <div
            class="flex items-center justify-between gap-gutter-sm transition-all duration-surface-enter"
            :class="optionsExpanded ? 'border-b border-outline-variant pb-gutter-sm' : ''"
          >
            <button
              type="button"
              :aria-expanded="optionsExpanded"
              aria-controls="filter-options-body"
              class="flex-1 flex items-center gap-gutter-xs text-left min-w-0 active:scale-[0.99] transition-transform duration-state-change"
              @click="optionsExpanded = !optionsExpanded"
            >
              <KomaIcon name="tune" size-class="text-title-sm text-on-surface shrink-0" />
              <h2 id="filter-options-heading" class="font-title text-title-sm text-on-surface shrink-0">
                Filter Options
              </h2>
              <span class="font-mono text-mono-sm text-primary tabular-nums truncate ml-1">
                {{ activeFilterCount }} active
              </span>
              <KomaIcon
                name="expand_more"
                size-class="text-title-sm text-on-surface-variant transition-transform duration-surface-enter ease-spring shrink-0"
                :class="optionsExpanded ? 'rotate-180' : ''"
              />
            </button>
            <button
              type="button"
              class="font-label text-label-sm text-primary active:scale-95 transition-transform duration-state-change shrink-0"
              @click="resetAllFilters"
            >
              Reset all
            </button>
          </div>

          <KomaCollapse :open="optionsExpanded">
            <div
              id="filter-options-body"
              class="pt-gutter-md pb-gutter-xs flex flex-col gap-gutter-md"
            >
              <!-- Sort By -->
              <div class="flex flex-col gap-gutter-xs">
                <span class="font-label text-label-sm text-on-surface-variant">Sort by</span>
                <div class="flex flex-wrap gap-1.5">
                  <KomaChip
                    v-for="opt in sortOptions"
                    :key="opt.value"
                    interactive
                    :active="sortBy === opt.value"
                    :variant="sortBy === opt.value ? 'primary' : 'default'"
                    @click="sortBy = opt.value"
                  >
                    {{ opt.label }}
                  </KomaChip>
                </div>
              </div>

              <!-- Content Rating & Publication Status -->
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <div class="flex flex-col gap-gutter-xs">
                  <span class="font-label text-label-sm text-on-surface-variant">Content rating</span>
                  <div class="flex flex-wrap gap-1.5">
                    <KomaChip
                      v-for="opt in ratingOptions"
                      :key="opt.value"
                      interactive
                      :active="selectedRatings.includes(opt.value)"
                      :variant="selectedRatings.includes(opt.value) ? 'secondary' : 'default'"
                      @click="toggleMulti(selectedRatings, opt.value)"
                    >
                      {{ opt.label }}
                    </KomaChip>
                  </div>
                </div>

                <div class="flex flex-col gap-gutter-xs">
                  <span class="font-label text-label-sm text-on-surface-variant">Status</span>
                  <div class="flex flex-wrap gap-1.5">
                    <KomaChip
                      v-for="opt in statusOptions"
                      :key="opt.value"
                      interactive
                      :active="selectedStatuses.includes(opt.value)"
                      :variant="selectedStatuses.includes(opt.value) ? 'secondary' : 'default'"
                      @click="toggleMulti(selectedStatuses, opt.value)"
                    >
                      {{ opt.label }}
                    </KomaChip>
                  </div>
                </div>
              </div>

              <!-- Demographic -->
              <div class="flex flex-col gap-gutter-xs">
                <span class="font-label text-label-sm text-on-surface-variant">Demographic</span>
                <div class="flex flex-wrap gap-1.5">
                  <KomaChip
                    v-for="opt in demographicOptions"
                    :key="opt.value"
                    interactive
                    :active="selectedDemographics.includes(opt.value)"
                    :variant="selectedDemographics.includes(opt.value) ? 'secondary' : 'default'"
                    @click="toggleMulti(selectedDemographics, opt.value)"
                  >
                    {{ opt.label }}
                  </KomaChip>
                </div>
              </div>

              <!-- Embedded Filters (Genres, Formats, Themes & Content) -->
              <div class="pt-gutter-sm border-t border-outline-variant flex flex-col gap-gutter-sm">
                <div class="flex items-center justify-between gap-gutter-sm">
                  <button
                    type="button"
                    :aria-expanded="tagsExpanded"
                    aria-controls="filters-body"
                    class="flex-1 flex items-center gap-gutter-sm text-left min-w-0"
                    @click="tagsExpanded = !tagsExpanded"
                  >
                    <span class="font-label text-label-sm text-on-surface-variant">Filters</span>
                    <span class="font-mono text-mono-sm text-primary tabular-nums truncate">
                      {{ activeTagCount }} active · {{ includedTagsMode }}
                    </span>
                  </button>

                  <div class="flex items-center gap-gutter-xs shrink-0">
                    <button
                      type="button"
                      class="rounded-full bg-surface-container-low border border-outline-variant px-gutter-sm py-0.5 font-mono text-mono-sm text-on-surface-variant active:scale-95 transition-all duration-state-change"
                      @click="includedTagsMode = includedTagsMode === 'AND' ? 'OR' : 'AND'"
                    >
                      {{ includedTagsMode }}
                    </button>
                    <button
                      type="button"
                      aria-label="Toggle tag filters"
                      class="inline-flex items-center justify-center text-on-surface-variant"
                      @click="tagsExpanded = !tagsExpanded"
                    >
                      <KomaIcon
                        name="expand_more"
                        size-class="text-title-md transition-transform duration-surface-enter ease-spring"
                        :class="tagsExpanded ? 'rotate-180' : ''"
                      />
                    </button>
                  </div>
                </div>

                <KomaCollapse :open="tagsExpanded">
                  <div
                    id="filters-body"
                    class="pt-gutter-xs flex flex-col gap-gutter-md"
                  >
                    <div class="flex items-center justify-between gap-gutter-sm flex-wrap">
                      <span class="font-body text-body-sm text-on-surface-variant">
                        Tap once to include (+), twice to exclude (−), again to clear.
                      </span>
                      <button
                        v-if="settings.preferredTagNames.length && allTags.length"
                        type="button"
                        class="font-label text-label-sm text-primary shrink-0"
                        @click="applyPreferredTags"
                      >
                        Apply preferred ({{ settings.preferredTagNames.length }})
                      </button>
                    </div>

                    <div v-if="loadingTags && !allTags.length" class="flex items-center py-gutter-xs">
                      <KomaSpinner size="sm" label="Loading tags…" class="text-primary" />
                    </div>

                    <!-- All Genres -->
                    <div class="flex flex-col gap-gutter-xs">
                      <div class="flex items-baseline justify-between">
                        <span class="font-label text-label-sm text-on-surface">Genres</span>
                        <span class="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                          {{ genreTags.length }}
                        </span>
                      </div>
                      <div class="flex flex-wrap gap-1.5">
                        <button
                          v-for="tag in genreTags"
                          :key="tag.id"
                          type="button"
                          :aria-pressed="tagState(tag.id) !== 'default'"
                          class="inline-flex items-center gap-1 rounded-full px-gutter-md py-gutter-xs font-label text-label-sm select-none transition-all duration-state-change ease-spring active:scale-[0.94]"
                          :class="tagChipClass(tag.id)"
                          @click="cycleTag(tag.id)"
                        >
                          <span>{{ tagChipPrefix(tag.id) }}{{ tag.name }}</span>
                        </button>
                      </div>
                    </div>

                    <!-- All Formats -->
                    <div class="flex flex-col gap-gutter-xs border-t border-outline-variant pt-gutter-sm">
                      <div class="flex items-baseline justify-between">
                        <span class="font-label text-label-sm text-on-surface">Formats</span>
                        <span class="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                          {{ formatTags.length }}
                        </span>
                      </div>
                      <div class="flex flex-wrap gap-1.5">
                        <button
                          v-for="tag in formatTags"
                          :key="tag.id"
                          type="button"
                          :aria-pressed="tagState(tag.id) !== 'default'"
                          class="inline-flex items-center gap-1 rounded-full px-gutter-md py-gutter-xs font-label text-label-sm select-none transition-all duration-state-change ease-spring active:scale-[0.94]"
                          :class="tagChipClass(tag.id)"
                          @click="cycleTag(tag.id)"
                        >
                          <span>{{ tagChipPrefix(tag.id) }}{{ tag.name }}</span>
                        </button>
                      </div>
                    </div>

                    <!-- Themes & Content (Expandable) -->
                    <div
                      v-if="otherTags.length"
                      class="flex flex-col gap-gutter-xs border-t border-outline-variant pt-gutter-sm"
                    >
                      <button
                        type="button"
                        class="flex items-center justify-between text-left"
                        @click="showThemes = !showThemes"
                      >
                        <span class="font-label text-label-sm text-on-surface-variant">
                          {{ showThemes ? 'Hide themes & content' : `Show themes & content (${otherTags.length})` }}
                        </span>
                        <KomaIcon
                          name="expand_more"
                          size-class="text-title-sm text-on-surface-variant transition-transform duration-surface-enter ease-spring"
                          :class="showThemes ? 'rotate-180' : ''"
                        />
                      </button>
                      <KomaCollapse :open="showThemes">
                        <div class="pt-gutter-xs flex flex-wrap gap-1.5">
                          <button
                            v-for="tag in otherTags"
                            :key="tag.id"
                            type="button"
                            :aria-pressed="tagState(tag.id) !== 'default'"
                            class="inline-flex items-center gap-1 rounded-full px-gutter-md py-gutter-xs font-label text-label-sm select-none transition-all duration-state-change ease-spring active:scale-[0.94]"
                            :class="tagChipClass(tag.id)"
                            @click="cycleTag(tag.id)"
                          >
                            <span>{{ tagChipPrefix(tag.id) }}{{ tag.name }}</span>
                          </button>
                        </div>
                      </KomaCollapse>
                    </div>
                  </div>
                </KomaCollapse>
              </div>

              <!-- Toggles & Apply -->
              <div class="pt-gutter-sm border-t border-outline-variant flex items-center justify-between gap-gutter-sm">
                <div class="flex items-center gap-gutter-sm">
                  <KomaSwitch v-model="translatedOnly" label="Translated chapters only" />
                  <span class="font-label text-label-sm text-on-surface-variant">
                    {{ settings.chapterLanguage.toUpperCase() }} translated only
                  </span>
                </div>
                <button
                  type="button"
                  :disabled="loading"
                  class="inline-flex items-center gap-gutter-xs rounded-full bg-primary border border-primary text-on-primary px-gutter-lg py-gutter-xs font-label text-label-sm active:scale-95 transition-all duration-state-change shrink-0 disabled:opacity-75"
                  @click="runSearch(1)"
                >
                  <KomaSpinner v-if="loading" size="sm" />
                  <span>Apply ({{ activeFilterCount }})</span>
                </button>
              </div>
            </div>
          </KomaCollapse>
        </div>
      </section>

      <!-- Filtered Results -->
      <section aria-labelledby="results-heading" class="flex flex-col gap-gutter-sm">
        <div class="flex items-center justify-between gap-gutter-sm">
          <h2 id="results-heading" class="font-title text-title-md text-on-surface">Matches</h2>
          <div class="flex items-center gap-gutter-xs">
            <KomaSpinner v-if="loading" size="sm" class="text-primary" />
            <span class="font-mono text-mono-sm text-on-surface-variant tabular-nums">
              {{ matchesCountLabel }}
            </span>
          </div>
        </div>

        <div class="flex flex-col gap-gutter-sm">
          <template v-if="loading">
            <KomaSkeletonRow v-for="n in 4" :key="n" cover-width-class="w-24 min-h-[120px]" />
          </template>

          <KomaEmptyState
            v-else-if="errorMsg"
            icon="cloud_off"
            title="Search request failed"
            :description="errorMsg"
          >
            <template #action>
              <button
                type="button"
                class="rounded-full bg-primary border border-primary text-on-primary px-gutter-lg py-gutter-xs font-label text-label-sm"
                @click="runSearch(page)"
              >
                Retry search
              </button>
            </template>
          </KomaEmptyState>

          <KomaEmptyState
            v-else-if="!results.length"
            icon="search_off"
            title="No manga found"
            description="Try broadening your title search, removing excluded tags, or switching tag mode to OR."
          >
            <template #action>
              <button
                type="button"
                class="rounded-full bg-secondary-container border border-secondary-container text-on-secondary-container px-gutter-lg py-gutter-xs font-label text-label-sm"
                @click="resetAllFilters"
              >
                Reset filters
              </button>
            </template>
          </KomaEmptyState>

          <template v-else>
            <KomaMangaRowCard
              v-for="(manga, idx) in results"
              :key="manga.id"
              :to="`/manga/${manga.id}`"
              :title="manga.title"
              :cover-url="manga.coverUrl"
              cover-width-class="w-24 min-h-[128px]"
              :content-rating="manga.contentRating"
              :tags="manga.tags.filter((t) => t.group === 'genre' || t.group === 'theme').map((t) => t.name)"
              :max-tags="4"
              :footer-text="buildFooterMeta(manga)"
              :style="{ '--stagger-index': idx }"
              class="stagger-item"
            >
              <template #top-right>
                <span class="font-mono text-mono-sm text-tertiary tabular-nums shrink-0">
                  {{ formatRating(manga.bayesianRating) }}
                </span>
              </template>
            </KomaMangaRowCard>

            <KomaPagination
              :page="page"
              :page-size="pageSize"
              :total="total"
              label-mode="pages"
              aria-label="Search result pages"
              @update:page="onPageChange"
            />
          </template>
        </div>
      </section>
    </main>
  </div>
</template>

<script setup lang="ts">
import type { ContentRating, Demographic, NormalizedManga, PublicationStatus } from '~/types/mangadex'
import {
  formatLanguageCode,
  formatRating,
  formatStatus,
  pickLocalized,
} from '~/utils/format'

useHead({
  title: 'Koma — Search',
})

const route = useRoute()
const router = useRouter()
const { settings } = useKomaSettings()
const { searchManga, fetchTags, fetchRandomManga } = useMangaDex()

interface SearchPageState {
  query: string
  tagsExpanded: boolean
  optionsExpanded: boolean
  showThemes: boolean
  sortBy: 'rating' | 'relevance' | 'latestUploadedChapter' | 'followedCount'
  selectedRatings: ContentRating[]
  selectedStatuses: PublicationStatus[]
  selectedDemographics: Demographic[]
  translatedOnly: boolean
  includedTagIds: string[]
  excludedTagIds: string[]
  includedTagsMode: 'AND' | 'OR'
  allTags: Array<{ id: string; name: string; group: string }>
  results: NormalizedManga[]
  total: number
  page: number
  initialized: boolean
  defaultsApplied: boolean
}

const searchState = useState<SearchPageState>('koma:searchPageState', () => ({
  query: '',
  tagsExpanded: false,
  optionsExpanded: false,
  showThemes: false,
  sortBy: settings.value.defaultSort,
  selectedRatings: [...settings.value.contentRatings],
  selectedStatuses: [],
  selectedDemographics: [],
  translatedOnly: settings.value.hideUntranslated,
  includedTagIds: [],
  excludedTagIds: [],
  includedTagsMode: 'AND',
  allTags: [],
  results: [],
  total: 0,
  page: 1,
  initialized: false,
  defaultsApplied: false,
}))

const query = computed({
  get: () => searchState.value.query,
  set: (v: string) => { searchState.value.query = v },
})
const tagsExpanded = computed({
  get: () => searchState.value.tagsExpanded,
  set: (v: boolean) => { searchState.value.tagsExpanded = v },
})
const optionsExpanded = computed({
  get: () => searchState.value.optionsExpanded,
  set: (v: boolean) => { searchState.value.optionsExpanded = v },
})
const loadingRandom = ref(false)

const sortOptions = [
  { value: 'rating' as const, label: 'Top rated' },
  { value: 'relevance' as const, label: 'Relevance' },
  { value: 'latestUploadedChapter' as const, label: 'Latest update' },
  { value: 'followedCount' as const, label: 'Most followed' },
]

const ratingOptions: Array<{ value: ContentRating; label: string }> = [
  { value: 'safe', label: 'Safe' },
  { value: 'suggestive', label: 'Suggestive' },
  { value: 'erotica', label: 'Erotica' },
  { value: 'pornographic', label: '18+' },
]

const statusOptions: Array<{ value: PublicationStatus; label: string }> = [
  { value: 'ongoing', label: 'Ongoing' },
  { value: 'completed', label: 'Completed' },
  { value: 'hiatus', label: 'Hiatus' },
  { value: 'cancelled', label: 'Cancelled' },
]

const demographicOptions: Array<{ value: Demographic; label: string }> = [
  { value: 'seinen', label: 'Seinen' },
  { value: 'shounen', label: 'Shounen' },
  { value: 'shoujo', label: 'Shoujo' },
  { value: 'josei', label: 'Josei' },
]

const sortBy = computed({
  get: () => searchState.value.sortBy,
  set: (v: 'rating' | 'relevance' | 'latestUploadedChapter' | 'followedCount') => { searchState.value.sortBy = v },
})
const selectedRatings = computed({
  get: () => searchState.value.selectedRatings,
  set: (v: ContentRating[]) => { searchState.value.selectedRatings = v },
})
const selectedStatuses = computed({
  get: () => searchState.value.selectedStatuses,
  set: (v: PublicationStatus[]) => { searchState.value.selectedStatuses = v },
})
const selectedDemographics = computed({
  get: () => searchState.value.selectedDemographics,
  set: (v: Demographic[]) => { searchState.value.selectedDemographics = v },
})
const translatedOnly = computed({
  get: () => searchState.value.translatedOnly,
  set: (v: boolean) => { searchState.value.translatedOnly = v },
})
const includedTagIds = computed({
  get: () => searchState.value.includedTagIds,
  set: (v: string[]) => { searchState.value.includedTagIds = v },
})
const excludedTagIds = computed({
  get: () => searchState.value.excludedTagIds,
  set: (v: string[]) => { searchState.value.excludedTagIds = v },
})
const includedTagsMode = computed({
  get: () => searchState.value.includedTagsMode,
  set: (v: 'AND' | 'OR') => { searchState.value.includedTagsMode = v },
})

const allTags = computed({
  get: () => searchState.value.allTags,
  set: (v: Array<{ id: string; name: string; group: string }>) => { searchState.value.allTags = v },
})
const loadingTags = ref(searchState.value.allTags.length === 0)
const showThemes = computed({
  get: () => searchState.value.showThemes,
  set: (v: boolean) => { searchState.value.showThemes = v },
})
const results = computed({
  get: () => searchState.value.results,
  set: (v: NormalizedManga[]) => { searchState.value.results = v },
})
const total = computed({
  get: () => searchState.value.total,
  set: (v: number) => { searchState.value.total = v },
})
const page = computed({
  get: () => searchState.value.page,
  set: (v: number) => { searchState.value.page = v },
})
const pageSize = 10
const loading = ref(!searchState.value.initialized)
const errorMsg = ref('')

const genreTags = computed(() =>
  allTags.value
    .filter((t) => t.group === 'genre')
    .sort((a, b) => a.name.localeCompare(b.name)),
)

const formatTags = computed(() =>
  allTags.value
    .filter((t) => t.group === 'format')
    .sort((a, b) => a.name.localeCompare(b.name)),
)

const otherTags = computed(() =>
  allTags.value
    .filter((t) => t.group === 'theme' || t.group === 'content')
    .sort((a, b) => a.name.localeCompare(b.name)),
)

function applyPreferredTags() {
  if (!allTags.value.length) return
  searchState.value.defaultsApplied = true
  const prefSet = new Set(settings.value.preferredTagNames.map((n) => n.toLowerCase()))
  const matchedIds = allTags.value
    .filter((t) => prefSet.has(t.name.toLowerCase()))
    .map((t) => t.id)
  const matchedSet = new Set(matchedIds)
  includedTagIds.value = Array.from(new Set([...includedTagIds.value, ...matchedIds]))
  excludedTagIds.value = excludedTagIds.value.filter((id) => !matchedSet.has(id))
  runSearch(1)
}

const activeTagCount = computed(() => includedTagIds.value.length + excludedTagIds.value.length)

const activeFilterCount = computed(
  () =>
    selectedRatings.value.length +
    selectedStatuses.value.length +
    selectedDemographics.value.length +
    activeTagCount.value,
)

const matchesCountLabel = computed(() => {
  if (loading.value) return 'Searching…'
  if (total.value === 0) return '0 series'
  const start = (page.value - 1) * pageSize + 1
  const end = Math.min(total.value, page.value * pageSize)
  return `${start}–${end} of ${total.value} series`
})

const isCompletedSelected = computed(() => selectedStatuses.value.includes('completed'))

function toggleMulti<T>(arr: T[], value: T) {
  const idx = arr.indexOf(value)
  if (idx >= 0) {
    arr.splice(idx, 1)
  } else {
    arr.push(value)
  }
}

function toggleCompletedFilter() {
  toggleMulti(selectedStatuses.value, 'completed')
  runSearch(1)
}

type TagFilterState = 'default' | 'included' | 'excluded'

function tagState(id: string): TagFilterState {
  if (includedTagIds.value.includes(id)) return 'included'
  if (excludedTagIds.value.includes(id)) return 'excluded'
  return 'default'
}

function cycleTag(id: string) {
  searchState.value.defaultsApplied = true
  const currentState = tagState(id)
  const nextIncluded = includedTagIds.value.filter((tagId) => tagId !== id)
  const nextExcluded = excludedTagIds.value.filter((tagId) => tagId !== id)

  if (currentState === 'default') {
    includedTagIds.value = [...nextIncluded, id]
    excludedTagIds.value = nextExcluded
  } else if (currentState === 'included') {
    includedTagIds.value = nextIncluded
    excludedTagIds.value = [...nextExcluded, id]
  } else {
    includedTagIds.value = nextIncluded
    excludedTagIds.value = nextExcluded
  }
}

function tagChipPrefix(id: string): string {
  const state = tagState(id)
  if (state === 'included') return '+ '
  if (state === 'excluded') return '− '
  return ''
}

function tagChipClass(id: string): string {
  const state = tagState(id)
  if (state === 'included') {
    return 'bg-primary border border-primary text-on-primary'
  }
  if (state === 'excluded') {
    return 'bg-error-container border border-error-container text-on-error-container'
  }
  return 'bg-surface-container-lowest border border-outline-variant text-on-surface-variant'
}

function buildFooterMeta(manga: NormalizedManga): string {
  const parts = [formatStatus(manga.status)]
  const lang = settings.value.chapterLanguage
  if (manga.availableLanguages.includes(lang)) {
    parts.push(formatLanguageCode(lang))
  } else if (manga.availableLanguages.length) {
    parts.push(formatLanguageCode(manga.availableLanguages[0]))
  }
  if (manga.lastChapter) parts.push(`Ch. ${manga.lastChapter}`)
  return parts.join(' · ')
}

async function runSearch(targetPage = 1) {
  page.value = targetPage
  loading.value = true
  errorMsg.value = ''
  try {
    const res = await searchManga({
      title: query.value,
      limit: pageSize,
      offset: (targetPage - 1) * pageSize,
      contentRatings: selectedRatings.value,
      statuses: selectedStatuses.value,
      demographics: selectedDemographics.value,
      includedTagIds: includedTagIds.value,
      includedTagsMode: includedTagsMode.value,
      excludedTagIds: excludedTagIds.value,
      translatedLanguage: settings.value.chapterLanguage,
      hasAvailableChapters: translatedOnly.value,
      orderBy: sortBy.value,
      orderDir: 'desc',
    })
    results.value = res.items
    total.value = res.total
    searchState.value.initialized = true
  } catch (err: any) {
    errorMsg.value = err?.message || 'Unable to fetch search results.'
  } finally {
    loading.value = false
  }
}

function resetAllFilters() {
  searchState.value.defaultsApplied = true
  if (debounceTimer) {
    clearTimeout(debounceTimer)
    debounceTimer = null
  }
  if (query.value) {
    skipNextQueryWatch = true
    query.value = ''
  }
  sortBy.value = settings.value.defaultSort
  selectedRatings.value = [...settings.value.contentRatings]
  selectedStatuses.value = []
  selectedDemographics.value = []
  includedTagIds.value = []
  excludedTagIds.value = []
  translatedOnly.value = settings.value.hideUntranslated
  runSearch(1)
}

function onPageChange(nextPage: number) {
  runSearch(nextPage)
  if (import.meta.client) {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

async function handleSurpriseMe() {
  if (loadingRandom.value) return
  loadingRandom.value = true
  try {
    const random = await fetchRandomManga({
      contentRatings: selectedRatings.value,
      excludedTagIds: excludedTagIds.value,
    })
    await router.push(`/manga/${random.id}`)
  } catch {
    errorMsg.value = 'Could not fetch a random series right now.'
  } finally {
    loadingRandom.value = false
  }
}

let debounceTimer: ReturnType<typeof setTimeout> | null = null
let skipNextQueryWatch = false
watch(query, () => {
  if (skipNextQueryWatch) {
    skipNextQueryWatch = false
    return
  }
  if (debounceTimer) clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => {
    runSearch(1)
  }, 380)
})

onMounted(async () => {
  if (!allTags.value.length) {
    loadingTags.value = true
    try {
      const rawTags = await fetchTags()
      allTags.value = rawTags.map((t) => ({
        id: t.id,
        name: pickLocalized(t.attributes.name, 'en'),
        group: t.attributes.group,
      }))
    } catch {
      // Tags are optional if API temporarily blips
    } finally {
      loadingTags.value = false
    }
  } else {
    loadingTags.value = false
  }

  const queryParam = typeof route.query.q === 'string' ? route.query.q : ''
  const tagParam = typeof route.query.tag === 'string' ? route.query.tag : ''
  const statusParam = typeof route.query.status === 'string' ? route.query.status.toLowerCase() : ''
  let needsFreshSearch = !searchState.value.initialized
  let shouldStripQuery = false

  if (queryParam && queryParam !== query.value) {
    skipNextQueryWatch = true
    query.value = queryParam
    needsFreshSearch = true
  }

  if (tagParam) {
    const found = allTags.value.find((t) => t.name.toLowerCase() === tagParam.toLowerCase())
    if (found) {
      includedTagIds.value = [found.id]
      excludedTagIds.value = excludedTagIds.value.filter((id) => id !== found.id)
      optionsExpanded.value = true
      tagsExpanded.value = true
      if (found.group === 'theme' || found.group === 'content') {
        showThemes.value = true
      }
      needsFreshSearch = true
    }
    shouldStripQuery = true
  }

  if (statusParam) {
    const validStatuses: PublicationStatus[] = ['ongoing', 'completed', 'hiatus', 'cancelled']
    if (validStatuses.includes(statusParam as PublicationStatus)) {
      selectedStatuses.value = [statusParam as PublicationStatus]
      needsFreshSearch = true
    }
    shouldStripQuery = true
  }

  if (shouldStripQuery) {
    // Strip one-shot query params so returning later preserves user edits
    router.replace({ path: '/search' })
  }

  if (!searchState.value.defaultsApplied && allTags.value.length) {
    searchState.value.defaultsApplied = true
    if (settings.value.excludedTagNames.length) {
      const excSet = new Set(settings.value.excludedTagNames.map((n) => n.toLowerCase()))
      const seededExcluded = allTags.value
        .filter((t) => excSet.has(t.name.toLowerCase()) && !includedTagIds.value.includes(t.id))
        .map((t) => t.id)
      const nextExcluded = Array.from(new Set([...excludedTagIds.value, ...seededExcluded]))
      if (nextExcluded.length !== excludedTagIds.value.length) {
        excludedTagIds.value = nextExcluded
        needsFreshSearch = true
      }
    }
  }

  if (needsFreshSearch) {
    await runSearch(1)
  } else {
    loading.value = false
  }
})
</script>

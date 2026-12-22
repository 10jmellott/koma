<template>
  <section aria-labelledby="chapters-heading" class="flex flex-col gap-3.5">
    <!-- Section Header + Compact Controls -->
    <div class="flex flex-wrap items-center gap-2">
      <div class="flex items-center gap-2 shrink-0">
        <h2 id="chapters-heading" class="font-title text-title-md tracking-tight text-on-surface">
          Chapters
        </h2>
        <KomaSpinner v-if="loading" size="sm" class="text-primary" />
        <span
          v-else
          class="px-2 py-0.5 rounded-full bg-surface-container font-mono text-mono-sm text-on-surface-variant tabular-nums"
        >
          {{ chapterCount }}
        </span>
      </div>

      <!-- Drops to its own row when a long group name leaves no room beside the heading -->
      <div class="ml-auto flex items-center gap-1.5 shrink-0">
        <!-- Compact Scanlation Group Popover Trigger -->
        <template v-if="availableGroups.length > 1">
          <button
            ref="filterTriggerRef"
            :id="triggerId"
            type="button"
            :popovertarget="popoverId"
            popovertargetaction="toggle"
            aria-haspopup="true"
            :aria-expanded="filterOpen"
            :aria-label="filterTriggerAriaLabel"
            class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-surface-container-low border border-outline-variant font-label text-label-sm text-on-surface active:scale-95 transition-all duration-state-change focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            @click="handleFilterTriggerClick"
          >
            <span class="text-on-surface-variant">Group</span>
            <span class="text-on-surface-variant" aria-hidden="true">·</span>
            <span class="text-primary max-w-[96px] truncate">
              {{ preferredGroupName || 'Auto' }}
            </span>
            <KomaIcon
              name="expand_more"
              size-class="text-[15px] text-on-surface-variant transition-transform duration-surface-enter ease-spring"
              :class="filterOpen ? 'rotate-180' : ''"
            />
          </button>

          <!-- Immediately after its trigger so browsers add no implicit aria-details -->
          <div
            ref="filterPopoverRef"
            :id="popoverId"
            popover="auto"
            :class="['koma-chapter-popover', filterOpen && !hasPopoverApi ? ':popover-open' : '']"
            :style="fallbackPopoverStyle"
            @toggle="handlePopoverToggle"
          >
            <div
              role="region"
              :aria-labelledby="triggerId"
              class="w-64 max-w-[calc(100vw-2rem)] max-h-[min(50vh,20rem)] overflow-y-auto koma-scroll rounded-xl bg-surface-container-lowest border border-outline-variant shadow-lg p-gutter-md flex flex-col gap-gutter-xs"
            >
              <span class="font-label text-label-sm text-on-surface-variant">Scanlation group</span>
              <div role="radiogroup" aria-label="Preferred scanlation group" class="flex flex-col gap-0.5">
                <button
                  v-for="(opt, idx) in groupOptions"
                  :key="opt.id ?? '__auto__'"
                  :ref="(el) => setRadioRef(el, idx)"
                  type="button"
                  role="radio"
                  :tabindex="idx === activeGroupIndex ? 0 : -1"
                  :aria-checked="idx === activeGroupIndex"
                  class="w-full px-2.5 py-2 rounded-md flex items-center justify-between gap-2 text-left font-label text-label-sm active:scale-[0.98] transition-all duration-state-change focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  :class="
                    idx === activeGroupIndex
                      ? 'bg-primary/15 text-primary'
                      : 'text-on-surface'
                  "
                  @click="handleSelectGroup(opt.id, opt.id ? opt.name : null, true)"
                  @keydown="handleRadioKeydown($event, idx)"
                >
                  <span class="truncate">{{ opt.name }}</span>
                  <span class="flex items-center gap-1.5 shrink-0">
                    <span
                      v-if="opt.count !== null"
                      class="font-mono text-mono-sm tabular-nums"
                      :class="idx === activeGroupIndex ? 'text-primary/90' : 'text-on-surface-variant'"
                    >
                      {{ opt.count }}
                    </span>
                    <KomaIcon
                      v-if="idx === activeGroupIndex"
                      name="check"
                      size-class="text-[16px]"
                    />
                  </span>
                </button>
              </div>
            </div>
          </div>
        </template>

        <!-- Sort Toggle Pill -->
        <button
          type="button"
          :aria-label="
            reverseChapters
              ? 'Sorted oldest first. Switch to newest first'
              : 'Sorted newest first. Switch to oldest first'
          "
          class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-surface-container-low border border-outline-variant font-label text-label-sm text-on-surface active:scale-95 transition-all duration-state-change focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          @click="emit('toggle-sort')"
        >
          <KomaIcon
            name="swap_vert"
            size-class="text-[15px] text-on-surface-variant transition-transform duration-surface-enter ease-spring"
            :class="reverseChapters ? 'rotate-180' : ''"
          />
          <span>{{ reverseChapters ? 'Oldest' : 'Newest' }}</span>
        </button>
      </div>
    </div>

    <!-- Volume-shaped Loading Skeleton -->
    <div v-if="loading" class="flex flex-col gap-3" aria-busy="true" aria-label="Loading chapters">
      <div class="rounded-xl bg-surface-container-low border border-outline-variant/80 overflow-hidden">
        <div class="px-3.5 py-3 flex items-center justify-between gap-3">
          <div class="flex items-center gap-2.5">
            <div class="w-14 h-5 rounded-sm bg-surface-container-high koma-shimmer" />
            <div class="w-20 h-3.5 rounded-full bg-surface-container koma-shimmer" />
          </div>
          <div class="w-8 h-3.5 rounded-full bg-surface-container koma-shimmer" />
        </div>
        <div class="border-t border-outline-variant/70 divide-y divide-outline-variant/50">
          <div
            v-for="n in 4"
            :key="n"
            aria-hidden="true"
            class="px-3.5 py-2.5 flex items-center justify-between gap-3"
          >
            <div class="flex items-center gap-3 flex-1 min-w-0">
              <div class="w-12 h-4 rounded-full bg-surface-container-high koma-shimmer shrink-0" />
              <div class="flex flex-col gap-1.5 flex-1">
                <div class="w-40 max-w-full h-3.5 rounded-full bg-surface-container-high koma-shimmer" />
                <div class="w-28 h-2.5 rounded-full bg-surface-container koma-shimmer" />
              </div>
            </div>
            <div class="w-8 h-8 rounded-full bg-surface-container koma-shimmer shrink-0" />
          </div>
        </div>
      </div>

      <div
        v-for="n in 2"
        :key="`vol-skel-${n}`"
        aria-hidden="true"
        class="rounded-xl bg-surface-container-low border border-outline-variant/80 px-3.5 py-3 flex items-center justify-between gap-3"
      >
        <div class="flex items-center gap-2.5">
          <div class="w-14 h-5 rounded-sm bg-surface-container-high koma-shimmer" />
          <div class="w-20 h-3.5 rounded-full bg-surface-container koma-shimmer" />
        </div>
        <div class="w-8 h-3.5 rounded-full bg-surface-container koma-shimmer" />
      </div>
    </div>

    <!-- Empty State -->
    <KomaEmptyState
      v-else-if="!entries.length"
      icon="translate"
      title="No chapters found"
      description="No chapters are available in your preferred language yet."
    />

    <!-- Grouped by Volume -->
    <template v-else-if="hasNamedVolumes">
      <div class="flex flex-col gap-3">
        <template
          v-for="(entry, entryIdx) in visibleVolumeEntries"
          :key="entry.kind === 'gap' ? `gap-${entry.from}-${entry.to}` : entry.key"
        >
          <!-- Cross-Volume Gap Warning -->
          <div
            v-if="entry.kind === 'gap'"
            class="rounded-xl px-3.5 py-2.5 bg-tertiary-container/80 border border-tertiary/20 text-on-tertiary-container flex items-center gap-2"
          >
            <KomaIcon name="warning" size-class="text-title-sm shrink-0" />
            <span class="font-label text-label-sm">
              {{ formatGapLabel(entry) }}
            </span>
          </div>

          <!-- Collapsible Volume Card -->
          <details
            v-else
            :open="expandedVolumeKeys.has(entry.key)"
            :style="entryIdx < 8 ? { '--stagger-index': entryIdx } : undefined"
            :class="entryIdx < 8 ? 'stagger-item' : ''"
            class="koma-volume-details group rounded-xl bg-surface-container-low border border-outline-variant/80 overflow-hidden"
            @toggle="handleVolumeToggle(entry.key, $event)"
          >
            <summary
              class="w-full px-3.5 py-3 flex items-center justify-between gap-3 text-left cursor-pointer select-none active:bg-surface-container transition-colors duration-state-change focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
            >
              <div class="flex items-center gap-2.5 min-w-0">
                <span
                  class="px-2 py-0.5 rounded-sm font-label text-label-sm font-semibold tabular-nums shrink-0 transition-colors duration-state-change"
                  :class="
                    expandedVolumeKeys.has(entry.key)
                      ? 'bg-primary/15 text-primary'
                      : 'bg-surface-container-high text-on-surface'
                  "
                >
                  {{ entry.label }}
                </span>
                <span
                  v-if="entry.chapterRangeLabel"
                  class="font-label text-label-sm text-on-surface-variant tabular-nums truncate"
                >
                  {{ entry.chapterRangeLabel }}
                </span>
              </div>

              <div class="flex items-center gap-1.5 shrink-0">
                <span class="font-mono text-mono-sm text-on-surface-variant/80 tabular-nums">
                  {{ entry.chapterCount }}
                </span>
                <KomaIcon
                  name="expand_more"
                  size-class="text-[18px] text-on-surface-variant transition-transform duration-surface-enter ease-spring group-open:rotate-180"
                />
              </div>
            </summary>

            <ul
              role="list"
              class="border-t border-outline-variant/70 divide-y divide-outline-variant/50"
            >
              <template
                v-for="item in entry.items"
                :key="item.kind === 'gap' ? `gap-${item.from}-${item.to}` : item.chapterKey"
              >
                <li
                  v-if="item.kind === 'gap'"
                  class="px-3.5 py-2 bg-tertiary-container/75 text-on-tertiary-container flex items-center gap-2"
                >
                  <KomaIcon name="warning" size-class="text-body-md shrink-0" />
                  <span class="font-label text-label-sm">
                    {{ formatGapLabel(item) }}
                  </span>
                </li>

                <li v-else class="flex flex-col">
                  <div class="px-3.5 py-2.5 flex items-center justify-between gap-3 active:bg-surface-container transition-colors duration-state-change">
                    <component
                      :is="item.primary.externalUrl ? 'a' : NuxtLinkComponent"
                      :to="item.primary.externalUrl ? undefined : `/read/${item.primary.id}`"
                      :href="item.primary.externalUrl || undefined"
                      :target="item.primary.externalUrl ? '_blank' : undefined"
                      :rel="item.primary.externalUrl ? 'noopener noreferrer' : undefined"
                      class="flex-1 min-w-0 flex items-center gap-3 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                      @click="!item.primary.externalUrl ? emit('open-chapter', item.primary.id) : undefined"
                    >
                      <span
                        class="min-w-[3.5rem] shrink-0 font-title text-title-sm tabular-nums whitespace-nowrap"
                        :class="isChapterRead(item.primary.id) ? 'text-on-surface-variant' : 'text-on-surface'"
                      >
                        {{ formatChapterShortLabel(item.primary.chapter) }}
                      </span>

                      <div class="min-w-0 flex-1">
                        <p
                          v-if="item.primary.title"
                          class="font-body text-[13px] leading-[18px] font-medium truncate"
                          :class="isChapterRead(item.primary.id) ? 'text-on-surface-variant' : 'text-on-surface'"
                        >
                          {{ item.primary.title }}
                        </p>
                        <p class="font-body text-body-sm text-on-surface-variant truncate">
                          <span>{{ item.primary.scanlationGroupName }}</span>
                          <span aria-hidden="true"> · </span>
                          <span class="tabular-nums">{{ formatRelativeTime(item.primary.publishAt) }}</span>
                          <template v-if="progressForChapter(item.primary.id)">
                            <span aria-hidden="true"> · </span>
                            <span class="font-mono text-mono-sm text-tertiary tabular-nums">
                              {{ progressForChapter(item.primary.id) }}
                            </span>
                          </template>
                          <template v-else-if="isChapterRead(item.primary.id)">
                            <span aria-hidden="true"> · </span>
                            <span class="font-label text-label-sm text-on-surface-variant/80">Read</span>
                          </template>
                          <template v-if="item.primary.externalUrl">
                            <span aria-hidden="true"> · </span>
                            <span class="font-label text-label-sm text-secondary">External</span>
                          </template>
                        </p>
                      </div>
                    </component>

                    <div class="flex items-center gap-1.5 shrink-0">
                      <button
                        v-if="item.alternatives.length"
                        type="button"
                        :aria-expanded="expandedGroupKeys.has(item.chapterKey)"
                        :aria-label="`Show ${item.alternatives.length + 1} scanlation groups for ${formatChapterShortLabel(item.primary.chapter)}`"
                        class="inline-flex items-center gap-0.5 px-2 py-1 rounded-full bg-surface-container border border-outline-variant/70 font-label text-[11px] leading-none text-on-surface-variant active:scale-95 transition-all duration-state-change focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                        @click="emit('toggle-alt-groups', item.chapterKey)"
                      >
                        <span>+{{ item.alternatives.length }}</span>
                        <KomaIcon
                          name="expand_more"
                          size-class="text-[14px] transition-transform duration-surface-enter ease-spring"
                          :class="expandedGroupKeys.has(item.chapterKey) ? 'rotate-180' : ''"
                        />
                      </button>

                      <button
                        v-if="!item.primary.externalUrl && item.primary.pages > 0"
                        type="button"
                        :aria-label="
                          isChapterCached(item.primary.id)
                            ? `${formatChapterShortLabel(item.primary.chapter)} downloaded offline`
                            : `Download ${formatChapterShortLabel(item.primary.chapter)} offline`
                        "
                        class="shrink-0 w-8 h-8 rounded-full flex items-center justify-center active:scale-90 transition-colors duration-state-change focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                        :class="
                          isChapterCached(item.primary.id)
                            ? 'text-primary bg-primary/15'
                            : 'text-on-surface-variant'
                        "
                        @click="emit('download-chapter', item.primary)"
                      >
                        <KomaSpinner
                          v-if="!isChapterCached(item.primary.id) && isChapterDownloading(item.primary.id)"
                          size="sm"
                          class="text-primary"
                        />
                        <KomaIcon
                          v-else
                          :name="isChapterCached(item.primary.id) ? 'check_circle' : 'download'"
                          size-class="text-[18px]"
                        />
                      </button>

                      <a
                        v-else-if="item.primary.externalUrl"
                        :href="item.primary.externalUrl"
                        target="_blank"
                        rel="noopener noreferrer"
                        :aria-label="`Open ${formatChapterShortLabel(item.primary.chapter)} externally`"
                        class="shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-on-surface-variant active:scale-90 transition-colors duration-state-change focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                      >
                        <KomaIcon name="open_in_new" size-class="text-[18px]" />
                      </a>
                    </div>
                  </div>

                  <!-- Alternative Scanlation Groups Accordion -->
                  <KomaCollapse v-if="item.alternatives.length" :open="expandedGroupKeys.has(item.chapterKey)">
                    <div
                      class="bg-surface-container/60 border-t border-outline-variant/50 px-3.5 py-1.5 flex flex-col divide-y divide-outline-variant/40"
                    >
                      <NuxtLink
                        v-for="alt in item.alternatives"
                        :key="alt.id"
                        :to="alt.externalUrl ? '#' : `/read/${alt.id}`"
                        class="py-1.5 pl-[4.25rem] flex items-center justify-between gap-2 text-on-surface-variant transition-colors duration-state-change"
                        @click="alt.externalUrl ? emit('open-external', alt.externalUrl, $event) : emit('open-chapter', alt.id)"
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
                </li>
              </template>
            </ul>
          </details>
        </template>
      </div>

      <button
        v-if="entries.length > visibleVolumeLimit"
        type="button"
        class="self-center rounded-full bg-surface-container-low border border-outline-variant px-gutter-lg py-gutter-xs font-label text-label-sm text-on-surface active:scale-95 transition-all duration-state-change focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        @click="emit('load-more-volumes')"
      >
        Show more volumes ({{ remainingVolumeCount }} remaining)
      </button>
    </template>

    <!-- Flat Card Fallback for Series Without Volume Metadata (e.g. Webtoons / Oneshots) -->
    <template v-else>
      <div class="rounded-xl bg-surface-container-low border border-outline-variant/80 overflow-hidden">
        <ul role="list" class="divide-y divide-outline-variant/50">
          <template
            v-for="item in visibleFlatItems"
            :key="item.kind === 'gap' ? `gap-${item.from}-${item.to}` : item.chapterKey"
          >
            <li
              v-if="item.kind === 'gap'"
              class="px-3.5 py-2 bg-tertiary-container/75 text-on-tertiary-container flex items-center gap-2"
            >
              <KomaIcon name="warning" size-class="text-body-md shrink-0" />
              <span class="font-label text-label-sm">
                {{ formatGapLabel(item) }}
              </span>
            </li>

            <li v-else class="flex flex-col">
              <div class="px-3.5 py-2.5 flex items-center justify-between gap-3 active:bg-surface-container transition-colors duration-state-change">
                <component
                  :is="item.primary.externalUrl ? 'a' : NuxtLinkComponent"
                  :to="item.primary.externalUrl ? undefined : `/read/${item.primary.id}`"
                  :href="item.primary.externalUrl || undefined"
                  :target="item.primary.externalUrl ? '_blank' : undefined"
                  :rel="item.primary.externalUrl ? 'noopener noreferrer' : undefined"
                  class="flex-1 min-w-0 flex items-center gap-3 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  @click="!item.primary.externalUrl ? emit('open-chapter', item.primary.id) : undefined"
                >
                  <span
                    class="min-w-[3.5rem] shrink-0 font-title text-title-sm tabular-nums whitespace-nowrap"
                    :class="isChapterRead(item.primary.id) ? 'text-on-surface-variant' : 'text-on-surface'"
                  >
                    {{ formatChapterShortLabel(item.primary.chapter) }}
                  </span>

                  <div class="min-w-0 flex-1">
                    <p
                      v-if="item.primary.title"
                      class="font-body text-[13px] leading-[18px] font-medium truncate"
                      :class="isChapterRead(item.primary.id) ? 'text-on-surface-variant' : 'text-on-surface'"
                    >
                      {{ item.primary.title }}
                    </p>
                    <p class="font-body text-body-sm text-on-surface-variant truncate">
                      <span>{{ item.primary.scanlationGroupName }}</span>
                      <span aria-hidden="true"> · </span>
                      <span class="tabular-nums">{{ formatRelativeTime(item.primary.publishAt) }}</span>
                      <template v-if="progressForChapter(item.primary.id)">
                        <span aria-hidden="true"> · </span>
                        <span class="font-mono text-mono-sm text-tertiary tabular-nums">
                          {{ progressForChapter(item.primary.id) }}
                        </span>
                      </template>
                      <template v-else-if="isChapterRead(item.primary.id)">
                        <span aria-hidden="true"> · </span>
                        <span class="font-label text-label-sm text-on-surface-variant/80">Read</span>
                      </template>
                      <template v-if="item.primary.externalUrl">
                        <span aria-hidden="true"> · </span>
                        <span class="font-label text-label-sm text-secondary">External</span>
                      </template>
                    </p>
                  </div>
                </component>

                <div class="flex items-center gap-1.5 shrink-0">
                  <button
                    v-if="item.alternatives.length"
                    type="button"
                    :aria-expanded="expandedGroupKeys.has(item.chapterKey)"
                    :aria-label="`Show ${item.alternatives.length + 1} scanlation groups for ${formatChapterShortLabel(item.primary.chapter)}`"
                    class="inline-flex items-center gap-0.5 px-2 py-1 rounded-full bg-surface-container border border-outline-variant/70 font-label text-[11px] leading-none text-on-surface-variant active:scale-95 transition-all duration-state-change focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    @click="emit('toggle-alt-groups', item.chapterKey)"
                  >
                    <span>+{{ item.alternatives.length }}</span>
                    <KomaIcon
                      name="expand_more"
                      size-class="text-[14px] transition-transform duration-surface-enter ease-spring"
                      :class="expandedGroupKeys.has(item.chapterKey) ? 'rotate-180' : ''"
                    />
                  </button>

                  <button
                    v-if="!item.primary.externalUrl && item.primary.pages > 0"
                    type="button"
                    :aria-label="
                      isChapterCached(item.primary.id)
                        ? `${formatChapterShortLabel(item.primary.chapter)} downloaded offline`
                        : `Download ${formatChapterShortLabel(item.primary.chapter)} offline`
                    "
                    class="shrink-0 w-8 h-8 rounded-full flex items-center justify-center active:scale-90 transition-colors duration-state-change focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    :class="
                      isChapterCached(item.primary.id)
                        ? 'text-primary bg-primary/15'
                        : 'text-on-surface-variant'
                    "
                    @click="emit('download-chapter', item.primary)"
                  >
                    <KomaSpinner
                      v-if="!isChapterCached(item.primary.id) && isChapterDownloading(item.primary.id)"
                      size="sm"
                      class="text-primary"
                    />
                    <KomaIcon
                      v-else
                      :name="isChapterCached(item.primary.id) ? 'check_circle' : 'download'"
                      size-class="text-[18px]"
                    />
                  </button>

                  <a
                    v-else-if="item.primary.externalUrl"
                    :href="item.primary.externalUrl"
                    target="_blank"
                    rel="noopener noreferrer"
                    :aria-label="`Open ${formatChapterShortLabel(item.primary.chapter)} externally`"
                    class="shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-on-surface-variant active:scale-90 transition-colors duration-state-change focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    <KomaIcon name="open_in_new" size-class="text-[18px]" />
                  </a>
                </div>
              </div>

              <KomaCollapse v-if="item.alternatives.length" :open="expandedGroupKeys.has(item.chapterKey)">
                <div
                  class="bg-surface-container/60 border-t border-outline-variant/50 px-3.5 py-1.5 flex flex-col divide-y divide-outline-variant/40"
                >
                  <NuxtLink
                    v-for="alt in item.alternatives"
                    :key="alt.id"
                    :to="alt.externalUrl ? '#' : `/read/${alt.id}`"
                    class="py-1.5 pl-[4.25rem] flex items-center justify-between gap-2 text-on-surface-variant transition-colors duration-state-change"
                    @click="alt.externalUrl ? emit('open-external', alt.externalUrl, $event) : emit('open-chapter', alt.id)"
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
            </li>
          </template>
        </ul>
      </div>

      <button
        v-if="flatItems.length > visibleFlatLimit"
        type="button"
        class="self-center rounded-full bg-surface-container-low border border-outline-variant px-gutter-lg py-gutter-xs font-label text-label-sm text-on-surface active:scale-95 transition-all duration-state-change focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        @click="emit('load-more-flat')"
      >
        Show more chapters ({{ flatItems.length - visibleFlatLimit }} remaining)
      </button>
    </template>
  </section>
</template>

<script setup lang="ts">
import type {
  ChapterGapItem,
  ChapterTimelineItem,
  NormalizedChapter,
  VolumeTimelineEntry,
} from '~/types/mangadex'
import {
  formatChapterShortLabel,
  formatRelativeTime,
} from '~/utils/format'

const NuxtLinkComponent = resolveComponent('NuxtLink')

const props = defineProps<{
  loading: boolean
  entries: VolumeTimelineEntry[]
  hasNamedVolumes: boolean
  chapterCount: number
  availableGroups: Array<{ id: string; name: string; count: number }>
  preferredGroupId: string | null
  preferredGroupName: string | null
  reverseChapters: boolean
  expandedVolumeKeys: Set<string>
  expandedGroupKeys: Set<string>
  visibleVolumeLimit: number
  visibleFlatLimit: number
  isChapterRead: (chapterId: string) => boolean
  progressForChapter: (chapterId: string) => string
  isChapterCached: (chapterId: string) => boolean
  isChapterDownloading: (chapterId: string) => boolean
}>()

const emit = defineEmits<{
  'select-group': [groupId: string | null, groupName: string | null]
  'toggle-sort': []
  'toggle-volume': [volumeKey: string, open: boolean]
  'toggle-alt-groups': [chapterKey: string]
  'open-chapter': [chapterId: string]
  'open-external': [url: string, event: Event]
  'download-chapter': [chapter: NormalizedChapter]
  'load-more-volumes': []
  'load-more-flat': []
}>()

const uid = useId()
const triggerId = computed(() => `chapter-filter-trigger-${uid}`)
const popoverId = computed(() => `chapter-filter-popover-${uid}`)

const filterTriggerRef = ref<HTMLButtonElement | null>(null)
const filterPopoverRef = ref<HTMLDivElement | null>(null)
const filterOpen = ref(false)
const fallbackPopoverStyle = ref<Record<string, string>>({})
const radioButtonRefs = ref<Array<HTMLButtonElement | null>>([])

const hasPopoverApi = computed(
  () =>
    import.meta.client &&
    typeof HTMLElement !== 'undefined' &&
    typeof HTMLElement.prototype.showPopover === 'function',
)

const groupOptions = computed(() => [
  { id: null as string | null, name: 'Auto (Best available)', count: null as number | null },
  ...props.availableGroups.map((g) => ({
    id: g.id as string | null,
    name: g.name,
    count: g.count as number | null,
  })),
])

const activeGroupIndex = computed(() => {
  const idx = groupOptions.value.findIndex((o) => o.id === props.preferredGroupId)
  return idx >= 0 ? idx : 0
})

function setRadioRef(el: unknown, idx: number) {
  radioButtonRefs.value[idx] = el instanceof HTMLButtonElement ? el : null
}

const filterTriggerAriaLabel = computed(() => {
  const group = props.preferredGroupName || 'Auto'
  return `Scanlation group: ${group}`
})

const visibleVolumeEntries = computed(() =>
  props.entries.slice(0, props.visibleVolumeLimit),
)

const remainingVolumeCount = computed(() =>
  props.entries
    .slice(props.visibleVolumeLimit)
    .filter((entry) => entry.kind === 'volume').length,
)

const flatItems = computed<ChapterTimelineItem[]>(() => {
  const items: ChapterTimelineItem[] = []
  for (const entry of props.entries) {
    if (entry.kind === 'gap') {
      items.push(entry)
    } else {
      items.push(...entry.items)
    }
  }
  return items
})

const visibleFlatItems = computed(() => flatItems.value.slice(0, props.visibleFlatLimit))

function formatGapLabel(gap: ChapterGapItem): string {
  return gap.from === gap.to
    ? `Missing Chapter ${gap.from} in ${gap.language}`
    : `Missing Chapters ${gap.from}–${gap.to} in ${gap.language}`
}

function handleVolumeToggle(key: string, event: Event) {
  const detailsEl = event.currentTarget as HTMLDetailsElement | null
  if (!detailsEl) return
  emit('toggle-volume', key, detailsEl.open)
}

function supportsAnchorPositioning(): boolean {
  return typeof CSS !== 'undefined' && CSS.supports('position-area: block-end')
}

function supportsImplicitAnchor(): boolean {
  return typeof ToggleEvent !== 'undefined' && 'source' in ToggleEvent.prototype
}

function usesNativeAnchor(): boolean {
  return Boolean(hasPopoverApi.value) && supportsAnchorPositioning() && supportsImplicitAnchor()
}

function positionPopoverFallback() {
  const trigger = filterTriggerRef.value
  const popover = filterPopoverRef.value
  if (!trigger || !popover) return

  const rect = trigger.getBoundingClientRect()
  const viewportWidth = window.innerWidth
  const viewportHeight = window.innerHeight
  const popWidth = Math.min(256, viewportWidth - 32)
  const left = Math.max(16, Math.min(rect.right - popWidth, viewportWidth - popWidth - 16))
  const estimatedHeight = popover.offsetHeight || 260
  const fitsBelow = rect.bottom + 6 + estimatedHeight <= viewportHeight - 84
  const top = fitsBelow
    ? rect.bottom + 6
    : Math.max(72, rect.top - estimatedHeight - 6)

  fallbackPopoverStyle.value = {
    // Viewport coordinates only hold once the stylesheet's anchor placement is off
    positionArea: 'none',
    positionTryFallbacks: 'none',
    position: 'fixed',
    inset: 'auto',
    margin: '0',
    left: `${Math.round(left)}px`,
    top: `${Math.round(top)}px`,
  }
}

// The fixed fallback position goes stale when the trigger moves, so track it while open
function attachPositionListeners() {
  window.addEventListener('scroll', positionPopoverFallback, { capture: true, passive: true })
  window.addEventListener('resize', positionPopoverFallback)
}

function detachPositionListeners() {
  window.removeEventListener('scroll', positionPopoverFallback, { capture: true })
  window.removeEventListener('resize', positionPopoverFallback)
}

function detachFallbackListeners() {
  if (!import.meta.client) return
  detachPositionListeners()
  document.removeEventListener('pointerdown', handleFallbackOutsidePointer, true)
  document.removeEventListener('keydown', handleFallbackEscape)
}

function handleFallbackOutsidePointer(event: Event) {
  const target = event.target as Node | null
  if (!target) return
  if (filterPopoverRef.value?.contains(target) || filterTriggerRef.value?.contains(target)) return
  closePopover()
}

function handleFallbackEscape(event: KeyboardEvent) {
  if (event.key !== 'Escape') return
  closePopover(true)
}

function closePopover(restoreFocus = false) {
  const popover = filterPopoverRef.value
  if (popover && hasPopoverApi.value && typeof popover.hidePopover === 'function') {
    try {
      popover.hidePopover()
    } catch {
      // Ignore if already closed
    }
  }
  filterOpen.value = false
  detachFallbackListeners()
  if (restoreFocus) {
    filterTriggerRef.value?.focus()
  }
}

function handleFilterTriggerClick() {
  // popovertarget toggles natively wherever the Popover API exists
  if (hasPopoverApi.value) return

  // Fallback path when the native Popover API is unavailable
  const nextOpen = !filterOpen.value
  filterOpen.value = nextOpen
  if (nextOpen) {
    nextTick(() => {
      positionPopoverFallback()
      attachPositionListeners()
      document.addEventListener('pointerdown', handleFallbackOutsidePointer, true)
      document.addEventListener('keydown', handleFallbackEscape)
    })
  } else {
    detachFallbackListeners()
  }
}

function handlePopoverToggle(event: Event) {
  const toggleEvent = event as ToggleEvent
  const isOpen = toggleEvent.newState === 'open'
  filterOpen.value = isOpen
  if (isOpen) {
    if (usesNativeAnchor()) return
    nextTick(() => positionPopoverFallback())
    attachPositionListeners()
  } else {
    detachPositionListeners()
  }
}

function handleSelectGroup(groupId: string | null, groupName: string | null, shouldClose = true) {
  emit('select-group', groupId, groupName)
  if (shouldClose) {
    closePopover(true)
  }
}

function handleRadioKeydown(event: KeyboardEvent, currentIdx: number) {
  const total = groupOptions.value.length
  if (!total) return

  let nextIdx: number | null = null
  if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
    nextIdx = (currentIdx + 1) % total
  } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
    nextIdx = (currentIdx - 1 + total) % total
  } else if (event.key === 'Home') {
    nextIdx = 0
  } else if (event.key === 'End') {
    nextIdx = total - 1
  } else if (event.key === 'Escape') {
    event.preventDefault()
    closePopover(true)
    return
  }

  if (nextIdx === null) return
  event.preventDefault()
  const option = groupOptions.value[nextIdx]
  if (!option) return
  handleSelectGroup(option.id, option.id ? option.name : null, false)
  nextTick(() => {
    radioButtonRefs.value[nextIdx!]?.focus()
  })
}

onBeforeUnmount(() => {
  detachFallbackListeners()
})
</script>

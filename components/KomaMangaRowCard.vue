<template>
  <NuxtLink
    :to="to"
    class="group rounded-lg bg-surface-container-lowest border border-outline-variant overflow-hidden flex items-stretch justify-between gap-gutter-md pr-gutter-md hover:bg-surface-container-low active:scale-[0.99] transition-all duration-state-change ease-state-change"
  >
    <div class="flex items-stretch gap-gutter-md min-w-0 flex-1">
      <KomaCoverImage
        :src="coverUrl"
        :alt="`${title} cover`"
        :container-class="coverWidthClass + ' border-r border-outline-variant'"
      />

      <div class="py-gutter-sm flex flex-col justify-between gap-gutter-xs min-w-0 flex-1">
        <div class="flex flex-col gap-gutter-xs min-w-0">
          <div class="flex items-start justify-between gap-gutter-sm">
            <div class="flex items-baseline gap-gutter-xs min-w-0">
              <span
                v-if="indexLabel"
                class="font-mono text-mono-sm text-on-surface-variant tabular-nums shrink-0"
              >
                {{ indexLabel }}
              </span>
              <h3 class="font-title text-title-sm text-on-surface line-clamp-2 group-hover:text-primary transition-colors duration-state-change">
                {{ title }}
              </h3>
            </div>
            <slot name="top-right" />
          </div>

          <span v-if="subtitle" class="font-body text-body-sm text-on-surface-variant line-clamp-1">
            {{ subtitle }}
          </span>
        </div>

        <div v-if="contentRating || tags.length || $slots.badges" class="flex flex-wrap items-center gap-1">
          <KomaRatingBadge v-if="contentRating" :rating="contentRating" />
          <span
            v-for="tag in tags.slice(0, maxTags)"
            :key="tag"
            class="font-label text-label-sm px-gutter-sm py-0.5 rounded-full bg-surface-container-low border border-outline-variant text-on-surface-variant"
          >
            {{ tag }}
          </span>
          <slot name="badges" />
        </div>

        <span v-if="footerText" class="font-label text-label-sm text-on-surface-variant">
          {{ footerText }}
        </span>
      </div>
    </div>

    <div v-if="$slots.right" class="py-gutter-sm self-center shrink-0">
      <slot name="right" />
    </div>
  </NuxtLink>
</template>

<script setup lang="ts">
import type { ContentRating } from '~/types/mangadex'

withDefaults(
  defineProps<{
    to: string
    title: string
    coverUrl?: string | null
    indexLabel?: string
    subtitle?: string
    footerText?: string
    contentRating?: ContentRating
    tags?: string[]
    maxTags?: number
    coverWidthClass?: string
  }>(),
  {
    coverUrl: null,
    indexLabel: '',
    subtitle: '',
    footerText: '',
    contentRating: undefined,
    tags: () => [],
    maxTags: 3,
    coverWidthClass: 'w-20 min-h-[112px]',
  },
)
</script>

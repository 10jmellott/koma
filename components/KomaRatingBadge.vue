<template>
  <span
    class="inline-flex items-center font-label text-label-sm px-gutter-sm py-0.5 rounded-full whitespace-nowrap"
    :class="badgeClass"
  >
    {{ label }}
  </span>
</template>

<script setup lang="ts">
import type { ContentRating } from '~/types/mangadex'
import { formatContentRating } from '~/utils/format'

const props = defineProps<{
  rating: ContentRating
}>()

const label = computed(() => formatContentRating(props.rating))

const badgeClass = computed(() => {
  switch (props.rating) {
    case 'safe':
      return 'bg-secondary-container border border-secondary-container text-on-secondary-container'
    case 'suggestive':
      return 'bg-tertiary-container border border-tertiary-container text-on-tertiary-container'
    case 'erotica':
    case 'pornographic':
      return 'bg-error-container border border-error-container text-on-error-container'
    default:
      return 'bg-secondary-container border border-secondary-container text-on-secondary-container'
  }
})
</script>

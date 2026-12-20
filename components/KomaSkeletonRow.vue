<template>
  <div
    aria-hidden="true"
    class="rounded-lg bg-surface-container-lowest border border-outline-variant overflow-hidden flex items-stretch gap-gutter-md pr-gutter-md"
  >
    <div :class="coverWidthClass" class="bg-surface-container border-r border-outline-variant shrink-0 koma-shimmer" />
    <div class="py-gutter-sm flex flex-col justify-center gap-gutter-sm flex-1">
      <div class="w-3/4 h-3.5 rounded-full bg-surface-container koma-shimmer" />
      <div class="w-1/2 h-2.5 rounded-full bg-surface-container-low koma-shimmer" />
      <div class="flex gap-1.5">
        <div class="w-12 h-4 rounded-full bg-surface-container koma-shimmer" />
        <div class="w-14 h-4 rounded-full bg-surface-container koma-shimmer" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    coverWidthClass?: string
  }>(),
  {
    coverWidthClass: 'w-20 min-h-[104px]',
  },
)
</script>

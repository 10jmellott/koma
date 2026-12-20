<template>
  <div class="rounded-lg bg-surface-container-low border border-outline-variant p-gutter-xl flex flex-col items-center text-center gap-gutter-sm panel-enter">
    <span class="badge-pop inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface-container text-on-surface-variant border border-outline-variant">
      <KomaIcon :name="icon" size-class="text-headline-md" />
    </span>
    <div class="flex flex-col gap-gutter-xs max-w-xs">
      <h3 class="font-title text-title-sm text-on-surface">{{ title }}</h3>
      <p v-if="description" class="font-body text-body-sm text-on-surface-variant">
        {{ description }}
      </p>
    </div>
    <div v-if="$slots.action" class="pt-gutter-xs">
      <slot name="action" />
    </div>
  </div>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    icon?: string
    title: string
    description?: string
  }>(),
  {
    icon: 'auto_stories',
    description: '',
  },
)
</script>

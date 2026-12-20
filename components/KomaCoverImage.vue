<template>
  <div
    class="relative overflow-hidden bg-surface-container shrink-0"
    :class="[containerClass, !loaded && !errored ? 'animate-pulse' : '']"
  >
    <img
      v-if="src && !errored"
      :src="src"
      :alt="alt"
      loading="lazy"
      decoding="async"
      referrerpolicy="no-referrer"
      class="w-full h-full object-cover transition-opacity duration-surface-enter ease-surface-enter"
      :class="loaded ? 'opacity-100' : 'opacity-0'"
      @load="loaded = true"
      @error="errored = true"
    >
    <div
      v-else
      class="w-full h-full flex flex-col items-center justify-center gap-1 p-2 text-on-surface-variant bg-surface-container-low"
    >
      <KomaIcon name="menu_book" size-class="text-headline-md opacity-50" />
      <span v-if="fallbackLabel" class="font-mono text-[10px] uppercase tracking-wider opacity-60 text-center line-clamp-1">
        {{ fallbackLabel }}
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    src: string | null | undefined
    alt: string
    containerClass?: string
    fallbackLabel?: string
  }>(),
  {
    containerClass: 'w-20 min-h-[112px]',
    fallbackLabel: '',
  },
)

const loaded = ref(false)
const errored = ref(false)

watch(
  () => props.src,
  () => {
    loaded.value = false
    errored.value = false
  },
)
</script>

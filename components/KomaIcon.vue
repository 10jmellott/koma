<template>
  <span
    class="material-symbols-outlined select-none"
    :class="[filled ? 'is-filled' : '', sizeClass]"
    aria-hidden="true"
  >
    {{ name }}
  </span>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    name: string
    filled?: boolean
    sizeClass?: string
  }>(),
  {
    filled: false,
    sizeClass: 'text-title-md',
  },
)
</script>

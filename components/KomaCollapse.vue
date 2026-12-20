<template>
  <div
    class="koma-collapse"
    :class="open ? 'is-open' : ''"
    :aria-hidden="!open"
    :inert="!open ? true : undefined"
  >
    <div class="koma-collapse-inner">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  open: boolean
}>()
</script>

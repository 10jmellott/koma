<template>
  <div class="min-h-screen reader-no-scrollbar">
    <slot />
  </div>
</template>

<script setup lang="ts">
function setReaderScrollbarHidden(hidden: boolean) {
  if (!import.meta.client) return
  document.documentElement.classList.toggle('reader-no-scrollbar', hidden)
  document.body.classList.toggle('reader-no-scrollbar', hidden)
}

if (import.meta.client) {
  setReaderScrollbarHidden(true)
}

onMounted(() => {
  setReaderScrollbarHidden(true)
})

onBeforeUnmount(() => {
  setReaderScrollbarHidden(false)
})
</script>

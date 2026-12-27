<template>
  <img
    :src="logoSrc"
    alt=""
    aria-hidden="true"
    decoding="async"
    draggable="false"
    :class="sizeClass"
    class="shrink-0 rounded-[7px] object-cover ring-1 ring-outline-variant/60 koma-protected-img transition-transform duration-surface-enter ease-spring"
  >
</template>

<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    size?: 'sm' | 'md' | 'lg'
  }>(),
  {
    size: 'md',
  },
)

const config = useRuntimeConfig()
const logoSrc = computed(() => {
  const base = config.app.baseURL.endsWith('/') ? config.app.baseURL : `${config.app.baseURL}/`
  return `${base}icons/logo-128.png`
})

const sizeClass = computed(() => {
  switch (props.size) {
    case 'sm':
      return 'w-6 h-6'
    case 'lg':
      return 'w-9 h-9'
    default:
      return 'w-7 h-7'
  }
})
</script>

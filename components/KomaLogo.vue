<template>
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 64 64"
    fill="none"
    :class="sizeClass"
    class="shrink-0 rounded-[7px] ring-1 ring-outline-variant/60 transition-transform duration-surface-enter ease-spring group-hover:scale-105"
    aria-hidden="true"
  >
    <rect width="64" height="64" rx="14" fill="#00375E" />
    <rect x="13" y="13" width="38" height="38" rx="2" stroke="#F9F9FD" stroke-width="3" />
    <line x1="27" y1="13" x2="27" y2="51" stroke="#F9F9FD" stroke-width="3" />
    <line x1="27" y1="32" x2="51" y2="32" stroke="#F9F9FD" stroke-width="3" />
    <rect x="16" y="16" width="8" height="32" fill="#F9F9FD" />
    <rect x="30" y="16" width="18" height="13" fill="#F9F9FD" />
    <rect x="30" y="35" width="18" height="13" fill="#F5BC72" />
  </svg>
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

<template>
  <span
    role="status"
    :aria-label="!label ? 'Loading' : undefined"
    class="inline-flex items-center justify-center gap-gutter-xs"
  >
    <svg
      :class="sizeClass"
      class="animate-spin shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle
        class="opacity-25"
        cx="12"
        cy="12"
        r="9.5"
        stroke="currentColor"
        stroke-width="2.5"
      />
      <path
        class="opacity-90"
        d="M12 2.5A9.5 9.5 0 0 1 21.5 12"
        stroke="currentColor"
        stroke-width="2.5"
        stroke-linecap="round"
      />
    </svg>
    <span
      v-if="label"
      :class="srOnly ? 'sr-only' : 'font-label text-label-sm text-on-surface-variant'"
    >
      {{ label }}
    </span>
    <span v-else class="sr-only">Loading</span>
  </span>
</template>

<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    size?: 'sm' | 'md' | 'lg'
    label?: string
    srOnly?: boolean
  }>(),
  {
    size: 'md',
    label: '',
    srOnly: false,
  },
)

const sizeClass = computed(() => {
  switch (props.size) {
    case 'sm':
      return 'w-4 h-4'
    case 'lg':
      return 'w-7 h-7'
    default:
      return 'w-5 h-5'
  }
})
</script>

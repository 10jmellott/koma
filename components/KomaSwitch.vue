<template>
  <button
    type="button"
    role="switch"
    :aria-checked="modelValue"
    :aria-label="label"
    class="relative inline-flex items-center w-11 h-6 rounded-full transition-all duration-state-change ease-state-change active:scale-95 shrink-0 p-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    :class="modelValue ? 'bg-primary' : 'bg-surface-container-highest border border-outline-variant'"
    @click="$emit('update:modelValue', !modelValue)"
  >
    <span
      class="inline-block w-5 h-5 rounded-full transition-all duration-surface-enter ease-spring shadow-xs"
      :class="modelValue ? 'translate-x-5 bg-on-primary scale-100' : 'translate-x-0 bg-on-surface-variant scale-95'"
    />
  </button>
</template>

<script setup lang="ts">
defineProps<{
  modelValue: boolean
  label: string
}>()

defineEmits<{
  'update:modelValue': [value: boolean]
}>()
</script>

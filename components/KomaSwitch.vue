<template>
  <button
    type="button"
    role="switch"
    :aria-checked="modelValue"
    :aria-label="label"
    class="relative inline-flex items-center w-11 h-6 rounded-full transition-colors duration-state-change ease-state-change shrink-0 p-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    :class="modelValue ? 'bg-primary' : 'bg-surface-container-highest border border-outline-variant'"
    @click="$emit('update:modelValue', !modelValue)"
  >
    <span
      class="inline-block w-5 h-5 rounded-full transition-transform duration-state-change ease-state-change"
      :class="modelValue ? 'translate-x-5 bg-on-primary' : 'translate-x-0 bg-on-surface-variant'"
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

<template>
  <div
    role="tablist"
    :aria-label="ariaLabel"
    class="flex items-center gap-gutter-lg border-b border-outline-variant overflow-x-auto koma-scroll"
  >
    <button
      v-for="(tab, idx) in tabs"
      :key="tab.id"
      :id="`tab-${tab.id}`"
      role="tab"
      type="button"
      :aria-selected="modelValue === tab.id"
      :tabindex="modelValue === tab.id ? 0 : -1"
      class="pb-gutter-sm border-b-2 font-label text-label-lg inline-flex items-center gap-gutter-xs whitespace-nowrap transition-colors duration-state-change ease-state-change shrink-0"
      :class="
        modelValue === tab.id
          ? 'border-primary text-primary'
          : 'border-transparent text-on-surface-variant hover:text-on-surface'
      "
      @click="$emit('update:modelValue', tab.id)"
      @keydown.right.prevent="selectByOffset(idx, 1)"
      @keydown.left.prevent="selectByOffset(idx, -1)"
    >
      <span>{{ tab.label }}</span>
      <span
        v-if="tab.badge !== undefined && tab.badge !== null"
        class="font-mono text-mono-sm px-1.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container tabular-nums"
      >
        {{ tab.badge }}
      </span>
    </button>
  </div>
</template>

<script setup lang="ts">
export interface TabItem {
  id: string
  label: string
  badge?: number | string | null
}

const props = defineProps<{
  tabs: TabItem[]
  modelValue: string
  ariaLabel?: string
}>()

const emit = defineEmits<{
  'update:modelValue': [id: string]
}>()

function selectByOffset(idx: number, delta: number) {
  const next = props.tabs[(idx + delta + props.tabs.length) % props.tabs.length]
  if (next) {
    emit('update:modelValue', next.id)
    const el = document.getElementById(`tab-${next.id}`)
    el?.focus()
  }
}
</script>

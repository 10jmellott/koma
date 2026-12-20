<template>
  <div
    ref="tablistRef"
    role="tablist"
    :aria-label="ariaLabel"
    class="relative flex items-center gap-gutter-lg border-b border-outline-variant overflow-x-auto koma-scroll"
  >
    <button
      v-for="(tab, idx) in tabs"
      :key="tab.id"
      :id="`tab-${tab.id}`"
      :ref="(el) => setTabRef(tab.id, el as HTMLButtonElement | null)"
      role="tab"
      type="button"
      :aria-selected="modelValue === tab.id"
      :tabindex="modelValue === tab.id ? 0 : -1"
      class="pb-gutter-sm font-label text-label-lg inline-flex items-center gap-gutter-xs whitespace-nowrap transition-colors duration-state-change ease-state-change active:scale-[0.97] shrink-0"
      :class="
        modelValue === tab.id
          ? 'text-primary'
          : 'text-on-surface-variant hover:text-on-surface'
      "
      @click="$emit('update:modelValue', tab.id)"
      @keydown.right.prevent="selectByOffset(idx, 1)"
      @keydown.left.prevent="selectByOffset(idx, -1)"
    >
      <span>{{ tab.label }}</span>
      <span
        v-if="tab.badge !== undefined && tab.badge !== null"
        :key="String(tab.badge)"
        class="badge-pop font-mono text-mono-sm px-1.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container tabular-nums"
      >
        {{ tab.badge }}
      </span>
    </button>

    <!-- Sliding Active Ink Indicator -->
    <span
      aria-hidden="true"
      class="pointer-events-none absolute bottom-0 left-0 h-[2px] rounded-full bg-primary transition-all duration-surface-enter ease-surface-enter"
      :style="indicatorStyle"
    />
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

const tablistRef = ref<HTMLElement | null>(null)
const tabEls = new Map<string, HTMLButtonElement>()
const indicator = ref<{ left: number; width: number; ready: boolean }>({
  left: 0,
  width: 0,
  ready: false,
})

function setTabRef(id: string, el: HTMLButtonElement | null) {
  if (el) tabEls.set(id, el)
  else tabEls.delete(id)
}

function syncIndicator() {
  if (!import.meta.client) return
  const activeEl = tabEls.get(props.modelValue)
  if (!activeEl) return
  indicator.value = {
    left: activeEl.offsetLeft,
    width: activeEl.offsetWidth,
    ready: true,
  }
}

const indicatorStyle = computed(() => ({
  transform: `translateX(${indicator.value.left}px)`,
  width: `${indicator.value.width}px`,
  opacity: indicator.value.ready ? 1 : 0,
}))

let resizeObserver: ResizeObserver | null = null

watch(
  () => [props.modelValue, props.tabs.map((t) => `${t.id}:${t.label}:${t.badge ?? ''}`).join('|')],
  () => {
    nextTick(syncIndicator)
  },
)

onMounted(() => {
  nextTick(syncIndicator)
  if (typeof ResizeObserver !== 'undefined' && tablistRef.value) {
    resizeObserver = new ResizeObserver(() => syncIndicator())
    resizeObserver.observe(tablistRef.value)
  }
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  resizeObserver = null
})

function selectByOffset(idx: number, delta: number) {
  const next = props.tabs[(idx + delta + props.tabs.length) % props.tabs.length]
  if (next) {
    emit('update:modelValue', next.id)
    const el = document.getElementById(`tab-${next.id}`)
    el?.focus()
  }
}
</script>

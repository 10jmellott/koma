<template>
  <div
    ref="tablistRef"
    role="tablist"
    :aria-label="ariaLabel"
    class="relative flex items-center gap-gutter-lg border-b border-outline-variant overflow-x-auto koma-tabs-scroll"
    :class="{
      'has-fade-start': fadeStart,
      'has-fade-end': fadeEnd,
    }"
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
      class="pb-gutter-sm font-label text-label-lg inline-flex items-center gap-gutter-xs whitespace-nowrap transition-colors duration-state-change ease-state-change active:scale-[0.97] shrink-0 snap-start"
      :class="
        modelValue === tab.id
          ? 'text-primary'
          : 'text-on-surface-variant'
      "
      @click="$emit('update:modelValue', tab.id)"
      @keydown.right.prevent="selectByOffset(idx, 1)"
      @keydown.left.prevent="selectByOffset(idx, -1)"
      @keydown.home.prevent="selectByIndex(0)"
      @keydown.end.prevent="selectByIndex(tabs.length - 1)"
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

    <!-- Sliding Active Ink Indicator (border-based for forced-colors visibility) -->
    <span
      aria-hidden="true"
      class="pointer-events-none absolute bottom-0 left-0 border-b-2 border-primary rounded-full transition-all duration-surface-enter ease-surface-enter"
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
const fadeStart = ref(false)
const fadeEnd = ref(false)
const indicator = ref<{ left: number; width: number; ready: boolean }>({
  left: 0,
  width: 0,
  ready: false,
})

function setTabRef(id: string, el: HTMLButtonElement | null) {
  if (el) tabEls.set(id, el)
  else tabEls.delete(id)
}

function syncIndicator(scrollSelectedIntoView = false) {
  if (!import.meta.client) return
  const activeEl = tabEls.get(props.modelValue)
  if (!activeEl) return
  indicator.value = {
    left: activeEl.offsetLeft,
    width: activeEl.offsetWidth,
    ready: true,
  }
  if (scrollSelectedIntoView) {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    activeEl.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      block: 'nearest',
      inline: 'nearest',
    })
  }
}

const indicatorStyle = computed(() => ({
  transform: `translateX(${indicator.value.left}px)`,
  width: `${indicator.value.width}px`,
  opacity: indicator.value.ready ? 1 : 0,
}))

let resizeObserver: ResizeObserver | null = null
let fadeObserver: IntersectionObserver | null = null

function setupFadeFallback() {
  if (!import.meta.client || !tablistRef.value) return
  fadeObserver?.disconnect()
  fadeObserver = null
  if (typeof CSS !== 'undefined' && CSS.supports?.('animation-timeline', 'scroll()')) {
    fadeStart.value = false
    fadeEnd.value = false
    return
  }
  if (typeof IntersectionObserver === 'undefined' || props.tabs.length < 2) return
  const firstEl = tabEls.get(props.tabs[0].id)
  const lastEl = tabEls.get(props.tabs[props.tabs.length - 1].id)
  if (!firstEl || !lastEl) return

  fadeObserver = new IntersectionObserver(
    (entries) => {
      for (const { target, intersectionRatio } of entries) {
        if (target === firstEl) fadeStart.value = intersectionRatio < 1
        if (target === lastEl) fadeEnd.value = intersectionRatio < 1
      }
    },
    { root: tablistRef.value, threshold: 1, rootMargin: '1px' },
  )
  fadeObserver.observe(firstEl)
  fadeObserver.observe(lastEl)
}

watch(
  () => props.modelValue,
  () => {
    nextTick(() => syncIndicator(true))
  },
)

watch(
  () => props.tabs.map((t) => `${t.id}:${t.label}:${t.badge ?? ''}`).join('|'),
  () => {
    nextTick(() => {
      syncIndicator(false)
      setupFadeFallback()
    })
  },
)

onMounted(() => {
  nextTick(() => {
    syncIndicator(false)
    setupFadeFallback()
  })
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    document.fonts.ready.then(() => {
      syncIndicator(false)
    })
  }
  if (typeof ResizeObserver !== 'undefined' && tablistRef.value) {
    resizeObserver = new ResizeObserver(() => syncIndicator(false))
    resizeObserver.observe(tablistRef.value)
    tabEls.forEach((el) => resizeObserver?.observe(el))
  }
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  resizeObserver = null
  fadeObserver?.disconnect()
  fadeObserver = null
})

function selectByIndex(index: number) {
  const next = props.tabs[index]
  if (next) {
    emit('update:modelValue', next.id)
    const el = tabEls.get(next.id) || document.getElementById(`tab-${next.id}`)
    el?.focus()
  }
}

function selectByOffset(idx: number, delta: number) {
  selectByIndex((idx + delta + props.tabs.length) % props.tabs.length)
}
</script>

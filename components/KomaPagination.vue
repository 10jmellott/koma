<template>
  <nav
    v-if="totalPages > 1 || total > 0"
    :aria-label="ariaLabel"
    class="pt-gutter-xs flex flex-col items-center gap-gutter-sm"
  >
    <span class="font-mono text-mono-sm text-on-surface-variant tabular-nums text-center">
      {{ rangeLabel }}
    </span>

    <div v-if="totalPages > 1" class="flex items-center justify-center gap-gutter-xs">
      <button
        type="button"
        aria-label="Previous page"
        :disabled="page <= 1"
        class="inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface-container-low border border-outline-variant text-on-surface transition-all duration-state-change ease-state-change active:scale-95 disabled:opacity-40 disabled:pointer-events-none"
        @click="$emit('update:page', page - 1)"
      >
        <KomaIcon name="chevron_left" size-class="text-[18px]" />
      </button>

      <button
        v-for="p in visiblePages"
        :key="p"
        type="button"
        :aria-current="p === page ? 'page' : undefined"
        class="inline-flex items-center justify-center w-10 h-10 rounded-full font-mono text-[15px] font-medium leading-none tabular-nums transition-all duration-state-change ease-state-change active:scale-95"
        :class="
          p === page
            ? 'bg-primary border border-primary text-on-primary'
            : 'bg-surface-container-low border border-outline-variant text-on-surface'
        "
        @click="$emit('update:page', p)"
      >
        {{ p }}
      </button>

      <button
        type="button"
        aria-label="Next page"
        :disabled="page >= totalPages"
        class="inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface-container-low border border-outline-variant text-on-surface transition-all duration-state-change ease-state-change active:scale-95 disabled:opacity-40 disabled:pointer-events-none"
        @click="$emit('update:page', page + 1)"
      >
        <KomaIcon name="chevron_right" size-class="text-[18px]" />
      </button>
    </div>
  </nav>
</template>

<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    page: number
    pageSize: number
    total: number
    ariaLabel?: string
    labelMode?: 'range' | 'pages'
  }>(),
  {
    ariaLabel: 'Pagination',
    labelMode: 'range',
  },
)

defineEmits<{
  'update:page': [page: number]
}>()

const totalPages = computed(() => Math.max(1, Math.ceil(props.total / props.pageSize)))

const rangeLabel = computed(() => {
  if (props.total === 0) return '0 items'
  if (props.labelMode === 'pages') {
    return `Page ${props.page} of ${totalPages.value}`
  }
  const start = (props.page - 1) * props.pageSize + 1
  const end = Math.min(props.total, props.page * props.pageSize)
  return `${start}–${end} of ${props.total}`
})

const visiblePages = computed(() => {
  const maxButtons = 5
  const tp = totalPages.value
  let start = Math.max(1, props.page - 2)
  const end = Math.min(tp, start + maxButtons - 1)
  if (end - start + 1 < maxButtons) {
    start = Math.max(1, end - maxButtons + 1)
  }
  const arr: number[] = []
  for (let i = start; i <= end; i++) arr.push(i)
  return arr
})
</script>

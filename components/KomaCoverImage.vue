<template>
  <div
    class="relative overflow-hidden bg-surface-container shrink-0 koma-no-callout"
    :class="containerClass"
    @contextmenu.prevent
  >
    <div
      v-if="src && !loaded && !errored"
      class="absolute inset-0 flex items-center justify-center pointer-events-none"
      aria-hidden="true"
    >
      <div class="absolute inset-0 bg-surface-container koma-shimmer" />
      <KomaSpinner size="sm" class="relative text-on-surface-variant/60" />
    </div>

    <img
      v-if="resolvedSrc && !errored"
      :src="resolvedSrc"
      :alt="alt"
      loading="lazy"
      decoding="async"
      draggable="false"
      referrerpolicy="no-referrer"
      class="w-full h-full object-cover koma-protected-img transition-all duration-300 ease-surface-enter"
      :class="loaded ? 'opacity-100 scale-100' : 'opacity-0 scale-[1.03]'"
      @load="loaded = true"
      @error="handleImageError"
    >

    <div
      v-if="!src || errored"
      class="w-full h-full flex flex-col items-center justify-center gap-1 p-2 text-on-surface-variant bg-surface-container-low"
    >
      <KomaIcon name="menu_book" size-class="text-headline-md opacity-50" />
      <span v-if="fallbackLabel" class="font-mono text-[10px] uppercase tracking-wider opacity-60 text-center line-clamp-1">
        {{ fallbackLabel }}
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    src: string | null | undefined
    alt: string
    containerClass?: string
    fallbackLabel?: string
  }>(),
  {
    containerClass: 'w-20 min-h-[112px]',
    fallbackLabel: '',
  },
)

const { fetchCachedThumbnailUrl } = useDeviceCache()

const resolvedSrc = ref<string | null>(null)
const loaded = ref(false)
const errored = ref(false)

let activeBlobUrl: string | null = null
let loadSeq = 0
let isUnmounted = false

function revokeActiveBlob() {
  if (activeBlobUrl) {
    URL.revokeObjectURL(activeBlobUrl)
    activeBlobUrl = null
  }
}

async function resolveCover(src: string | null | undefined) {
  const seq = ++loadSeq
  revokeActiveBlob()
  loaded.value = false
  errored.value = false
  resolvedSrc.value = null

  if (!src) return

  if (!import.meta.client) {
    resolvedSrc.value = src
    return
  }

  try {
    const result = await fetchCachedThumbnailUrl(src)
    if (isUnmounted || seq !== loadSeq) {
      if (result.isBlob && result.url) {
        URL.revokeObjectURL(result.url)
      }
      return
    }
    if (result.isBlob) {
      activeBlobUrl = result.url
    }
    resolvedSrc.value = result.url
  } catch {
    if (isUnmounted || seq !== loadSeq) return
    resolvedSrc.value = src
  }
}

function handleImageError() {
  if (activeBlobUrl && resolvedSrc.value === activeBlobUrl && props.src && props.src !== activeBlobUrl) {
    revokeActiveBlob()
    resolvedSrc.value = props.src
    return
  }
  errored.value = true
}

watch(
  () => props.src,
  (newSrc) => {
    void resolveCover(newSrc)
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  isUnmounted = true
  loadSeq += 1
  revokeActiveBlob()
})
</script>

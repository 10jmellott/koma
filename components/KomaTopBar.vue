<template>
  <header
    class="px-page-margin pt-gutter-xl pb-gutter-md flex items-center justify-between gap-gutter-sm border-b border-outline-variant bg-surface/95 backdrop-blur-sm sticky top-0 z-20"
  >
    <template v-if="variant === 'contextual'">
      <button
        type="button"
        :aria-label="backLabel"
        class="inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface-container-low text-on-surface border border-outline-variant hover:bg-surface-container active:scale-95 transition-all duration-state-change ease-state-change shrink-0"
        @click="handleBack"
      >
        <KomaIcon name="arrow_back" size-class="text-title-md" />
      </button>

      <div class="flex flex-col items-center text-center min-w-0 flex-1">
        <h1 class="font-title text-title-md text-on-surface truncate max-w-full">
          {{ title }}
        </h1>
        <span
          v-if="subtitle"
          class="text-on-surface-variant truncate max-w-full"
          :class="monoSubtitle ? 'font-mono text-mono-sm tabular-nums' : 'font-body text-body-sm'"
        >
          {{ subtitle }}
        </span>
      </div>

      <div class="shrink-0 flex items-center justify-end min-w-[40px]">
        <slot name="right" />
      </div>
    </template>

    <template v-else>
      <div class="flex flex-col min-w-0">
        <h1 class="font-headline text-headline-lg text-on-surface truncate">
          {{ title }}
        </h1>
        <span
          v-if="subtitle"
          class="font-body text-body-sm text-on-surface-variant truncate"
        >
          {{ subtitle }}
        </span>
      </div>

      <div class="flex items-center gap-gutter-xs shrink-0">
        <slot name="right" />
      </div>
    </template>
  </header>
</template>

<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    title: string
    subtitle?: string
    variant?: 'primary' | 'contextual'
    backTo?: string
    backLabel?: string
    monoSubtitle?: boolean
  }>(),
  {
    subtitle: '',
    variant: 'primary',
    backTo: '/',
    backLabel: 'Go back',
    monoSubtitle: false,
  },
)

const router = useRouter()

function handleBack() {
  if (import.meta.client && window.history.length > 1) {
    router.back()
  } else {
    router.push(props.backTo)
  }
}
</script>

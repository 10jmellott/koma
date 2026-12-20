<template>
  <div>
    <!-- Mobile Sticky Koma Brand Bar (hidden on desktop where the left rail hosts brand & theme) -->
    <header
      class="koma-mobile-bar px-page-margin h-14 flex items-center justify-between gap-gutter-sm border-b border-outline-variant bg-surface/95 backdrop-blur-sm sticky top-0 z-20"
    >
      <div class="flex items-center gap-gutter-sm min-w-0">
        <button
          v-if="showBack"
          type="button"
          :aria-label="backLabel"
          class="group inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container-low text-on-surface border border-outline-variant hover:bg-surface-container active:scale-90 transition-all duration-state-change ease-state-change shrink-0"
          @click="handleBack"
        >
          <KomaIcon name="arrow_back" size-class="text-title-md transition-transform duration-state-change group-hover:-translate-x-0.5" />
        </button>

        <NuxtLink
          to="/"
          class="inline-flex items-center gap-gutter-sm group focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm active:scale-[0.98] transition-transform duration-state-change"
          aria-label="Koma home"
        >
          <KomaLogo size="md" />
          <span class="font-headline text-headline-md text-on-surface tracking-tight leading-none group-hover:text-primary transition-colors duration-state-change">
            Koma
          </span>
        </NuxtLink>
      </div>

      <div class="flex items-center gap-gutter-xs shrink-0">
        <KomaThemeToggle />
        <NuxtLink
          to="/settings"
          aria-label="Settings"
          :aria-current="route.path === '/settings' ? 'page' : undefined"
          class="group inline-flex items-center justify-center w-10 h-10 rounded-full border transition-all duration-state-change ease-state-change active:scale-90"
          :class="
            route.path === '/settings'
              ? 'bg-secondary-container text-on-secondary-container border-outline-variant'
              : 'bg-surface-container-low text-on-surface border-outline-variant hover:bg-surface-container'
          "
        >
          <KomaIcon name="tune" size-class="text-title-md transition-transform duration-surface-enter ease-spring group-hover:rotate-45" />
        </NuxtLink>
      </div>
    </header>

    <!-- Consistent Page Title & Context Row (primary editorial header on desktop) -->
    <div
      v-if="title || $slots.actions"
      class="koma-main-inner"
    >
      <div
        class="koma-page-header pt-gutter-lg pb-gutter-xs flex items-center justify-between gap-gutter-md panel-enter"
      >
        <div class="flex items-center gap-gutter-md min-w-0">
          <button
            v-if="showBack"
            type="button"
            :aria-label="backLabel"
            class="koma-desktop-back group items-center justify-center w-9 h-9 rounded-full bg-surface-container-low text-on-surface border border-outline-variant hover:bg-surface-container active:scale-90 transition-all duration-state-change ease-state-change shrink-0"
            @click="handleBack"
          >
            <KomaIcon name="arrow_back" size-class="text-title-md transition-transform duration-state-change group-hover:-translate-x-0.5" />
          </button>

          <div v-if="title" class="flex flex-col min-w-0">
            <component
              :is="headingTag"
              class="font-headline text-on-surface truncate"
              :class="headingTag === 'h1' ? 'koma-page-title' : 'koma-page-title-sm'"
            >
              {{ title }}
            </component>
            <span
              v-if="subtitle"
              class="text-on-surface-variant truncate"
              :class="monoSubtitle ? 'font-mono text-mono-sm tabular-nums' : 'font-body text-body-sm'"
            >
              {{ subtitle }}
            </span>
          </div>
        </div>

        <div v-if="$slots.actions" class="flex items-center gap-gutter-xs shrink-0">
          <slot name="actions" />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    title?: string
    subtitle?: string
    showBack?: boolean
    backTo?: string
    backLabel?: string
    monoSubtitle?: boolean
    headingTag?: 'h1' | 'h2' | 'p'
  }>(),
  {
    title: '',
    subtitle: '',
    showBack: false,
    backTo: '/',
    backLabel: 'Go back',
    monoSubtitle: false,
    headingTag: 'h1',
  },
)

const route = useRoute()
const { goUp } = useAppNavigation()

function handleBack() {
  void goUp(props.backTo)
}
</script>

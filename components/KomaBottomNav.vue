<template>
  <nav
    aria-label="Primary navigation"
    class="koma-nav koma-scroll"
  >
    <div class="flex flex-col gap-5">
      <!-- Desktop Brand Lockup -->
      <div class="koma-nav-desktop-brand px-2">
        <NuxtLink
          to="/"
          class="inline-flex items-center gap-gutter-sm group focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm active:scale-[0.98] transition-transform duration-state-change"
          aria-label="Koma home"
        >
          <KomaLogo size="md" />
          <div class="flex flex-col min-w-0">
            <span class="font-headline text-headline-md text-on-surface tracking-tight leading-none group-hover:text-primary transition-colors duration-state-change">
              Koma
            </span>
            <span class="font-mono text-[10px] uppercase tracking-[0.14em] text-on-surface-variant mt-1">
              Paper &amp; Ink Reader
            </span>
          </div>
        </NuxtLink>
      </div>

      <!-- Primary Navigation Links (3-col bottom bar on mobile, vertical rail on desktop) -->
      <ul class="koma-nav-list">
        <li v-for="item in primaryNavItems" :key="item.to">
          <NuxtLink
            :to="item.to"
            :aria-current="isPrimaryActive(item.to) ? 'page' : undefined"
            class="koma-nav-link group transition-all duration-state-change ease-state-change active:scale-[0.98]"
            :class="
              isPrimaryActive(item.to)
                ? 'text-primary'
                : 'text-on-surface-variant hover:text-on-surface'
            "
          >
            <span
              class="koma-nav-icon-pill inline-flex items-center justify-center px-3.5 py-0.5 rounded-full transition-all duration-surface-enter ease-spring"
              :class="
                isPrimaryActive(item.to)
                  ? 'bg-primary/15 dark:bg-primary/20 scale-100'
                  : 'bg-transparent scale-90 group-hover:bg-on-surface/5'
              "
            >
              <KomaIcon
                :name="item.icon"
                :filled="isPrimaryActive(item.to)"
                size-class="text-title-md transition-transform duration-surface-enter ease-spring"
                :class="isPrimaryActive(item.to) ? 'scale-105' : 'group-hover:scale-105'"
              />
            </span>
            <span class="koma-nav-label font-label text-label-sm transition-colors duration-state-change">
              {{ item.label }}
            </span>
          </NuxtLink>
        </li>
      </ul>

      <!-- Desktop Secondary Workspace Links -->
      <div class="koma-nav-desktop-secondary pt-4 border-t border-outline-variant/70">
        <span class="px-3 pb-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-on-surface-variant">
          Workspace
        </span>
        <ul class="flex flex-col gap-1">
          <li v-for="item in secondaryNavItems" :key="item.to">
            <NuxtLink
              :to="item.to"
              :aria-current="route.path === item.to ? 'page' : undefined"
              class="koma-nav-link group transition-all duration-state-change ease-state-change active:scale-[0.98]"
              :class="
                route.path === item.to
                  ? 'text-primary'
                  : 'text-on-surface-variant hover:text-on-surface'
              "
            >
              <KomaIcon
                :name="item.icon"
                :filled="route.path === item.to"
                size-class="text-title-md transition-transform duration-surface-enter ease-spring group-hover:scale-105"
              />
              <span class="koma-nav-label font-label text-label-sm transition-colors duration-state-change">
                {{ item.label }}
              </span>
            </NuxtLink>
          </li>
        </ul>
      </div>
    </div>

    <!-- Desktop Sidebar Footer (Theme Toggle & Local Indicator) -->
    <div class="koma-nav-desktop-footer">
      <div class="flex items-center justify-between gap-gutter-sm px-1">
        <div class="flex flex-col min-w-0">
          <span class="font-label text-label-sm text-on-surface capitalize">
            {{ resolvedTheme }} theme
          </span>
          <span class="font-mono text-[11px] text-on-surface-variant truncate">
            Local · Zero telemetry
          </span>
        </div>
        <KomaThemeToggle />
      </div>
    </div>
  </nav>
</template>

<script setup lang="ts">
const route = useRoute()
const { resolvedTheme } = useKomaSettings()

const primaryNavItems = [
  { to: '/', label: 'Home', icon: 'home' },
  { to: '/search', label: 'Search', icon: 'search' },
  { to: '/library', label: 'Library', icon: 'collections_bookmark' },
]

const secondaryNavItems = [
  { to: '/downloads', label: 'Downloads', icon: 'download_for_offline' },
  { to: '/insights', label: 'Insights', icon: 'bar_chart' },
  { to: '/settings', label: 'Settings', icon: 'tune' },
]

function isPrimaryActive(to: string): boolean {
  return route.path === to
}
</script>

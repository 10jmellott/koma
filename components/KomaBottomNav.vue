<template>
  <nav
    aria-label="Primary navigation"
    class="fixed bottom-0 inset-x-0 max-w-md sm:max-w-lg md:max-w-2xl mx-auto bg-[#D7DCE5]/[0.82] dark:bg-[#07090C]/[0.82] backdrop-blur-md backdrop-saturate-150 border-t border-outline-variant/80 dark:border-outline-variant/70 md:border-x shadow-[0_-1px_12px_rgba(0,0,0,0.06)] dark:shadow-[0_-1px_16px_rgba(0,0,0,0.35)] px-page-margin pt-gutter-sm pb-safe z-30"
  >
    <ul class="grid grid-cols-3 gap-gutter-xs">
      <li v-for="item in navItems" :key="item.to">
        <NuxtLink
          :to="item.to"
          :aria-current="isActive(item.match) ? 'page' : undefined"
          class="group flex flex-col items-center gap-gutter-xs py-gutter-xs rounded-lg transition-all duration-state-change ease-state-change active:scale-95"
          :class="
            isActive(item.match)
              ? 'text-primary'
              : 'text-on-surface-variant hover:text-on-surface'
          "
        >
          <span
            class="inline-flex items-center justify-center px-3.5 py-0.5 rounded-full transition-all duration-surface-enter ease-spring"
            :class="
              isActive(item.match)
                ? 'bg-primary/15 dark:bg-primary/20 scale-100'
                : 'bg-transparent scale-90 group-hover:bg-on-surface/5'
            "
          >
            <KomaIcon
              :name="item.icon"
              :filled="isActive(item.match)"
              size-class="text-title-md transition-transform duration-surface-enter ease-spring"
              :class="isActive(item.match) ? 'scale-105' : 'group-hover:scale-105'"
            />
          </span>
          <span class="font-label text-label-sm transition-colors duration-state-change">
            {{ item.label }}
          </span>
        </NuxtLink>
      </li>
    </ul>
  </nav>
</template>

<script setup lang="ts">
const route = useRoute()

const navItems = [
  { to: '/', label: 'Home', icon: 'home', match: ['/', '/settings'] },
  { to: '/search', label: 'Search', icon: 'search', match: ['/search'] },
  { to: '/library', label: 'Library', icon: 'collections_bookmark', match: ['/library', '/downloads', '/insights'] },
]

function isActive(paths: string[]): boolean {
  return paths.includes(route.path)
}
</script>

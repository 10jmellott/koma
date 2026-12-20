<template>
  <nav
    aria-label="Primary navigation"
    class="fixed bottom-0 inset-x-0 max-w-md sm:max-w-lg md:max-w-2xl mx-auto bg-surface-container-lowest/95 backdrop-blur-sm border-t border-outline-variant md:border-x px-page-margin pt-gutter-sm pb-safe z-30"
  >
    <ul class="grid grid-cols-3 gap-gutter-xs">
      <li v-for="item in navItems" :key="item.to">
        <NuxtLink
          :to="item.to"
          :aria-current="isActive(item.match) ? 'page' : undefined"
          class="flex flex-col items-center gap-gutter-xs py-gutter-xs rounded-lg transition-colors duration-state-change ease-state-change"
          :class="
            isActive(item.match)
              ? 'text-primary'
              : 'text-on-surface-variant hover:text-on-surface'
          "
        >
          <KomaIcon :name="item.icon" :filled="isActive(item.match)" size-class="text-title-md" />
          <span class="font-label text-label-sm">{{ item.label }}</span>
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

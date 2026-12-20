<template>
  <button
    type="button"
    :aria-label="resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'"
    :title="resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'"
    class="inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface-container-low text-on-surface border border-outline-variant transition-all duration-state-change ease-state-change hover:bg-surface-container active:scale-90 overflow-hidden"
    @click="toggleTheme()"
  >
    <Transition name="icon-swap" mode="out-in">
      <KomaIcon
        :key="resolvedTheme"
        :name="resolvedTheme === 'dark' ? 'light_mode' : 'dark_mode'"
        size-class="text-title-md"
      />
    </Transition>
  </button>
</template>

<script setup lang="ts">
const { resolvedTheme, toggleTheme } = useKomaSettings()
</script>

<template>
  <div class="min-h-[100dvh] bg-surface text-on-surface flex items-center justify-center p-page-margin">
    <div class="max-w-md w-full">
      <KomaEmptyState
        icon="menu_book"
        :title="error?.statusCode === 404 ? 'Page not found' : 'Something went wrong'"
        :description="error?.message || 'Return to your Reading Desk to continue browsing.'"
      >
        <template #action>
          <button
            type="button"
            class="rounded-full bg-primary text-on-primary px-gutter-lg py-gutter-xs font-label text-label-sm hover:bg-primary-container active:scale-95 transition-all duration-state-change"
            @click="clearError({ redirect: '/' })"
          >
            Back to Reading Desk
          </button>
        </template>
      </KomaEmptyState>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { NuxtError } from '#app'

defineProps<{
  error: NuxtError
}>()
</script>

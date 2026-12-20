<template>
  <component
    :is="interactive ? 'button' : 'span'"
    :type="interactive ? 'button' : undefined"
    :aria-pressed="interactive && active !== undefined ? active : undefined"
    class="inline-flex items-center gap-gutter-xs rounded-full font-label text-label-sm transition-all duration-state-change ease-spring whitespace-nowrap"
    :class="[
      size === 'compact' ? 'px-gutter-sm py-0.5' : 'px-gutter-md py-gutter-xs',
      variantClass,
      interactive ? 'cursor-pointer hover:-translate-y-[0.5px] active:scale-[0.94]' : '',
    ]"
  >
    <slot />
  </component>
</template>

<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    variant?: 'default' | 'primary' | 'secondary' | 'tertiary' | 'exclude'
    size?: 'default' | 'compact'
    interactive?: boolean
    active?: boolean
  }>(),
  {
    variant: 'default',
    size: 'default',
    interactive: false,
    active: undefined,
  },
)

const variantClass = computed(() => {
  switch (props.variant) {
    case 'primary':
      return 'bg-primary border border-primary text-on-primary hover:bg-primary-container hover:border-primary-container'
    case 'secondary':
      return 'bg-secondary-container border border-secondary-container text-on-secondary-container hover:bg-surface-variant hover:border-surface-variant'
    case 'tertiary':
      return 'bg-tertiary-container border border-tertiary-container text-on-tertiary-container'
    case 'exclude':
      return 'bg-error-container border border-error-container text-on-error-container'
    default:
      return 'bg-surface-container-low border border-outline-variant text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
  }
})
</script>

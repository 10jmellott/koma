<template>
  <div class="relative overflow-hidden rounded-lg">
    <!-- Sits behind the row: swipe left on touch, or tab to it, to uncover it -->
    <button
      ref="actionRef"
      type="button"
      :aria-label="actionLabel"
      class="md:hidden absolute inset-y-0 right-0 w-20 flex flex-col items-center justify-center gap-gutter-xs bg-error text-on-error font-label text-label-sm"
      :class="offset < 0 ? '' : 'opacity-0'"
      @focus="emit('update:open', true)"
      @blur="emit('update:open', false)"
      @click="emit('action', $event)"
    >
      <KomaIcon :name="actionIcon" size-class="text-title-md" />
      <span>{{ actionText }}</span>
    </button>

    <div
      class="relative touch-pan-y md:!transform-none"
      :class="dragOffset === null ? 'transition-transform duration-surface-enter ease-surface-enter' : ''"
      :style="offset < 0 ? { transform: `translateX(${offset}px)` } : undefined"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="resetDrag"
      @click.capture="onClickCapture"
    >
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
const props = defineProps<{
  open: boolean
  actionLabel: string
  actionText: string
  actionIcon: string
}>()

const emit = defineEmits<{
  'update:open': [open: boolean]
  action: [ev: MouseEvent]
}>()

const ACTION_WIDTH = 80 // matches w-20
const DRAG_SLOP = 8

const actionRef = ref<HTMLButtonElement | null>(null)
const dragOffset = ref<number | null>(null)
const offset = computed(() => dragOffset.value ?? (props.open ? -ACTION_WIDTH : 0))

let start: { id: number; x: number; y: number } | null = null
let swiped = false
let pressedWhileOpen = false

function onPointerDown(ev: PointerEvent) {
  swiped = false
  // Read now: pressing the row blurs a focused action, which closes it before the click lands
  pressedWhileOpen = props.open && Boolean(actionRef.value?.offsetWidth)
  // The action is display:none on larger screens, where the row shows its own button
  if (ev.pointerType === 'mouse' || !ev.isPrimary || !actionRef.value?.offsetWidth) return
  start = { id: ev.pointerId, x: ev.clientX, y: ev.clientY }
}

function onPointerMove(ev: PointerEvent) {
  if (!start || ev.pointerId !== start.id) return
  const dx = ev.clientX - start.x
  const dy = ev.clientY - start.y

  if (dragOffset.value === null) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) < DRAG_SLOP) return
    if (Math.abs(dy) >= Math.abs(dx)) {
      start = null
      return
    }
    swiped = true
  }
  const base = props.open ? -ACTION_WIDTH : 0
  dragOffset.value = Math.min(0, Math.max(-ACTION_WIDTH, base + dx))
}

function onPointerUp() {
  if (dragOffset.value !== null) {
    emit('update:open', dragOffset.value < -ACTION_WIDTH / 2)
  }
  resetDrag()
}

function resetDrag() {
  start = null
  dragOffset.value = null
}

// A swipe must not follow the row's links, and tapping an open row only closes it
function onClickCapture(ev: MouseEvent) {
  // Keyboard clicks report detail 0 and never follow a swipe or press
  if (ev.detail === 0 || (!swiped && !pressedWhileOpen)) return
  ev.preventDefault()
  ev.stopPropagation()
  if (!swiped) emit('update:open', false)
  swiped = false
  pressedWhileOpen = false
}
</script>

<template>
  <div class="min-h-screen bg-surface text-on-surface">
    <div class="min-h-screen max-w-md sm:max-w-lg md:max-w-2xl mx-auto bg-surface md:border-x md:border-outline-variant/60 flex flex-col justify-between pb-24">
      <div class="flex-1">
        <slot />
      </div>
      <KomaBottomNav />
    </div>
  </div>
</template>

const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env || {}
const baseURL = env.NUXT_APP_BASE_URL || '/'

export default defineNuxtConfig({
  compatibilityDate: '2025-01-15',
  ssr: false,
  devtools: { enabled: false },

  modules: [
    '@nuxtjs/tailwindcss',
    '@vite-pwa/nuxt',
  ],

  css: ['~/assets/css/main.css'],

  // Launch splash, rendered into index.html before the app boots. It lives outside
  // #__nuxt and is hidden by plugins/app-update.client.ts (not auto-removed by Nuxt)
  // so it can stay up while a new version is applied behind it.
  spaLoadingTemplate: 'app/spa-loading-template.html',

  experimental: {
    spaLoadingTemplateLocation: 'body',
  },

  runtimeConfig: {
    public: {
      proxyBaseUrl: env.NUXT_PUBLIC_PROXY_BASE_URL || env.PROXY_BASE_URL || '',
      mangadexApiBase: 'https://api.mangadex.org',
      mangadexUploadsBase: 'https://uploads.mangadex.org',
    },
  },

  app: {
    baseURL,
    spaLoaderAttrs: { id: '' },
    pageTransition: { name: 'page', mode: 'out-in' },
    head: {
      title: 'Koma — Clean Minimal Manga Reader',
      htmlAttrs: { lang: 'en' },
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover' },
        {
          name: 'description',
          content: 'An editorial, paper-and-ink manga discovery and reading application powered by MangaDex.',
        },
        { name: 'theme-color', content: '#F9F9FD', media: '(prefers-color-scheme: light)' },
        { name: 'theme-color', content: '#111316', media: '(prefers-color-scheme: dark)' },
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-status-bar-style', content: 'default' },
        { name: 'apple-mobile-web-app-title', content: 'Koma' },
      ],
      link: [
        { rel: 'icon', type: 'image/x-icon', href: `${baseURL}favicon.ico` },
        { rel: 'icon', type: 'image/png', sizes: '32x32', href: `${baseURL}favicon-32x32.png` },
        { rel: 'apple-touch-icon', sizes: '180x180', href: `${baseURL}icons/apple-touch-icon.png` },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Crimson+Pro:wght@500;600;700&family=Commissioner:wght@400;500;600&family=Spline+Sans+Mono:wght@400;500&display=swap',
        },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=block',
        },
      ],
      script: [
        {
          // Apply persisted theme before first paint to prevent light/dark flash
          innerHTML: `(function(){try{var s=localStorage.getItem('koma_settings_v1');var t=s?JSON.parse(s).theme:'system';var d=t==='dark'||(t!=='light'&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(d){document.documentElement.classList.add('dark');}}catch(e){}})();`,
          type: 'text/javascript',
        },
      ],
    },
  },

  pwa: {
    // 'prompt' keeps a new worker waiting instead of activating and hard-reloading
    // mid-launch; plugins/app-update.client.ts decides when to apply it.
    registerType: 'prompt',
    manifest: {
      name: 'Koma — Minimal Manga Reader',
      short_name: 'Koma',
      description: 'Distraction-free editorial manga discovery and reader powered by MangaDex.',
      theme_color: '#00375E',
      background_color: '#F9F9FD',
      display: 'standalone',
      orientation: 'portrait-primary',
      start_url: baseURL,
      scope: baseURL,
      categories: ['books', 'entertainment', 'comics'],
      icons: [
        {
          src: 'icons/pwa-192x192.png',
          sizes: '192x192',
          type: 'image/png',
        },
        {
          src: 'icons/pwa-512x512.png',
          sizes: '512x512',
          type: 'image/png',
        },
        {
          src: 'icons/pwa-maskable-512x512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'maskable',
        },
      ],
    },
    workbox: {
      globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
      navigateFallback: `${baseURL}index.html`,
      cleanupOutdatedCaches: true,
      runtimeCaching: [
        {
          urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/i,
          handler: 'CacheFirst',
          options: {
            cacheName: 'koma-google-fonts',
            expiration: {
              maxEntries: 20,
              maxAgeSeconds: 60 * 60 * 24 * 365,
            },
            cacheableResponse: { statuses: [0, 200] },
          },
        },
      ],
    },
    client: {
      installPrompt: true,
    },
    devOptions: {
      enabled: false,
    },
  },

  nitro: {
    prerender: {
      crawlLinks: false,
    },
  },

  tailwindcss: {
    cssPath: '~/assets/css/main.css',
    configPath: 'tailwind.config.ts',
  },
})

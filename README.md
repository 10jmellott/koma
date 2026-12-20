# Koma

An editorial, paper-and-ink manga discovery and reading web application powered by the MangaDex v5 API.

## Features

- **Reading Desk (Home)**: Continue-reading progress rail paired with time-windowed discovery feeds (`Trending 7d`, `Rising 60d`, `Completed Gems`).
- **Advanced Search**: Live title search, tri-state (`+ include` / `− exclude` / `AND|OR`) tag matrix, sort/rating/status/demographic filters, and `Surprise Me` random discovery.
- **Library & Updates**: Custom reading shelves, bookmark status tracking, and a date-grouped Updates feed.
- **Series Details**: Hero metadata, clickable tags, scanlation group deduplication & preference, inline chapter gap detection, offline chapter caching, and similar series.
- **Distraction-Free Reader**: Paged (`RTL` / `LTR` + tablet double-page spread) and Continuous Vertical Scroll modes, ergonomics sheet (dark/gray/sepia backdrop, auto-crop margins, night brightness tint, data saver), keyboard & swipe navigation, and offline playback.
- **Offline Downloads & Private Insights**: Browser Cache API offline chapter storage and 100% local on-device reading streak, monthly volume, and genre insights.
- **Light & Dark Theme + Installable PWA**: Semantic paper-and-ink light & deep charcoal dark palettes with Web App Manifest and Workbox Service Worker.

## Configuration

All MangaDex API and image requests route through a CORS proxy configured via environment variable (never hardcoded in source):

```bash
cp .env.example .env
# Set NUXT_PUBLIC_PROXY_BASE_URL to your proxy base URL
```

For GitHub Pages deployment, set `PROXY_BASE_URL` as a GitHub Actions Repository Secret.

## Development

```bash
npm install
npm run dev
```

## Static Build

```bash
npm run typecheck
NUXT_APP_BASE_URL=/koma/ npm run generate
```

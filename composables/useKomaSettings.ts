import type { ContentRating } from '~/types/mangadex'

export type ThemeMode = 'light' | 'dark' | 'system'
export type ReaderMode = 'paged-rtl' | 'paged-ltr' | 'vertical'
export type PageFitMode = 'width' | 'height' | 'original'
export type ReaderBgMode = 'dark' | 'gray' | 'sepia'
export type DoubleSpreadMode = 'auto' | 'off' | 'on'
export type VerticalGapMode = 'tight' | 'seamless'
export type SearchSortKey = 'rating' | 'relevance' | 'latestUploadedChapter' | 'followedCount'

export interface KomaSettings {
  theme: ThemeMode
  contentRatings: ContentRating[]
  chapterLanguage: string
  hideUntranslated: boolean
  preferredTagNames: string[]
  excludedTagNames: string[]
  defaultSort: SearchSortKey
  readerMode: ReaderMode
  pageFit: PageFitMode
  preloadPages: boolean
  darkReaderCanvas: boolean
  readerBackground: ReaderBgMode
  autoCropMargins: boolean
  doublePageSpread: DoubleSpreadMode
  nightBrightness: number
  verticalPageGap: VerticalGapMode
  dataSaver: boolean
  autoDeleteReadCache: boolean
  wifiOnlyDownloads: boolean
}

const STORAGE_KEY = 'koma_settings_v1'

export const DEFAULT_SETTINGS: KomaSettings = {
  theme: 'system',
  contentRatings: ['safe', 'suggestive'],
  chapterLanguage: 'en',
  hideUntranslated: true,
  preferredTagNames: ['Fantasy', 'Mystery', 'Adventure', 'Sci-Fi'],
  excludedTagNames: ['Gore', 'Harem'],
  defaultSort: 'rating',
  readerMode: 'vertical',
  pageFit: 'width',
  preloadPages: true,
  darkReaderCanvas: false,
  readerBackground: 'dark',
  autoCropMargins: true,
  doublePageSpread: 'auto',
  nightBrightness: 90,
  verticalPageGap: 'tight',
  dataSaver: false,
  autoDeleteReadCache: true,
  wifiOnlyDownloads: true,
}

let initialized = false

function loadSettings(): KomaSettings {
  if (!import.meta.client) return { ...DEFAULT_SETTINGS }
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...DEFAULT_SETTINGS }
    const parsed = JSON.parse(raw) as Partial<KomaSettings>
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      contentRatings:
        Array.isArray(parsed.contentRatings) && parsed.contentRatings.length > 0
          ? parsed.contentRatings
          : [...DEFAULT_SETTINGS.contentRatings],
      preferredTagNames: Array.isArray(parsed.preferredTagNames)
        ? parsed.preferredTagNames
        : [...DEFAULT_SETTINGS.preferredTagNames],
      excludedTagNames: Array.isArray(parsed.excludedTagNames)
        ? parsed.excludedTagNames
        : [...DEFAULT_SETTINGS.excludedTagNames],
    }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

function applyThemeToDom(mode: ThemeMode): 'light' | 'dark' {
  if (!import.meta.client) return 'light'
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
  const resolved: 'light' | 'dark' = mode === 'dark' || (mode === 'system' && prefersDark) ? 'dark' : 'light'
  document.documentElement.classList.toggle('dark', resolved === 'dark')
  const metaTheme = document.querySelector('meta[name="theme-color"]:not([media])') as HTMLMetaElement | null
  if (metaTheme) {
    metaTheme.content = resolved === 'dark' ? '#111316' : '#F9F9FD'
  }
  return resolved
}

export function useKomaSettings() {
  const settings = useState<KomaSettings>('koma:settings', () => loadSettings())
  const resolvedTheme = useState<'light' | 'dark'>('koma:resolvedTheme', () => 'light')
  const lastSavedLabel = useState<string>('koma:settingsSavedLabel', () => 'Local preferences · Saved')

  if (import.meta.client && !initialized) {
    initialized = true
    resolvedTheme.value = applyThemeToDom(settings.value.theme)

    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    mq.addEventListener('change', () => {
      if (settings.value.theme === 'system') {
        resolvedTheme.value = applyThemeToDom('system')
      }
    })
  }

  function persist(label = 'Local preferences · Saved') {
    if (!import.meta.client) return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings.value))
      lastSavedLabel.value = label
    } catch {
      // Ignore storage quota errors
    }
  }

  function updateSetting<K extends keyof KomaSettings>(
    key: K,
    value: KomaSettings[K],
    label = 'Preferences · Updated',
  ) {
    settings.value = {
      ...settings.value,
      [key]: value,
    }
    if (key === 'theme') {
      resolvedTheme.value = applyThemeToDom(value as ThemeMode)
    }
    persist(label)
  }

  function toggleTheme() {
    const next: ThemeMode = resolvedTheme.value === 'dark' ? 'light' : 'dark'
    updateSetting('theme', next, `Theme · ${next === 'dark' ? 'Dark' : 'Light'}`)
  }

  function toggleContentRating(rating: ContentRating) {
    const current = new Set(settings.value.contentRatings)
    if (current.has(rating)) {
      if (current.size === 1) return // Keep at least one rating enabled
      current.delete(rating)
    } else {
      current.add(rating)
    }
    updateSetting('contentRatings', Array.from(current), 'Content ratings · Updated')
  }

  function togglePreferredTag(tagName: string) {
    const current = new Set(settings.value.preferredTagNames)
    if (current.has(tagName)) {
      current.delete(tagName)
    } else {
      current.add(tagName)
      // Remove from excluded if present
      const exc = settings.value.excludedTagNames.filter((t) => t !== tagName)
      settings.value.excludedTagNames = exc
    }
    updateSetting('preferredTagNames', Array.from(current), 'Tags · Updated')
  }

  function toggleExcludedTag(tagName: string) {
    const current = new Set(settings.value.excludedTagNames)
    if (current.has(tagName)) {
      current.delete(tagName)
    } else {
      current.add(tagName)
      // Remove from preferred if present
      const pref = settings.value.preferredTagNames.filter((t) => t !== tagName)
      settings.value.preferredTagNames = pref
    }
    updateSetting('excludedTagNames', Array.from(current), 'Tags · Updated')
  }

  function cycleTagPreference(tagName: string) {
    const isPref = settings.value.preferredTagNames.includes(tagName)
    const isExc = settings.value.excludedTagNames.includes(tagName)
    if (!isPref && !isExc) {
      settings.value = {
        ...settings.value,
        preferredTagNames: [...settings.value.preferredTagNames, tagName],
      }
    } else if (isPref) {
      settings.value = {
        ...settings.value,
        preferredTagNames: settings.value.preferredTagNames.filter((t) => t !== tagName),
        excludedTagNames: [...settings.value.excludedTagNames, tagName],
      }
    } else {
      settings.value = {
        ...settings.value,
        excludedTagNames: settings.value.excludedTagNames.filter((t) => t !== tagName),
      }
    }
    persist('Tags · Updated')
  }

  function resetDefaults() {
    settings.value = {
      ...DEFAULT_SETTINGS,
      contentRatings: [...DEFAULT_SETTINGS.contentRatings],
      preferredTagNames: [...DEFAULT_SETTINGS.preferredTagNames],
      excludedTagNames: [...DEFAULT_SETTINGS.excludedTagNames],
    }
    resolvedTheme.value = applyThemeToDom(settings.value.theme)
    persist('Defaults · Restored')
  }

  return {
    settings,
    resolvedTheme,
    lastSavedLabel,
    updateSetting,
    toggleTheme,
    toggleContentRating,
    togglePreferredTag,
    toggleExcludedTag,
    cycleTagPreference,
    resetDefaults,
  }
}

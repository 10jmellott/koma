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
  // Empty = send no contentRating[] and let MangaDex apply its own defaults
  contentRatings: [],
  chapterLanguage: 'en',
  hideUntranslated: true,
  preferredTagNames: [],
  excludedTagNames: [],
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

function createDefaultSettings(): KomaSettings {
  return {
    ...DEFAULT_SETTINGS,
    contentRatings: [...DEFAULT_SETTINGS.contentRatings],
    preferredTagNames: [...DEFAULT_SETTINGS.preferredTagNames],
    excludedTagNames: [...DEFAULT_SETTINGS.excludedTagNames],
  }
}

function normalizeTagLists(preferred: unknown, excluded: unknown): {
  preferredTagNames: string[]
  excludedTagNames: string[]
} {
  const seen = new Set<string>()
  const preferredTagNames: string[] = []
  const excludedTagNames: string[] = []

  if (Array.isArray(preferred)) {
    for (const raw of preferred) {
      if (typeof raw !== 'string') continue
      const name = raw.trim()
      if (!name) continue
      const key = name.toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      preferredTagNames.push(name)
    }
  }

  if (Array.isArray(excluded)) {
    for (const raw of excluded) {
      if (typeof raw !== 'string') continue
      const name = raw.trim()
      if (!name) continue
      const key = name.toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      excludedTagNames.push(name)
    }
  }

  return { preferredTagNames, excludedTagNames }
}

function loadSettings(): KomaSettings {
  if (!import.meta.client) return createDefaultSettings()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return createDefaultSettings()
    const parsed = JSON.parse(raw) as Partial<KomaSettings>
    const normalizedTags = normalizeTagLists(
      Array.isArray(parsed.preferredTagNames)
        ? parsed.preferredTagNames
        : DEFAULT_SETTINGS.preferredTagNames,
      Array.isArray(parsed.excludedTagNames)
        ? parsed.excludedTagNames
        : DEFAULT_SETTINGS.excludedTagNames,
    )
    return {
      ...createDefaultSettings(),
      ...parsed,
      contentRatings:
        Array.isArray(parsed.contentRatings)
          ? [...parsed.contentRatings]
          : [...DEFAULT_SETTINGS.contentRatings],
      preferredTagNames: normalizedTags.preferredTagNames,
      excludedTagNames: normalizedTags.excludedTagNames,
    }
  } catch {
    return createDefaultSettings()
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
      current.delete(rating)
    } else {
      current.add(rating)
    }
    updateSetting('contentRatings', Array.from(current), 'Content ratings · Updated')
  }

  function getTagPreferenceState(tagName: string): 'preferred' | 'excluded' | 'none' {
    const key = tagName.toLowerCase()
    if (settings.value.preferredTagNames.some((t) => t.toLowerCase() === key)) return 'preferred'
    if (settings.value.excludedTagNames.some((t) => t.toLowerCase() === key)) return 'excluded'
    return 'none'
  }

  function togglePreferredTag(tagName: string) {
    const key = tagName.toLowerCase()
    const isPref = settings.value.preferredTagNames.some((t) => t.toLowerCase() === key)
    const prefWithout = settings.value.preferredTagNames.filter((t) => t.toLowerCase() !== key)
    const excWithout = settings.value.excludedTagNames.filter((t) => t.toLowerCase() !== key)
    settings.value = {
      ...settings.value,
      preferredTagNames: isPref ? prefWithout : [...prefWithout, tagName],
      excludedTagNames: excWithout,
    }
    persist('Tags · Updated')
  }

  function toggleExcludedTag(tagName: string) {
    const key = tagName.toLowerCase()
    const isExc = settings.value.excludedTagNames.some((t) => t.toLowerCase() === key)
    const prefWithout = settings.value.preferredTagNames.filter((t) => t.toLowerCase() !== key)
    const excWithout = settings.value.excludedTagNames.filter((t) => t.toLowerCase() !== key)
    settings.value = {
      ...settings.value,
      preferredTagNames: isExc ? settings.value.preferredTagNames : prefWithout,
      excludedTagNames: isExc ? excWithout : [...excWithout, tagName],
    }
    persist('Tags · Updated')
  }

  function cycleTagPreference(tagName: string) {
    const key = tagName.toLowerCase()
    const currentState = getTagPreferenceState(tagName)
    const prefWithout = settings.value.preferredTagNames.filter((t) => t.toLowerCase() !== key)
    const excWithout = settings.value.excludedTagNames.filter((t) => t.toLowerCase() !== key)

    if (currentState === 'none') {
      settings.value = {
        ...settings.value,
        preferredTagNames: [...prefWithout, tagName],
        excludedTagNames: excWithout,
      }
    } else if (currentState === 'preferred') {
      settings.value = {
        ...settings.value,
        preferredTagNames: prefWithout,
        excludedTagNames: [...excWithout, tagName],
      }
    } else {
      settings.value = {
        ...settings.value,
        preferredTagNames: prefWithout,
        excludedTagNames: excWithout,
      }
    }
    persist('Tags · Updated')
  }

  function resetDefaults() {
    settings.value = createDefaultSettings()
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
    getTagPreferenceState,
    togglePreferredTag,
    toggleExcludedTag,
    cycleTagPreference,
    resetDefaults,
  }
}

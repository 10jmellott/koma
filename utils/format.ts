import type { ContentRating, LocalizedString, PublicationStatus } from '~/types/mangadex'

export function pickLocalized(map: LocalizedString | undefined | null, preferredLang = 'en'): string {
  if (!map) return ''
  if (map[preferredLang]) return map[preferredLang]
  if (map.en) return map.en
  if (map['ja-ro']) return map['ja-ro']
  if (map.ja) return map.ja
  const firstKey = Object.keys(map)[0]
  return firstKey ? map[firstKey] : ''
}

export function formatRelativeTime(isoDate: string | null | undefined, compact = false): string {
  if (!isoDate) return ''
  const timestamp = new Date(isoDate).getTime()
  if (Number.isNaN(timestamp)) return ''
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000))

  if (diffSec < 60) return compact ? 'now' : 'just now'
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return compact ? `${diffMin}m` : `${diffMin}m ago`
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return compact ? `${diffHr}h` : `${diffHr}h ago`
  const diffDay = Math.floor(diffHr / 24)
  if (diffDay < 7) return compact ? `${diffDay}d` : `${diffDay}d ago`
  const diffWeek = Math.floor(diffDay / 7)
  if (diffWeek < 5) return compact ? `${diffWeek}w` : `${diffWeek}w ago`
  if (diffDay < 365) {
    const months = Math.max(1, Math.min(11, Math.floor(diffDay / 30)))
    return compact ? `${months}mo` : `${months}mo ago`
  }
  const diffYear = Math.max(1, Math.floor(diffDay / 365))
  return compact ? `${diffYear}y` : `${diffYear}y ago`
}

export function formatUtcDateParam(daysAgo: number): string {
  const d = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`
}

export function formatRating(rating: number | null | undefined): string {
  if (rating == null || Number.isNaN(rating)) return '—'
  return rating.toFixed(1)
}

export function formatContentRating(rating: ContentRating): string {
  switch (rating) {
    case 'safe':
      return 'Safe'
    case 'suggestive':
      return 'Suggestive'
    case 'erotica':
      return 'Erotica'
    case 'pornographic':
      return '18+'
    default:
      return 'Safe'
  }
}

export function formatStatus(status: PublicationStatus): string {
  switch (status) {
    case 'ongoing':
      return 'Ongoing'
    case 'completed':
      return 'Completed'
    case 'hiatus':
      return 'Hiatus'
    case 'cancelled':
      return 'Cancelled'
    default:
      return status
  }
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 MB'
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`
}

export function formatLanguageCode(code: string): string {
  return (code || 'en').toUpperCase()
}

export function formatChapterLabel(volume: string | null, chapter: string | null): string {
  const parts: string[] = []
  if (volume) parts.push(`Vol. ${volume}`)
  if (chapter) parts.push(`Ch. ${chapter}`)
  return parts.length ? parts.join(' ') : 'Oneshot'
}

export function formatChapterShortLabel(chapter: string | null): string {
  if (chapter && chapter.trim()) return `Ch. ${chapter.trim()}`
  return 'Oneshot'
}

export function getDayBucket(isoDate: string): 'Today' | 'Yesterday' | 'Earlier' {
  const date = new Date(isoDate)
  const now = new Date()
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const startYesterday = startToday - 24 * 60 * 60 * 1000
  const ts = date.getTime()
  if (ts >= startToday) return 'Today'
  if (ts >= startYesterday) return 'Yesterday'
  return 'Earlier'
}

export function cleanDescription(raw: string): string {
  if (!raw) return ''
  // Strip MangaDex markdown links and divider sections for clean editorial synopsis
  return raw
    .split(/\n---\n|\n\*\*Links\*\*/i)[0]
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_~`]/g, '')
    .trim()
}

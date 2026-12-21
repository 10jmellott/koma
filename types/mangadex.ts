export type ContentRating = 'safe' | 'suggestive' | 'erotica' | 'pornographic'
export type PublicationStatus = 'ongoing' | 'completed' | 'hiatus' | 'cancelled'
export type Demographic = 'shounen' | 'shoujo' | 'josei' | 'seinen' | 'none'

export type LocalizedString = Record<string, string>

export interface Relationship {
  id: string
  type: 'manga' | 'chapter' | 'cover_art' | 'author' | 'artist' | 'scanlation_group' | 'user' | 'creator' | string
  related?: string
  attributes?: Record<string, any>
}

export interface TagAttributes {
  name: LocalizedString
  description: LocalizedString
  group: 'content' | 'format' | 'genre' | 'theme'
  version: number
}

export interface MangaDexTag {
  id: string
  type: 'tag'
  attributes: TagAttributes
}

export interface MangaAttributes {
  title: LocalizedString
  altTitles: LocalizedString[]
  description: LocalizedString
  isLocked: boolean
  links?: Record<string, string>
  originalLanguage: string
  lastVolume: string | null
  lastChapter: string | null
  publicationDemographic: Demographic | null
  status: PublicationStatus
  year: number | null
  contentRating: ContentRating
  tags: MangaDexTag[]
  state: string
  chapterNumbersResetOnNewVolume: boolean
  createdAt: string
  updatedAt: string
  version: number
  availableTranslatedLanguages: (string | null)[]
  latestUploadedChapter: string | null
}

export interface MangaDexManga {
  id: string
  type: 'manga'
  attributes: MangaAttributes
  relationships: Relationship[]
}

export interface ChapterAttributes {
  title: string | null
  volume: string | null
  chapter: string | null
  pages: number
  translatedLanguage: string
  uploader?: string
  externalUrl: string | null
  version: number
  createdAt: string
  updatedAt: string
  publishAt: string
  readableAt: string
}

export interface MangaDexChapter {
  id: string
  type: 'chapter'
  attributes: ChapterAttributes
  relationships: Relationship[]
}

export interface MangaListResponse {
  result: 'ok' | 'error'
  response: 'collection'
  data: MangaDexManga[]
  limit: number
  offset: number
  total: number
}

export interface MangaResponse {
  result: 'ok' | 'error'
  response: 'entity'
  data: MangaDexManga
}

export interface ChapterListResponse {
  result: 'ok' | 'error'
  response: 'collection'
  data: MangaDexChapter[]
  limit: number
  offset: number
  total: number
}

export interface ChapterResponse {
  result: 'ok' | 'error'
  response: 'entity'
  data: MangaDexChapter
}

export interface TagListResponse {
  result: 'ok' | 'error'
  response: 'collection'
  data: MangaDexTag[]
  limit: number
  offset: number
  total: number
}

export interface AtHomeResponse {
  result: 'ok' | 'error'
  baseUrl: string
  chapter: {
    hash: string
    data: string[]
    dataSaver: string[]
  }
}

export interface MangaStatisticsItem {
  comments?: {
    threadId: number
    repliesCount: number
  } | null
  rating: {
    average: number | null
    bayesian: number | null
  }
  follows: number
}

export interface MangaStatisticsResponse {
  result: 'ok' | 'error'
  statistics: Record<string, MangaStatisticsItem>
}

export interface NormalizedManga {
  id: string
  title: string
  altTitle: string | null
  description: string
  coverFileName: string | null
  coverUrl: string | null
  coverUrlLarge: string | null
  authors: string[]
  artists: string[]
  year: number | null
  status: PublicationStatus
  contentRating: ContentRating
  demographic: Demographic | null
  originalLanguage: string
  availableLanguages: string[]
  lastChapter: string | null
  lastVolume: string | null
  updatedAt: string
  tags: Array<{
    id: string
    name: string
    group: 'content' | 'format' | 'genre' | 'theme'
  }>
  bayesianRating: number | null
  follows: number | null
}

export interface NormalizedChapter {
  id: string
  mangaId: string | null
  mangaTitle?: string
  mangaCoverUrl?: string | null
  mangaContentRating?: ContentRating
  volume: string | null
  chapter: string | null
  chapterNumeric: number | null
  title: string | null
  pages: number
  translatedLanguage: string
  externalUrl: string | null
  publishAt: string
  readableAt: string
  scanlationGroupId: string | null
  scanlationGroupName: string
}

export interface ChapterRowItem {
  kind: 'chapter'
  chapterKey: string
  primary: NormalizedChapter
  alternatives: NormalizedChapter[]
}

export interface ChapterGapItem {
  kind: 'gap'
  from: number
  to: number
  language: string
}

export type ChapterTimelineItem = ChapterRowItem | ChapterGapItem

export interface ChapterVolumeGroup {
  kind: 'volume'
  key: string
  volume: string | null
  label: string
  chapterRangeLabel: string
  chapterCount: number
  items: ChapterTimelineItem[]
}

export type VolumeTimelineEntry = ChapterVolumeGroup | ChapterGapItem

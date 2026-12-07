/**
 * The lesson list a teacher edits: one YouTube link per lesson. Mirrors the
 * API's rules (iconomy/courses/lessons.py) so mistakes show before a round trip.
 */
import type { Lesson } from '@/types/domain'
import { MIN_TEXT_LENGTH } from './course-draft'

export const MAX_LESSONS = 50
export const MAX_LESSON_TITLE_LENGTH = 200

/** One lesson on the wire. `id` names a lesson the course already has. */
export type LessonInput = { id?: string; title: string; youtubeUrl: string }

/** `key` identifies the row on screen; `id` exists once the API has stored it. */
export type LessonDraft = { key: string; id?: string; title: string; youtubeUrl: string }

export type LessonErrors = Readonly<Record<string, { title?: string; youtubeUrl?: string }>>

export type LessonsResult =
  | { ok: true; value: LessonInput[] }
  | { ok: false; errors: LessonErrors; listError?: string }

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/
const WATCH_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
])
const SHORT_HOSTS = new Set(['youtu.be', 'www.youtu.be'])
const PATH_PREFIXES = new Set(['embed', 'shorts', 'live', 'v'])

/** The 11-character video id in a bare id or a YouTube link, or null. */
export function parseYoutubeId(raw: string): string | null {
  const value = raw.trim()
  if (VIDEO_ID.test(value)) return value

  let url: URL
  try {
    url = new URL(value.includes('://') ? value : `https://${value}`)
  } catch {
    return null
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null

  const host = url.hostname.toLowerCase()
  const segments = url.pathname.split('/').filter(Boolean)
  let candidate: string | null = null
  if (SHORT_HOSTS.has(host) && segments.length === 1) {
    candidate = segments[0] ?? null
  } else if (WATCH_HOSTS.has(host)) {
    if (segments.length === 1 && segments[0] === 'watch') {
      candidate = url.searchParams.get('v')
    } else if (segments.length === 2 && PATH_PREFIXES.has(segments[0] ?? '')) {
      candidate = segments[1] ?? null
    }
  }
  return candidate !== null && VIDEO_ID.test(candidate) ? candidate : null
}

export function youtubeThumbnail(youtubeId: string): string {
  return `https://i.ytimg.com/vi/${youtubeId}/mqdefault.jpg`
}

let sequence = 0
function nextKey(): string {
  sequence += 1
  return `lesson-${sequence}`
}

export function newLessonDraft(): LessonDraft {
  return { key: nextKey(), title: '', youtubeUrl: '' }
}

export function lessonDraftsFrom(lessons: readonly Lesson[]): LessonDraft[] {
  return lessons.map((lesson) => ({
    key: nextKey(),
    id: lesson.id,
    title: lesson.title,
    youtubeUrl: `https://youtu.be/${lesson.youtubeId}`,
  }))
}

export function moveLesson<T>(list: readonly T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length || from === to) return [...list]
  const next = [...list]
  const [moved] = next.splice(from, 1)
  if (moved !== undefined) next.splice(to, 0, moved)
  return next
}

export function validateLessons(drafts: readonly LessonDraft[]): LessonsResult {
  const errors: Record<string, { title?: string; youtubeUrl?: string }> = {}
  const value: LessonInput[] = []

  for (const draft of drafts) {
    const title = draft.title.trim()
    const rowErrors: { title?: string; youtubeUrl?: string } = {}
    if (title.length < MIN_TEXT_LENGTH) {
      rowErrors.title = `O título da aula precisa ter pelo menos ${MIN_TEXT_LENGTH} caracteres.`
    } else if (title.length > MAX_LESSON_TITLE_LENGTH) {
      rowErrors.title = `O título da aula pode ter até ${MAX_LESSON_TITLE_LENGTH} caracteres.`
    }
    const youtubeId = parseYoutubeId(draft.youtubeUrl)
    if (youtubeId === null) {
      rowErrors.youtubeUrl = 'Cole o link de um vídeo do YouTube (ou o código de 11 caracteres).'
    }
    if (rowErrors.title || rowErrors.youtubeUrl) {
      errors[draft.key] = rowErrors
      continue
    }
    value.push({ ...(draft.id ? { id: draft.id } : {}), title, youtubeUrl: youtubeId ?? '' })
  }

  const listError =
    drafts.length > MAX_LESSONS ? `Um curso pode ter até ${MAX_LESSONS} aulas.` : undefined
  if (Object.keys(errors).length > 0 || listError) {
    return { ok: false, errors, ...(listError ? { listError } : {}) }
  }
  return { ok: true, value }
}

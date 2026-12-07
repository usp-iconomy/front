import { describe, expect, it } from 'vitest'
import {
  MAX_LESSONS,
  lessonDraftsFrom,
  moveLesson,
  newLessonDraft,
  parseYoutubeId,
  validateLessons,
  type LessonDraft,
} from './lessons'

const VIDEO = 'dQw4w9WgXcQ'

describe('parseYoutubeId', () => {
  it.each([
    [VIDEO, VIDEO],
    [`  ${VIDEO}  `, VIDEO],
    [`https://www.youtube.com/watch?v=${VIDEO}`, VIDEO],
    [`https://youtube.com/watch?feature=share&v=${VIDEO}&t=42s`, VIDEO],
    [`http://m.youtube.com/watch?v=${VIDEO}&list=PL123`, VIDEO],
    [`www.youtube.com/watch?v=${VIDEO}`, VIDEO],
    [`https://youtu.be/${VIDEO}?si=abc&t=10`, VIDEO],
    [`https://www.youtube.com/embed/${VIDEO}?start=5`, VIDEO],
    [`https://www.youtube-nocookie.com/embed/${VIDEO}`, VIDEO],
    [`https://www.youtube.com/shorts/${VIDEO}`, VIDEO],
    [`https://www.youtube.com/live/${VIDEO}?feature=shared`, VIDEO],
  ])('reads %s', (raw, expected) => {
    expect(parseYoutubeId(raw)).toBe(expected)
  })

  it.each([
    '',
    'dQw4w9WgXc',
    'not a video id',
    `https://vimeo.com/${VIDEO}`,
    `https://evil.example/watch?v=${VIDEO}`,
    `https://www.youtube.com.evil.example/watch?v=${VIDEO}`,
    'https://www.youtube.com/watch?v=short',
    'https://www.youtube.com/channel/UCabcdefghij',
    `ftp://youtu.be/${VIDEO}`,
  ])('refuses %s', (raw) => {
    expect(parseYoutubeId(raw)).toBeNull()
  })
})

function draft(overrides: Partial<LessonDraft> = {}): LessonDraft {
  return { ...newLessonDraft(), title: 'Introdução', youtubeUrl: `https://youtu.be/${VIDEO}`, ...overrides }
}

describe('validateLessons', () => {
  it('sends only the video id, and the id of a lesson the course already has', () => {
    const result = validateLessons([draft({ id: '1', title: '  Introdução  ' }), draft({ youtubeUrl: VIDEO })])
    expect(result).toEqual({
      ok: true,
      value: [
        { id: '1', title: 'Introdução', youtubeUrl: VIDEO },
        { title: 'Introdução', youtubeUrl: VIDEO },
      ],
    })
  })

  it('accepts an empty list', () => {
    expect(validateLessons([])).toEqual({ ok: true, value: [] })
  })

  it('marks each bad row by its key', () => {
    const bad = draft({ title: 'ab', youtubeUrl: 'https://example.org/video' })
    const result = validateLessons([draft(), bad])
    expect(result.ok).toBe(false)
    expect(!result.ok && result.errors[bad.key]?.title).toMatch(/pelo menos 3/)
    expect(!result.ok && result.errors[bad.key]?.youtubeUrl).toMatch(/youtube/i)
  })

  it('refuses more lessons than the API stores', () => {
    const result = validateLessons(Array.from({ length: MAX_LESSONS + 1 }, () => draft()))
    expect(!result.ok && result.listError).toMatch(/até 50 aulas/)
  })
})

describe('moveLesson', () => {
  it('moves an item and ignores moves past the ends', () => {
    expect(moveLesson(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b'])
    expect(moveLesson(['a', 'b'], 0, -1)).toEqual(['a', 'b'])
  })
})

describe('lessonDraftsFrom', () => {
  it('keeps the stored id and gives each row its own key', () => {
    const drafts = lessonDraftsFrom([
      { id: '1', title: 'Introdução', youtubeId: VIDEO },
      { id: '2', title: 'Motivação', youtubeId: VIDEO },
    ])
    expect(drafts.map((d) => d.id)).toEqual(['1', '2'])
    expect(new Set(drafts.map((d) => d.key)).size).toBe(2)
    expect(parseYoutubeId(drafts[0]?.youtubeUrl ?? '')).toBe(VIDEO)
  })
})

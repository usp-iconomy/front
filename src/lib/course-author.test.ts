import { describe, expect, it } from 'vitest'
import type { CourseAuthorStatus } from '@/types/domain'
import { authorStatusPresentation, byAuthorPriority, canSubmitForReview } from './course-author'

const statuses: readonly CourseAuthorStatus[] = [
  'draft',
  'pending_review',
  'changes_requested',
  'published',
  'rejected',
]

describe('authorStatusPresentation', () => {
  it.each(statuses)('tells the author what happens next for %s', (status) => {
    const presentation = authorStatusPresentation[status]
    expect(presentation.label).not.toBe('')
    expect(presentation.hint).not.toBe('')
  })
})

describe('canSubmitForReview', () => {
  it('accepts a draft and a course sent back for changes', () => {
    expect(canSubmitForReview('draft')).toBe(true)
    expect(canSubmitForReview('changes_requested')).toBe(true)
  })

  it.each<CourseAuthorStatus>(['pending_review', 'published', 'rejected'])(
    'refuses a course that is %s',
    (status) => {
      expect(canSubmitForReview(status)).toBe(false)
    },
  )
})

describe('byAuthorPriority', () => {
  it('puts the courses waiting on the author first', () => {
    const ordered = [...statuses].sort(byAuthorPriority)
    expect(ordered.slice(0, 2)).toEqual(['changes_requested', 'draft'])
  })

  it('is a stable comparison for equal statuses', () => {
    expect(byAuthorPriority('draft', 'draft')).toBe(0)
  })
})

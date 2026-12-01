import { describe, expect, it } from 'vitest'
import { emptyCourseDraft, validateCourseDraft, type CourseDraft } from './course-draft'

function draft(overrides: Partial<CourseDraft> = {}): CourseDraft {
  return {
    ...emptyCourseDraft,
    title: 'Economia Simbólica 101',
    description: 'Introdução à economia simbólica.',
    workloadHours: '40',
    accessTypes: ['open'],
    ...overrides,
  }
}

describe('validateCourseDraft', () => {
  it('accepts a minimal open course', () => {
    const result = validateCourseDraft(draft())
    expect(result).toEqual({
      ok: true,
      value: {
        title: 'Economia Simbólica 101',
        description: 'Introdução à economia simbólica.',
        workloadHours: 40,
        accessTypes: ['open'],
        issuesSbt: false,
        inPerson: false,
      },
    })
  })

  it('trims the text it sends', () => {
    const result = validateCourseDraft(draft({ title: '  Memória Oral  ' }))
    expect(result.ok && result.value.title).toBe('Memória Oral')
  })

  it('rejects a title shorter than three characters', () => {
    const result = validateCourseDraft(draft({ title: 'ab' }))
    expect(result.ok).toBe(false)
    expect(!result.ok && result.errors.title).toBeDefined()
  })

  it('rejects a blank description', () => {
    const result = validateCourseDraft(draft({ description: '   ' }))
    expect(!result.ok && result.errors.description).toBeDefined()
  })

  it.each(['0', '-4', '', 'abc', '1.5'])('rejects %s as a workload', (workloadHours) => {
    const result = validateCourseDraft(draft({ workloadHours }))
    expect(!result.ok && result.errors.workloadHours).toBeDefined()
  })

  it('requires at least one access type', () => {
    const result = validateCourseDraft(draft({ accessTypes: [] }))
    expect(!result.ok && result.errors.accessTypes).toBeDefined()
  })

  it('requires minCirculation when access is by circulation', () => {
    const result = validateCourseDraft(draft({ accessTypes: ['circulation'] }))
    expect(!result.ok && result.errors.minCirculation).toBeDefined()
  })

  it('sends minCirculation once it is given', () => {
    const result = validateCourseDraft(draft({ accessTypes: ['circulation'], minCirculation: '50' }))
    expect(result.ok && result.value.minCirculation).toBe(50)
  })

  it('ignores minCirculation when circulation is not an access type', () => {
    const result = validateCourseDraft(draft({ accessTypes: ['open'], minCirculation: '50' }))
    expect(result.ok && result.value).not.toHaveProperty('minCirculation')
  })

  it('requires a prerequisite when access is by Token Alma', () => {
    const result = validateCourseDraft(draft({ accessTypes: ['sbt'] }))
    expect(!result.ok && result.errors.prerequisiteCourseId).toBeDefined()
  })

  it('sends the prerequisite once it is chosen', () => {
    const result = validateCourseDraft(draft({ accessTypes: ['sbt'], prerequisiteCourseId: 'c-9' }))
    expect(result.ok && result.value.prerequisiteCourseId).toBe('c-9')
  })

  it('accepts zero token sends as a completion criterion', () => {
    const result = validateCourseDraft(draft({ issuesSbt: true, minTokenSends: '0' }))
    expect(result.ok && result.value.minTokenSends).toBe(0)
  })

  it('leaves the criterion out when the field is blank', () => {
    const result = validateCourseDraft(draft({ issuesSbt: true, minTokenSends: '' }))
    expect(result.ok && result.value).not.toHaveProperty('minTokenSends')
  })

  it('ignores completion criteria when the course issues no Token Alma', () => {
    const result = validateCourseDraft(draft({ issuesSbt: false, minTokenSends: 'abc' }))
    expect(result.ok).toBe(true)
  })

  it('reports every bad field at once', () => {
    const result = validateCourseDraft(
      draft({ title: '', workloadHours: '0', accessTypes: ['circulation', 'sbt'] }),
    )
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(Object.keys(result.errors).sort()).toEqual([
      'minCirculation',
      'prerequisiteCourseId',
      'title',
      'workloadHours',
    ])
  })
})

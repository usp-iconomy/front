/**
 * Validation for the course-creation form (RF-03). Mirrors the API's own
 * rules so the teacher is told what is wrong before a round trip; the API
 * still validates, because the server is the authority.
 */
import type { AccessType } from '@/types/domain'
import type { LessonInput } from './lessons'

/** The API's MIN_TITLE_LENGTH, applied to the title and the description. */
export const MIN_TEXT_LENGTH = 3

/** The body of POST /courses, in the casing the wire uses. */
export type NewCourse = {
  title: string
  description: string
  workloadHours: number
  accessTypes: readonly AccessType[]
  minCirculation?: number
  prerequisiteCourseId?: string
  issuesSbt: boolean
  inPerson: boolean
  minTokenSends?: number
  lessons?: readonly LessonInput[]
}

/** Numbers stay strings while the teacher types, so an empty field is not 0. */
export type CourseDraft = {
  title: string
  description: string
  workloadHours: string
  accessTypes: readonly AccessType[]
  minCirculation: string
  prerequisiteCourseId: string
  issuesSbt: boolean
  inPerson: boolean
  minTokenSends: string
}

export type DraftField = keyof Omit<CourseDraft, 'issuesSbt' | 'inPerson'>

export type CourseDraftResult =
  | { ok: true; value: NewCourse }
  | { ok: false; errors: Partial<Record<DraftField, string>> }

export const emptyCourseDraft: CourseDraft = {
  title: '',
  description: '',
  workloadHours: '',
  accessTypes: [],
  minCirculation: '',
  prerequisiteCourseId: '',
  issuesSbt: false,
  inPerson: false,
  minTokenSends: '',
}

/** A positive integer, or null when the text is not one. */
function positiveInteger(text: string): number | null {
  if (!/^\d+$/.test(text.trim())) return null
  const value = Number(text.trim())
  return value > 0 ? value : null
}

function nonNegativeInteger(text: string): number | null {
  if (!/^\d+$/.test(text.trim())) return null
  return Number(text.trim())
}

export function validateCourseDraft(draft: CourseDraft): CourseDraftResult {
  const errors: Partial<Record<DraftField, string>> = {}

  const title = draft.title.trim()
  if (title.length < MIN_TEXT_LENGTH) {
    errors.title = `O título precisa ter pelo menos ${MIN_TEXT_LENGTH} caracteres.`
  }

  const description = draft.description.trim()
  if (description.length < MIN_TEXT_LENGTH) {
    errors.description = `A descrição precisa ter pelo menos ${MIN_TEXT_LENGTH} caracteres.`
  }

  const workloadHours = positiveInteger(draft.workloadHours)
  if (workloadHours === null) {
    errors.workloadHours = 'A carga horária precisa ser um número maior que zero.'
  }

  if (draft.accessTypes.length === 0) {
    errors.accessTypes = 'Escolha pelo menos um tipo de acesso.'
  }

  let minCirculation: number | null = null
  if (draft.accessTypes.includes('circulation')) {
    minCirculation = positiveInteger(draft.minCirculation)
    if (minCirculation === null) {
      errors.minCirculation = 'Informe a circulação mínima para acesso por circulação.'
    }
  }

  const prerequisiteCourseId = draft.prerequisiteCourseId.trim()
  if (draft.accessTypes.includes('sbt') && prerequisiteCourseId === '') {
    errors.prerequisiteCourseId = 'Escolha o curso pré-requisito para acesso por Token Alma.'
  }

  let minTokenSends: number | null = null
  if (draft.issuesSbt && draft.minTokenSends.trim() !== '') {
    minTokenSends = nonNegativeInteger(draft.minTokenSends)
    if (minTokenSends === null) {
      errors.minTokenSends = 'O número de envios precisa ser zero ou mais.'
    }
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors }

  return {
    ok: true,
    value: {
      title,
      description,
      // Checked above; the guard keeps the compiler honest without a cast.
      workloadHours: workloadHours ?? 0,
      accessTypes: draft.accessTypes,
      issuesSbt: draft.issuesSbt,
      inPerson: draft.inPerson,
      ...(minCirculation === null ? {} : { minCirculation }),
      ...(draft.accessTypes.includes('sbt') ? { prerequisiteCourseId } : {}),
      ...(minTokenSends === null ? {} : { minTokenSends }),
    },
  }
}

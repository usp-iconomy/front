'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import type { NewCourse } from '@/lib/course-draft'
import type { AccessType, CourseSubmission, ReviewDecision } from '@/types/domain'
import { ApiError } from './client'
import {
  createCourse as createCourseSource,
  enrollInCourse as enrollInCourseSource,
  getIntentStatus,
  reviewCourse as reviewCourseSource,
  sendCirculation as sendCirculationSource,
  submitCourse as submitCourseSource,
  type IntentStatus,
} from './source'

/**
 * Mutations answer with a result instead of throwing: a thrown error reaches a
 * client component as a redacted digest in production, and these messages are
 * the only thing the member has to act on.
 */
export type ActionResult<T> = { ok: true; data: T } | { ok: false; error: string }

function numeric(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

/** The API answers in English (see IMPLEMENTATION.md §2); the member reads PT-BR. */
function readableError(error: unknown): string {
  if (!(error instanceof ApiError)) {
    return 'Não deu para concluir agora. Tente novamente em instantes.'
  }

  const { context } = error
  const circulated = numeric(context.circulated)
  const required = numeric(context.required)
  if (circulated !== null && required !== null) {
    return `Circulação insuficiente. Você circulou ${circulated} nos últimos 30 dias e este curso pede ${required}.`
  }

  const prerequisite = context.prerequisiteTitle ?? context.prerequisite_title
  if (typeof prerequisite === 'string') {
    return `Você precisa do Token Alma de "${prerequisite}" para se matricular neste curso.`
  }

  switch (error.code) {
    case 'not_found':
      return 'Este curso não está disponível para matrícula.'
    case 'conflict':
      return 'Você já está matriculado neste curso.'
    case 'forbidden':
      return 'Você ainda não atende ao critério de acesso deste curso.'
    case 'validation_error':
      return error.detail || 'Dados inválidos.'
    case 'timeout':
    case 'network_error':
      return 'A plataforma não respondeu. Tente novamente em instantes.'
    default:
      return error.detail || 'Não deu para concluir agora. Tente novamente em instantes.'
  }
}

export async function sendCirculationAction(payload: {
  toMemberEmail: string
  amount: number
  message: string
  courseId?: string
}): Promise<{ intentId: string }> {
  const result = await sendCirculationSource(payload)
  return { intentId: result.intentId }
}

export async function getIntentStatusAction(intentId: string): Promise<IntentStatus> {
  const status = await getIntentStatus(intentId)
  // Once the indexer has it, the feed and the balance both changed.
  if (status.status === 'confirmed') {
    revalidatePath('/circulation')
    revalidatePath('/profile')
  }
  return status
}

/** Answers with a message for the member, or null once they are enrolled. */
export async function enrollInCourseAction(
  courseId: string,
  accessType: AccessType,
  distributionCode?: string,
): Promise<string | null> {
  try {
    await enrollInCourseSource(courseId, {
      accessType,
      ...(distributionCode ? { distributionCode } : {}),
    })
    revalidatePath('/courses')
    return null
  } catch (error) {
    return readableError(error)
  }
}

export async function reviewCourseAction(
  courseId: string,
  decision: ReviewDecision,
): Promise<ActionResult<CourseSubmission>> {
  try {
    const submission = await reviewCourseSource(courseId, decision)
    // Approving publishes the course, so the member catalogue changed too.
    revalidatePath('/admin/courses')
    revalidatePath('/courses')
    return { ok: true, data: submission }
  } catch (error) {
    return { ok: false, error: readableError(error) }
  }
}

/**
 * Creates the course and, when asked, sends it straight to review. Answers with
 * a message for the teacher; on success it redirects instead of returning.
 */
export async function createCourseAction(
  payload: NewCourse,
  submitForReview: boolean,
): Promise<string | null> {
  try {
    const course = await createCourseSource(payload)
    if (submitForReview) await submitCourseSource(course.id)
  } catch (error) {
    return readableError(error)
  }
  revalidatePath('/courses')
  revalidatePath('/courses/mine')
  revalidatePath('/admin/courses')
  // Outside the catch: redirect() signals by throwing, and must not be read as a failure.
  redirect('/courses/mine')
}

/** Sends an existing draft — or a course that was sent back — for review. */
export async function submitCourseAction(courseId: string): Promise<string | null> {
  try {
    await submitCourseSource(courseId)
  } catch (error) {
    return readableError(error)
  }
  revalidatePath('/courses/mine')
  revalidatePath('/admin/courses')
  return null
}

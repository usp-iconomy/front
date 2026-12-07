'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import type { NewCourse } from '@/lib/course-draft'
import type { NewDistributionCode } from '@/lib/distribution-codes'
import type { LessonInput } from '@/lib/lessons'
import type { AccessType, CourseSubmission, DistributionCode, Lesson, ReviewDecision, UserRole } from '@/types/domain'
import { ApiError } from './client'
import {
  changeUserRole as changeUserRoleSource,
  createCourse as createCourseSource,
  createDistributionCode as createDistributionCodeSource,
  enrollInCourse as enrollInCourseSource,
  getIntentStatus,
  redeemDistributionCode as redeemDistributionCodeSource,
  replaceLessons as replaceLessonsSource,
  reviewCourse as reviewCourseSource,
  sendCirculation as sendCirculationSource,
  submitCourse as submitCourseSource,
  type IntentStatus,
  type RedeemResult,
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

/**
 * What a generic HTTP code means depends on what was attempted: `not_found`
 * is a missing course when enrolling and a missing recipient when sending.
 */
type Attempted = 'enroll' | 'send' | 'course' | 'lessons' | 'role' | 'code'

const BY_CODE: Record<Attempted, Partial<Record<string, string>>> = {
  enroll: {
    not_found: 'Este curso não está disponível para matrícula.',
    conflict: 'Você já está matriculada neste curso.',
    forbidden: 'Você ainda não atende ao critério de acesso deste curso.',
  },
  send: {
    not_found: 'Não encontramos ninguém com esse e-mail.',
    conflict: 'A carteira ainda está sendo criada. Tente de novo em alguns instantes.',
    forbidden: 'Seu papel não permite enviar reconhecimentos.',
  },
  course: {
    not_found: 'Curso não encontrado.',
    conflict: 'Este curso já saiu da fila de revisão.',
    forbidden: 'Apenas docentes e administradores podem fazer isso.',
  },
  role: {
    not_found: 'Pessoa não encontrada.',
    role_unchanged: 'Essa pessoa já tem esse papel.',
    self_role_change: 'Você não pode mudar o próprio papel. Peça para outra pessoa da administração.',
    forbidden: 'Apenas a administração pode mudar papéis.',
  },
  code: {
    conflict: 'A carteira ainda está sendo criada. Tente de novo em alguns instantes.',
    forbidden: 'Apenas a administração pode criar códigos.',
  },
  lessons: {
    not_found: 'Curso não encontrado.',
    forbidden: 'Só quem criou o curso ou a administração pode editar as aulas.',
    validation_error: 'Algum título ou link de aula não foi aceito. Revise e tente de novo.',
  },
}

/** The API's own words for a refusal, mapped to what the member should read. */
const BY_DETAIL: readonly (readonly [string, string])[] = [
  ['insufficient balance', 'Você não tem pontos suficientes para este envio.'],
  ['to yourself', 'Não dá para enviar um reconhecimento para você mesma.'],
  ['wallet is still being provisioned', 'A carteira ainda está sendo criada. Tente de novo em alguns instantes.'],
  ['invalid distribution code', 'Código inválido. Confira e tente de novo.'],
  ['not active yet', 'Este código ainda não está ativo. Tente de novo em alguns minutos.'],
  ['has expired', 'Este código expirou.'],
  ['not valid yet', 'Este código ainda não começou a valer.'],
  ['redemption limit', 'Este código atingiu o limite de resgates.'],
  ['already redeemed', 'Você já resgatou este código.'],
  ['end date has already passed', 'A data de fim já passou. Escolha uma data a partir de hoje.'],
  ['end cannot be before', 'O fim não pode ser antes do início.'],
  ['course is not published', 'O curso vinculado precisa estar publicado.'],
  ['does not accept scholarship codes', 'Esse curso não aceita códigos de bolsa. Ligue o acesso por código no curso.'],
  ['message', 'A mensagem precisa ter pelo menos 10 caracteres.'],
]

/** The API answers in English (see IMPLEMENTATION.md §2); the member reads PT-BR. */
function readableError(error: unknown, attempted: Attempted): string {
  if (!(error instanceof ApiError)) {
    return 'Não deu para concluir agora. Tente novamente em instantes.'
  }

  // The structured context carries the numbers a good message needs.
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

  const detail = error.detail.toLowerCase()
  for (const [needle, message] of BY_DETAIL) {
    if (detail.includes(needle)) return message
  }

  const byCode = BY_CODE[attempted][error.code]
  if (byCode) return byCode

  if (error.code === 'timeout' || error.code === 'network_error') {
    return 'A plataforma não respondeu. Tente novamente em instantes.'
  }
  return 'Não deu para concluir agora. Tente novamente em instantes.'
}

export async function sendCirculationAction(payload: {
  toMemberEmail: string
  amount: number
  message: string
  courseId?: string
}): Promise<ActionResult<{ intentId: string }>> {
  try {
    const result = await sendCirculationSource(payload)
    return { ok: true, data: { intentId: result.intentId } }
  } catch (error) {
    return { ok: false, error: readableError(error, 'send') }
  }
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
    return readableError(error, 'enroll')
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
    return { ok: false, error: readableError(error, 'course') }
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
    return readableError(error, 'course')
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
    return readableError(error, 'course')
  }
  revalidatePath('/courses/mine')
  revalidatePath('/admin/courses')
  return null
}

export async function changeUserRoleAction(userId: string, role: UserRole): Promise<string | null> {
  try {
    await changeUserRoleSource(userId, role)
  } catch (error) {
    return readableError(error, 'role')
  }
  revalidatePath('/admin/users')
  return null
}

export async function createDistributionCodeAction(
  payload: NewDistributionCode,
): Promise<ActionResult<DistributionCode>> {
  try {
    const code = await createDistributionCodeSource(payload)
    revalidatePath('/admin/distribution-codes')
    return { ok: true, data: code }
  } catch (error) {
    return { ok: false, error: readableError(error, 'code') }
  }
}

export async function redeemCodeAction(code: string): Promise<ActionResult<RedeemResult>> {
  try {
    const result = await redeemDistributionCodeSource(code)
    // The enrolment is immediate, so the catalogue changed even before the tokens land.
    revalidatePath('/courses')
    return { ok: true, data: result }
  } catch (error) {
    return { ok: false, error: readableError(error, 'code') }
  }
}

/** Saves the ordered lesson list and answers with it, so new lessons carry their ids into the next save. */
export async function replaceLessonsAction(
  courseId: string,
  lessons: readonly LessonInput[],
): Promise<ActionResult<readonly Lesson[]>> {
  try {
    const saved = await replaceLessonsSource(courseId, lessons)
    revalidatePath('/courses')
    revalidatePath('/courses/mine')
    revalidatePath(`/courses/${courseId}`)
    return { ok: true, data: saved.course.lessons ?? [] }
  } catch (error) {
    return { ok: false, error: readableError(error, 'lessons') }
  }
}

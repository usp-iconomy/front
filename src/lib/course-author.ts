/**
 * How a course's state reads to the person who wrote it. The admin's view of
 * the same flow lives in `course-review.ts`; this one speaks to the author,
 * so it says what they can do next.
 */
import type { IconName } from '@/design-system'
import type { CourseAuthorStatus } from '@/types/domain'

type AuthorStatusPresentation = {
  label: string
  tone: 'positive' | 'neutral' | 'negative'
  icon: IconName
  /** What happens next, in the author's terms. */
  hint: string
}

export const authorStatusPresentation: Record<CourseAuthorStatus, AuthorStatusPresentation> = {
  draft: {
    label: 'Rascunho',
    icon: 'doc',
    tone: 'neutral',
    hint: 'Só você vê este curso. Envie para revisão quando estiver pronto.',
  },
  pending_review: {
    label: 'Em revisão',
    icon: 'search',
    tone: 'neutral',
    hint: 'A administração está avaliando. Você verá o resultado aqui.',
  },
  changes_requested: {
    label: 'Ajustes pedidos',
    icon: 'doc',
    tone: 'neutral',
    hint: 'Faça o que foi pedido no comentário e envie de novo.',
  },
  published: {
    label: 'Publicado',
    icon: 'check',
    tone: 'positive',
    hint: 'O curso está no catálogo e aceita matrículas.',
  },
  rejected: {
    label: 'Rejeitado',
    icon: 'lock',
    tone: 'negative',
    hint: 'A administração não aprovou este curso. O comentário explica o motivo.',
  },
}

/** The API accepts a submission from a draft or from a course sent back for changes. */
export function canSubmitForReview(status: CourseAuthorStatus): boolean {
  return status === 'draft' || status === 'changes_requested'
}

/** Drafts and returned courses first: those are the ones waiting on the author. */
export const authorStatusOrder: readonly CourseAuthorStatus[] = [
  'changes_requested',
  'draft',
  'pending_review',
  'published',
  'rejected',
]

export function byAuthorPriority(a: CourseAuthorStatus, b: CourseAuthorStatus): number {
  return authorStatusOrder.indexOf(a) - authorStatusOrder.indexOf(b)
}

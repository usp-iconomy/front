'use client'

import { useEffect, useRef, useState } from 'react'
import { Chip, DataTable, StatusText, type Column } from '@/design-system'
import {
  REVIEW_NOTE_MIN_LENGTH,
  applyReviewDecision,
  reviewQueue,
  reviewStatusPresentation,
  reviewStatuses,
  submittedAt,
} from '@/lib/course-review'
import { formatDate } from '@/lib/format'
import type { CourseReviewStatus, CourseSubmission, ReviewDecision } from '@/types/domain'
import { CourseReviewPanel } from './CourseReviewPanel'
import styles from './CourseReviewWorkspace.module.css'

const emptyQueue: Record<CourseReviewStatus, string> = {
  pending_review: 'Nenhum curso esperando revisão. Cursos enviados por docentes aparecem aqui.',
  changes_requested:
    'Nenhum curso com ajustes pendentes. Cursos em que você pedir ajustes aparecem aqui com o comentário.',
  published: 'Nenhum curso publicado ainda. Cursos que você aprovar aparecem aqui.',
  rejected: 'Nenhum curso rejeitado. Cursos que você rejeitar aparecem aqui com o comentário.',
}

function announcementFor(title: string, status: CourseReviewStatus): string {
  switch (status) {
    case 'published':
      return `"${title}" foi aprovado e publicado.`
    case 'changes_requested':
      return `Ajustes pedidos para "${title}". O comentário ficou no histórico.`
    case 'rejected':
      return `"${title}" foi rejeitado. O comentário ficou no histórico.`
    case 'pending_review':
      return ''
  }
}

/** Structural so this client component stays independent of the server-action module. */
export type ReviewAction = (
  courseId: string,
  decision: ReviewDecision,
) => Promise<{ ok: true; data: CourseSubmission } | { ok: false; error: string }>

export type CourseReviewWorkspaceProps = {
  initialSubmissions: readonly CourseSubmission[]
  reviewerName: string
  /** Omitted in the demo, where a decision is local state only. */
  review?: ReviewAction
}

export function CourseReviewWorkspace({
  initialSubmissions,
  reviewerName,
  review,
}: CourseReviewWorkspaceProps) {
  const [submissions, setSubmissions] = useState(initialSubmissions)
  const [filter, setFilter] = useState<CourseReviewStatus>('pending_review')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const [returnFocus, setReturnFocus] = useState<{ courseId: string | null } | null>(null)
  const rowButtons = useRef(new Map<string, HTMLButtonElement>())
  const filterGroup = useRef<HTMLDivElement>(null)

  const queue = reviewQueue(submissions, filter)
  const selected = submissions.find((submission) => submission.course.id === selectedId) ?? null

  useEffect(() => {
    if (returnFocus === null) return
    const row = returnFocus.courseId === null ? undefined : rowButtons.current.get(returnFocus.courseId)
    ;(row ?? filterGroup.current)?.focus()
  }, [returnFocus])

  function closePanel() {
    setReturnFocus({ courseId: selectedId })
    setSelectedId(null)
  }

  async function handleDecide(decision: ReviewDecision): Promise<string | null> {
    if (!selected) return null
    // Validate locally first, so a short note never costs a round trip.
    const result = applyReviewDecision(selected, decision, reviewerName, new Date().toISOString())
    if (!result.ok) {
      return result.error === 'note_too_short'
        ? `Escreva pelo menos ${REVIEW_NOTE_MIN_LENGTH} caracteres explicando a decisão.`
        : 'Este curso já saiu da fila de revisão.'
    }

    // The server's submission carries the real history; the local one is the demo's.
    let decided = result.submission
    if (review) {
      const answer = await review(selected.course.id, decision)
      if (!answer.ok) return answer.error
      decided = answer.data
    }

    setSubmissions((current) =>
      current.map((submission) => (submission.course.id === selected.course.id ? decided : submission)),
    )
    const index = queue.findIndex((submission) => submission.course.id === selected.course.id)
    const next = queue[index + 1] ?? queue[index - 1]
    setReturnFocus({ courseId: next ? next.course.id : null })
    setSelectedId(null)
    setAnnouncement(announcementFor(selected.course.title, decided.status))
    return null
  }

  const columns: readonly Column<CourseSubmission>[] = [
    {
      key: 'title',
      header: 'Curso',
      render: (row) => (
        <button
          type="button"
          ref={(node) => {
            if (node) rowButtons.current.set(row.course.id, node)
            else rowButtons.current.delete(row.course.id)
          }}
          className={styles.rowButton}
          aria-current={row.course.id === selectedId ? 'true' : undefined}
          onClick={() => setSelectedId(row.course.id)}
        >
          {row.course.title}
        </button>
      ),
    },
    { key: 'sender', header: 'Enviado por', render: (row) => row.submittedBy },
    {
      key: 'submitted',
      header: 'Enviado em',
      render: (row) => <time dateTime={submittedAt(row)}>{formatDate(submittedAt(row))}</time>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => {
        const presentation = reviewStatusPresentation[row.status]
        return (
          <StatusText tone={presentation.tone} icon={presentation.icon}>
            {presentation.label}
          </StatusText>
        )
      },
    },
  ]

  return (
    <div>
      <div ref={filterGroup} tabIndex={-1} className={styles.filters} role="group" aria-label="Filtrar por status">
        {reviewStatuses.map((status) => (
          <Chip
            key={status}
            active={filter === status}
            onClick={() => {
              setFilter(status)
              setSelectedId(null)
            }}
          >
            {`${reviewStatusPresentation[status].label} (${reviewQueue(submissions, status).length})`}
          </Chip>
        ))}
      </div>

      <p role="status" className={styles.announcement}>
        {announcement}
      </p>

      <div className={selected ? styles.split : undefined}>
        {queue.length === 0 ? (
          <p className={styles.empty}>{emptyQueue[filter]}</p>
        ) : (
          <DataTable
            caption="Cursos enviados para revisão"
            columns={columns}
            rows={queue}
            rowKey={(row) => row.course.id}
          />
        )}

        {selected && (
          <CourseReviewPanel
            key={selected.course.id}
            submission={selected}
            onDecide={handleDecide}
            onClose={closePanel}
          />
        )}
      </div>
    </div>
  )
}

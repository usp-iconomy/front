'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Button, Card, Icon, StatusText } from '@/design-system'
import { accessTypePresentation } from '@/lib/access-type'
import { authorStatusPresentation, canSubmitForReview } from '@/lib/course-author'
import type { AuthoredCourse } from '@/types/domain'
import styles from './MyCoursesList.module.css'

export type MyCoursesListProps = {
  courses: readonly AuthoredCourse[]
  /** Returns an error message, or null once the course is in the review queue. */
  submitForReview: (courseId: string) => Promise<string | null>
}

function lessonCount(count: number): string {
  if (count === 0) return 'Sem aulas'
  return count === 1 ? '1 aula' : `${count} aulas`
}

export function MyCoursesList({ courses, submitForReview }: MyCoursesListProps) {
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [errors, setErrors] = useState<Readonly<Record<string, string>>>({})
  const [sent, setSent] = useState<readonly string[]>([])

  async function send(courseId: string) {
    setPendingId(courseId)
    const message = await submitForReview(courseId)
    setPendingId(null)
    if (message === null) {
      setSent((current) => [...current, courseId])
      setErrors((current) =>
        Object.fromEntries(Object.entries(current).filter(([id]) => id !== courseId)),
      )
      return
    }
    setErrors((current) => ({ ...current, [courseId]: message }))
  }

  if (courses.length === 0) {
    return (
      <p className={styles.empty}>
        Você ainda não criou nenhum curso. Ao criar um, ele aparece aqui como rascunho até você enviá-lo
        para revisão.
      </p>
    )
  }

  return (
    <ul className={styles.list}>
      {courses.map(({ course, status, lastNote }) => {
        const justSent = sent.includes(course.id)
        const presentation = authorStatusPresentation[justSent ? 'pending_review' : status]
        const error = errors[course.id]

        return (
          <li key={course.id}>
            <Card as="article" className={styles.card}>
              <div className={styles.head}>
                <h2 className={styles.title}>{course.title}</h2>
                <StatusText tone={presentation.tone} icon={presentation.icon}>
                  {presentation.label}
                </StatusText>
              </div>

              <p className={styles.meta}>
                <span>
                  <Icon name="book" size={13} />
                  {course.workloadHours}h
                </span>
                {course.accessTypes.map((accessType) => (
                  <span key={accessType}>{accessTypePresentation[accessType].label}</span>
                ))}
                {course.issuesSbt && <span>Emite Token Alma</span>}
                <span>{lessonCount(course.lessons?.length ?? 0)}</span>
              </p>

              <p className={styles.description}>{course.description}</p>

              {lastNote && !justSent && (
                <blockquote className={styles.note}>
                  <strong className={styles.noteLabel}>Comentário da revisão:</strong> {lastNote}
                </blockquote>
              )}

              <p className={styles.hint}>{presentation.hint}</p>

              <div className={styles.actions}>
                {canSubmitForReview(status) && !justSent && (
                  <Button size="sm" onClick={() => void send(course.id)} disabled={pendingId === course.id}>
                    {pendingId === course.id ? 'Enviando…' : 'Enviar para revisão'}
                  </Button>
                )}
                {status !== 'rejected' && (
                  <Link
                    href={`/courses/mine/${course.id}/lessons`}
                    className={styles.link}
                    aria-label={`Editar aulas de ${course.title}`}
                  >
                    Editar aulas
                  </Link>
                )}
              </div>

              <p role="status" className={styles.error}>
                {error}
              </p>
            </Card>
          </li>
        )
      })}
    </ul>
  )
}

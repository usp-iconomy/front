'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '@/design-system'
import { lessonDraftsFrom, validateLessons, type LessonDraft, type LessonErrors, type LessonInput } from '@/lib/lessons'
import type { Lesson } from '@/types/domain'
import { LessonsEditor } from './LessonsEditor'
import styles from './CreateCourseForm.module.css'

export type SaveLessons = (
  lessons: readonly LessonInput[],
) => Promise<{ ok: true; data: readonly Lesson[] } | { ok: false; error: string }>

export type EditLessonsFormProps = {
  lessons: readonly Lesson[]
  onSave: SaveLessons
}

export function EditLessonsForm({ lessons: initial, onSave }: EditLessonsFormProps) {
  const [lessons, setLessons] = useState<LessonDraft[]>(() => lessonDraftsFrom(initial))
  const [errors, setErrors] = useState<{ errors: LessonErrors; listError?: string }>({ errors: {} })
  const [pending, setPending] = useState(false)
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const result = validateLessons(lessons)
    if (!result.ok) {
      setErrors({ errors: result.errors, ...(result.listError ? { listError: result.listError } : {}) })
      setFeedback({ tone: 'error', text: 'Revise as aulas marcadas.' })
      return
    }
    setErrors({ errors: {} })
    setPending(true)
    const saved = await onSave(result.value)
    setPending(false)
    if (!saved.ok) {
      setFeedback({ tone: 'error', text: saved.error })
      return
    }
    // The API assigned ids to the new lessons; the next save must send them back.
    setLessons(lessonDraftsFrom(saved.data))
    setFeedback({ tone: 'ok', text: 'Aulas salvas.' })
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <LessonsEditor
        lessons={lessons}
        onChange={(next) => {
          setLessons(next)
          setFeedback(null)
        }}
        errors={errors.errors}
        {...(errors.listError ? { listError: errors.listError } : {})}
      />

      <p role="status" className={feedback?.tone === 'ok' ? styles.success : styles.feedback}>
        {feedback?.text ?? ''}
      </p>

      <div className={styles.actions}>
        <Button type="submit" disabled={pending}>
          {pending ? 'Salvando…' : 'Salvar aulas'}
        </Button>
      </div>
    </form>
  )
}

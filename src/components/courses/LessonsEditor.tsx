'use client'

import { useId } from 'react'
import { Button, Input } from '@/design-system'
import {
  MAX_LESSON_TITLE_LENGTH,
  MAX_LESSONS,
  moveLesson,
  newLessonDraft,
  parseYoutubeId,
  youtubeThumbnail,
  type LessonDraft,
  type LessonErrors,
} from '@/lib/lessons'
import styles from './LessonsEditor.module.css'

export type LessonsEditorProps = {
  lessons: readonly LessonDraft[]
  onChange: (lessons: LessonDraft[]) => void
  errors?: LessonErrors
  listError?: string
}

export function LessonsEditor({ lessons, onChange, errors = {}, listError }: LessonsEditorProps) {
  const id = useId()

  function edit(key: string, field: 'title' | 'youtubeUrl', value: string) {
    onChange(lessons.map((lesson) => (lesson.key === key ? { ...lesson, [field]: value } : lesson)))
  }

  return (
    <fieldset className={styles.fieldset}>
      <legend className={styles.legend}>Aulas</legend>
      <p className={styles.hint}>
        Cada aula é um vídeo do YouTube. Cole o link do vídeo; só quem se matricula no curso vê as aulas.
      </p>

      {lessons.length === 0 && <p className={styles.empty}>Nenhuma aula ainda.</p>}

      <ol className={styles.list}>
        {lessons.map((lesson, index) => {
          const position = index + 1
          const rowId = `${id}-${lesson.key}`
          const rowErrors = errors[lesson.key] ?? {}
          const youtubeId = parseYoutubeId(lesson.youtubeUrl)
          return (
            <li key={lesson.key} className={styles.row}>
              <span className={styles.number} aria-hidden="true">
                {position}
              </span>
              <div className={styles.fields}>
                <label htmlFor={`${rowId}-title`} className={styles.label}>
                  Título da aula {position}
                </label>
                <Input
                  id={`${rowId}-title`}
                  value={lesson.title}
                  maxLength={MAX_LESSON_TITLE_LENGTH}
                  onChange={(event) => edit(lesson.key, 'title', event.target.value)}
                  aria-invalid={rowErrors.title ? true : undefined}
                  aria-describedby={rowErrors.title ? `${rowId}-title-error` : undefined}
                />
                {rowErrors.title && (
                  <p id={`${rowId}-title-error`} className={styles.error}>
                    {rowErrors.title}
                  </p>
                )}

                <label htmlFor={`${rowId}-url`} className={styles.label}>
                  Link do YouTube da aula {position}
                </label>
                <Input
                  id={`${rowId}-url`}
                  value={lesson.youtubeUrl}
                  inputMode="url"
                  placeholder="https://www.youtube.com/watch?v=…"
                  onChange={(event) => edit(lesson.key, 'youtubeUrl', event.target.value)}
                  aria-invalid={rowErrors.youtubeUrl ? true : undefined}
                  aria-describedby={rowErrors.youtubeUrl ? `${rowId}-url-error` : undefined}
                />
                {rowErrors.youtubeUrl && (
                  <p id={`${rowId}-url-error`} className={styles.error}>
                    {rowErrors.youtubeUrl}
                  </p>
                )}
              </div>

              {youtubeId && (
                // eslint-disable-next-line @next/next/no-img-element -- a remote thumbnail, no optimisation needed
                <img
                  className={styles.thumbnail}
                  src={youtubeThumbnail(youtubeId)}
                  alt=""
                  width={160}
                  height={90}
                  loading="lazy"
                />
              )}

              <div className={styles.controls}>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Subir aula ${position}`}
                  disabled={index === 0}
                  onClick={() => onChange(moveLesson(lessons, index, index - 1))}
                >
                  Subir
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Descer aula ${position}`}
                  disabled={index === lessons.length - 1}
                  onClick={() => onChange(moveLesson(lessons, index, index + 1))}
                >
                  Descer
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Remover aula ${position}`}
                  onClick={() => onChange(lessons.filter((other) => other.key !== lesson.key))}
                >
                  Remover
                </Button>
              </div>
            </li>
          )
        })}
      </ol>

      {listError && <p className={styles.error}>{listError}</p>}

      <div>
        <Button
          size="sm"
          variant="secondary"
          disabled={lessons.length >= MAX_LESSONS}
          onClick={() => onChange([...lessons, newLessonDraft()])}
        >
          Adicionar aula
        </Button>
      </div>
    </fieldset>
  )
}

'use client'

import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { Button, Input, Textarea } from '@/design-system'
import { accessTypePresentation, accessTypes } from '@/lib/access-type'
import {
  emptyCourseDraft,
  validateCourseDraft,
  type CourseDraft,
  type DraftField,
  type NewCourse,
} from '@/lib/course-draft'
import { validateLessons, type LessonDraft, type LessonErrors } from '@/lib/lessons'
import type { AccessType } from '@/types/domain'
import { LessonsEditor } from './LessonsEditor'
import styles from './CreateCourseForm.module.css'

/** Courses the new one can require a Token Alma from, i.e. courses that issue one. */
export type PrerequisiteOption = { id: string; title: string }

export type CreateCourseFormProps = {
  prerequisites: readonly PrerequisiteOption[]
  /** Creates the course, then submits it for review. Returns an error, or null. */
  onCreate: (course: NewCourse, submitForReview: boolean) => Promise<string | null>
}

function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string
  label: string
  hint?: string
  error?: string
  children: ReactNode
}) {
  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      {children}
      {hint && (
        <p id={`${id}-hint`} className={styles.hint}>
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className={styles.error}>
          {error}
        </p>
      )}
    </div>
  )
}

export function CreateCourseForm({ prerequisites, onCreate }: CreateCourseFormProps) {
  const id = useId()
  const [draft, setDraft] = useState<CourseDraft>(emptyCourseDraft)
  const [errors, setErrors] = useState<Partial<Record<DraftField, string>>>({})
  const [lessons, setLessons] = useState<LessonDraft[]>([])
  const [lessonErrors, setLessonErrors] = useState<{ errors: LessonErrors; listError?: string }>({
    errors: {},
  })
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  function update<K extends keyof CourseDraft>(key: K, value: CourseDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value }))
  }

  function toggleAccessType(accessType: AccessType) {
    setDraft((current) => ({
      ...current,
      accessTypes: current.accessTypes.includes(accessType)
        ? current.accessTypes.filter((type) => type !== accessType)
        : [...current.accessTypes, accessType],
    }))
  }

  async function run(submitForReview: boolean) {
    const result = validateCourseDraft(draft)
    const lessonResult = validateLessons(lessons)
    setErrors(result.ok ? {} : result.errors)
    setLessonErrors(
      lessonResult.ok
        ? { errors: {} }
        : { errors: lessonResult.errors, ...(lessonResult.listError ? { listError: lessonResult.listError } : {}) },
    )
    if (!result.ok || !lessonResult.ok) {
      setFailure(null)
      return
    }
    setPending(true)
    const course = lessonResult.value.length > 0 ? { ...result.value, lessons: lessonResult.value } : result.value
    const message = await onCreate(course, submitForReview)
    setPending(false)
    setFailure(message)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void run(true)
  }

  const errorCount =
    Object.keys(errors).length + Object.keys(lessonErrors.errors).length + (lessonErrors.listError ? 1 : 0)

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <Field id={`${id}-title`} label="Título do curso" error={errors.title}>
        <Input
          id={`${id}-title`}
          value={draft.title}
          onChange={(event) => update('title', event.target.value)}
          aria-describedby={errors.title ? `${id}-title-error` : undefined}
        />
      </Field>

      <Field id={`${id}-description`} label="Descrição" error={errors.description}>
        <Textarea
          id={`${id}-description`}
          value={draft.description}
          onChange={(event) => update('description', event.target.value)}
          aria-describedby={errors.description ? `${id}-description-error` : undefined}
        />
      </Field>

      <Field id={`${id}-workload`} label="Carga horária (horas)" error={errors.workloadHours}>
        <Input
          id={`${id}-workload`}
          type="number"
          min={1}
          inputMode="numeric"
          value={draft.workloadHours}
          onChange={(event) => update('workloadHours', event.target.value)}
          aria-describedby={errors.workloadHours ? `${id}-workload-error` : undefined}
        />
      </Field>

      <fieldset className={styles.fieldset}>
        <legend className={styles.legend}>Como as pessoas entram neste curso?</legend>
        {accessTypes.map((accessType) => (
          <label key={accessType} className={styles.option}>
            <input
              type="checkbox"
              checked={draft.accessTypes.includes(accessType)}
              onChange={() => toggleAccessType(accessType)}
            />
            {accessTypePresentation[accessType].longLabel}
          </label>
        ))}
        {errors.accessTypes && <p className={styles.error}>{errors.accessTypes}</p>}
      </fieldset>

      {draft.accessTypes.includes('circulation') && (
        <Field
          id={`${id}-min-circulation`}
          label="Circulação mínima nos últimos 30 dias"
          hint="Conta quanto a pessoa enviou, não quanto ela tem."
          error={errors.minCirculation}
        >
          <Input
            id={`${id}-min-circulation`}
            type="number"
            min={1}
            inputMode="numeric"
            value={draft.minCirculation}
            onChange={(event) => update('minCirculation', event.target.value)}
          />
        </Field>
      )}

      {draft.accessTypes.includes('sbt') && (
        <Field
          id={`${id}-prerequisite`}
          label="Curso pré-requisito"
          hint="Só cursos que emitem Token Alma podem ser pré-requisito."
          error={errors.prerequisiteCourseId}
        >
          <select
            id={`${id}-prerequisite`}
            className={styles.select}
            value={draft.prerequisiteCourseId}
            onChange={(event) => update('prerequisiteCourseId', event.target.value)}
          >
            <option value="">Escolha um curso</option>
            {prerequisites.map((course) => (
              <option key={course.id} value={course.id}>
                {course.title}
              </option>
            ))}
          </select>
        </Field>
      )}

      <label className={styles.option}>
        <input
          type="checkbox"
          checked={draft.inPerson}
          onChange={(event) => update('inPerson', event.target.checked)}
        />
        Curso presencial
      </label>

      <label className={styles.option}>
        <input
          type="checkbox"
          checked={draft.issuesSbt}
          onChange={(event) => update('issuesSbt', event.target.checked)}
        />
        Emite Token Alma ao concluir
      </label>

      {draft.issuesSbt && (
        <fieldset className={styles.fieldset}>
          <legend className={styles.legend}>Critérios de conclusão</legend>

          <Field
            id={`${id}-min-sends`}
            label="Envios de reconhecimento durante o curso"
            hint="Deixe em branco para não exigir envios."
            error={errors.minTokenSends}
          >
            <Input
              id={`${id}-min-sends`}
              type="number"
              min={0}
              inputMode="numeric"
              value={draft.minTokenSends}
              onChange={(event) => update('minTokenSends', event.target.value)}
            />
          </Field>

          <Field id={`${id}-attendance`} label="Presença mínima (%)" hint="Disponível na próxima fase.">
            <Input id={`${id}-attendance`} type="number" value="" disabled />
          </Field>

          <Field id={`${id}-activities`} label="Atividades obrigatórias" hint="Disponível na próxima fase.">
            <Input id={`${id}-activities`} type="number" value="" disabled />
          </Field>
        </fieldset>
      )}

      <LessonsEditor
        lessons={lessons}
        onChange={setLessons}
        errors={lessonErrors.errors}
        {...(lessonErrors.listError ? { listError: lessonErrors.listError } : {})}
      />

      <p role="status" className={styles.feedback}>
        {failure ?? (errorCount > 0 ? `Revise ${errorCount === 1 ? 'o campo marcado' : 'os campos marcados'}.` : '')}
      </p>

      <div className={styles.actions}>
        <Button type="submit" disabled={pending}>
          {pending ? 'Salvando…' : 'Criar e enviar para revisão'}
        </Button>
        <Button type="button" variant="secondary" onClick={() => void run(false)} disabled={pending}>
          Salvar como rascunho
        </Button>
      </div>
    </form>
  )
}

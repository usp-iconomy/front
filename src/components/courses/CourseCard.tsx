'use client'

import { useId, useState, type FormEvent } from 'react'
import { ModeLink } from '@/components/app-shell/ModeLink'
import { Badge, Button, Card, Icon, Input } from '@/design-system'
import { accessTypePresentation } from '@/lib/access-type'
import { formatNumber } from '@/lib/format'
import type { AccessType, Course } from '@/types/domain'
import styles from './CourseCard.module.css'

/** Returns an error message, or null when the member is now enrolled. */
export type EnrollHandler = (
  courseId: string,
  accessType: AccessType,
  distributionCode?: string,
) => Promise<string | null>

export type CourseCardProps = {
  course: Course
  enrolled: boolean
  onEnroll: (courseId: string) => void
  /** Omitted in the demo, where enrolling is local state only. */
  enroll?: EnrollHandler
  /** The member's own 30-day circulation, so a Tipo 2 course can state the gap. */
  circulationCount?: number
  /** Courses the member already holds a Token Alma for, for the RN-08 gate. */
  heldCourseIds?: readonly string[]
}

/** `distribution_code` needs a code typed in; the other three need no extra input. */
function needsInput(accessType: AccessType): boolean {
  return accessType === 'distribution_code'
}

export function CourseCard({
  course,
  enrolled,
  onEnroll,
  enroll,
  circulationCount,
  heldCourseIds,
}: CourseCardProps) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [accessType, setAccessType] = useState<AccessType>(course.accessTypes[0] ?? 'open')
  const [code, setCode] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const choices = course.accessTypes
  const onlyChoice = choices.length === 1 ? choices[0] : undefined

  async function submit(chosen: AccessType, plainCode?: string) {
    if (!enroll) {
      onEnroll(course.id)
      return
    }
    setPending(true)
    setError(null)
    const message = await enroll(course.id, chosen, plainCode)
    setPending(false)
    if (message === null) {
      setOpen(false)
      onEnroll(course.id)
      return
    }
    setError(message)
    setOpen(true)
  }

  function handleEnrollClick() {
    // A single path that needs nothing typed in enrols straight away.
    if (onlyChoice && !needsInput(onlyChoice)) {
      void submit(onlyChoice)
      return
    }
    setError(null)
    setOpen(true)
  }

  function handleConfirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void submit(accessType, needsInput(accessType) ? code.trim() : undefined)
  }

  const circulationGap =
    course.minCirculation !== undefined && circulationCount !== undefined
      ? circulationCount >= course.minCirculation
        ? `Sua circulação: ${formatNumber(circulationCount)} de ${formatNumber(course.minCirculation)} — você já atende.`
        : `Sua circulação: ${formatNumber(circulationCount)} de ${formatNumber(course.minCirculation)} nos últimos 30 dias.`
      : course.minCirculation !== undefined
        ? `Pede circulação mínima de ${formatNumber(course.minCirculation)} nos últimos 30 dias.`
        : null

  // RN-08: a Token Alma is the only way past this gate, so the card says so plainly.
  const prerequisite = course.prerequisiteTitle
  const holdsPrerequisite =
    course.prerequisiteCourseId !== undefined && heldCourseIds !== undefined
      ? heldCourseIds.includes(course.prerequisiteCourseId)
      : undefined
  const prerequisiteNote = prerequisite
    ? holdsPrerequisite === true
      ? `Você tem o Token Alma de "${prerequisite}".`
      : holdsPrerequisite === false
        ? `Falta o Token Alma de "${prerequisite}".`
        : `Pede o Token Alma de "${prerequisite}".`
    : null

  return (
    <Card as="article" interactive className={styles.card}>
      <h3 className={styles.title}>{course.title}</h3>

      <p className={styles.meta}>
        <span>
          <Icon name="user" size={13} />
          {course.instructor}
        </span>
        <span>
          <Icon name="users" size={13} />
          {formatNumber(course.participants)} participantes
        </span>
        <span>
          <Icon name="book" size={13} />
          {course.workloadHours}h
        </span>
      </p>

      <p className={styles.description}>{course.description}</p>

      {!enrolled && circulationGap && <p className={styles.criterion}>{circulationGap}</p>}
      {!enrolled && prerequisiteNote && <p className={styles.criterion}>{prerequisiteNote}</p>}

      <div className={styles.footer}>
        <div className={styles.badges}>
          {course.accessTypes.map((type) => {
            const { label, tone } = accessTypePresentation[type]
            return (
              <Badge key={type} tone={tone}>
                {label}
              </Badge>
            )
          })}
        </div>

        {enrolled && course.lessons?.length ? (
          <ModeLink href={`/courses/${course.id}`} className={styles.watch}>
            <Icon name="arrowRight" size={13} />
            Assistir aulas
          </ModeLink>
        ) : enrolled ? (
          <Button variant="ghost" size="sm" disabled>
            <Icon name="check" size={13} />
            Inscrito
          </Button>
        ) : (
          <Button size="sm" onClick={handleEnrollClick} disabled={pending} aria-expanded={open}>
            {pending ? 'Inscrevendo…' : 'Inscrever'}
          </Button>
        )}
      </div>

      {open && !enrolled && (
        <form className={styles.enroll} onSubmit={handleConfirm} noValidate>
          {choices.length > 1 && (
            <fieldset className={styles.fieldset}>
              <legend className={styles.legend}>Como você quer entrar neste curso?</legend>
              {choices.map((type) => (
                <label key={type} className={styles.option}>
                  <input
                    type="radio"
                    name={`${id}-access`}
                    value={type}
                    checked={accessType === type}
                    onChange={() => {
                      setAccessType(type)
                      setError(null)
                    }}
                  />
                  {accessTypePresentation[type].longLabel}
                </label>
              ))}
            </fieldset>
          )}

          {needsInput(accessType) && (
            <div>
              <label className={styles.label} htmlFor={`${id}-code`}>
                Código de distribuição
              </label>
              <Input
                id={`${id}-code`}
                value={code}
                placeholder="UAIF-A3K9-XWPQ"
                autoComplete="off"
                onChange={(event) => setCode(event.target.value)}
              />
            </div>
          )}

          <p role="status" className={styles.error}>
            {error}
          </p>

          <div className={styles.enrollActions}>
            <Button type="submit" size="sm" disabled={pending || (needsInput(accessType) && code.trim() === '')}>
              {pending ? 'Inscrevendo…' : 'Confirmar inscrição'}
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)} disabled={pending}>
              Cancelar
            </Button>
          </div>
        </form>
      )}
    </Card>
  )
}

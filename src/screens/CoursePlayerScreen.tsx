import { PageHeader } from '@/design-system'
import { ModeLink } from '@/components/app-shell/ModeLink'
import { LessonPlayer } from '@/components/courses/LessonPlayer'
import type { Course, Lesson } from '@/types/domain'
import styles from './CoursePlayerScreen.module.css'

export type CoursePlayerScreenProps = {
  course: Course
  /** Never empty: the route answers 404 for a course without lessons. */
  lessons: readonly Lesson[]
}

export function CoursePlayerScreen({ course, lessons }: CoursePlayerScreenProps) {
  return (
    <>
      <PageHeader
        title={course.title}
        description={`${course.instructor}. ${lessons.length} ${lessons.length === 1 ? 'aula' : 'aulas'}.`}
      />
      <p className={styles.back}>
        <ModeLink href="/courses">Voltar aos cursos</ModeLink>
      </p>
      <LessonPlayer lessons={lessons} />
    </>
  )
}

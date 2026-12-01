import Link from 'next/link'
import { PageHeader } from '@/design-system'
import { MyCoursesList } from '@/components/courses/MyCoursesList'
import { byAuthorPriority } from '@/lib/course-author'
import type { AuthoredCourse } from '@/types/domain'
import styles from './CoursesScreen.module.css'

export type MyCoursesScreenProps = {
  courses: readonly AuthoredCourse[]
  submitForReview: (courseId: string) => Promise<string | null>
}

export function MyCoursesScreen({ courses, submitForReview }: MyCoursesScreenProps) {
  const ordered = [...courses].sort((a, b) => byAuthorPriority(a.status, b.status))

  return (
    <>
      <PageHeader
        title="Meus cursos"
        description="Os cursos que você criou e em que ponto do caminho eles estão. Um rascunho só entra no catálogo depois de passar pela revisão da administração."
      />
      <p className={styles.actions}>
        <Link href="/courses/new" className={styles.create}>
          Criar curso
        </Link>
      </p>
      <MyCoursesList courses={ordered} submitForReview={submitForReview} />
    </>
  )
}

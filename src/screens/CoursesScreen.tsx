import Link from 'next/link'
import { PageHeader } from '@/design-system'
import { CourseCatalog } from '@/components/courses/CourseCatalog'
import type { EnrollHandler } from '@/components/courses/CourseCard'
import type { CourseCatalogData } from '@/data/contracts'
import styles from './CoursesScreen.module.css'

export type CoursesScreenProps = {
  data: CourseCatalogData
  /** Omitted in the demo, where enrolling is local state only. */
  enroll?: EnrollHandler
  circulationCount?: number
  heldCourseIds?: readonly string[]
  /** Teachers and administrators get the course-creation entry point. */
  canCreate?: boolean
}

export function CoursesScreen({
  data,
  enroll,
  circulationCount,
  heldCourseIds,
  canCreate,
}: CoursesScreenProps) {
  return (
    <>
      <PageHeader
        title="Descobrir cursos"
        description="Conhecimento que circula, transforma. Explore cursos, reconheça contribuições e construa sua trajetória coletiva."
      />
      {canCreate && (
        <p className={styles.actions}>
          <Link href="/courses/mine" className={styles.secondary}>
            Meus cursos
          </Link>
          <Link href="/courses/new" className={styles.create}>
            Criar curso
          </Link>
        </p>
      )}
      <CourseCatalog
        courses={data.courses}
        initialEnrolledIds={data.enrolledCourseIds}
        {...(enroll ? { enroll } : {})}
        {...(circulationCount === undefined ? {} : { circulationCount })}
        {...(heldCourseIds === undefined ? {} : { heldCourseIds })}
      />
    </>
  )
}

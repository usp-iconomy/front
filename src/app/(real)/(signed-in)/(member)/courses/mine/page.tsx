import type { Metadata } from 'next'
import Link from 'next/link'
import { AccessDenied } from '@/components/admin/AccessDenied'
import { submitCourseAction } from '@/data/api/actions'
import { createApiSource, listMyCourses } from '@/data/api/source'
import { MyCoursesScreen } from '@/screens/MyCoursesScreen'

export const metadata: Metadata = { title: 'Meus cursos | USP Iconomy' }

export default async function MyCoursesPage() {
  const member = await createApiSource().getMember()
  const role = member.status === 'ok' ? member.data.role : null

  if (role !== 'teacher' && role !== 'admin') {
    return (
      <>
        <AccessDenied description="Só docentes e administradores criam cursos." />
        <p>
          <Link href="/courses">Voltar para o catálogo</Link>
        </p>
      </>
    )
  }

  const courses = await listMyCourses()
  return <MyCoursesScreen courses={courses} submitForReview={submitCourseAction} />
}

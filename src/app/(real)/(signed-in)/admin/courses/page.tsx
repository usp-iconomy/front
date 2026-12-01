import type { Metadata } from 'next'
import { reviewCourseAction } from '@/data/api/actions'
import { createApiSource } from '@/data/api/source'
import { AdminCoursesScreen } from '@/screens/AdminCoursesScreen'
import { UnderConstruction } from '@/screens/UnderConstruction'

export const metadata: Metadata = { title: 'Aprovação de cursos | Administração USP Iconomy' }

export default async function AdminCoursesPage() {
  const source = createApiSource()
  const [submissions, admin] = await Promise.all([source.listCourseSubmissions(), source.getAdmin()])
  if (submissions.status !== 'ok') {
    return <UnderConstruction title="Aprovação de cursos" demoPath="/demo/admin/courses" />
  }

  // The admin layout already refused non-administrators, so a missing name is a fallback, not a gate.
  const reviewerName = admin.status === 'ok' && admin.data ? admin.data.name : 'Administração'
  return (
    <AdminCoursesScreen
      submissions={submissions.data}
      reviewerName={reviewerName}
      review={reviewCourseAction}
    />
  )
}

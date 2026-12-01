import type { Metadata } from 'next'
import { enrollInCourseAction } from '@/data/api/actions'
import { createApiSource } from '@/data/api/source'
import { CoursesScreen } from '@/screens/CoursesScreen'
import { UnderConstruction } from '@/screens/UnderConstruction'

export const metadata: Metadata = { title: 'Descobrir cursos | USP Iconomy' }

export default async function CoursesPage() {
  const source = createApiSource()
  const [courses, member, wallet, achievements] = await Promise.all([
    source.listCourses(),
    source.getMember(),
    source.getWallet(),
    source.listSoulTokens(),
  ])
  if (courses.status !== 'ok') return <UnderConstruction title="Descobrir cursos" demoPath="/demo/courses" />

  const role = member.status === 'ok' ? member.data.role : null
  return (
    <CoursesScreen
      data={courses.data}
      enroll={enrollInCourseAction}
      canCreate={role === 'teacher' || role === 'admin'}
      {...(wallet.status === 'ok' ? { circulationCount: wallet.data.circulationCount } : {})}
      {...(achievements.status === 'ok'
        ? { heldCourseIds: achievements.data.map((token) => token.courseId) }
        : {})}
    />
  )
}

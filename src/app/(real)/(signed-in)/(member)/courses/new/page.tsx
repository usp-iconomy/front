import type { Metadata } from 'next'
import Link from 'next/link'
import { AccessDenied } from '@/components/admin/AccessDenied'
import { CreateCourseForm } from '@/components/courses/CreateCourseForm'
import { PageHeader } from '@/design-system'
import { createCourseAction } from '@/data/api/actions'
import { createApiSource } from '@/data/api/source'

export const metadata: Metadata = { title: 'Criar curso | USP Iconomy' }

export default async function NewCoursePage() {
  const source = createApiSource()
  const member = await source.getMember()
  const role = member.status === 'ok' ? member.data.role : null

  if (role !== 'teacher' && role !== 'admin') {
    return (
      <>
        <AccessDenied description="Só docentes e administradores podem criar cursos." />
        <p>
          <Link href="/courses">Voltar para o catálogo</Link>
        </p>
      </>
    )
  }

  // RN-08: only a course that issues a Token Alma can be another's prerequisite.
  const catalog = await source.listCourses()
  const prerequisites =
    catalog.status === 'ok'
      ? catalog.data.courses.filter((course) => course.issuesSbt).map(({ id, title }) => ({ id, title }))
      : []

  return (
    <>
      <PageHeader
        title="Criar curso"
        description="Descreva o curso e escolha como as pessoas conquistam acesso. A publicação passa por revisão da administração."
      />
      <CreateCourseForm prerequisites={prerequisites} onCreate={createCourseAction} />
    </>
  )
}

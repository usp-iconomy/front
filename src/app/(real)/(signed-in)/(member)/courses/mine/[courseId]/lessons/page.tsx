import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { AccessDenied } from '@/components/admin/AccessDenied'
import { replaceLessonsAction } from '@/data/api/actions'
import { createApiSource, listMyCourses } from '@/data/api/source'
import { EditLessonsScreen } from '@/screens/EditLessonsScreen'

export const metadata: Metadata = { title: 'Editar aulas | USP Iconomy' }

export default async function EditLessonsPage({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params
  const member = await createApiSource().getMember()
  const role = member.status === 'ok' ? member.data.role : null

  if (role !== 'teacher' && role !== 'admin') {
    return (
      <>
        <AccessDenied description="Só quem criou o curso ou a administração pode editar as aulas." />
        <p>
          <Link href="/courses">Voltar para o catálogo</Link>
        </p>
      </>
    )
  }

  const authored = (await listMyCourses()).find((row) => row.course.id === courseId)
  if (!authored || authored.status === 'rejected') notFound()

  return <EditLessonsScreen authored={authored} onSave={replaceLessonsAction.bind(null, courseId)} />
}

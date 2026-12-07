import Link from 'next/link'
import { PageHeader } from '@/design-system'
import { EditLessonsForm, type SaveLessons } from '@/components/courses/EditLessonsForm'
import type { AuthoredCourse } from '@/types/domain'

export type EditLessonsScreenProps = {
  authored: AuthoredCourse
  onSave: SaveLessons
}

export function EditLessonsScreen({ authored, onSave }: EditLessonsScreenProps) {
  const description =
    authored.status === 'published'
      ? 'As mudanças valem na hora para quem está matriculado. Editar aulas não manda o curso de volta para revisão.'
      : 'Organize as aulas do curso. Elas aparecem para quem se matricular depois da publicação.'

  return (
    <>
      <PageHeader title={`Aulas de ${authored.course.title}`} description={description} />
      <EditLessonsForm lessons={authored.course.lessons ?? []} onSave={onSave} />
      <p>
        <Link href="/courses/mine">Voltar para Meus cursos</Link>
      </p>
    </>
  )
}

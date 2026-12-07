import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { createApiSource } from '@/data/api/source'
import { CoursePlayerScreen } from '@/screens/CoursePlayerScreen'
import { UnderConstruction } from '@/screens/UnderConstruction'

export const metadata: Metadata = { title: 'Aulas | USP Iconomy' }

export default async function CoursePage({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params
  const catalog = await createApiSource().listCourses()
  if (catalog.status !== 'ok') {
    return <UnderConstruction title="Aulas" demoPath={`/demo/courses/${courseId}`} />
  }
  const course = catalog.data.courses.find((candidate) => candidate.id === courseId)
  if (!course?.lessons?.length) notFound()
  return <CoursePlayerScreen course={course} lessons={course.lessons} />
}

import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { demoSource } from '@/data/demo/source'
import { CoursePlayerScreen } from '@/screens/CoursePlayerScreen'

export const metadata: Metadata = { title: 'Aulas | Demonstração USP Iconomy' }

export default async function DemoCoursePage({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params
  const catalog = await demoSource.listCourses()
  if (catalog.status !== 'ok') throw new Error('demo source always answers')
  const course = catalog.data.courses.find((candidate) => candidate.id === courseId)
  if (!course?.lessons?.length) notFound()
  return <CoursePlayerScreen course={course} lessons={course.lessons} />
}

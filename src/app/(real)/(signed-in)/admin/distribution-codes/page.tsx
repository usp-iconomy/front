import type { Metadata } from 'next'
import { createDistributionCodeAction } from '@/data/api/actions'
import { createApiSource } from '@/data/api/source'
import { AdminDistributionCodesScreen } from '@/screens/AdminDistributionCodesScreen'
import { UnderConstruction } from '@/screens/UnderConstruction'

export const metadata: Metadata = { title: 'Códigos de distribuição | Administração USP Iconomy' }

export default async function AdminDistributionCodesPage() {
  const source = createApiSource()
  const [codes, catalog] = await Promise.all([source.listDistributionCodes(), source.listCourses()])
  if (codes.status !== 'ok' || catalog.status !== 'ok') {
    return <UnderConstruction title="Códigos de distribuição" demoPath="/demo/admin/distribution-codes" />
  }
  // The API refuses a code for a course that does not take codes, so only offer the ones that do.
  const courses = catalog.data.courses
    .filter((course) => course.accessTypes.includes('distribution_code'))
    .map(({ id, title }) => ({ id, title }))
  return <AdminDistributionCodesScreen codes={codes.data} courses={courses} createCode={createDistributionCodeAction} />
}

import type { Metadata } from 'next'
import { createApiSource } from '@/data/api/source'
import { AdminOverviewScreen } from '@/screens/AdminOverviewScreen'
import { UnderConstruction } from '@/screens/UnderConstruction'

export const metadata: Metadata = { title: 'Visão geral | Administração USP Iconomy' }

export default async function AdminOverviewPage() {
  const analysis = await createApiSource().getCommunityAnalysis()
  if (analysis.status !== 'ok') {
    return <UnderConstruction title="Visão geral da comunidade" demoPath="/demo/admin" />
  }
  return <AdminOverviewScreen analysis={analysis.data} />
}

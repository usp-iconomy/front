import type { Metadata } from 'next'
import { changeUserRoleAction } from '@/data/api/actions'
import { createApiSource } from '@/data/api/source'
import { AdminUsersScreen } from '@/screens/AdminUsersScreen'
import { UnderConstruction } from '@/screens/UnderConstruction'

export const metadata: Metadata = { title: 'Usuários e papéis | Administração USP Iconomy' }

export default async function AdminUsersPage() {
  const source = createApiSource()
  const [users, admin] = await Promise.all([source.listManagedUsers(), source.getAdmin()])
  // The admin layout already refused non-administrators, so a missing admin is not a gate here.
  if (users.status !== 'ok' || admin.status !== 'ok' || !admin.data) {
    return <UnderConstruction title="Usuários e papéis" demoPath="/demo/admin/users" />
  }
  return <AdminUsersScreen users={users.data} actorId={admin.data.id} persistRole={changeUserRoleAction} />
}

import { PageHeader } from '@/design-system'
import { UserRoleManager, type UserRoleManagerProps } from '@/components/admin/UserRoleManager'
import type { ManagedUser } from '@/types/domain'

type AdminUsersScreenProps = {
  users: readonly ManagedUser[]
  actorId: string
  persistRole?: UserRoleManagerProps['persistRole']
}

export function AdminUsersScreen({ users, actorId, persistRole }: AdminUsersScreenProps) {
  return (
    <>
      <PageHeader
        title="Usuários e papéis"
        description="Quem pode criar cursos, administrar a plataforma ou doar. Você não pode mudar o próprio papel, e a plataforma sempre mantém pelo menos uma pessoa na administração."
      />
      <UserRoleManager initialUsers={users} actorId={actorId} persistRole={persistRole} />
    </>
  )
}

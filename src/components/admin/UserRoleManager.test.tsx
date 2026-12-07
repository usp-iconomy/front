import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { ManagedUser } from '@/types/domain'
import { UserRoleManager } from './UserRoleManager'

function user(id: string, name: string, role: ManagedUser['role']): ManagedUser {
  return { id, name, email: `${id}@usp.br`, role, joinedAt: '2026-03-01T12:00:00Z', tokenBalance: 100, sent30d: 10 }
}

const user_ = user

const users = [
  user('helena', 'Helena Prado', 'admin'),
  user('rafael', 'Rafael Lima', 'admin'),
  user('joao', 'João Santos', 'teacher'),
  user('ana', 'Ana Costa', 'student'),
]

describe('UserRoleManager', () => {
  it('finds a member by name without accents', async () => {
    const user = userEvent.setup()
    render(<UserRoleManager initialUsers={users} actorId="helena" />)

    await user.type(screen.getByRole('searchbox', { name: /buscar/i }), 'joao')

    expect(screen.getByText('João Santos')).toBeInTheDocument()
    expect(screen.queryByText('Ana Costa')).not.toBeInTheDocument()
  })

  it('changes a role and announces it', async () => {
    const user = userEvent.setup()
    render(<UserRoleManager initialUsers={users} actorId="helena" />)

    await user.selectOptions(screen.getByLabelText('Papel de Ana Costa'), 'teacher')

    expect(screen.getByText('Papel de Ana Costa alterado para Docência.')).toBeInTheDocument()
    expect(screen.getByLabelText('Papel de Ana Costa')).toHaveValue('teacher')
  })

  it('locks the admin out of changing their own role', () => {
    render(<UserRoleManager initialUsers={users} actorId="helena" />)
    expect(screen.getByLabelText('Papel de Helena Prado')).toBeDisabled()
  })

  it('saves on the server before showing the new role', async () => {
    const user = userEvent.setup()
    const persistRole = vi.fn(async () => null)
    render(<UserRoleManager initialUsers={users} actorId="helena" persistRole={persistRole} />)

    await user.selectOptions(screen.getByLabelText('Papel de Ana Costa'), 'teacher')

    expect(persistRole).toHaveBeenCalledWith('ana', 'teacher')
    expect(await screen.findByText('Papel de Ana Costa alterado para Docência.')).toBeInTheDocument()
    expect(screen.getByLabelText('Papel de Ana Costa')).toHaveValue('teacher')
  })

  it('keeps the old role and shows the refusal when the server says no', async () => {
    const user = userEvent.setup()
    const persistRole = vi.fn(async () => 'Apenas a administração pode mudar papéis.')
    render(<UserRoleManager initialUsers={users} actorId="helena" persistRole={persistRole} />)

    await user.selectOptions(screen.getByLabelText('Papel de Ana Costa'), 'teacher')

    expect(await screen.findByText('Apenas a administração pode mudar papéis.')).toBeInTheDocument()
    expect(screen.getByLabelText('Papel de Ana Costa')).toHaveValue('student')
  })

  it('does not call the server for a change the screen already blocks', async () => {
    const user = userEvent.setup()
    const persistRole = vi.fn(async () => null)
    const onlyAdmin = [user_('rafael', 'Rafael Lima', 'admin'), user_('ana', 'Ana Costa', 'student')]
    render(<UserRoleManager initialUsers={onlyAdmin} actorId="ana" persistRole={persistRole} />)

    await user.selectOptions(screen.getByLabelText('Papel de Rafael Lima'), 'student')

    expect(screen.getByText(/última pessoa na administração/i)).toBeInTheDocument()
    expect(persistRole).not.toHaveBeenCalled()
  })
})

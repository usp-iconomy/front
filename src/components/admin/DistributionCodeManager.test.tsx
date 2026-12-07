import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { NewDistributionCode } from '@/lib/distribution-codes'
import type { DistributionCode } from '@/types/domain'
import { DistributionCodeManager } from './DistributionCodeManager'

const codes: readonly DistributionCode[] = [
  {
    code: 'EST2H6W5',
    name: 'Coletivo estudantil FFLCH',
    tokensPerRedemption: 100,
    maxRedemptions: 30,
    redemptionsUsed: 12,
    validFrom: '2026-06-01T03:00:00.000Z',
    validUntil: '2026-09-01T02:59:59.999Z',
  },
]

const courses = [{ id: 'design-comunitario', title: 'Design Comunitário' }]

describe('DistributionCodeManager', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-10-02T12:00:00Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('shows the derived status of each code', () => {
    render(<DistributionCodeManager initialCodes={codes} courses={courses} />)
    expect(screen.getByText('Expirado')).toBeInTheDocument()
  })

  it('creates a code and announces it', async () => {
    const user = userEvent.setup()
    render(<DistributionCodeManager initialCodes={codes} courses={courses} />)

    await user.click(screen.getByRole('button', { name: /novo código/i }))
    await user.type(screen.getByLabelText(/nome do código/i), 'Quilombo Kalunga, turma 2')
    await user.type(screen.getByLabelText(/máximo de resgates/i), '40')
    fireEvent.change(screen.getByLabelText(/válido a partir de/i), { target: { value: '2026-10-02' } })
    fireEvent.change(screen.getByLabelText(/válido até/i), { target: { value: '2026-12-31' } })
    await user.click(screen.getByRole('button', { name: /criar código/i }))

    expect(await screen.findByText(/^Código [A-HJ-NP-Z2-9]{8} criado\.$/)).toBeInTheDocument()
    expect(screen.getByText('Quilombo Kalunga, turma 2')).toBeInTheDocument()
  })

  it('keeps the form open and says what is missing', async () => {
    const user = userEvent.setup()
    render(<DistributionCodeManager initialCodes={codes} courses={courses} />)

    await user.click(screen.getByRole('button', { name: /novo código/i }))
    await user.click(screen.getByRole('button', { name: /criar código/i }))

    expect(screen.getByText(/dê um nome ao código/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/nome do código/i)).toHaveAttribute('aria-invalid', 'true')
  })

  async function fillAndSubmit(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getByRole('button', { name: /novo código/i }))
    await user.type(screen.getByLabelText(/nome do código/i), 'Turma piloto')
    await user.type(screen.getByLabelText(/máximo de resgates/i), '40')
    fireEvent.change(screen.getByLabelText(/válido a partir de/i), { target: { value: '2026-10-02' } })
    fireEvent.change(screen.getByLabelText(/válido até/i), { target: { value: '2026-12-31' } })
    await user.click(screen.getByRole('button', { name: /criar código/i }))
  }

  it('lists the code the server created, waiting for the chain', async () => {
    const user = userEvent.setup()
    const createCode = vi.fn(async (value: NewDistributionCode) => ({
      ok: true as const,
      data: { ...value, code: 'UAIF-AAAA-BBBB', redemptionsUsed: 0, confirmed: false },
    }))
    render(<DistributionCodeManager initialCodes={codes} courses={courses} createCode={createCode} />)

    await fillAndSubmit(user)

    expect(await screen.findByText('Código UAIF-AAAA-BBBB criado.')).toBeInTheDocument()
    expect(screen.getByText('UAIF-AAAA-BBBB')).toBeInTheDocument()
    expect(screen.getByText('Aguardando confirmação')).toBeInTheDocument()
    expect(createCode).toHaveBeenCalledWith(expect.objectContaining({ name: 'Turma piloto', maxRedemptions: 40 }))
  })

  it('keeps the form open and shows the server refusal', async () => {
    const user = userEvent.setup()
    const createCode = vi.fn(async () => ({ ok: false as const, error: 'O curso vinculado precisa estar publicado.' }))
    render(<DistributionCodeManager initialCodes={codes} courses={courses} createCode={createCode} />)

    await fillAndSubmit(user)

    expect(await screen.findByText('O curso vinculado precisa estar publicado.')).toBeInTheDocument()
    expect(screen.getByRole('form', { name: /novo código de distribuição/i })).toBeInTheDocument()
    expect(screen.getAllByRole('row')).toHaveLength(2)
  })
})

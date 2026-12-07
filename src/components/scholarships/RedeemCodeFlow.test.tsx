import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { RedeemCodeFlow, type RedeemAction } from './RedeemCodeFlow'

describe('RedeemCodeFlow with the server', () => {
  it('sends the typed code and tells the member the tokens are on their way', async () => {
    const user = userEvent.setup()
    const redeem = vi.fn<RedeemAction>(async () => ({
      ok: true,
      data: { tokens: 200, courseTitle: 'Curso com bolsa', enrolled: true },
    }))
    render(<RedeemCodeFlow redeem={redeem} />)

    await user.type(screen.getByLabelText('Código de distribuição'), 'uaif-a3k9-xwpq')
    await user.click(screen.getByRole('button', { name: 'Validar' }))

    expect(redeem).toHaveBeenCalledWith('UAIF-A3K9-XWPQ')
    expect(await screen.findByText(/200 UAIFAI a caminho da sua carteira/)).toBeInTheDocument()
    expect(screen.getByText(/matriculada em Curso com bolsa/)).toBeInTheDocument()
    expect(screen.getByLabelText('Código de distribuição')).toHaveValue('')
  })

  it('shows the refusal and keeps the code so it can be fixed', async () => {
    const user = userEvent.setup()
    const redeem = vi.fn<RedeemAction>(async () => ({ ok: false, error: 'Este código expirou.' }))
    render(<RedeemCodeFlow redeem={redeem} />)

    await user.type(screen.getByLabelText('Código de distribuição'), 'UAIF-OLD0-CODE')
    await user.click(screen.getByRole('button', { name: 'Validar' }))

    expect(await screen.findByText('Este código expirou.')).toBeInTheDocument()
    expect(screen.getByLabelText('Código de distribuição')).toHaveValue('UAIF-OLD0-CODE')
  })

  it('asks for a code before calling the server', async () => {
    const user = userEvent.setup()
    const redeem = vi.fn<RedeemAction>()
    render(<RedeemCodeFlow redeem={redeem} />)

    await user.click(screen.getByRole('button', { name: 'Validar' }))

    expect(screen.getByText('Digite o código que você recebeu.')).toBeInTheDocument()
    expect(redeem).not.toHaveBeenCalled()
  })
})

describe('RedeemCodeFlow in the demo', () => {
  it('still simulates the credit locally', async () => {
    const user = userEvent.setup()
    render(<RedeemCodeFlow />)

    await user.type(screen.getByLabelText('Código de distribuição'), 'ABC12345')
    await user.click(screen.getByRole('button', { name: 'Validar' }))

    expect(screen.getByText(/200 UAIFAI creditados/)).toBeInTheDocument()
  })
})

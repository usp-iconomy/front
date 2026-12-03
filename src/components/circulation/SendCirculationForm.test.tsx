import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { SendCirculationForm, type SendCirculationAction } from './SendCirculationForm'

const VALID_MESSAGE = 'Obrigada pela facilitação de hoje!'

function ok(intentId = 'i-1'): SendCirculationAction {
  return vi.fn(async () => ({ ok: true as const, data: { intentId } }))
}

function refused(error: string): SendCirculationAction {
  return vi.fn(async () => ({ ok: false as const, error }))
}

async function fill(
  { recipient = 'bia@usp.br', amount = '10', message = VALID_MESSAGE } = {},
) {
  await userEvent.type(screen.getByLabelText(/email de quem recebe/i), recipient)
  await userEvent.type(screen.getByLabelText(/quantidade/i), amount)
  await userEvent.type(screen.getByLabelText(/mensagem de reconhecimento/i), message)
}

const submit = () => userEvent.click(screen.getByRole('button', { name: /circular agora/i }))

describe('SendCirculationForm', () => {
  it('refuses a message under ten characters without calling the server', async () => {
    const send = ok()
    render(<SendCirculationForm send={send} />)
    await fill({ message: 'curta' })

    expect(screen.getByRole('button', { name: /circular agora/i })).toBeDisabled()
    expect(send).not.toHaveBeenCalled()
  })

  it('counts the characters still missing', async () => {
    render(<SendCirculationForm send={ok()} />)
    await userEvent.type(screen.getByLabelText(/mensagem de reconhecimento/i), 'oi')

    expect(screen.getByText(/2 escritos/i)).toBeInTheDocument()
  })

  it('sends the trimmed values and follows the intent', async () => {
    const send = ok('i-42')
    render(<SendCirculationForm send={send} />)
    await fill({ recipient: '  bia@usp.br  ' })
    await submit()

    expect(send).toHaveBeenCalledWith({
      toMemberEmail: 'bia@usp.br',
      amount: 10,
      message: VALID_MESSAGE,
    })
    expect(await screen.findByText(/reconhecimento registrado para bia@usp.br/i)).toBeInTheDocument()
  })

  it('passes the course along when the form is opened inside one', async () => {
    const send = ok()
    render(<SendCirculationForm send={send} courseId="c-1" />)
    await fill()
    await submit()

    expect(send).toHaveBeenCalledWith(expect.objectContaining({ courseId: 'c-1' }))
  })

  it('clears the fields only after a send that worked', async () => {
    render(<SendCirculationForm send={ok()} />)
    await fill()
    await submit()

    await waitFor(() => expect(screen.getByLabelText(/email de quem recebe/i)).toHaveValue(''))
    expect(screen.getByLabelText(/mensagem de reconhecimento/i)).toHaveValue('')
  })

  // These four are the refusals the API can answer with. Each used to reach the
  // member as "Não deu para enviar agora" — a thrown server-action error loses
  // its code and detail on the way to the browser.
  it.each([
    ['Você não tem pontos suficientes para este envio.', /pontos suficientes/i],
    ['Não dá para enviar um reconhecimento para você mesma.', /para você mesma/i],
    ['Não encontramos ninguém com esse e-mail.', /não encontramos ninguém/i],
    ['Seu papel não permite enviar reconhecimentos.', /seu papel não permite/i],
  ])('shows the reason the server refused: %s', async (message, pattern) => {
    render(<SendCirculationForm send={refused(message)} />)
    await fill()
    await submit()

    expect(await screen.findByText(pattern)).toBeInTheDocument()
    expect(screen.queryByText(/não deu para enviar agora/i)).not.toBeInTheDocument()
  })

  it('keeps what was typed when the send is refused', async () => {
    render(<SendCirculationForm send={refused('Você não tem pontos suficientes para este envio.')} />)
    await fill()
    await submit()

    await screen.findByText(/pontos suficientes/i)
    // Retyping a long message because the server said no would be cruel.
    expect(screen.getByLabelText(/mensagem de reconhecimento/i)).toHaveValue(VALID_MESSAGE)
    expect(screen.getByLabelText(/email de quem recebe/i)).toHaveValue('bia@usp.br')
  })

  it('falls back to a generic message when the call itself fails', async () => {
    const send = vi.fn(async () => {
      throw new Error('network down')
    }) as unknown as SendCirculationAction
    render(<SendCirculationForm send={send} />)
    await fill()
    await submit()

    expect(await screen.findByText(/não deu para enviar agora/i)).toBeInTheDocument()
  })

  it('announces a confirmation once the intent lands', async () => {
    const checkStatus = vi.fn(async () => ({ status: 'confirmed' as const, failureReason: null }))
    render(<SendCirculationForm send={ok()} checkStatus={checkStatus} />)
    await fill()
    await submit()

    expect(await screen.findByText(/na fila para entrar na rede/i)).toBeInTheDocument()
  })

  it('asks the member to contact the team when an intent needs manual review', async () => {
    const checkStatus = vi.fn(async () => ({ status: 'stuck' as const, failureReason: null }))
    render(<SendCirculationForm send={ok()} checkStatus={checkStatus} />)
    await fill()
    await submit()

    expect(
      await screen.findByText(/fale com a equipe antes de tentar novamente/i, {}, { timeout: 6000 }),
    ).toBeInTheDocument()
  })

  it('works in the demo, where no action is wired', async () => {
    render(<SendCirculationForm />)
    await fill()
    await submit()

    expect(await screen.findByText(/reconhecimento registrado/i)).toBeInTheDocument()
  })
})

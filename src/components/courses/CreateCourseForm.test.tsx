import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { CreateCourseForm, type CreateCourseFormProps } from './CreateCourseForm'

const prerequisites = [{ id: 'c-9', title: 'Memória Oral' }]

function setup(onCreate: CreateCourseFormProps['onCreate'] = vi.fn(async () => null)) {
  render(<CreateCourseForm prerequisites={prerequisites} onCreate={onCreate} />)
  return { onCreate }
}

async function fillBasics() {
  await userEvent.type(screen.getByLabelText('Título do curso'), 'Economia Simbólica 101')
  await userEvent.type(screen.getByLabelText('Descrição'), 'Introdução à economia simbólica.')
  await userEvent.type(screen.getByLabelText('Carga horária (horas)'), '40')
}

const submit = () => userEvent.click(screen.getByRole('button', { name: /criar e enviar para revisão/i }))

describe('CreateCourseForm', () => {
  it('refuses a course with no access type', async () => {
    const { onCreate } = setup()
    await fillBasics()
    await submit()

    expect(screen.getByText(/escolha pelo menos um tipo de acesso/i)).toBeInTheDocument()
    expect(onCreate).not.toHaveBeenCalled()
  })

  it('creates an open course and sends it for review', async () => {
    const { onCreate } = setup()
    await fillBasics()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Aberto' }))
    await submit()

    expect(onCreate).toHaveBeenCalledWith(
      {
        title: 'Economia Simbólica 101',
        description: 'Introdução à economia simbólica.',
        workloadHours: 40,
        accessTypes: ['open'],
        issuesSbt: false,
        inPerson: false,
      },
      true,
    )
  })

  it('saves a draft without sending it for review', async () => {
    const { onCreate } = setup()
    await fillBasics()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Aberto' }))
    await userEvent.click(screen.getByRole('button', { name: /salvar como rascunho/i }))

    expect(onCreate).toHaveBeenCalledWith(expect.anything(), false)
  })

  it('asks for the circulation threshold only when access is by circulation', async () => {
    setup()
    expect(screen.queryByLabelText(/circulação mínima/i)).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('checkbox', { name: 'Por circulação' }))
    expect(screen.getByLabelText(/circulação mínima/i)).toBeInTheDocument()
  })

  it('refuses access by circulation without a threshold', async () => {
    const { onCreate } = setup()
    await fillBasics()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Por circulação' }))
    await submit()

    expect(screen.getByText(/informe a circulação mínima/i)).toBeInTheDocument()
    expect(onCreate).not.toHaveBeenCalled()
  })

  it('sends the circulation threshold once it is filled in', async () => {
    const { onCreate } = setup()
    await fillBasics()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Por circulação' }))
    await userEvent.type(screen.getByLabelText(/circulação mínima/i), '50')
    await submit()

    expect(onCreate).toHaveBeenCalledWith(expect.objectContaining({ minCirculation: 50 }), true)
  })

  it('offers only courses that issue a Token Alma as prerequisites', async () => {
    setup()
    expect(screen.queryByLabelText('Curso pré-requisito')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('checkbox', { name: 'Por Token Alma' }))
    expect(screen.getByRole('option', { name: 'Memória Oral' })).toBeInTheDocument()
  })

  it('refuses access by Token Alma with no prerequisite chosen', async () => {
    const { onCreate } = setup()
    await fillBasics()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Por Token Alma' }))
    await submit()

    expect(screen.getByText(/escolha o curso pré-requisito/i)).toBeInTheDocument()
    expect(onCreate).not.toHaveBeenCalled()
  })

  it('sends the chosen prerequisite', async () => {
    const { onCreate } = setup()
    await fillBasics()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Por Token Alma' }))
    await userEvent.selectOptions(screen.getByLabelText('Curso pré-requisito'), 'c-9')
    await submit()

    expect(onCreate).toHaveBeenCalledWith(expect.objectContaining({ prerequisiteCourseId: 'c-9' }), true)
  })

  it('reveals the completion criteria only for a course that issues a Token Alma', async () => {
    setup()
    expect(screen.queryByText('Critérios de conclusão')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('checkbox', { name: /emite token alma/i }))
    expect(screen.getByText('Critérios de conclusão')).toBeInTheDocument()
    expect(screen.getByLabelText(/envios de reconhecimento/i)).toBeEnabled()
  })

  it('marks the Fase E criteria as unavailable', async () => {
    setup()
    await userEvent.click(screen.getByRole('checkbox', { name: /emite token alma/i }))

    expect(screen.getByLabelText(/presença mínima/i)).toBeDisabled()
    expect(screen.getByLabelText(/atividades obrigatórias/i)).toBeDisabled()
  })

  it('shows the reason the API refused', async () => {
    setup(vi.fn(async () => 'Apenas professores e administradores podem criar cursos.'))
    await fillBasics()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Aberto' }))
    await submit()

    expect(await screen.findByText(/apenas professores e administradores/i)).toBeInTheDocument()
  })

  it('sends the lessons it was given, as video ids', async () => {
    const { onCreate } = setup()
    await fillBasics()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Aberto' }))
    await userEvent.click(screen.getByRole('button', { name: 'Adicionar aula' }))
    await userEvent.type(screen.getByLabelText('Título da aula 1'), 'Introdução')
    await userEvent.type(screen.getByLabelText('Link do YouTube da aula 1'), 'https://youtu.be/dQw4w9WgXcQ?t=3')
    await submit()

    expect(onCreate).toHaveBeenCalledWith(
      expect.objectContaining({ lessons: [{ title: 'Introdução', youtubeUrl: 'dQw4w9WgXcQ' }] }),
      true,
    )
  })

  it('refuses a lesson whose link is not a YouTube video', async () => {
    const { onCreate } = setup()
    await fillBasics()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Aberto' }))
    await userEvent.click(screen.getByRole('button', { name: 'Adicionar aula' }))
    await userEvent.type(screen.getByLabelText('Título da aula 1'), 'Introdução')
    await userEvent.type(screen.getByLabelText('Link do YouTube da aula 1'), 'https://example.org/video')
    await submit()

    expect(screen.getByText(/cole o link de um vídeo do youtube/i)).toBeInTheDocument()
    expect(onCreate).not.toHaveBeenCalled()
  })
})

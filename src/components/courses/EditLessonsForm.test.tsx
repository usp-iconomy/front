import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { EditLessonsForm, type SaveLessons } from './EditLessonsForm'

const VIDEO = 'dQw4w9WgXcQ'
const stored = [
  { id: '1', title: 'Introdução', youtubeId: 'ZlAL9kXtcmk' },
  { id: '2', title: 'Motivação', youtubeId: 'PdVC1_9YxsM' },
]

// Echoes the list back the way the API does, giving new lessons an id.
const echo: SaveLessons = async (lessons) => ({
  ok: true,
  data: lessons.map((lesson, index) => ({
    id: lesson.id ?? `new-${index}`,
    title: lesson.title,
    youtubeId: lesson.youtubeUrl,
  })),
})

function setup(onSave: SaveLessons = vi.fn(echo)) {
  render(<EditLessonsForm lessons={stored} onSave={onSave} />)
  return { onSave }
}

const save = () => userEvent.click(screen.getByRole('button', { name: 'Salvar aulas' }))

describe('EditLessonsForm', () => {
  it('reorders, removes and adds lessons, keeping the ids of the ones kept', async () => {
    const { onSave } = setup()

    await userEvent.click(screen.getByRole('button', { name: 'Descer aula 1' }))
    await userEvent.click(screen.getByRole('button', { name: 'Remover aula 2' }))
    await userEvent.click(screen.getByRole('button', { name: 'Adicionar aula' }))
    await userEvent.type(screen.getByLabelText('Título da aula 2'), 'Aula nova')
    await userEvent.type(
      screen.getByLabelText('Link do YouTube da aula 2'),
      `https://www.youtube.com/watch?v=${VIDEO}&t=5`,
    )
    await save()

    expect(onSave).toHaveBeenCalledWith([
      { id: '2', title: 'Motivação', youtubeUrl: 'PdVC1_9YxsM' },
      { title: 'Aula nova', youtubeUrl: VIDEO },
    ])
    expect(await screen.findByText('Aulas salvas.')).toBeInTheDocument()
  })

  it('sends the ids the API assigned on the next save', async () => {
    const { onSave } = setup()
    await userEvent.click(screen.getByRole('button', { name: 'Adicionar aula' }))
    await userEvent.type(screen.getByLabelText('Título da aula 3'), 'Aula nova')
    await userEvent.type(screen.getByLabelText('Link do YouTube da aula 3'), VIDEO)
    await save()
    await screen.findByText('Aulas salvas.')
    await save()

    expect(onSave).toHaveBeenLastCalledWith([
      { id: '1', title: 'Introdução', youtubeUrl: 'ZlAL9kXtcmk' },
      { id: '2', title: 'Motivação', youtubeUrl: 'PdVC1_9YxsM' },
      { id: 'new-2', title: 'Aula nova', youtubeUrl: VIDEO },
    ])
  })

  it('marks a link that is not a YouTube video and does not save', async () => {
    const { onSave } = setup()
    const link = screen.getByLabelText('Link do YouTube da aula 1')
    await userEvent.clear(link)
    await userEvent.type(link, 'https://vimeo.com/123')
    await save()

    expect(screen.getByText(/cole o link de um vídeo do youtube/i)).toBeInTheDocument()
    expect(link).toHaveAttribute('aria-invalid', 'true')
    expect(onSave).not.toHaveBeenCalled()
  })

  it('shows a preview once the link is a YouTube video', () => {
    setup()
    const thumbnails = document.querySelectorAll('img')
    expect(thumbnails[0]?.getAttribute('src')).toBe('https://i.ytimg.com/vi/ZlAL9kXtcmk/mqdefault.jpg')
  })

  it('shows the message the API sends back', async () => {
    setup(vi.fn(async () => ({ ok: false as const, error: 'Curso não encontrado.' })))
    await save()
    expect(await screen.findByText('Curso não encontrado.')).toBeInTheDocument()
  })
})

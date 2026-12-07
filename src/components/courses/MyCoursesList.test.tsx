import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { AuthoredCourse, Course, CourseAuthorStatus } from '@/types/domain'
import { MyCoursesList } from './MyCoursesList'

function authored(status: CourseAuthorStatus, overrides: Partial<AuthoredCourse> = {}): AuthoredCourse {
  const course: Course = {
    id: `c-${status}`,
    title: `Curso ${status}`,
    instructor: 'Profa. Lia Ramos',
    description: 'Descrição do curso.',
    accessTypes: ['open'],
    participants: 0,
    workloadHours: 12,
    issuesSbt: false,
    inPerson: false,
  }
  return { course, status, ...overrides }
}

describe('MyCoursesList', () => {
  it('tells an author with no courses what will show up here', () => {
    render(<MyCoursesList courses={[]} submitForReview={vi.fn()} />)
    expect(screen.getByText(/ainda não criou nenhum curso/i)).toBeInTheDocument()
  })

  it('offers to send a draft for review', async () => {
    const submitForReview = vi.fn(async () => null)
    render(<MyCoursesList courses={[authored('draft')]} submitForReview={submitForReview} />)

    expect(screen.getByText('Rascunho')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Enviar para revisão' }))

    expect(submitForReview).toHaveBeenCalledWith('c-draft')
  })

  it('shows the course as in review once it is sent, without a reload', async () => {
    render(<MyCoursesList courses={[authored('draft')]} submitForReview={vi.fn(async () => null)} />)

    await userEvent.click(screen.getByRole('button', { name: 'Enviar para revisão' }))

    expect(await screen.findByText('Em revisão')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Enviar para revisão' })).not.toBeInTheDocument()
  })

  it('offers to resend a course that was sent back, and shows why', async () => {
    const submitForReview = vi.fn(async () => null)
    render(
      <MyCoursesList
        courses={[authored('changes_requested', { lastNote: 'Detalhe o módulo 3.' })]}
        submitForReview={submitForReview}
      />,
    )

    expect(screen.getByText('Detalhe o módulo 3.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Enviar para revisão' }))

    expect(submitForReview).toHaveBeenCalledWith('c-changes_requested')
  })

  it.each<CourseAuthorStatus>(['pending_review', 'published', 'rejected'])(
    'never offers to send a course that is %s',
    (status) => {
      render(<MyCoursesList courses={[authored(status)]} submitForReview={vi.fn()} />)
      expect(screen.queryByRole('button', { name: 'Enviar para revisão' })).not.toBeInTheDocument()
    },
  )

  it('keeps the button and shows the reason when sending fails', async () => {
    const submitForReview = vi.fn(async () => 'Este curso já está na fila de revisão.')
    render(<MyCoursesList courses={[authored('draft')]} submitForReview={submitForReview} />)

    await userEvent.click(screen.getByRole('button', { name: 'Enviar para revisão' }))

    expect(await screen.findByText(/já está na fila de revisão/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Enviar para revisão' })).toBeInTheDocument()
  })

  it('sends only the course whose button was pressed', async () => {
    const submitForReview = vi.fn(async () => null)
    render(
      <MyCoursesList
        courses={[authored('draft'), authored('changes_requested')]}
        submitForReview={submitForReview}
      />,
    )

    const buttons = screen.getAllByRole('button', { name: 'Enviar para revisão' })
    expect(buttons).toHaveLength(2)
    await userEvent.click(buttons[1]!)

    expect(submitForReview).toHaveBeenCalledTimes(1)
    expect(submitForReview).toHaveBeenCalledWith('c-changes_requested')
  })

  it('links to the lesson editor and counts the lessons', () => {
    const published = authored('published')
    const withLessons = {
      ...published,
      course: { ...published.course, lessons: [{ id: '1', title: 'Introdução', youtubeId: 'ZlAL9kXtcmk' }] },
    }
    render(<MyCoursesList courses={[withLessons, authored('rejected')]} submitForReview={vi.fn()} />)

    expect(screen.getByRole('link', { name: 'Editar aulas de Curso published' })).toHaveAttribute(
      'href',
      '/courses/mine/c-published/lessons',
    )
    expect(screen.getByText('1 aula')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Editar aulas de Curso rejected' })).not.toBeInTheDocument()
  })
})

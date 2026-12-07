import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { Course } from '@/types/domain'
import { CourseCard } from './CourseCard'

vi.mock('next/navigation', () => ({ usePathname: () => '/demo/courses' }))

function course(overrides: Partial<Course> = {}): Course {
  return {
    id: 'c-1',
    title: 'Economia Simbólica 101',
    instructor: 'Profa. Maria Gomes',
    description: 'Introdução à economia simbólica.',
    accessTypes: ['open'],
    participants: 23,
    workloadHours: 40,
    issuesSbt: true,
    inPerson: false,
    ...overrides,
  }
}

describe('CourseCard', () => {
  it('names every access type the course offers', () => {
    render(
      <CourseCard
        course={course({ accessTypes: ['open', 'circulation', 'distribution_code', 'sbt'] })}
        enrolled={false}
        onEnroll={vi.fn()}
      />,
    )
    expect(screen.getByText('Aberto')).toBeInTheDocument()
    expect(screen.getByText('Circulação')).toBeInTheDocument()
    expect(screen.getByText('Código')).toBeInTheDocument()
    expect(screen.getByText('Token Alma')).toBeInTheDocument()
  })

  it('shows an enrolled course as already joined', () => {
    render(<CourseCard course={course()} enrolled onEnroll={vi.fn()} />)
    expect(screen.getByRole('button', { name: /inscrito/i })).toBeDisabled()
  })

  it('links an enrolled course with lessons to its player, inside the current tree', () => {
    const lessons = [{ id: 'l-1', title: 'Introdução', youtubeId: 'ZlAL9kXtcmk' }]
    render(<CourseCard course={course({ lessons })} enrolled onEnroll={vi.fn()} />)
    expect(screen.getByRole('link', { name: /assistir aulas/i })).toHaveAttribute('href', '/demo/courses/c-1')
  })

  it('enrols straight away when the only path needs nothing typed in', async () => {
    const enroll = vi.fn(async () => null)
    const onEnroll = vi.fn()
    render(<CourseCard course={course()} enrolled={false} onEnroll={onEnroll} enroll={enroll} />)

    await userEvent.click(screen.getByRole('button', { name: 'Inscrever' }))

    expect(enroll).toHaveBeenCalledWith('c-1', 'open', undefined)
    expect(onEnroll).toHaveBeenCalledWith('c-1')
  })

  it('asks for a code before enrolling by distribution code', async () => {
    const enroll = vi.fn(async () => null)
    render(
      <CourseCard
        course={course({ accessTypes: ['distribution_code'] })}
        enrolled={false}
        onEnroll={vi.fn()}
        enroll={enroll}
      />,
    )

    await userEvent.click(screen.getByRole('button', { name: 'Inscrever' }))
    expect(enroll).not.toHaveBeenCalled()

    const confirm = screen.getByRole('button', { name: /confirmar inscrição/i })
    expect(confirm).toBeDisabled()

    await userEvent.type(screen.getByLabelText(/código de distribuição/i), 'UAIF-A3K9')
    await userEvent.click(confirm)

    expect(enroll).toHaveBeenCalledWith('c-1', 'distribution_code', 'UAIF-A3K9')
  })

  it('lets the member choose among several access types', async () => {
    const enroll = vi.fn(async () => null)
    render(
      <CourseCard
        course={course({ accessTypes: ['circulation', 'sbt'] })}
        enrolled={false}
        onEnroll={vi.fn()}
        enroll={enroll}
      />,
    )

    await userEvent.click(screen.getByRole('button', { name: 'Inscrever' }))
    await userEvent.click(screen.getByRole('radio', { name: 'Por Token Alma' }))
    await userEvent.click(screen.getByRole('button', { name: /confirmar inscrição/i }))

    expect(enroll).toHaveBeenCalledWith('c-1', 'sbt', undefined)
  })

  it('shows the reason the API refused and stays open', async () => {
    const enroll = vi.fn(async () => 'Circulação insuficiente. Você circulou 10 nos últimos 30 dias e este curso pede 50.')
    const onEnroll = vi.fn()
    render(
      <CourseCard
        course={course({ accessTypes: ['circulation'], minCirculation: 50 })}
        enrolled={false}
        onEnroll={onEnroll}
        enroll={enroll}
      />,
    )

    await userEvent.click(screen.getByRole('button', { name: 'Inscrever' }))
    expect(await screen.findByText(/circulação insuficiente/i)).toBeInTheDocument()
    expect(onEnroll).not.toHaveBeenCalled()
  })

  it('states how far the member is from a circulation threshold', () => {
    render(
      <CourseCard
        course={course({ accessTypes: ['circulation'], minCirculation: 50 })}
        enrolled={false}
        onEnroll={vi.fn()}
        circulationCount={120}
      />,
    )
    expect(screen.getByText(/você já atende/i)).toBeInTheDocument()
  })

  it('states the threshold alone when the member circulation is unknown', () => {
    render(
      <CourseCard
        course={course({ accessTypes: ['circulation'], minCirculation: 50 })}
        enrolled={false}
        onEnroll={vi.fn()}
      />,
    )
    expect(screen.getByText(/circulação mínima de 50/i)).toBeInTheDocument()
  })

  it('keeps the demo behaviour when no enrol handler is given', async () => {
    const onEnroll = vi.fn()
    render(<CourseCard course={course()} enrolled={false} onEnroll={onEnroll} />)
    await userEvent.click(screen.getByRole('button', { name: 'Inscrever' }))
    expect(onEnroll).toHaveBeenCalledWith('c-1')
  })
})

describe('CourseCard, access type 4 (RN-08)', () => {
  const advanced = (overrides: Partial<Course> = {}) =>
    course({
      accessTypes: ['sbt'],
      prerequisiteCourseId: 'c-9',
      prerequisiteTitle: 'Memória Oral',
      ...overrides,
    })

  it('names the Token Alma the course asks for', () => {
    render(<CourseCard course={advanced()} enrolled={false} onEnroll={vi.fn()} />)
    expect(screen.getByText(/pede o token alma de "memória oral"/i)).toBeInTheDocument()
  })

  it('says the member already has it', () => {
    render(
      <CourseCard course={advanced()} enrolled={false} onEnroll={vi.fn()} heldCourseIds={['c-9']} />,
    )
    expect(screen.getByText(/você tem o token alma de "memória oral"/i)).toBeInTheDocument()
  })

  it('says the member is still missing it', () => {
    render(
      <CourseCard course={advanced()} enrolled={false} onEnroll={vi.fn()} heldCourseIds={['c-1']} />,
    )
    expect(screen.getByText(/falta o token alma de "memória oral"/i)).toBeInTheDocument()
  })

  it('says nothing about a prerequisite when the course has none', () => {
    render(<CourseCard course={course()} enrolled={false} onEnroll={vi.fn()} heldCourseIds={[]} />)
    expect(screen.queryByText(/token alma de/i)).not.toBeInTheDocument()
  })
})

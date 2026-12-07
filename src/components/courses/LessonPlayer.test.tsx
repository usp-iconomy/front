import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { LessonPlayer } from './LessonPlayer'

const lessons = [
  { id: 'a', title: 'Introdução', youtubeId: 'ZlAL9kXtcmk' },
  { id: 'b', title: 'Funcionamento', youtubeId: 'Ssqqfw7KvLg' },
]

describe('LessonPlayer', () => {
  it('starts on the first lesson', () => {
    render(<LessonPlayer lessons={lessons} />)
    expect(screen.getByTitle('Introdução')).toHaveAttribute(
      'src',
      'https://www.youtube-nocookie.com/embed/ZlAL9kXtcmk?rel=0',
    )
    expect(screen.getByRole('button', { name: /Introdução/ })).toHaveAttribute('aria-current', 'true')
  })

  it('switches the video when another lesson is picked', async () => {
    render(<LessonPlayer lessons={lessons} />)
    await userEvent.click(screen.getByRole('button', { name: /Funcionamento/ }))
    expect(screen.getByTitle('Funcionamento')).toHaveAttribute(
      'src',
      'https://www.youtube-nocookie.com/embed/Ssqqfw7KvLg?rel=0',
    )
    expect(screen.getByRole('button', { name: /Introdução/ })).not.toHaveAttribute('aria-current')
  })

  it('renders nothing without lessons', () => {
    const { container } = render(<LessonPlayer lessons={[]} />)
    expect(container).toBeEmptyDOMElement()
  })
})

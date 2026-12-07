'use client'

import { useState } from 'react'
import type { Lesson } from '@/types/domain'
import styles from './LessonPlayer.module.css'

export type LessonPlayerProps = {
  lessons: readonly Lesson[]
}

export function LessonPlayer({ lessons }: LessonPlayerProps) {
  const [index, setIndex] = useState(0)
  const current = lessons[index]
  if (!current) return null

  return (
    <div className={styles.layout}>
      <div className={styles.stage}>
        {/* The referrer policy is required: YouTube rejects embeds that send no referrer. */}
        <iframe
          key={current.id}
          className={styles.frame}
          src={`https://www.youtube-nocookie.com/embed/${current.youtubeId}?rel=0`}
          title={current.title}
          allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
        <h2 className={styles.now}>{current.title}</h2>
      </div>

      <nav aria-label="Aulas do curso">
        <ol className={styles.list}>
          {lessons.map((lesson, position) => (
            <li key={lesson.id}>
              <button
                type="button"
                className={styles.item}
                aria-current={position === index ? 'true' : undefined}
                onClick={() => setIndex(position)}
              >
                <span className={styles.number}>{position + 1}</span>
                <span>{lesson.title}</span>
              </button>
            </li>
          ))}
        </ol>
      </nav>
    </div>
  )
}

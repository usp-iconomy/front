'use client'

import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Button, Icon, Input, Textarea } from '@/design-system'
import styles from './SendCirculationForm.module.css'

/** RN-02 — a transfer without a message of at least 10 characters is not processed. */
const MIN_MESSAGE_LENGTH = 10

/** The worker drains the outbox every ~20s and the indexer polls every 15s, so
 *  a confirmation typically lands within a minute. */
const POLL_INTERVAL_MS = 4000
const POLL_TIMEOUT_MS = 180_000

type Feedback = { tone: 'ok' | 'error'; text: string } | null

type IntentPhase = 'pending' | 'submitted' | 'confirmed' | 'failed' | 'stuck'

/**
 * Answers with a result instead of throwing: an error thrown in a server
 * action reaches the browser as a redacted digest, so `code` and `detail`
 * are gone by the time a client component could read them. The server
 * translates; this component only renders.
 */
export type SendCirculationAction = (payload: {
  toMemberEmail: string
  amount: number
  message: string
  courseId?: string
}) => Promise<{ ok: true; data: { intentId: string } } | { ok: false; error: string }>

export type IntentStatusAction = (intentId: string) => Promise<{
  status: IntentPhase
  failureReason: string | null
}>

/** What the member reads while the transfer makes its way on-chain. */
const PHASE_TEXT: Record<IntentPhase, string> = {
  pending: 'Na fila para entrar na rede…',
  submitted: 'Enviado para a rede, aguardando confirmação…',
  confirmed: 'Confirmado! Já aparece no feed.',
  failed: 'Não foi possível concluir o envio.',
  stuck: 'Ainda não conseguimos confirmar este envio. Fale com a equipe antes de tentar novamente.',
}

export function SendCirculationForm({
  send,
  checkStatus,
  courseId,
}: {
  send?: SendCirculationAction
  checkStatus?: IntentStatusAction
  /** Set when the form is opened inside a course, so the feed can name it. */
  courseId?: string
}) {
  const recipientId = useId()
  const amountId = useId()
  const messageId = useId()

  const [recipient, setRecipient] = useState('')
  const [amount, setAmount] = useState('')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState<Feedback>(null)
  const [phase, setPhase] = useState<IntentPhase | null>(null)
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // Stop polling if the member navigates away mid-transfer.
  useEffect(() => {
    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current)
    }
  }, [])

  const messageIsValid = message.trim().length >= MIN_MESSAGE_LENGTH
  const canSubmit = !submitting && recipient.trim() !== '' && Number(amount) > 0 && messageIsValid

  function followIntent(intentId: string) {
    if (!checkStatus) return
    // The deadline is read on the first tick: reading the clock here would be
    // an impure call in the component body.
    let deadline: number | undefined
    pollingRef.current = setInterval(async () => {
      deadline ??= Date.now() + POLL_TIMEOUT_MS
      if (Date.now() > deadline) {
        stopPolling()
        setFeedback({
          tone: 'ok',
          text: 'O envio segue em processamento. Confira o feed em alguns minutos.',
        })
        return
      }
      try {
        const status = await checkStatus(intentId)
        setPhase(status.status)
        if (status.status === 'confirmed') {
          stopPolling()
        } else if (status.status === 'failed') {
          stopPolling()
          setFeedback({
            tone: 'error',
            text: status.failureReason
              ? `Não foi possível concluir: ${status.failureReason}`
              : PHASE_TEXT.failed,
          })
        } else if (status.status === 'stuck') {
          stopPolling()
          setFeedback({ tone: 'error', text: PHASE_TEXT.stuck })
        }
      } catch {
        // A failed poll is not a failed transfer — keep waiting.
      }
    }, POLL_INTERVAL_MS)
  }

  function stopPolling() {
    if (pollingRef.current) {
      clearInterval(pollingRef.current)
      pollingRef.current = null
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canSubmit) return

    setSubmitting(true)
    setFeedback(null)
    setPhase(null)
    try {
      const target = recipient.trim()
      const result = send
        ? await send({
            toMemberEmail: target,
            amount: Number(amount),
            message: message.trim(),
            ...(courseId ? { courseId } : {}),
          })
        : null
      if (result && !result.ok) {
        setFeedback({ tone: 'error', text: result.error })
        return
      }
      setFeedback({ tone: 'ok', text: `Reconhecimento registrado para ${target}.` })
      setPhase('pending')
      setRecipient('')
      setAmount('')
      setMessage('')
      if (result) followIntent(result.data.intentId)
    } catch {
      // The action translates refusals; reaching here means the call itself
      // never completed.
      setFeedback({
        tone: 'error',
        text: 'Não deu para enviar agora. Tente novamente em instantes.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <h3 className={styles.title}>Enviar circulação</h3>
      <p className={styles.hint}>Reconheça uma contribuição. A mensagem faz parte da transação.</p>

      <div className={styles.row}>
        <div className={styles.recipient}>
          <label className={styles.label} htmlFor={recipientId}>
            Email de quem recebe
          </label>
          <Input
            id={recipientId}
            type="email"
            placeholder="nome@dominio.org"
            value={recipient}
            onChange={(event) => setRecipient(event.target.value)}
            required
          />
        </div>
        <div className={styles.amount}>
          <label className={styles.label} htmlFor={amountId}>
            Quantidade
          </label>
          <Input
            id={amountId}
            type="number"
            min={1}
            inputMode="numeric"
            placeholder="0"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            required
          />
        </div>
      </div>

      <label className={styles.label} htmlFor={messageId}>
        Mensagem de reconhecimento
      </label>
      <Textarea
        id={messageId}
        placeholder="O que essa pessoa fez que merece reconhecimento?"
        value={message}
        onChange={(event) => setMessage(event.target.value)}
        aria-describedby={`${messageId}-counter`}
        required
      />
      <small
        id={`${messageId}-counter`}
        className={`${styles.counter} ${message.length > 0 && !messageIsValid ? styles.invalid : ''}`.trim()}
      >
        Mínimo de {MIN_MESSAGE_LENGTH} caracteres ({message.trim().length} escritos)
      </small>

      <div className={styles.actions}>
        <Button type="submit" disabled={!canSubmit}>
          <Icon name="arrowRight" size={15} />
          {submitting ? 'Enviando…' : 'Circular agora'}
        </Button>
      </div>

      <p className={styles.feedback} role="status">
        {feedback?.text}
        {phase !== null && feedback?.tone !== 'error' ? ` ${PHASE_TEXT[phase]}` : null}
      </p>
    </form>
  )
}

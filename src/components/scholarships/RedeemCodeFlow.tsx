'use client'

import { useId, useState, type FormEvent } from 'react'
import { Button, CodeInput, FlowStep } from '@/design-system'
import { CODE_LENGTH } from '@/lib/distribution-codes'
import styles from './RedeemCodeFlow.module.css'

const TOKENS_PER_REDEMPTION = 200
/** Real codes read `UAIF-A3K9-XWPQ`: dashes included. */
const REAL_CODE_MAX_LENGTH = 14

type Result = { kind: 'success' | 'error'; message: string }

/** Structural so this client component stays independent of the server-action module. */
export type RedeemAction = (
  code: string,
) => Promise<
  | { ok: true; data: { tokens: number; courseTitle: string | null; enrolled: boolean } }
  | { ok: false; error: string }
>

export type RedeemCodeFlowProps = {
  /** Omitted in the demo, where redeeming only simulates the credit. */
  redeem?: RedeemAction
}

export function RedeemCodeFlow({ redeem }: RedeemCodeFlowProps) {
  const codeId = useId()
  const [code, setCode] = useState('')
  const [result, setResult] = useState<Result | null>(null)
  const [sending, setSending] = useState(false)

  const redeemed = result?.kind === 'success'

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (redeem) {
      if (code.length === 0) {
        setResult({ kind: 'error', message: 'Digite o código que você recebeu.' })
        return
      }
      setSending(true)
      const outcome = await redeem(code)
      setSending(false)
      if (!outcome.ok) {
        setResult({ kind: 'error', message: outcome.error })
        return
      }
      const { tokens, courseTitle, enrolled } = outcome.data
      const course = enrolled && courseTitle ? ` Você também foi matriculada em ${courseTitle}.` : ''
      setResult({
        kind: 'success',
        message: `Código aceito. ${tokens} UAIFAI a caminho da sua carteira, o que leva alguns instantes.${course}`,
      })
      setCode('')
      return
    }

    if (code.length !== CODE_LENGTH) {
      setResult({ kind: 'error', message: `Código inválido. São ${CODE_LENGTH} caracteres.` })
      return
    }

    setResult({
      kind: 'success',
      message: `Código validado. ${TOKENS_PER_REDEMPTION} UAIFAI creditados na sua carteira.`,
    })
    setCode('')
  }

  return (
    <div>
      <FlowStep
        step={1}
        title="Você recebeu um código?"
        description="Cole o código fornecido pela sua comunidade, por um parceiro local ou pela administração da USP."
        status={redeemed ? 'done' : 'current'}
      >
        <form onSubmit={handleSubmit}>
          <label htmlFor={codeId} className="sr-only">
            Código de distribuição
          </label>
          <div className={styles.row}>
            <CodeInput
              id={codeId}
              className={styles.input}
              placeholder={redeem ? 'EX: UAIF-A3K9-XWPQ' : 'EX: ABC12345'}
              maxLength={redeem ? REAL_CODE_MAX_LENGTH : CODE_LENGTH}
              value={code}
              autoComplete="off"
              aria-describedby={`${codeId}-feedback`}
              onChange={(event) =>
                setCode(event.target.value.toUpperCase().replace(redeem ? /[^A-Z0-9-]/g : /[^A-Z0-9]/g, ''))
              }
            />
            <Button type="submit" disabled={sending}>
              {sending ? 'Validando...' : 'Validar'}
            </Button>
          </div>
        </form>
        <p
          id={`${codeId}-feedback`}
          role="status"
          className={`${styles.feedback} ${result ? styles[result.kind] : ''}`.trim()}
        >
          {result?.message}
        </p>
      </FlowStep>

      <FlowStep
        step={2}
        title="Código verificado"
        description="A validade, o número de resgates restantes e o curso vinculado são conferidos no Peace Coin Explorer."
        status={redeemed ? 'done' : 'pending'}
      />

      <FlowStep
        step={3}
        title="Tokens e acesso liberados"
        description={
          redeem
            ? 'Você recebe os UAIFAI do código na carteira e, se ele vale um curso, a matrícula é confirmada.'
            : `Você recebe ${TOKENS_PER_REDEMPTION} UAIFAI na carteira e a matrícula no curso vinculado é confirmada.`
        }
        status={redeemed ? 'done' : 'pending'}
      />
    </div>
  )
}

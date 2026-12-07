import { beforeEach, describe, expect, it, vi } from 'vitest'
import { revalidatePath } from 'next/cache'
import { ApiError } from './client'
import { changeUserRoleAction, createDistributionCodeAction, redeemCodeAction } from './actions'
import { changeUserRole, createDistributionCode, redeemDistributionCode } from './source'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('next/navigation', () => ({ redirect: vi.fn() }))
vi.mock('./source', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./source')>()),
  changeUserRole: vi.fn(),
  createDistributionCode: vi.fn(),
  redeemDistributionCode: vi.fn(),
}))

function refusal(code: string, detail: string, status = 422) {
  return new ApiError({ status, code, title: 'Refused', detail })
}

const newCode = {
  name: 'Turma piloto',
  tokensPerRedemption: 200,
  maxRedemptions: 5,
  validFrom: '2026-12-01T03:00:00.000Z',
  validUntil: '2026-12-31T02:59:59.999Z',
}

beforeEach(() => vi.clearAllMocks())

describe('redeemCodeAction', () => {
  it('returns the result and refreshes the catalogue, since the enrolment is immediate', async () => {
    const data = { tokens: 200, courseId: 'c-1', courseTitle: 'Curso', enrolled: true, intentId: 'i-1' }
    vi.mocked(redeemDistributionCode).mockResolvedValue(data)

    expect(await redeemCodeAction('UAIF-AAAA-BBBB')).toEqual({ ok: true, data })
    expect(redeemDistributionCode).toHaveBeenCalledWith('UAIF-AAAA-BBBB')
    expect(revalidatePath).toHaveBeenCalledWith('/courses')
  })

  it.each([
    ['Invalid distribution code.', 'Código inválido. Confira e tente de novo.'],
    ['This code is not active yet. Try again in a few minutes.', 'Este código ainda não está ativo. Tente de novo em alguns minutos.'],
    ['This code has expired.', 'Este código expirou.'],
    ['This code is not valid yet.', 'Este código ainda não começou a valer.'],
    ['This code has reached its redemption limit.', 'Este código atingiu o limite de resgates.'],
    ['You have already redeemed this code.', 'Você já resgatou este código.'],
  ])('says "%s" in Portuguese', async (detail, message) => {
    vi.mocked(redeemDistributionCode).mockRejectedValue(refusal('validation_error', detail))

    expect(await redeemCodeAction('UAIF-AAAA-BBBB')).toEqual({ ok: false, error: message })
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it('does not leak an unexpected failure', async () => {
    vi.mocked(redeemDistributionCode).mockRejectedValue(new Error('boom'))

    expect(await redeemCodeAction('UAIF-AAAA-BBBB')).toEqual({
      ok: false,
      error: 'Não deu para concluir agora. Tente novamente em instantes.',
    })
  })
})

describe('createDistributionCodeAction', () => {
  it('returns the created code and refreshes the list', async () => {
    const created = { ...newCode, code: 'UAIF-AAAA-BBBB', redemptionsUsed: 0, confirmed: false }
    vi.mocked(createDistributionCode).mockResolvedValue(created)

    expect(await createDistributionCodeAction(newCode)).toEqual({ ok: true, data: created })
    expect(revalidatePath).toHaveBeenCalledWith('/admin/distribution-codes')
  })

  it.each([
    ['The end date has already passed.', 'A data de fim já passou. Escolha uma data a partir de hoje.'],
    ['The linked course is not published.', 'O curso vinculado precisa estar publicado.'],
    [
      'The linked course does not accept scholarship codes.',
      'Esse curso não aceita códigos de bolsa. Ligue o acesso por código no curso.',
    ],
  ])('says "%s" in Portuguese', async (detail, message) => {
    vi.mocked(createDistributionCode).mockRejectedValue(refusal('validation_error', detail))

    expect(await createDistributionCodeAction(newCode)).toEqual({ ok: false, error: message })
  })

  it('tells a non-administrator why', async () => {
    vi.mocked(createDistributionCode).mockRejectedValue(refusal('forbidden', 'Only administrators can use this.', 403))

    expect(await createDistributionCodeAction(newCode)).toEqual({
      ok: false,
      error: 'Apenas a administração pode criar códigos.',
    })
  })
})

describe('changeUserRoleAction', () => {
  it('answers null and refreshes the users list', async () => {
    vi.mocked(changeUserRole).mockResolvedValue({ id: 'u-1', role: 'teacher' })

    expect(await changeUserRoleAction('u-1', 'teacher')).toBeNull()
    expect(changeUserRole).toHaveBeenCalledWith('u-1', 'teacher')
    expect(revalidatePath).toHaveBeenCalledWith('/admin/users')
  })

  it.each([
    ['role_unchanged', 409, 'Essa pessoa já tem esse papel.'],
    ['self_role_change', 403, 'Você não pode mudar o próprio papel. Peça para outra pessoa da administração.'],
    ['not_found', 404, 'Pessoa não encontrada.'],
    ['forbidden', 403, 'Apenas a administração pode mudar papéis.'],
  ])('maps the %s refusal', async (code, status, message) => {
    vi.mocked(changeUserRole).mockRejectedValue(refusal(code, 'Refused.', status))

    expect(await changeUserRoleAction('u-1', 'teacher')).toBe(message)
    expect(revalidatePath).not.toHaveBeenCalled()
  })
})

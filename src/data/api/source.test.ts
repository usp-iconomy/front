import { describe, expect, it, vi } from 'vitest'
import type { DataSource } from '../contracts'
import { ApiError, type createApiClient } from './client'
import type { ApiCurrentUser, ApiUser } from './me'
import {
  changeUserRole,
  chooseRole,
  createApiSource,
  createDistributionCode,
  enrollInCourse,
  getIntentStatus,
  getMemberStatus,
  listMyCourses,
  redeemDistributionCode,
  replaceLessons,
  reviewCourse,
  sendCirculation,
} from './source'

type Method = Exclude<keyof DataSource, 'mode'>

// A Record keyed by the type makes a new DataSource method a compile error here.
type ServedMethods =
  | 'getMember'
  | 'getAdmin'
  | 'getWallet'
  | 'listCirculation'
  | 'listTransactions'
  | 'listCourses'
  | 'listCourseSubmissions'
  | 'listSoulTokens'
  | 'getCommunityAnalysis'
  | 'listManagedUsers'
  | 'listDistributionCodes'
const unservedMethods: Record<Exclude<Method, ServedMethods>, true> = {
  getImpact: true,
  listDonations: true,
  getTokenRates: true,
  listCommunities: true,
}

const apiUser: ApiUser = {
  id: 'u-1',
  email: 'ana@usp.br',
  name: 'Ana Souza',
  role: 'student',
  isInstitutional: true,
  createdAt: '2026-01-01T00:00:00Z',
}

function setup(payload: Partial<ApiCurrentUser> = {}, token: string | null = 'tok') {
  const request = vi.fn(async (path: string) =>
    path === '/auth/me'
      ? ({ user: apiUser, onboardingRequired: false, emailVerified: true, ...payload } satisfies ApiCurrentUser)
      : apiUser,
  )
  const deps = {
    getAccessToken: async () => token,
    client: { request } as unknown as ReturnType<typeof createApiClient>,
  }
  return { request, deps }
}

describe('createApiSource', () => {
  it('is the real source', () => {
    expect(createApiSource(setup().deps).mode).toBe('real')
  })

  it('maps the signed-in user to a member without createdAt', async () => {
    const { deps, request } = setup()
    const result = await createApiSource(deps).getMember()
    expect(result).toEqual({
      status: 'ok',
      data: { id: 'u-1', name: 'Ana Souza', email: 'ana@usp.br', role: 'student', isInstitutional: true },
    })
    expect(request).toHaveBeenCalledWith('/auth/me', { accessToken: 'tok' })
  })

  it('throws a 401 ApiError without an access token, never unavailable', async () => {
    const { deps, request } = setup({}, null)
    const error = await createApiSource(deps)
      .getMember()
      .catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 401, code: 'unauthorized' })
    expect(request).not.toHaveBeenCalled()
  })

  it('answers the administrator for role admin, scoped to USP', async () => {
    const { deps } = setup({ user: { ...apiUser, role: 'admin' } })
    expect(await createApiSource(deps).getAdmin()).toEqual({
      status: 'ok',
      data: { id: 'u-1', name: 'Ana Souza', email: 'ana@usp.br', scope: { kind: 'usp' } },
    })
  })

  it.each(['student', 'teacher', 'donor', null] as const)('answers ok(null) for admin when role is %s', async (role) => {
    const { deps } = setup({ user: { ...apiUser, role } })
    expect(await createApiSource(deps).getAdmin()).toEqual({ status: 'ok', data: null })
  })

  it('maps /wallet/me to a WalletSummary', async () => {
    const walletPayload = {
      tokenBalance: 1_000_000,
      circulationCount: 0,
      soulTokenCount: 0,
      reputationStars: 5 as const,
      reputationLabel: 'Semeadora',
    }
    const request = vi.fn(async (path: string) =>
      path === '/wallet/me' ? walletPayload : ({ user: apiUser, onboardingRequired: false, emailVerified: true } satisfies ApiCurrentUser),
    )
    const deps = {
      getAccessToken: async () => 'tok',
      client: { request } as unknown as ReturnType<typeof createApiClient>,
    }
    expect(await createApiSource(deps).getWallet()).toEqual({ status: 'ok', data: walletPayload })
    expect(request).toHaveBeenCalledWith('/wallet/me', { accessToken: 'tok' })
  })

  it('throws a 401 ApiError from getWallet without an access token', async () => {
    const { deps, request } = setup({}, null)
    const error = await createApiSource(deps)
      .getWallet()
      .catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 401, code: 'unauthorized' })
    expect(request).not.toHaveBeenCalled()
  })

  it.each(Object.keys(unservedMethods) as (keyof typeof unservedMethods)[])(
    '%s is unavailable and never calls the API',
    async (method) => {
      const { deps, request } = setup()
      expect(await createApiSource(deps)[method]()).toEqual({ status: 'unavailable' })
      expect(request).not.toHaveBeenCalled()
    },
  )
})

describe('getMemberStatus', () => {
  it.each([true, false])('returns onboardingRequired=%s from the payload', async (onboardingRequired) => {
    const { deps } = setup({ onboardingRequired })
    const status = await getMemberStatus(deps)
    expect(status.onboardingRequired).toBe(onboardingRequired)
    expect(status.member).toEqual({
      id: 'u-1',
      name: 'Ana Souza',
      email: 'ana@usp.br',
      role: 'student',
      isInstitutional: true,
    })
  })
})

describe('chooseRole', () => {
  it('posts the role and maps the returned user', async () => {
    const { deps, request } = setup()
    request.mockResolvedValueOnce({ ...apiUser, role: 'teacher' })
    const member = await chooseRole('teacher', deps)
    expect(request).toHaveBeenCalledWith('/auth/me/role', {
      method: 'POST',
      body: { role: 'teacher' },
      accessToken: 'tok',
    })
    expect(member).toEqual({
      id: 'u-1',
      name: 'Ana Souza',
      email: 'ana@usp.br',
      role: 'teacher',
      isInstitutional: true,
    })
  })

  it('throws a 401 ApiError without an access token', async () => {
    const { deps, request } = setup({}, null)
    await expect(chooseRole('donor', deps)).rejects.toMatchObject({ status: 401, code: 'unauthorized' })
    expect(request).not.toHaveBeenCalled()
  })
})

describe('getIntentStatus', () => {
  it('fetches the intent and passes the token', async () => {
    const payload = {
      intentId: 'i-1',
      status: 'submitted' as const,
      txHash: '0xabc',
      failureReason: null,
    }
    const request = vi.fn(async () => payload)
    const deps = {
      getAccessToken: async () => 'tok',
      client: { request } as unknown as ReturnType<typeof createApiClient>,
    }
    expect(await getIntentStatus('i-1', deps)).toEqual(payload)
    expect(request).toHaveBeenCalledWith('/circulation/intents/i-1', { accessToken: 'tok' })
  })

  it('throws a 401 ApiError without an access token', async () => {
    const request = vi.fn()
    const deps = {
      getAccessToken: async () => null,
      client: { request } as unknown as ReturnType<typeof createApiClient>,
    }
    await expect(getIntentStatus('i-1', deps)).rejects.toMatchObject({ status: 401 })
    expect(request).not.toHaveBeenCalled()
  })
})

// ── Fase C: courses, submissions and achievements ──────────────────────────

const apiCourse = {
  id: 'c-1',
  title: 'Economia Simbólica 101',
  instructor: 'Profa. Maria Gomes',
  description: 'Introdução à economia simbólica.',
  accessTypes: ['open', 'circulation'] as const,
  participants: 23,
  workloadHours: 40,
  issuesSbt: true,
  inPerson: false,
  minCirculation: 50,
  prerequisiteCourseId: null,
  prerequisiteTitle: null,
}

function withPayload(payload: unknown, token: string | null = 'tok') {
  const request = vi.fn(async () => payload)
  return {
    request,
    deps: {
      getAccessToken: async () => token,
      client: { request } as unknown as ReturnType<typeof createApiClient>,
    },
  }
}

describe('listCourses', () => {
  it('maps the catalogue and keeps minCirculation', async () => {
    const { deps, request } = withPayload({ courses: [apiCourse], enrolledCourseIds: ['c-9'] })
    const result = await createApiSource(deps).listCourses()
    expect(result).toEqual({
      status: 'ok',
      data: {
        // Absence of the prerequisite fields is asserted on its own further down.
        courses: [
          {
            ...apiCourse,
            accessTypes: ['open', 'circulation'],
            prerequisiteCourseId: undefined,
            prerequisiteTitle: undefined,
          },
        ],
        enrolledCourseIds: ['c-9'],
      },
    })
    expect(request).toHaveBeenCalledWith('/courses', { accessToken: 'tok' })
  })

  it('passes lessons through and omits them when the API sends none', async () => {
    const lessons = [{ id: 'l-1', title: 'Introdução', youtubeId: 'ZlAL9kXtcmk' }]
    const { deps } = withPayload({
      courses: [
        { ...apiCourse, id: 'with', lessons },
        { ...apiCourse, id: 'empty', lessons: [] },
        { ...apiCourse, id: 'null', lessons: null },
      ],
      enrolledCourseIds: [],
    })
    const result = await createApiSource(deps).listCourses()
    const courses = result.status === 'ok' ? result.data.courses : []
    expect(courses[0]?.lessons).toEqual(lessons)
    expect(courses[1]).not.toHaveProperty('lessons')
    expect(courses[2]).not.toHaveProperty('lessons')
  })

  it('drops minCirculation when the API sends null', async () => {
    const { deps } = withPayload({
      courses: [{ ...apiCourse, minCirculation: null }],
      enrolledCourseIds: [],
    })
    const result = await createApiSource(deps).listCourses()
    const course = result.status === 'ok' ? result.data.courses[0] : null
    expect(course).not.toHaveProperty('minCirculation')
  })
})

describe('listCourseSubmissions', () => {
  it('maps a submission with its review history', async () => {
    const { deps, request } = withPayload([
      {
        id: 's-1',
        course: apiCourse,
        submittedBy: 'Profa. Maria Gomes',
        status: 'changes_requested',
        history: [
          { status: 'pending_review', at: '2026-09-01T10:00:00Z', actorName: 'Profa. Maria Gomes', note: null },
          { status: 'changes_requested', at: '2026-09-02T10:00:00Z', actorName: 'Helena Prado', note: 'Detalhe o módulo 3.' },
        ],
      },
    ])
    const result = await createApiSource(deps).listCourseSubmissions()
    expect(result.status).toBe('ok')
    const submission = result.status === 'ok' ? result.data[0] : null
    expect(submission?.id).toBe('s-1')
    // A null note is dropped, so the optional field stays absent.
    expect(submission?.history[0]).not.toHaveProperty('note')
    expect(submission?.history[1]?.note).toBe('Detalhe o módulo 3.')
    expect(request).toHaveBeenCalledWith('/courses/submissions', { accessToken: 'tok' })
  })
})

describe('listSoulTokens', () => {
  it('maps achievements and states they are not transferable', async () => {
    const { deps, request } = withPayload([
      { id: 't-1', sbtId: 7, courseId: 'c-1', courseTitle: 'Memória Oral', hasGps: true, issuedAt: '2026-09-15T10:00:00Z' },
    ])
    const result = await createApiSource(deps).listSoulTokens()
    expect(result).toEqual({
      status: 'ok',
      data: [
        {
          id: 't-1',
          courseId: 'c-1',
          courseTitle: 'Memória Oral',
          issuedAt: '2026-09-15T10:00:00Z',
          transferable: false,
        },
      ],
    })
    expect(request).toHaveBeenCalledWith('/achievements', { accessToken: 'tok' })
  })

  it('names an achievement whose course is not in the catalogue', async () => {
    const { deps } = withPayload([
      { id: 't-2', sbtId: 8, courseId: 'c-x', courseTitle: null, hasGps: false, issuedAt: '2026-09-15T10:00:00Z' },
    ])
    const result = await createApiSource(deps).listSoulTokens()
    const token = result.status === 'ok' ? result.data[0] : null
    expect(token?.courseTitle).toBe('Atividade registrada')
  })
})

describe('enrollInCourse', () => {
  it('posts the access type and the distribution code', async () => {
    const { deps, request } = withPayload({ status: 'enrolled', accessType: 'distribution_code', intentId: 'i-5' })
    const result = await enrollInCourse('c-1', { accessType: 'distribution_code', distributionCode: 'UAIF-A3K9' }, deps)
    expect(result.intentId).toBe('i-5')
    expect(request).toHaveBeenCalledWith('/courses/c-1/enroll', {
      method: 'POST',
      accessToken: 'tok',
      body: { accessType: 'distribution_code', distributionCode: 'UAIF-A3K9' },
    })
  })

  it('omits the code for the other access types', async () => {
    const { deps, request } = withPayload({ status: 'enrolled', accessType: 'open', intentId: null })
    await enrollInCourse('c-1', { accessType: 'open' }, deps)
    expect(request).toHaveBeenCalledWith('/courses/c-1/enroll', {
      method: 'POST',
      accessToken: 'tok',
      body: { accessType: 'open' },
    })
  })
})

describe('reviewCourse', () => {
  it('sends a note only when the decision carries one', async () => {
    const submission = { id: 's-1', course: apiCourse, submittedBy: 'M', status: 'published', history: [] }
    const { deps, request } = withPayload(submission)
    await reviewCourse('c-1', { kind: 'approve' }, deps)
    expect(request).toHaveBeenCalledWith('/courses/c-1/review', {
      method: 'POST',
      accessToken: 'tok',
      body: { kind: 'approve' },
    })

    const rejected = withPayload(submission)
    await reviewCourse('c-1', { kind: 'reject', note: 'Fora de escopo.' }, rejected.deps)
    expect(rejected.request).toHaveBeenCalledWith('/courses/c-1/review', {
      method: 'POST',
      accessToken: 'tok',
      body: { kind: 'reject', note: 'Fora de escopo.' },
    })
  })
})

describe('sendCirculation', () => {
  it('passes courseId through so the feed can name the course', async () => {
    const request = vi.fn(async (path: string) =>
      path.startsWith('/members/by-email') ? { id: 'u-2', name: 'Bia' } : { intentId: 'i-1', status: 'pending' },
    )
    const deps = {
      getAccessToken: async () => 'tok',
      client: { request } as unknown as ReturnType<typeof createApiClient>,
    }
    await sendCirculation(
      { toMemberEmail: 'bia@usp.br', amount: 10, message: 'Obrigada pela facilitação!', courseId: 'c-1' },
      deps,
    )
    expect(request).toHaveBeenLastCalledWith('/circulation/send', {
      method: 'POST',
      accessToken: 'tok',
      body: { toMemberId: 'u-2', amount: 10, message: 'Obrigada pela facilitação!', courseId: 'c-1' },
    })
  })
})

describe('listMyCourses', () => {
  it('maps the author view, drafts included', async () => {
    const { deps, request } = withPayload([
      { course: apiCourse, status: 'draft', lastNote: null },
      { course: apiCourse, status: 'changes_requested', lastNote: 'Detalhe o módulo 3.' },
    ])
    const rows = await listMyCourses(deps)
    expect(rows[0]?.status).toBe('draft')
    expect(rows[0]).not.toHaveProperty('lastNote')
    expect(rows[1]?.lastNote).toBe('Detalhe o módulo 3.')
    expect(request).toHaveBeenCalledWith('/courses/mine', { accessToken: 'tok' })
  })
})

describe('course prerequisites on the wire', () => {
  it('maps the prerequisite a Tipo 4 course names', async () => {
    const { deps } = withPayload({
      courses: [
        {
          ...apiCourse,
          accessTypes: ['sbt'],
          prerequisiteCourseId: 'c-9',
          prerequisiteTitle: 'Memória Oral',
        },
      ],
      enrolledCourseIds: [],
    })
    const result = await createApiSource(deps).listCourses()
    const course = result.status === 'ok' ? result.data.courses[0] : null
    expect(course?.prerequisiteCourseId).toBe('c-9')
    expect(course?.prerequisiteTitle).toBe('Memória Oral')
  })

  it('leaves both out for a course with no prerequisite', async () => {
    const { deps } = withPayload({ courses: [apiCourse], enrolledCourseIds: [] })
    const result = await createApiSource(deps).listCourses()
    const course = result.status === 'ok' ? result.data.courses[0] : null
    expect(course).not.toHaveProperty('prerequisiteCourseId')
    expect(course).not.toHaveProperty('prerequisiteTitle')
  })
})

describe('admin reads', () => {
  function sourceWith(payload: unknown) {
    const request = vi.fn(async (path: string) =>
      path === '/auth/me'
        ? ({ user: apiUser, onboardingRequired: false, emailVerified: true } satisfies ApiCurrentUser)
        : payload,
    )
    const deps = {
      getAccessToken: async () => 'tok',
      client: { request } as unknown as ReturnType<typeof createApiClient>,
    }
    return { request, source: createApiSource(deps) }
  }

  it('serves the community analysis as the API sends it', async () => {
    const analysis = {
      periodStart: '2026-11-07T00:00:00Z',
      periodEnd: '2026-12-07T00:00:00Z',
      tokensCirculated: 50,
      totalSupply: 230,
      sentimentCounts: { positive: 1, neutral: 0, negative: 1 },
      members: [{ memberId: 'm-1', name: 'Ana', balance: 200, sent: 50 }],
      courses: [{ courseId: 'c-1', title: 'Curso', tokensCirculated: 40 }],
    }
    const { request, source } = sourceWith(analysis)

    expect(await source.getCommunityAnalysis()).toEqual({ status: 'ok', data: analysis })
    expect(request).toHaveBeenCalledWith('/admin/community', { accessToken: 'tok' })
  })

  it('serves the managed users', async () => {
    const users = [
      { id: 'u-1', name: 'Ana', email: 'ana@usp.br', role: 'student', joinedAt: '2026-01-01T00:00:00Z', tokenBalance: 5, sent30d: 1 },
    ]
    const { request, source } = sourceWith(users)

    expect(await source.listManagedUsers()).toEqual({ status: 'ok', data: users })
    expect(request).toHaveBeenCalledWith('/admin/users', { accessToken: 'tok' })
  })

  it('maps distribution codes, dropping a null course', async () => {
    const base = {
      name: 'Turma',
      tokensPerRedemption: 200,
      maxRedemptions: 5,
      redemptionsUsed: 1,
      validFrom: '2026-12-01T00:00:00Z',
      validUntil: '2026-12-31T00:00:00Z',
    }
    const { request, source } = sourceWith([
      { ...base, code: 'UAIF-AAAA-BBBB', courseId: null, confirmed: false },
      { ...base, code: 'UAIF-CCCC-DDDD', courseId: 'c-1', confirmed: true },
    ])

    const result = await source.listDistributionCodes()

    expect(request).toHaveBeenCalledWith('/admin/distribution-codes', { accessToken: 'tok' })
    expect(result).toEqual({
      status: 'ok',
      data: [
        { ...base, code: 'UAIF-AAAA-BBBB', confirmed: false },
        { ...base, code: 'UAIF-CCCC-DDDD', courseId: 'c-1', confirmed: true },
      ],
    })
    if (result.status === 'ok') expect('courseId' in result.data[0]!).toBe(false)
  })
})

describe('admin reads against an API that predates them', () => {
  function failing(error: ApiError) {
    const request = vi.fn(async (path: string) => {
      if (path === '/auth/me') return { user: apiUser, onboardingRequired: false, emailVerified: true }
      throw error
    })
    return createApiSource({
      getAccessToken: async () => 'tok',
      client: { request } as unknown as ReturnType<typeof createApiClient>,
    })
  }

  const missing = new ApiError({ status: 404, code: 'http_404', title: 'Not Found', detail: '' })
  const denied = new ApiError({ status: 403, code: 'forbidden', title: 'Access denied', detail: 'Only administrators.' })

  it.each(['getCommunityAnalysis', 'listManagedUsers', 'listDistributionCodes'] as const)(
    '%s is unavailable on a 404, so the screen shows "Em construção"',
    async (method) => {
      expect(await failing(missing)[method]()).toEqual({ status: 'unavailable' })
    },
  )

  it.each(['getCommunityAnalysis', 'listManagedUsers', 'listDistributionCodes'] as const)(
    '%s still throws any other refusal',
    async (method) => {
      await expect(failing(denied)[method]()).rejects.toMatchObject({ status: 403 })
    },
  )
})

describe('admin and scholarship mutations', () => {
  function replying(payload: unknown) {
    const request = vi.fn(async () => payload)
    const deps = {
      getAccessToken: async () => 'tok',
      client: { request } as unknown as ReturnType<typeof createApiClient>,
    }
    return { deps, request }
  }

  it('puts the new role for the member', async () => {
    const { deps, request } = replying({ id: 'u-2', role: 'teacher' })

    expect(await changeUserRole('u-2', 'teacher', deps)).toEqual({ id: 'u-2', role: 'teacher' })
    expect(request).toHaveBeenCalledWith('/admin/users/u-2/role', {
      method: 'PUT',
      body: { role: 'teacher' },
      accessToken: 'tok',
    })
  })

  it('posts a new code and maps the answer', async () => {
    const draft = {
      name: 'Turma',
      tokensPerRedemption: 200,
      maxRedemptions: 5,
      validFrom: '2026-12-01T03:00:00.000Z',
      validUntil: '2026-12-31T02:59:59.999Z',
    }
    const { deps, request } = replying({
      ...draft,
      code: 'UAIF-AAAA-BBBB',
      redemptionsUsed: 0,
      courseId: null,
      confirmed: false,
    })

    expect(await createDistributionCode(draft, deps)).toEqual({
      ...draft,
      code: 'UAIF-AAAA-BBBB',
      redemptionsUsed: 0,
      confirmed: false,
    })
    expect(request).toHaveBeenCalledWith('/admin/distribution-codes', {
      method: 'POST',
      body: draft,
      accessToken: 'tok',
    })
  })

  it('posts the code a member redeems', async () => {
    const answer = { tokens: 200, courseId: null, courseTitle: null, enrolled: false, intentId: 'i-1' }
    const { deps, request } = replying(answer)

    expect(await redeemDistributionCode('UAIF-AAAA-BBBB', deps)).toEqual(answer)
    expect(request).toHaveBeenCalledWith('/distribution-codes/redeem', {
      method: 'POST',
      body: { code: 'UAIF-AAAA-BBBB' },
      accessToken: 'tok',
    })
  })

  it.each([
    ['changeUserRole', (deps: ReturnType<typeof setup>['deps']) => changeUserRole('u-2', 'teacher', deps)],
    ['redeemDistributionCode', (deps: ReturnType<typeof setup>['deps']) => redeemDistributionCode('X', deps)],
  ])('%s throws a 401 without an access token', async (_name, call) => {
    const { deps, request } = setup({}, null)
    await expect(call(deps)).rejects.toMatchObject({ status: 401, code: 'unauthorized' })
    expect(request).not.toHaveBeenCalled()
  })
})

describe('replaceLessons', () => {
  it('puts the ordered list and maps the course back', async () => {
    const lessons = [{ id: '1', title: 'Introdução', youtubeId: 'ZlAL9kXtcmk' }]
    const { deps, request } = withPayload({ course: { ...apiCourse, lessons }, status: 'published', lastNote: null })
    const row = await replaceLessons('c-1', [{ id: '1', title: 'Introdução', youtubeUrl: 'ZlAL9kXtcmk' }], deps)

    expect(request).toHaveBeenCalledWith('/courses/c-1/lessons', {
      method: 'PUT',
      accessToken: 'tok',
      body: { lessons: [{ id: '1', title: 'Introdução', youtubeUrl: 'ZlAL9kXtcmk' }] },
    })
    expect(row.status).toBe('published')
    expect(row.course.lessons).toEqual(lessons)
  })
})

import 'server-only'
import { cache } from 'react'
import { ok, unavailable, type DataSource, type Result } from '../contracts'
import type { Member } from '@/types/domain'
import type {
  AccessType,
  AuthoredCourse,
  CirculationEntry,
  CommunityAnalysis,
  Course,
  CourseAuthorStatus,
  CourseReviewEvent,
  CourseReviewStatus,
  CourseSubmission,
  DistributionCode,
  ManagedUser,
  ReviewDecision,
  SoulToken,
  Transaction,
  UserRole,
} from '@/types/domain'
import type { NewCourse } from '@/lib/course-draft'
import type { NewDistributionCode } from '@/lib/distribution-codes'
import type { LessonInput } from '@/lib/lessons'
import { ApiError, createApiClient } from './client'
import type { ApiCurrentUser, ApiUser } from './me'
import { toWalletSummary, type ApiWalletSummary } from './wallet'

type ApiCirculationEntry = {
  id: string
  senderName: string
  recipientName: string
  amount: number
  message: string
  occurredAt: string
  sentiment: 0 | 1 | 2
  courseTitle: string | null
}

type ApiTransaction = {
  id: string
  kind: 'sent' | 'received' | 'sbt_issued'
  description: string
  amount: number | null
  occurredAt: string
  status: 'completed' | 'issued' | 'pending'
}

type ApiCourse = {
  id: string
  title: string
  instructor: string
  description: string
  accessTypes: readonly AccessType[]
  participants: number
  workloadHours: number
  issuesSbt: boolean
  inPerson: boolean
  minCirculation: number | null
  prerequisiteCourseId: string | null
  prerequisiteTitle: string | null
  /** Optional until the backend serves lessons. */
  lessons?: readonly { id: string; title: string; youtubeId: string }[] | null
}

type ApiCourseCatalog = { courses: readonly ApiCourse[]; enrolledCourseIds: readonly string[] }

type ApiAuthoredCourse = {
  course: ApiCourse
  status: CourseAuthorStatus
  lastNote: string | null
}

type ApiCourseReviewEvent = {
  status: CourseReviewStatus
  at: string
  actorName: string
  note: string | null
}

type ApiCourseSubmission = {
  id: string
  course: ApiCourse
  submittedBy: string
  status: CourseReviewStatus
  history: readonly ApiCourseReviewEvent[]
}

type ApiSoulToken = {
  id: string
  sbtId: number
  courseId: string
  courseTitle: string | null
  hasGps: boolean
  issuedAt: string
}

type ApiDistributionCode = {
  code: string
  name: string
  tokensPerRedemption: number
  maxRedemptions: number
  redemptionsUsed: number
  validFrom: string
  validUntil: string
  courseId: string | null
  confirmed: boolean
}

/** An SBT whose course is not in the catalogue (a territorial activity, or a course since removed). */
const UNTITLED_ACHIEVEMENT = 'Atividade registrada'

type MemberLookup = { id: string; name: string }
type SendIntent = { intentId: string; status: 'pending' }

export type RedeemResult = {
  tokens: number
  courseId: string | null
  courseTitle: string | null
  enrolled: boolean
  /** The tokens arrive once the chain confirms this intent. */
  intentId: string
}

export type EnrollOutcome = 'enrolled' | 'already_enrolled'

export type EnrollResult = {
  status: EnrollOutcome
  accessType: AccessType
  /** Set for distribution_code enrolments, whose redemption is submitted on-chain. */
  intentId: string | null
}


export type IntentStatus = {
  intentId: string
  status: 'pending' | 'submitted' | 'confirmed' | 'failed'
  txHash: string | null
  failureReason: string | null
}

type ApiClient = ReturnType<typeof createApiClient>
export type ApiSourceDeps = {
  getAccessToken?: () => Promise<string | null>
  client?: ApiClient
}

// Lazy so tests with injected deps never load next/headers.
async function defaultAccessToken(): Promise<string | null> {
  return (await import('@/auth/session')).getAccessToken()
}

// One client for the whole process: `cache` below keys on its identity, so the layout and the page must see the same one.
let defaultClient: ApiClient | undefined
function sharedClient(): ApiClient {
  defaultClient ??= createApiClient({ baseUrl: process.env.API_URL ?? 'http://localhost:8000' })
  return defaultClient
}

function resolve(deps: ApiSourceDeps) {
  return {
    getAccessToken: deps.getAccessToken ?? defaultAccessToken,
    client: deps.client ?? sharedClient(),
  }
}

async function requireToken(getAccessToken: () => Promise<string | null>): Promise<string> {
  const token = await getAccessToken()
  if (token) return token
  throw new ApiError({ status: 401, code: 'unauthorized', title: 'Unauthorized', detail: 'No access token.' })
}

// Memoized per request by argument identity, so getMember and getMemberStatus share one /auth/me call.
const loadCurrentUser = cache(
  async (getAccessToken: () => Promise<string | null>, client: ApiClient): Promise<ApiCurrentUser> =>
    client.request<ApiCurrentUser>('/auth/me', { accessToken: await requireToken(getAccessToken) }),
)

function toMember({ id, name, email, role, isInstitutional }: ApiUser): Member {
  return { id, name, email, role, isInstitutional }
}

function toCirculationEntry(api: ApiCirculationEntry): CirculationEntry {
  return {
    id: api.id,
    senderName: api.senderName,
    recipientName: api.recipientName,
    amount: api.amount,
    message: api.message,
    occurredAt: api.occurredAt,
    ...(api.courseTitle === null ? {} : { courseTitle: api.courseTitle }),
  }
}

function toCourse(api: ApiCourse): Course {
  return {
    id: api.id,
    title: api.title,
    instructor: api.instructor,
    description: api.description,
    accessTypes: api.accessTypes,
    participants: api.participants,
    workloadHours: api.workloadHours,
    issuesSbt: api.issuesSbt,
    inPerson: api.inPerson,
    ...(api.minCirculation === null ? {} : { minCirculation: api.minCirculation }),
    ...(api.prerequisiteCourseId === null ? {} : { prerequisiteCourseId: api.prerequisiteCourseId }),
    ...(api.prerequisiteTitle === null ? {} : { prerequisiteTitle: api.prerequisiteTitle }),
    ...(api.lessons?.length ? { lessons: api.lessons } : {}),
  }
}

function toAuthoredCourse(api: ApiAuthoredCourse): AuthoredCourse {
  return {
    course: toCourse(api.course),
    status: api.status,
    ...(api.lastNote === null ? {} : { lastNote: api.lastNote }),
  }
}

function toReviewEvent(api: ApiCourseReviewEvent): CourseReviewEvent {
  return {
    status: api.status,
    at: api.at,
    actorName: api.actorName,
    ...(api.note === null ? {} : { note: api.note }),
  }
}

function toCourseSubmission(api: ApiCourseSubmission): CourseSubmission {
  return {
    id: api.id,
    course: toCourse(api.course),
    submittedBy: api.submittedBy,
    status: api.status,
    history: api.history.map(toReviewEvent),
  }
}

function toDistributionCode(api: ApiDistributionCode): DistributionCode {
  return {
    code: api.code,
    name: api.name,
    tokensPerRedemption: api.tokensPerRedemption,
    maxRedemptions: api.maxRedemptions,
    redemptionsUsed: api.redemptionsUsed,
    validFrom: api.validFrom,
    validUntil: api.validUntil,
    confirmed: api.confirmed,
    ...(api.courseId === null ? {} : { courseId: api.courseId }),
  }
}

function toSoulToken(api: ApiSoulToken): SoulToken {
  return {
    id: api.id,
    courseId: api.courseId,
    courseTitle: api.courseTitle ?? UNTITLED_ACHIEVEMENT,
    issuedAt: api.issuedAt,
    transferable: false,
  }
}

function toTransaction(api: ApiTransaction): Transaction {
  return {
    id: api.id,
    kind: api.kind,
    description: api.description,
    amount: api.amount,
    occurredAt: api.occurredAt,
    status: api.status,
  }
}

export async function getMemberStatus(
  deps: ApiSourceDeps = {},
): Promise<{ member: Member; onboardingRequired: boolean }> {
  const { getAccessToken, client } = resolve(deps)
  const { user, onboardingRequired } = await loadCurrentUser(getAccessToken, client)
  return { member: toMember(user), onboardingRequired }
}

export async function chooseRole(role: 'student' | 'teacher' | 'donor', deps: ApiSourceDeps = {}): Promise<Member> {
  const { getAccessToken, client } = resolve(deps)
  const user = await client.request<ApiUser>('/auth/me/role', {
    method: 'POST',
    body: { role },
    accessToken: await requireToken(getAccessToken),
  })
  return toMember(user)
}

export async function sendCirculation(
  payload: { toMemberEmail: string; amount: number; message: string; courseId?: string },
  deps: ApiSourceDeps = {},
): Promise<SendIntent> {
  const { getAccessToken, client } = resolve(deps)
  const token = await requireToken(getAccessToken)
  const target = await client.request<MemberLookup>(
    `/members/by-email/${encodeURIComponent(payload.toMemberEmail)}`,
    { accessToken: token },
  )
  return client.request<SendIntent>('/circulation/send', {
    method: 'POST',
    accessToken: token,
    body: {
      toMemberId: target.id,
      amount: payload.amount,
      message: payload.message,
      // Lets the indexer stamp circulation_events.course_id, so the feed can name the course.
      ...(payload.courseId ? { courseId: payload.courseId } : {}),
    },
  })
}

export async function enrollInCourse(
  courseId: string,
  payload: { accessType: AccessType; distributionCode?: string },
  deps: ApiSourceDeps = {},
): Promise<EnrollResult> {
  const { getAccessToken, client } = resolve(deps)
  return client.request<EnrollResult>(`/courses/${encodeURIComponent(courseId)}/enroll`, {
    method: 'POST',
    accessToken: await requireToken(getAccessToken),
    body: {
      accessType: payload.accessType,
      ...(payload.distributionCode ? { distributionCode: payload.distributionCode } : {}),
    },
  })
}

export async function listMyCourses(deps: ApiSourceDeps = {}): Promise<readonly AuthoredCourse[]> {
  const { getAccessToken, client } = resolve(deps)
  const rows = await client.request<readonly ApiAuthoredCourse[]>('/courses/mine', {
    accessToken: await requireToken(getAccessToken),
  })
  return rows.map(toAuthoredCourse)
}

export async function createCourse(payload: NewCourse, deps: ApiSourceDeps = {}): Promise<Course> {
  const { getAccessToken, client } = resolve(deps)
  const course = await client.request<ApiCourse>('/courses', {
    method: 'POST',
    accessToken: await requireToken(getAccessToken),
    body: payload,
  })
  return toCourse(course)
}

/** PUT /courses/{id}/lessons replaces the whole ordered list; lessons sent with an id keep it. */
export async function replaceLessons(
  courseId: string,
  lessons: readonly LessonInput[],
  deps: ApiSourceDeps = {},
): Promise<AuthoredCourse> {
  const { getAccessToken, client } = resolve(deps)
  const row = await client.request<ApiAuthoredCourse>(`/courses/${encodeURIComponent(courseId)}/lessons`, {
    method: 'PUT',
    accessToken: await requireToken(getAccessToken),
    body: { lessons },
  })
  return toAuthoredCourse(row)
}

export async function submitCourse(courseId: string, deps: ApiSourceDeps = {}): Promise<CourseSubmission> {
  const { getAccessToken, client } = resolve(deps)
  const submission = await client.request<ApiCourseSubmission>(
    `/courses/${encodeURIComponent(courseId)}/submit`,
    { method: 'POST', accessToken: await requireToken(getAccessToken), body: {} },
  )
  return toCourseSubmission(submission)
}

export async function reviewCourse(
  courseId: string,
  decision: ReviewDecision,
  deps: ApiSourceDeps = {},
): Promise<CourseSubmission> {
  const { getAccessToken, client } = resolve(deps)
  const submission = await client.request<ApiCourseSubmission>(
    `/courses/${encodeURIComponent(courseId)}/review`,
    {
      method: 'POST',
      accessToken: await requireToken(getAccessToken),
      body: decision.kind === 'approve' ? { kind: decision.kind } : { kind: decision.kind, note: decision.note },
    },
  )
  return toCourseSubmission(submission)
}

export async function getIntentStatus(
  intentId: string,
  deps: ApiSourceDeps = {},
): Promise<IntentStatus> {
  const { getAccessToken, client } = resolve(deps)
  return client.request<IntentStatus>(`/circulation/intents/${encodeURIComponent(intentId)}`, {
    accessToken: await requireToken(getAccessToken),
  })
}

export async function changeUserRole(
  userId: string,
  role: UserRole,
  deps: ApiSourceDeps = {},
): Promise<{ id: string; role: UserRole }> {
  const { getAccessToken, client } = resolve(deps)
  return client.request<{ id: string; role: UserRole }>(`/admin/users/${encodeURIComponent(userId)}/role`, {
    method: 'PUT',
    accessToken: await requireToken(getAccessToken),
    body: { role },
  })
}

export async function createDistributionCode(
  payload: NewDistributionCode,
  deps: ApiSourceDeps = {},
): Promise<DistributionCode> {
  const { getAccessToken, client } = resolve(deps)
  const code = await client.request<ApiDistributionCode>('/admin/distribution-codes', {
    method: 'POST',
    accessToken: await requireToken(getAccessToken),
    body: payload,
  })
  return toDistributionCode(code)
}

export async function redeemDistributionCode(code: string, deps: ApiSourceDeps = {}): Promise<RedeemResult> {
  const { getAccessToken, client } = resolve(deps)
  return client.request<RedeemResult>('/distribution-codes/redeem', {
    method: 'POST',
    accessToken: await requireToken(getAccessToken),
    body: { code },
  })
}

/** An API that predates a route answers 404; the area stays "not served" instead of failing the page. */
async function orUnavailable<T>(read: () => Promise<T>): Promise<Result<T>> {
  try {
    return ok(await read())
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return unavailable
    throw error
  }
}

export function createApiSource(deps: ApiSourceDeps = {}): DataSource {
  const { getAccessToken, client } = resolve(deps)
  const currentUser = () => loadCurrentUser(getAccessToken, client).then((me) => me.user)

  return {
    mode: 'real',
    getMember: async () => ok(toMember(await currentUser())),
    getAdmin: async () => {
      const user = await currentUser()
      if (user.role !== 'admin') return ok(null)
      return ok({ id: user.id, name: user.name, email: user.email, scope: { kind: 'usp' } })
    },
    getWallet: async () => {
      const summary = await client.request<ApiWalletSummary>('/wallet/me', {
        accessToken: await requireToken(getAccessToken),
      })
      return ok(toWalletSummary(summary))
    },
    listCourses: async () => {
      const token = await requireToken(getAccessToken)
      const catalog = await client.request<ApiCourseCatalog>('/courses', { accessToken: token })
      return ok({
        courses: catalog.courses.map(toCourse),
        enrolledCourseIds: catalog.enrolledCourseIds,
      })
    },
    listCirculation: async () => {
      const token = await requireToken(getAccessToken)
      const rows = await client.request<ApiCirculationEntry[]>('/circulation', { accessToken: token })
      return ok(rows.map(toCirculationEntry))
    },
    listTransactions: async () => {
      const token = await requireToken(getAccessToken)
      const rows = await client.request<ApiTransaction[]>('/circulation/transactions', { accessToken: token })
      return ok(rows.map(toTransaction))
    },
    listSoulTokens: async () => {
      const token = await requireToken(getAccessToken)
      const rows = await client.request<readonly ApiSoulToken[]>('/achievements', { accessToken: token })
      return ok(rows.map(toSoulToken))
    },
    getImpact: async () => unavailable,
    listDonations: async () => unavailable,
    getCommunityAnalysis: async () =>
      orUnavailable(async () =>
        client.request<CommunityAnalysis>('/admin/community', { accessToken: await requireToken(getAccessToken) }),
      ),
    listCourseSubmissions: async () => {
      const token = await requireToken(getAccessToken)
      const rows = await client.request<readonly ApiCourseSubmission[]>('/courses/submissions', {
        accessToken: token,
      })
      return ok(rows.map(toCourseSubmission))
    },
    listDistributionCodes: async () =>
      orUnavailable(async () => {
        const rows = await client.request<readonly ApiDistributionCode[]>('/admin/distribution-codes', {
          accessToken: await requireToken(getAccessToken),
        })
        return rows.map(toDistributionCode)
      }),
    getTokenRates: async () => unavailable,
    listManagedUsers: async () =>
      orUnavailable(async () =>
        client.request<readonly ManagedUser[]>('/admin/users', { accessToken: await requireToken(getAccessToken) }),
      ),
    listCommunities: async () => unavailable,
  }
}

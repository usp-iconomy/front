/**
 * Domain model for USP Iconomy, following the vocabulary of the technical
 * documentation (RF-01..RF-15). Portuguese labels live in the UI layer, never
 * here. All instants are UTC ISO 8601 strings; formatting is the view's job.
 */

/** RF-04 — the four ways a course grants access. */
export type AccessType = 'open' | 'circulation' | 'distribution_code' | 'sbt'

/** RF-01 — user kinds recognised by the platform. */
export type UserRole = 'student' | 'teacher' | 'admin' | 'donor'

/** One video lesson. Hosted on YouTube and embedded, so the platform stores no media. */
export type Lesson = {
  id: string
  title: string
  youtubeId: string
}

export type Course = {
  id: string
  title: string
  instructor: string
  description: string
  /** A course can combine access types, e.g. open plus scholarship code. */
  accessTypes: readonly AccessType[]
  participants: number
  workloadHours: number
  /** RF-05 — whether completion mints an SBT. */
  issuesSbt: boolean
  /** RF-12 — in-person courses record GPS coordinates in the SBT. */
  inPerson: boolean
  /** Minimum 30-day circulation for access type 2 (circulation). */
  minCirculation?: number
  /** RN-08 — the course whose Token Alma unlocks this one, for access type 4. */
  prerequisiteCourseId?: string
  prerequisiteTitle?: string
  /** In viewing order. Absent while the backend does not serve lessons. */
  lessons?: readonly Lesson[]
}

/** RF-08 — one entry of the public circulation feed. */
export type CirculationEntry = {
  id: string
  senderName: string
  recipientName: string
  amount: number
  /** RN-02 — never empty: a transfer without a message is not processed. */
  message: string
  occurredAt: string
  courseTitle?: string
}

export type TransactionKind = 'sent' | 'received' | 'sbt_issued'
export type TransactionStatus = 'completed' | 'issued' | 'pending'

export type Transaction = {
  id: string
  kind: TransactionKind
  description: string
  /** Null for SBT issuance, which moves no tokens. */
  amount: number | null
  occurredAt: string
  status: TransactionStatus
}

/** RF-05 — a Soulbound Token, shown to members as "Token Alma". */
export type SoulToken = {
  id: string
  /** Which course it certifies, so the catalogue can check a prerequisite (RN-08). */
  courseId: string
  courseTitle: string
  issuedAt: string
  /** RN-04 — always false. Present so the UI states it rather than assumes it. */
  transferable: false
  /** Territory or venue, for in-person and quilombola activities. */
  place?: string
}

/** RF-11, RF-15 — a headline number on the impact dashboard. */
export type ImpactMetric = {
  id: string
  label: string
  /** Preformatted for pt-BR, since the source is an aggregate, not a raw count. */
  value: string
  delta: string
}

export type ActivityRecord = {
  id: string
  occurredAt: string
  event: string
  participants: number
  impact: string
}

/** RF-10 — comunidades que podem receber doação, conforme item 20 da jornada do doador. */
export type BeneficiaryCommunity = 'quilombola' | 'peripheral' | 'student'

/** RF-10 — um registro de doação, do ponto de vista do doador. */
export type Donation = {
  id: string
  amountReais: number
  community: BeneficiaryCommunity
  /** RF-10 item 4: reais convertidos em tokens pela tabela de equivalência. */
  tokensGenerated: number
  distributionCodesCount: number
  createdAt: string
}

/** RF-11 — o mesmo relatório de ImpactMetric, mas recortado por doação. */
export type DonorReport = {
  donationId: string
  beneficiariesActive: number
  tokensCirculated: number
  coursesCompleted: number
  sbtIssued: number
  /** RF-08/RF-11 — positiva/negativa/neutra, igual à classificação do feed de circulação. */
  sentimentSummary: 'positive' | 'negative' | 'neutral'
}

/** RF-01 — who is signed in, as the backend's /auth/me returns it. */
export type Member = {
  id: string
  name: string
  email: string
  /** Null until onboarding; `admin` is never self-assigned. */
  role: UserRole | null
  isInstitutional: boolean
}

/** RF-02 — wallet figures. Not served by the backend yet. */
export type WalletSummary = {
  tokenBalance: number
  /** Points queued but not yet on-chain, so a new member is not shown a bare zero. */
  pendingGrantTokens?: number
  circulationCount: number
  soulTokenCount: number
  reputationStars: 1 | 2 | 3 | 4 | 5
  reputationLabel: string
}

/** RF-13, RF-14 — which Explorer profile an administrator operates. */
export type AdminScope = { kind: 'usp' } | { kind: 'quilombola'; communityId: string }

export type AdminUser = {
  id: string
  name: string
  email: string
  scope: AdminScope
}

/** RF-06, RF-15 — the Explorer's automatic classification of a transfer message. */
export type MessageSentiment = 'positive' | 'neutral' | 'negative'

/** RF-15 — one member as Community Analysis sees them in a period. */
export type MemberCirculation = {
  memberId: string
  name: string
  balance: number
  /** RN-03 — tokens sent in the period, not tokens held. */
  sent: number
}

export type CourseCirculation = {
  courseId: string
  title: string
  tokensCirculated: number
}

/** RF-15 — Explorer → Community Analysis for one period. */
export type CommunityAnalysis = {
  periodStart: string
  periodEnd: string
  tokensCirculated: number
  totalSupply: number
  sentimentCounts: Record<MessageSentiment, number>
  members: readonly MemberCirculation[]
  courses: readonly CourseCirculation[]
}

/** Course approval. Not in the technical documentation; see admin spec D5. */
export type CourseReviewStatus = 'pending_review' | 'changes_requested' | 'published' | 'rejected'

export type CourseReviewEvent = {
  status: CourseReviewStatus
  at: string
  actorName: string
  /** Required when the status is changes_requested or rejected. */
  note?: string
}

export type CourseSubmission = {
  id: string
  course: Course
  submittedBy: string
  status: CourseReviewStatus
  /** Oldest first. The first entry is the submission itself. */
  history: readonly CourseReviewEvent[]
}

/** A course seen from its author's side, where `draft` is a real state. */
export type CourseAuthorStatus = 'draft' | CourseReviewStatus

export type AuthoredCourse = {
  course: Course
  status: CourseAuthorStatus
  /** The reviewer's last comment — what a returned course has to act on. */
  lastNote?: string
}

export type ReviewDecision =
  | { kind: 'approve' }
  | { kind: 'request_changes'; note: string }
  | { kind: 'reject'; note: string }

/** RF-09 — a scholarship code as configured in the Explorer. */
export type DistributionCode = {
  code: string
  name: string
  tokensPerRedemption: number
  maxRedemptions: number
  redemptionsUsed: number
  /** UTC instants. Both ends are inclusive. */
  validFrom: string
  validUntil: string
  courseId?: string
  /** False while the chain has not confirmed the code; the demo omits it. */
  confirmed?: boolean
}

/** RN-06 — derived from dates and usage, never stored. */
export type DistributionCodeStatus = 'pending' | 'scheduled' | 'active' | 'exhausted' | 'expired'

/** RF-13 — a quilombola community registered in the Explorer. */
export type QuilombolaCommunity = {
  id: string
  name: string
  territory: string
  members: number
  /** RN-09 — set by the community's administrator. USP sees detail only when true. */
  dataSharingConsent: boolean
}

/** RF-12, RF-13 — an in-person activity whose participants received an SBT. */
export type TerritorialEvent = {
  id: string
  communityId: string
  name: string
  activityType: string
  occurredAt: string
  organizer: string
  /** Place inside the territory, used for participation by territory. */
  locality: string
  coordinates: { lat: number; lng: number }
  participants: readonly { memberId: string; name: string }[]
}

/** RF-07 — ARIGATO CREATION parameters set in the Explorer. */
export type TokenRateSettings = {
  /** Scales the documented increment, sent × (sent / balance). 1 = the formula as written (spec D7). */
  incrementMultiplier: number
  /** Share of an inactive balance removed each week, 0 to 100. */
  weeklyDecayPercent: number
}

/** RN-07 — a quilombola community's own, lower decay rate. */
export type CommunityRateOverride = {
  communityId: string
  weeklyDecayPercent: number
}

/** RF-14 — a member as the role-management screen sees them. */
export type ManagedUser = {
  id: string
  name: string
  email: string
  role: UserRole
  joinedAt: string
  tokenBalance: number
  /** RN-03 — tokens sent in the last 30 days. */
  sent30d: number
}

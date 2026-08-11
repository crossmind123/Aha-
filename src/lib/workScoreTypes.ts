export type WorkType = 'AI_TOOL' | 'AI_SKILL'
export type ReviewStatus = 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED'
export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
export type CostLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'VERY_HIGH'

export type CompactWorkScore = {
  combinedScore: number | null
  ratingCount: number
  reviewStatus: ReviewStatus
  riskLevel: RiskLevel | null
  provisional: boolean
  stale: boolean
}

export type ScoreDimension = {
  score: number
  summary: string | null
}

export type WorkScoreDimensionKey =
  | 'safetyPrivacy'
  | 'costEfficiency'
  | 'reliability'
  | 'usefulness'
  | 'usability'
  | 'originality'

export type FullWorkScore = CompactWorkScore & {
  workType: WorkType
  workId: string
  activeVersionId: string | null
  aiOverallScore: number | null
  userAverageStars: number | null
  ratingDistribution: Record<'1' | '2' | '3' | '4' | '5', number>
  publicSummary: string | null
  dimensions: Partial<Record<WorkScoreDimensionKey, ScoreDimension>>
  predictedCost: {
    level: CostLevel | null
    typicalTokenMin: number | null
    typicalTokenMax: number | null
    estimatedAiCallsPerTask: number | null
    confidence: 'LOW' | 'MEDIUM' | 'HIGH' | null
    drivers: string[]
  }
  observedCost: {
    sampleCount: number
    averageLychee: number | null
    p50Lychee: number | null
    p90Lychee: number | null
    averageTokens: number | null
    p50Tokens: number | null
    p90Tokens: number | null
    preferred: boolean
  }
  myRating: {
    stars: number
    tags: string[]
    ratedVersionId: string | null
    updatedAt: string
  } | null
  ratingEligibility: {
    eligible: boolean
    reason: 'LOGIN_REQUIRED' | 'AUTHOR_CANNOT_RATE' | 'EXPERIENCE_REQUIRED' | null
  }
  allowedTags: string[]
  updatedAt: string | null
}

export type WorkScoreSummary = CompactWorkScore | FullWorkScore

export type WorkScoreCarrier = {
  scoreSummary?: unknown
  score_summary?: unknown
}

function recordFrom(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null
}

function fieldFrom(source: Record<string, unknown>, camelKey: string, snakeKey: string) {
  return source[camelKey] ?? source[snakeKey]
}

function numberOrNull(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function stringOrNull(value: unknown) {
  return typeof value === 'string' && value ? value : null
}

function stringList(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

function compactWorkScoreFrom(source: Record<string, unknown>): CompactWorkScore {
  const reviewStatus = fieldFrom(source, 'reviewStatus', 'review_status')
  const riskLevel = fieldFrom(source, 'riskLevel', 'risk_level')
  return {
    combinedScore: numberOrNull(fieldFrom(source, 'combinedScore', 'combined_score')),
    ratingCount: numberOrNull(fieldFrom(source, 'ratingCount', 'rating_count')) ?? 0,
    reviewStatus: reviewStatus === 'RUNNING' || reviewStatus === 'COMPLETED' || reviewStatus === 'FAILED'
      ? reviewStatus
      : 'PENDING',
    riskLevel: riskLevel === 'LOW' || riskLevel === 'MEDIUM' || riskLevel === 'HIGH' || riskLevel === 'CRITICAL'
      ? riskLevel
      : null,
    provisional: fieldFrom(source, 'provisional', 'provisional') === true,
    stale: fieldFrom(source, 'stale', 'stale') === true,
  }
}

function dimensionsFrom(value: unknown): FullWorkScore['dimensions'] {
  const source = recordFrom(value)
  if (!source) return {}
  const result: FullWorkScore['dimensions'] = {}
  const keys: Array<[WorkScoreDimensionKey, string]> = [
    ['safetyPrivacy', 'safety_privacy'],
    ['costEfficiency', 'cost_efficiency'],
    ['reliability', 'reliability'],
    ['usefulness', 'usefulness'],
    ['usability', 'usability'],
    ['originality', 'originality'],
  ]
  keys.forEach(([camelKey, snakeKey]) => {
    const dimension = recordFrom(fieldFrom(source, camelKey, snakeKey))
    const score = numberOrNull(dimension?.score)
    if (!dimension || score == null) return
    result[camelKey] = {
      score,
      summary: stringOrNull(dimension.summary),
    }
  })
  return result
}

export function normalizeWorkScoreSummary(value: unknown): WorkScoreSummary | null {
  const source = recordFrom(value)
  if (!source) return null
  const compact = compactWorkScoreFrom(source)
  const workType = fieldFrom(source, 'workType', 'work_type')
  const workId = stringOrNull(fieldFrom(source, 'workId', 'work_id'))
  if ((workType !== 'AI_TOOL' && workType !== 'AI_SKILL') || !workId) return compact

  const distribution = recordFrom(fieldFrom(source, 'ratingDistribution', 'rating_distribution'))
  const predicted = recordFrom(fieldFrom(source, 'predictedCost', 'predicted_cost'))
  const observed = recordFrom(fieldFrom(source, 'observedCost', 'observed_cost'))
  const eligibility = recordFrom(fieldFrom(source, 'ratingEligibility', 'rating_eligibility'))
  const rating = recordFrom(fieldFrom(source, 'myRating', 'my_rating'))
  const reason = eligibility?.reason
  const predictedLevel = predicted?.level
  const confidence = predicted?.confidence

  return {
    ...compact,
    workType,
    workId,
    activeVersionId: stringOrNull(fieldFrom(source, 'activeVersionId', 'active_version_id')),
    aiOverallScore: numberOrNull(fieldFrom(source, 'aiOverallScore', 'ai_overall_score')),
    userAverageStars: numberOrNull(fieldFrom(source, 'userAverageStars', 'user_average_stars')),
    ratingDistribution: {
      '1': numberOrNull(distribution?.['1']) ?? 0,
      '2': numberOrNull(distribution?.['2']) ?? 0,
      '3': numberOrNull(distribution?.['3']) ?? 0,
      '4': numberOrNull(distribution?.['4']) ?? 0,
      '5': numberOrNull(distribution?.['5']) ?? 0,
    },
    publicSummary: stringOrNull(fieldFrom(source, 'publicSummary', 'public_summary')),
    dimensions: dimensionsFrom(source.dimensions),
    predictedCost: {
      level: predictedLevel === 'LOW' || predictedLevel === 'MEDIUM' || predictedLevel === 'HIGH' || predictedLevel === 'VERY_HIGH'
        ? predictedLevel
        : null,
      typicalTokenMin: numberOrNull(fieldFrom(predicted ?? {}, 'typicalTokenMin', 'typical_token_min')),
      typicalTokenMax: numberOrNull(fieldFrom(predicted ?? {}, 'typicalTokenMax', 'typical_token_max')),
      estimatedAiCallsPerTask: numberOrNull(fieldFrom(predicted ?? {}, 'estimatedAiCallsPerTask', 'estimated_ai_calls_per_task')),
      confidence: confidence === 'LOW' || confidence === 'MEDIUM' || confidence === 'HIGH' ? confidence : null,
      drivers: stringList(predicted?.drivers),
    },
    observedCost: {
      sampleCount: numberOrNull(fieldFrom(observed ?? {}, 'sampleCount', 'sample_count')) ?? 0,
      averageLychee: numberOrNull(fieldFrom(observed ?? {}, 'averageLychee', 'average_lychee')),
      p50Lychee: numberOrNull(fieldFrom(observed ?? {}, 'p50Lychee', 'p50_lychee')),
      p90Lychee: numberOrNull(fieldFrom(observed ?? {}, 'p90Lychee', 'p90_lychee')),
      averageTokens: numberOrNull(fieldFrom(observed ?? {}, 'averageTokens', 'average_tokens')),
      p50Tokens: numberOrNull(fieldFrom(observed ?? {}, 'p50Tokens', 'p50_tokens')),
      p90Tokens: numberOrNull(fieldFrom(observed ?? {}, 'p90Tokens', 'p90_tokens')),
      preferred: observed?.preferred === true,
    },
    myRating: rating && numberOrNull(rating.stars) != null
      ? {
          stars: numberOrNull(rating.stars) as number,
          tags: stringList(rating.tags),
          ratedVersionId: stringOrNull(fieldFrom(rating, 'ratedVersionId', 'rated_version_id')),
          updatedAt: stringOrNull(fieldFrom(rating, 'updatedAt', 'updated_at')) ?? '',
        }
      : null,
    ratingEligibility: {
      eligible: eligibility?.eligible === true,
      reason: reason === 'LOGIN_REQUIRED' || reason === 'AUTHOR_CANNOT_RATE' || reason === 'EXPERIENCE_REQUIRED'
        ? reason
        : null,
    },
    allowedTags: stringList(fieldFrom(source, 'allowedTags', 'allowed_tags')),
    updatedAt: stringOrNull(fieldFrom(source, 'updatedAt', 'updated_at')),
  }
}

export function normalizeFullWorkScore(value: unknown): FullWorkScore | null {
  const score = normalizeWorkScoreSummary(value)
  return isFullWorkScore(score) ? score : null
}

export function workScoreSummaryFrom(value: WorkScoreCarrier | null | undefined): WorkScoreSummary | null {
  return normalizeWorkScoreSummary(value?.scoreSummary ?? value?.score_summary)
}

export function isFullWorkScore(score: WorkScoreSummary | null | undefined): score is FullWorkScore {
  return Boolean(score && typeof (score as FullWorkScore).workId === 'string' && (score as FullWorkScore).ratingEligibility)
}

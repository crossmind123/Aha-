import { ChevronDown, Loader2, ShieldCheck, Star, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { fetchWorkScore, removeWorkRating, saveWorkRating } from '../lib/workScoreApi'
import {
  isFullWorkScore,
  type CompactWorkScore,
  type FullWorkScore,
  type RiskLevel,
  type WorkScoreDimensionKey,
  type WorkScoreSummary,
  type WorkType,
} from '../lib/workScoreTypes'

const dimensionLabels: Record<WorkScoreDimensionKey, string> = {
  safetyPrivacy: '安全与隐私',
  costEfficiency: '成本效率',
  reliability: '稳定可靠',
  usefulness: '实用程度',
  usability: '易用程度',
  originality: '创意表现',
}

const riskLabels: Record<RiskLevel, string> = {
  LOW: '风险较低',
  MEDIUM: '存在注意事项',
  HIGH: '风险较高',
  CRITICAL: '存在严重风险',
}

const costLevelLabels = {
  LOW: '较低',
  MEDIUM: '中等',
  HIGH: '较高',
  VERY_HIGH: '很高',
} as const

function scoreNumber(value: number | null) {
  return value == null ? '--' : value.toFixed(1)
}

function reviewStateLabel(score: CompactWorkScore) {
  if (score.stale) return '新版本评测中'
  if (score.reviewStatus === 'PENDING' || score.reviewStatus === 'RUNNING') return 'AI 评测生成中'
  if (score.reviewStatus === 'FAILED' && score.combinedScore == null) return 'AI 评测暂不可用'
  if (score.provisional) return '暂按用户评分计算'
  return '综合评分'
}

function ratingErrorMessage(error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  if (message.includes('CREATOR_WORK_EXPERIENCE_REQUIRED')) return '实际体验作品后才能评分'
  if (message.includes('CREATOR_WORK_AUTHOR_RATING_FORBIDDEN')) return '创作者不能评价自己的作品'
  if (message.includes('CREATOR_WORK_RATING_TAG_INVALID')) return '评分标签无效，请重新选择'
  if (message.includes('UNAUTHORIZED') || message.includes('401')) return '请先登录后再评分'
  return message || '评分提交失败'
}

export function WorkScoreBadge({ score }: { score: WorkScoreSummary | null | undefined }) {
  if (!score) return null
  const reviewing = score.reviewStatus === 'PENDING' || score.reviewStatus === 'RUNNING' || score.stale
  const unavailable = score.reviewStatus === 'FAILED' && score.combinedScore == null
  const label = reviewing
    ? '评测中'
    : unavailable
      ? '评测暂不可用'
      : score.combinedScore == null
        ? '暂无评分'
        : `${score.combinedScore.toFixed(1)} 分`

  return (
    <span
      className={`aha-work-score-badge${reviewing ? ' is-reviewing' : ''}${unavailable ? ' is-unavailable' : ''}`}
      title={`${reviewStateLabel(score)}${score.ratingCount ? `，${score.ratingCount} 人评分` : ''}`}
    >
      {reviewing ? <Loader2 size={13} aria-hidden="true" /> : <Star size={13} fill={score.combinedScore == null ? 'none' : 'currentColor'} aria-hidden="true" />}
      <span>{label}</span>
      {!reviewing && !unavailable && score.ratingCount > 0 ? <em>{score.ratingCount}人</em> : null}
    </span>
  )
}

type WorkScoreSectionProps = {
  workType: WorkType
  workId: string
  initialScore: WorkScoreSummary | null
  loggedIn: boolean
  refreshKey?: number
  onLogin: () => void
  onNotice: (message: string, kind?: 'status' | 'error') => void
}

export function WorkScoreSection({
  workType,
  workId,
  initialScore,
  loggedIn,
  refreshKey = 0,
  onLogin,
  onNotice,
}: WorkScoreSectionProps) {
  const initialFullScore = isFullWorkScore(initialScore) ? initialScore : null
  const [score, setScore] = useState<FullWorkScore | null>(initialFullScore)
  const [loading, setLoading] = useState(!initialFullScore)
  const [loadError, setLoadError] = useState('')
  const [stars, setStars] = useState(initialFullScore?.myRating?.stars ?? 0)
  const [tags, setTags] = useState<string[]>(initialFullScore?.myRating?.tags ?? [])
  const [saving, setSaving] = useState(false)
  const [removeArmed, setRemoveArmed] = useState(false)
  const [ratingEditorOpen, setRatingEditorOpen] = useState(false)

  const identity = `${workType}:${workId}`
  const initialRatingKey = score?.myRating
    ? `${score.myRating.stars}:${score.myRating.tags.join('|')}:${score.myRating.updatedAt}`
    : 'none'

  useEffect(() => {
    let alive = true
    const full = isFullWorkScore(initialScore) ? initialScore : null
    setScore(full)
    setLoadError('')
    const needsAuthenticatedRefresh = Boolean(loggedIn && full?.ratingEligibility.reason === 'LOGIN_REQUIRED')
    const shouldFetch = !full || needsAuthenticatedRefresh || refreshKey > 0
    if (!shouldFetch) {
      setLoading(false)
      return () => { alive = false }
    }
    setLoading(true)
    fetchWorkScore(workType, workId)
      .then((nextScore) => {
        if (alive) setScore(nextScore)
      })
      .catch((error) => {
        if (alive) setLoadError(error instanceof Error ? error.message : '评分加载失败')
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => { alive = false }
  }, [identity, initialScore, loggedIn, refreshKey, workId, workType])

  useEffect(() => {
    setStars(score?.myRating?.stars ?? 0)
    setTags(score?.myRating?.tags ?? [])
    setRemoveArmed(false)
    setRatingEditorOpen(false)
  }, [initialRatingKey, score?.myRating?.stars, score?.myRating?.tags])

  const needsReviewRefresh = Boolean(score && (
    score.stale || score.reviewStatus === 'PENDING' || score.reviewStatus === 'RUNNING'
  ))

  useEffect(() => {
    if (!needsReviewRefresh) return undefined
    let alive = true
    let requesting = false
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'hidden' || requesting) return
      requesting = true
      fetchWorkScore(workType, workId)
        .then((nextScore) => {
          if (alive) setScore(nextScore)
        })
        .catch(() => undefined)
        .finally(() => { requesting = false })
    }, 9000)
    return () => {
      alive = false
      window.clearInterval(timer)
    }
  }, [needsReviewRefresh, workId, workType])

  const dimensions = useMemo(() => (
    score
      ? (Object.entries(score.dimensions) as Array<[WorkScoreDimensionKey, FullWorkScore['dimensions'][WorkScoreDimensionKey]]>)
        .filter((entry): entry is [WorkScoreDimensionKey, NonNullable<typeof entry[1]>] => Boolean(entry[1]))
      : []
  ), [score])

  function toggleTag(tag: string) {
    setTags((current) => current.includes(tag)
      ? current.filter((item) => item !== tag)
      : current.length < 3 ? [...current, tag] : current)
  }

  async function submitRating() {
    if (!score || stars < 1 || saving) return
    setSaving(true)
    try {
      const nextScore = await saveWorkRating(workType, workId, stars, tags)
      setScore(nextScore)
      onNotice(score.myRating ? '评分已更新' : '评分已提交')
    } catch (error) {
      onNotice(ratingErrorMessage(error), 'error')
    } finally {
      setSaving(false)
    }
  }

  async function deleteRating() {
    if (!score?.myRating || saving) return
    if (!removeArmed) {
      setRemoveArmed(true)
      return
    }
    setSaving(true)
    try {
      const nextScore = await removeWorkRating(workType, workId)
      setScore(nextScore)
      onNotice('评分已删除')
    } catch (error) {
      onNotice(ratingErrorMessage(error), 'error')
    } finally {
      setSaving(false)
      setRemoveArmed(false)
    }
  }

  if (!score && loading) {
    return <section className="aha-work-score-panel is-loading"><Loader2 size={18} aria-hidden="true" /> 正在加载作品评分</section>
  }
  if (!score) {
    return loadError ? <section className="aha-work-score-panel is-unavailable">作品评分暂时无法加载</section> : null
  }

  const eligibilityReason = score.ratingEligibility.reason
  const canEditRating = score.ratingEligibility.eligible || Boolean(score.myRating)
  const riskLabel = score.riskLevel ? riskLabels[score.riskLevel] : '暂无风险结论'
  const observed = score.observedCost
  const predicted = score.predictedCost

  return (
    <section className="aha-work-score-panel" aria-label="作品评分">
      <div className="aha-work-score-compact">
        <div className="aha-work-score-total">
          <strong>{scoreNumber(score.combinedScore)}</strong>
          <span>{reviewStateLabel(score)}</span>
        </div>
        <section className="aha-work-rating-editor" aria-label="评价作品">
          <header>
            <strong>{score.myRating ? '我的评分' : '为作品评分'}</strong>
            {score.myRating ? <span>已评 {score.myRating.stars} 星</span> : null}
          </header>
          {!loggedIn || eligibilityReason === 'LOGIN_REQUIRED' ? (
            <button className="aha-work-rating-login" type="button" onClick={onLogin}>登录后评分</button>
          ) : !canEditRating ? (
            <p className="aha-work-rating-hint">
              {eligibilityReason === 'AUTHOR_CANNOT_RATE' ? '创作者不能评价自己的作品。' : '实际体验作品后即可评分。'}
            </p>
          ) : (
            <>
              <div className="aha-work-rating-stars" role="radiogroup" aria-label="选择星级">
                {[1, 2, 3, 4, 5].map((value) => (
                  <button
                    type="button"
                    role="radio"
                    aria-checked={stars === value}
                    aria-label={`${value} 星`}
                    onClick={() => {
                      setStars(value)
                      setRatingEditorOpen(true)
                    }}
                    key={value}
                  >
                    <Star size={25} fill={value <= stars ? 'currentColor' : 'none'} />
                  </button>
                ))}
              </div>
              {ratingEditorOpen ? (
                <>
                  {score.allowedTags.length ? (
                    <div className="aha-work-rating-tags" aria-label="评分标签">
                      {score.allowedTags.map((tag) => {
                        const selected = tags.includes(tag)
                        return (
                          <button
                            className={selected ? 'is-selected' : ''}
                            type="button"
                            aria-pressed={selected}
                            disabled={!selected && tags.length >= 3}
                            onClick={() => toggleTag(tag)}
                            key={tag}
                          >
                            {tag}
                          </button>
                        )
                      })}
                    </div>
                  ) : null}
                  <div className="aha-work-rating-actions">
                    <button type="button" disabled={saving || stars < 1} onClick={() => void submitRating()}>
                      {saving ? '保存中' : score.myRating ? '更新评分' : '提交评分'}
                    </button>
                    {score.myRating ? (
                      <button className={removeArmed ? 'is-confirming' : 'is-secondary'} type="button" disabled={saving} onClick={() => void deleteRating()}>
                        <Trash2 size={14} aria-hidden="true" /> {removeArmed ? '确认删除' : '删除评分'}
                      </button>
                    ) : null}
                  </div>
                </>
              ) : null}
            </>
          )}
        </section>
      </div>

      <details className="aha-work-score-details">
        <summary>查看完整评测 <ChevronDown size={16} aria-hidden="true" /></summary>
        <div className="aha-work-score-details-body">
          <div className="aha-work-score-overview">
            <span><Star size={16} fill="currentColor" aria-hidden="true" /> {score.userAverageStars == null ? '暂无用户评分' : `${score.userAverageStars.toFixed(1)} / 5`}</span>
            <span><ShieldCheck size={16} aria-hidden="true" /> {riskLabel}</span>
            <em>{score.ratingCount} 人评分</em>
          </div>
          <div className="aha-work-score-flags">
            {score.stale ? <span>新版本评测中，当前为上一版本结果</span> : null}
            {!score.stale && (score.reviewStatus === 'PENDING' || score.reviewStatus === 'RUNNING') ? <span>AI 评测生成中</span> : null}
            {score.reviewStatus === 'FAILED' ? <span>AI 评测暂不可用</span> : null}
            {score.provisional ? <span>暂按用户评分计算</span> : null}
          </div>

          {score.publicSummary ? <p className="aha-work-score-summary">{score.publicSummary}</p> : null}

          <div className="aha-work-score-distribution" aria-label="五星评分分布">
            {(['5', '4', '3', '2', '1'] as const).map((rating) => {
              const count = score.ratingDistribution[rating] ?? 0
              const ratio = score.ratingCount > 0 ? Math.round((count / score.ratingCount) * 100) : 0
              return (
                <div key={rating}>
                  <span>{rating} 星</span>
                  <i><b style={{ width: `${ratio}%` }} /></i>
                  <em>{count}</em>
                </div>
              )
            })}
          </div>

          {dimensions.length ? (
            <div className="aha-work-score-dimensions">
              {dimensions.map(([key, dimension]) => (
                <article key={key}>
                  <header><strong>{dimensionLabels[key]}</strong><span>{dimension.score.toFixed(0)}</span></header>
                  <i><b style={{ width: `${Math.max(0, Math.min(100, dimension.score))}%` }} /></i>
                  {dimension.summary ? <p>{dimension.summary}</p> : null}
                </article>
              ))}
            </div>
          ) : <p className="aha-work-score-empty">详细维度仍在生成。</p>}

          <section className="aha-work-score-cost">
            <h3>使用成本</h3>
            {observed.preferred ? (
              <>
                <p>基于 {observed.sampleCount} 次真实体验</p>
                <div>
                  <span>平均 {observed.averageLychee == null ? '--' : observed.averageLychee.toFixed(1)} 灵感</span>
                  <span>P50 {observed.p50Lychee ?? '--'} 灵感</span>
                  <span>P90 {observed.p90Lychee ?? '--'} 灵感</span>
                  {observed.averageTokens != null ? <span>平均 {observed.averageTokens.toFixed(0)} Token</span> : null}
                  {observed.p50Tokens != null ? <span>Token P50 {observed.p50Tokens}</span> : null}
                  {observed.p90Tokens != null ? <span>Token P90 {observed.p90Tokens}</span> : null}
                </div>
              </>
            ) : (
              <>
                <p>AI 预估：{predicted.level ? costLevelLabels[predicted.level] : '暂未完成'}</p>
                <div>
                  {predicted.typicalTokenMin != null || predicted.typicalTokenMax != null ? <span>通常 {predicted.typicalTokenMin ?? '--'}–{predicted.typicalTokenMax ?? '--'} Token</span> : null}
                  {predicted.estimatedAiCallsPerTask != null ? <span>约 {predicted.estimatedAiCallsPerTask} 次 AI 调用</span> : null}
                  {observed.sampleCount > 0 ? <span>已有 {observed.sampleCount} 次真实样本</span> : null}
                </div>
                {predicted.drivers.length ? <p>{predicted.drivers.join('；')}</p> : null}
              </>
            )}
          </section>
        </div>
      </details>
    </section>
  )
}

import { apiFetch } from './api'
import { normalizeFullWorkScore, type FullWorkScore, type WorkType } from './workScoreTypes'

function workScorePath(workType: WorkType, workId: string, suffix = '') {
  return `/api/work-scores/${encodeURIComponent(workType)}/${encodeURIComponent(workId)}${suffix}`
}

export async function fetchWorkScore(workType: WorkType, workId: string): Promise<FullWorkScore> {
  return fullWorkScoreFrom(await apiFetch(workScorePath(workType, workId), { auth: 'optional' }))
}

function fullWorkScoreFrom(value: unknown) {
  const score = normalizeFullWorkScore(value)
  if (!score) throw new Error('作品评分数据格式不完整')
  return score
}

export async function markAiToolExperienced(toolId: string): Promise<void> {
  await apiFetch(`${workScorePath('AI_TOOL', toolId, '/experience')}?source=IFRAME_LOADED`, {
    method: 'POST',
  })
}

export async function saveWorkRating(
  workType: WorkType,
  workId: string,
  stars: number,
  tags: string[],
): Promise<FullWorkScore> {
  return fullWorkScoreFrom(await apiFetch(workScorePath(workType, workId, '/my-rating'), {
    method: 'PUT',
    body: JSON.stringify({
      stars,
      tags: tags.slice(0, 3),
    }),
  }))
}

export async function removeWorkRating(workType: WorkType, workId: string): Promise<FullWorkScore> {
  return fullWorkScoreFrom(await apiFetch(workScorePath(workType, workId, '/my-rating'), {
    method: 'DELETE',
  }))
}

import type { ApiPost } from '../../lib/api'

function metricValue(source: unknown, ...keys: string[]) {
  if (!source || typeof source !== 'object' || Array.isArray(source)) return null
  const record = source as Record<string, unknown>
  for (const key of keys) {
    const value = record[key]
    if (typeof value === 'number' && Number.isFinite(value)) return Math.max(0, Math.floor(value))
    if (typeof value === 'string' && value.trim()) {
      const parsed = Number(value)
      if (Number.isFinite(parsed)) return Math.max(0, Math.floor(parsed))
    }
  }
  return null
}

export function postConsumedLychee(post: ApiPost) {
  const sources = [post, post.ai_tool, post.aiTool, post.ai_skill, post.aiSkill]
  for (const source of sources) {
    const value = metricValue(source, 'total_consumed_lychee', 'totalConsumedLychee', 'consumed_lychee', 'consumedLychee')
    if (value !== null) return value
  }
  return null
}

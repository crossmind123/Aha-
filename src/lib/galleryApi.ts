import { apiFetch, normalizePageResponse, type ApiPost, type PageResponse } from './api'

export type HomePosts = { todayFeatured: ApiPost | null; recommendations: ApiPost[]; feed: PageResponse<ApiPost> }

export function isPublicAppPost(post: ApiPost) {
  return (post.content_type ?? post.contentType) === 'AI_TOOL'
}

export async function fetchHomePosts(params: { campusId: string; sort: 'latest' | 'hot'; page: number; size: number }): Promise<HomePosts> {
  const query = new URLSearchParams(Object.entries(params).map(([key, value]) => [key, String(value)]))
  const raw = await apiFetch(`/api/posts/home?${query}`, { auth: 'optional' }) as {
    today_featured?: ApiPost | null; todayFeatured?: ApiPost | null; recommendations: ApiPost[]; feed: PageResponse<ApiPost>
  }
  if (!raw || !Array.isArray(raw.recommendations) || !raw.feed) throw new Error('首页内容暂不可用')
  return { todayFeatured: raw.today_featured ?? raw.todayFeatured ?? null, recommendations: raw.recommendations.slice(0, 4), feed: normalizePageResponse<ApiPost>(raw.feed, params.page, params.size) }
}

export async function fetchCommentWorks(page = 0): Promise<PageResponse<ApiPost>> {
  return normalizePageResponse<ApiPost>(await apiFetch(`/api/users/me/comment-works?page=${page}&size=20`, { cache: 'no-store' }), page, 20)
}

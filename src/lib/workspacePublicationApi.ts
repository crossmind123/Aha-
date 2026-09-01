import { deletePost, fetchMyApplications, postRouteId, type ApiPost } from './api'
import { fetchAiSkillDetail, fetchAiToolDetail } from './aiWorkspaceApi'

type WorkspacePublication =
  | { kind: 'AI_TOOL'; id: string; postId: string }
  | { kind: 'AI_SKILL'; id: string; postId: string }

const APPLICATION_PAGE_SIZE = 50
const APPLICATION_PAGE_LIMIT = 200
const DETAIL_BATCH_SIZE = 6

function cleanId(value: unknown) {
  if (typeof value === 'string') return value.trim()
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  return ''
}

function publicationFromPost(post: ApiPost): WorkspacePublication | null {
  const postId = postRouteId(post)
  if (!postId) return null
  const tool = post.aiTool ?? post.ai_tool
  const toolId = cleanId(tool?.toolId ?? tool?.tool_id)
  if (toolId) return { kind: 'AI_TOOL', id: toolId, postId }

  const skill = post.aiSkill ?? post.ai_skill
  const skillId = cleanId(skill?.skillId ?? skill?.skill_id)
  if (skillId) return { kind: 'AI_SKILL', id: skillId, postId }
  return null
}

async function publicationWorkspaceId(publication: WorkspacePublication) {
  if (publication.kind === 'AI_TOOL') {
    const detail = await fetchAiToolDetail(publication.id)
    return cleanId(detail.workspaceId ?? detail.workspace_id)
  }
  const detail = await fetchAiSkillDetail(publication.id)
  return cleanId(detail.workspaceId ?? detail.workspace_id)
}

async function findMatchingPublication(workspaceId: string, posts: ApiPost[]) {
  const publications = posts.flatMap((post) => {
    const publication = publicationFromPost(post)
    return publication ? [publication] : []
  })

  for (let index = 0; index < publications.length; index += DETAIL_BATCH_SIZE) {
    const batch = publications.slice(index, index + DETAIL_BATCH_SIZE)
    const results = await Promise.allSettled(batch.map(async (publication) => ({
      publication,
      workspaceId: await publicationWorkspaceId(publication),
    })))
    const match = results.find((result) => result.status === 'fulfilled' && result.value.workspaceId === workspaceId)
    if (match?.status === 'fulfilled') return match.value.publication
  }
  return null
}

export async function takeWorkspacePublicationOffline(workspaceId: string) {
  const normalizedWorkspaceId = workspaceId.trim()
  if (!normalizedWorkspaceId) throw new Error('AI_WORKSPACE_ID_REQUIRED')

  for (let pageIndex = 0; pageIndex < APPLICATION_PAGE_LIMIT; pageIndex += 1) {
    const page = await fetchMyApplications({ page: pageIndex, size: APPLICATION_PAGE_SIZE })
    const publication = await findMatchingPublication(normalizedWorkspaceId, page.items)
    if (publication) {
      await deletePost(publication.postId)
      return publication
    }
    if (!page.has_next) break
  }

  throw new Error('AI_WORKSPACE_PUBLICATION_NOT_FOUND')
}

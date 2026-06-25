export type Place = {
  id: string
  name: string
  area: string
  x: number
  y: number
  short: string
  quote: string
  meta: { label: string; value: string }[]
}

export type MemoryPost = {
  id: string
  placeId: string
  kind: 'quick' | 'html'
  category: string
  title: string
  excerpt: string
  body: string
  webProjectRenderUrl?: string | null
  externalScripts?: string[]
  externalStylesheets?: string[]
  externalAssets?: string[]
  authorId?: string | null
  author: string
  authorAvatarUrl?: string | null
  date: string
  location: string
  imageUrl?: string | null
  imageUrls?: string[]
  likes: number
  comments: number
  tone: 'green' | 'red' | 'amber' | 'blue'
  reviewStatus?: string
  optimistic?: boolean
}

export type HistoryNote = {
  id: string
  placeId: string
  title: string
  body: string
  source: string
}

export type DetailComment = {
  id: string
  authorId?: string
  authorAvatarUrl?: string | null
  author: string
  parentId?: string | null
  replyToUserId?: string | null
  replyToNickname?: string | null
  status?: string
  rejectReason?: string | null
  text: string
  time: string
  likes: number
  likedByMe: boolean
  replies: number
  repliesList: DetailComment[]
}

export type AiItem =
  | { type: 'answer'; id: string; text: string; remainingLycheeCount?: number | null }
  | {
    type: 'reference'
    id: string
    title: string
    source: string
    excerpt: string
    imageUrl?: string | null
    likes?: number
    href?: string | null
    postId?: string | null
  }

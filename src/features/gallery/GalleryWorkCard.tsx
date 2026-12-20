import type { ReactNode } from 'react'
import { Bookmark, Code2, MessageCircle } from 'lucide-react'
import { Avatar } from '../../components/Avatar'
import { CreatorCertificationBadge } from '../../components/CreatorCertificationBadge'
import { RemixAvailabilityBadge } from '../../components/RemixAvailabilityBadge'
import type { HomeGalleryCardVariant } from './HomeRecommendationLayout'
import { GalleryCover } from './GalleryCover'

export function GalleryWorkCard({ title, cover, author, avatar, certified, canRemix = false, index = 0, variant, creatorBadgeIcon = false, inspiration, comments, favorites, renderLink }: {
  title: string
  cover?: string | null
  author: string
  avatar?: string | null
  certified: boolean
  canRemix?: boolean
  index?: number
  variant?: HomeGalleryCardVariant
  creatorBadgeIcon?: boolean
  inspiration?: ReactNode
  comments: string | number
  favorites?: number
  renderLink: (className: string, children: ReactNode) => ReactNode
}) {
  return renderLink(`aha-work-card tone-${index % 5}${variant ? ` is-home-${variant}` : ''}`, <>
    <div className="aha-work-cover">
      {cover ? <GalleryCover key={cover} url={cover} variant={variant} /> : <div className="aha-work-cover-fallback"><Code2 size={34} /><span>AI 应用</span></div>}
    </div>
    <div className="aha-work-card-content">
      {variant === 'featured' ? <div className="aha-home-card-title-row"><h2>{title}</h2>{canRemix ? <RemixAvailabilityBadge /> : null}</div> : <h2>{title}</h2>}
      {variant !== 'featured' ? <footer>
        <span className="aha-work-author">
          <Avatar src={avatar} name={author} className="aha-mini-avatar" />
          <em>{author}</em>
          {certified ? <CreatorCertificationBadge variant={variant || creatorBadgeIcon ? 'icon' : 'label'} /> : null}
          {canRemix ? <RemixAvailabilityBadge /> : null}
        </span>
        <span className="aha-work-card-metrics">
          {inspiration}
          {favorites !== undefined ? <span title="收藏数"><Bookmark size={15} />{favorites}</span> : null}
          <span title="评论数"><MessageCircle size={15} /> {comments}</span>
        </span>
      </footer> : null}
    </div>
  </>)
}

export function GalleryInspirationMetric({ value }: { value: number }) {
  const fullValue = value.toLocaleString('zh-CN')
  const label = value >= 10000 ? `${(value / 10000).toFixed(value >= 100000 ? 0 : 1)}万` : String(value)
  return <span className="aha-lychee-metric" title={`${fullValue} 灵感`} aria-label={`累计消耗 ${fullValue} 灵感`}>
    <img src="/inspiration.svg" alt="" aria-hidden="true" /><span className="aha-inspiration-number">{label}</span>
  </span>
}

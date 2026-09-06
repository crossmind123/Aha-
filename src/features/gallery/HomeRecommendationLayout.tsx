import type { ReactNode, Ref } from 'react'
import type { ApiPost } from '../../lib/api'

export type HomeGalleryCardVariant = 'featured' | 'compact' | 'explore'

type Props = {
  featured: ApiPost | null
  recommendations: ApiPost[]
  explorePosts?: ApiPost[]
  exploreFallback?: ReactNode
  exploreLoading?: boolean
  exploreSectionRef?: Ref<HTMLElement>
  getPostKey: (post: ApiPost) => string
  renderCard: (post: ApiPost, index: number, variant: HomeGalleryCardVariant) => ReactNode
}

export function HomeRecommendationLayout({
  featured,
  recommendations,
  explorePosts,
  exploreFallback,
  exploreLoading = false,
  exploreSectionRef,
  getPostKey,
  renderCard,
}: Props) {
  const secondary = recommendations.slice(0, 4)
  const exploreStartIndex = (featured ? 1 : 0) + secondary.length
  const explore = explorePosts ?? []

  return (
    <div className="aha-home-editorial">
      {featured || secondary.length ? <section className="aha-home-curated" aria-label="推荐作品">
        <div className={`aha-home-curated-grid${secondary.length ? '' : ' is-solo'}${featured ? '' : ' has-no-featured'}`}>
          {featured ? <div className="aha-home-featured-card" aria-label="今日精选作品">
            <div className="aha-home-featured-slide" key={getPostKey(featured)}>
              {renderCard(featured, 0, 'featured')}
            </div>
          </div> : null}
          {secondary.length ? (
            <div className="aha-home-secondary-list" aria-label="更多推荐作品">
              {secondary.map((post, index) => (
                <div className="aha-home-secondary-card" key={getPostKey(post)}>
                  {renderCard(post, index + 1, 'compact')}
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </section> : null}

      <section ref={exploreSectionRef} className="aha-home-explore" aria-label="浏览更多作品">
        {explore.length ? (
          <div className="aha-home-explore-grid">
            {explore.map((post, index) => (
              <div key={getPostKey(post)}>
                {renderCard(post, index + exploreStartIndex, 'explore')}
              </div>
            ))}
          </div>
        ) : exploreLoading ? (
          <div className="aha-home-explore-grid aha-home-explore-skeleton-grid" role="status" aria-label="正在加载分类作品">
            {Array.from({ length: 8 }, (_, index) => (
              <div className="aha-home-explore-skeleton" aria-hidden="true" key={index}>
                <span className="aha-home-explore-skeleton-cover" />
                <span className="aha-home-explore-skeleton-title" />
                <span className="aha-home-explore-skeleton-meta" />
              </div>
            ))}
          </div>
        ) : exploreFallback ?? null}
      </section>
    </div>
  )
}

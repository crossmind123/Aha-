import { useCallback, useRef, useState } from 'react'
import { useInfiniteSentinel } from '../../hooks/useInfiniteSentinel'
import type { HomeGalleryCardVariant } from './HomeRecommendationLayout'
import { coverThumbnail } from './coverThumbnail'

export function GalleryCover({ url, variant }: { url: string; variant?: HomeGalleryCardVariant }) {
  const hero = variant === 'featured'
  const image = useRef<HTMLImageElement>(null)
  const [nearby, setNearby] = useState(() => hero || typeof IntersectionObserver === 'undefined')
  const [original, setOriginal] = useState(false)
  const reveal = useCallback(() => setNearby(true), [])
  useInfiniteSentinel(image, !nearby, reveal, { rootMargin: '120px 0px' })

  const src = nearby ? (original ? url : coverThumbnail(url, variant)) : undefined
  return <img
    ref={image}
    alt=""
    src={src}
    decoding="async"
    fetchPriority={hero ? 'high' : 'auto'}
    onError={src && src !== url ? () => setOriginal(true) : undefined}
  />
}

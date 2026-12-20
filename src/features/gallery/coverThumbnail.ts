import type { HomeGalleryCardVariant } from './HomeRecommendationLayout'

const publicCover = /^https:\/\/assets\.aha-idea\.com\/ai-tools\/[a-f\d-]+\/versions\/([a-f\d-]+)\/assets\/covers\/[^?#\\]+\.(?:png|jpe?g|bmp|webp)$/i

// Publish these immutable WebPs to the static CDN before enabling their version IDs.
const oversized = new Set((import.meta.env.VITE_GALLERY_LARGE_COVERS || '').split(','))

export function coverThumbnail(url: string, variant?: HomeGalleryCardVariant): string {
  const match = publicCover.exec(url)
  if (!match) return url
  const version = match[1]
  if (oversized.has(version)) return `${import.meta.env.BASE_URL}assets/gallery-${version}.webp`
  const width = variant === 'featured' ? 1080 : variant === 'compact' ? 520 : 680
  return `${url}?x-oss-process=image/resize,w_${width},m_lfit,limit_1/format,webp/quality,q_80`
}

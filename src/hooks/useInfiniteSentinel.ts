import { useEffect, type RefObject } from 'react'

export function useInfiniteSentinel(
  targetRef: RefObject<Element | null>,
  enabled: boolean,
  onLoadMore: () => void,
  options: IntersectionObserverInit = {},
) {
  useEffect(() => {
    if (!enabled) return undefined
    const target = targetRef.current
    if (!target) return undefined
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) onLoadMore()
    }, {
      root: options.root ?? null,
      rootMargin: options.rootMargin ?? '520px 0px',
      threshold: options.threshold ?? 0,
    })
    observer.observe(target)
    return () => observer.disconnect()
  }, [enabled, onLoadMore, options.root, options.rootMargin, options.threshold, targetRef])
}

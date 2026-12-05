import { useRef } from 'react'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'

gsap.registerPlugin(useGSAP)

export function CommunityServicePixel({ kind, charge = 0 }: {
  kind: 'archive' | 'link' | 'terminal' | 'battery'
  charge?: number
}) {
  const ref = useRef<SVGSVGElement>(null)

  useGSAP(() => {
    const icon = ref.current
    if (!icon) return
    const trigger = icon.closest('[data-service-pixel-trigger]')
    const accents = icon.querySelectorAll('[data-pixel-accent]')
    const media = gsap.matchMedia()

    media.add('(prefers-reduced-motion: no-preference)', () => {
      const hover = gsap.timeline({ paused: true })
        .to(icon, { y: -3, duration: .22, ease: 'steps(3)' })
        .to(accents, { opacity: .38, duration: .09, stagger: .05 }, 0)
        .to(accents, { opacity: 1, duration: .12, stagger: .05 })
        .to(icon, { y: 0, duration: .22, ease: 'steps(3)' }, '<')

      function play() {
        if (trigger?.matches(':disabled')) return
        hover.restart()
      }

      if (kind === 'battery' && charge > 0) {
        gsap.fromTo(accents, { opacity: .2 }, { opacity: 1, duration: .25, stagger: .14, ease: 'steps(3)' })
      }

      trigger?.addEventListener('pointerenter', play)
      trigger?.addEventListener('focusin', play)
      return () => {
        trigger?.removeEventListener('pointerenter', play)
        trigger?.removeEventListener('focusin', play)
      }
    })
    return () => media.revert()
  }, { scope: ref, dependencies: [kind, charge], revertOnUpdate: true })

  const blue = 'var(--dw-primary, #0052d9)'
  const cyan = 'var(--dw-cyan, #23beff)'
  return (
    <svg ref={ref} viewBox="0 0 32 24" width="32" height="24" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
      {kind === 'archive' ? <>
        <path fill={blue} d="M6 3h20v4h2v4h-2v10H6V11H4V7h2z" />
        <path fill="#dbeafe" d="M8 5h16v3H8zm0 6h16v8H8z" />
        <rect data-pixel-accent="" fill={cyan} x="13" y="6" width="6" height="8" />
        <rect data-pixel-accent="" fill={blue} x="15" y="11" width="2" height="5" />
      </> : kind === 'link' ? <>
        <path fill={blue} d="M18 3h8v2h3v8h-3v3h-9v-4h7V7h-6v4h-4V6h4zM6 9h9v4H8v5h6v-4h4v5h-4v3H6v-2H3v-8h3z" />
        <rect data-pixel-accent="" fill={cyan} x="11" y="11" width="10" height="3" />
      </> : kind === 'terminal' ? <>
        <path fill={blue} d="M5 3h22v2h2v14h-2v2H5v-2H3V5h2z" />
        <rect fill="#dbeafe" x="6" y="6" width="20" height="12" />
        <path fill={blue} d="M9 8h2v2h2v2h-2v2H9v-2h2v-2H9z" />
        <rect data-pixel-accent="" fill={cyan} x="16" y="13" width="6" height="2" />
      </> : <>
        <path fill={blue} d="M3 5h24v4h3v6h-3v4H3z" />
        <rect fill="#dbeafe" x="5" y="7" width="20" height="10" />
        {[7, 13, 19].map((x, index) => <rect key={x} data-pixel-accent="" fill={index === 2 ? '#ffe38a' : cyan} x={x} y="9" width="4" height="6" />)}
      </>}
    </svg>
  )
}

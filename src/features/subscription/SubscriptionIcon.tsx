import { useRef } from 'react'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import type { LucideIcon } from 'lucide-react'

gsap.registerPlugin(useGSAP)

export function SubscriptionIcon({ icon: Icon, src, label, size = 18, strokeWidth = 1.8, motion = 'nudge', className = '' }: {
  icon?: LucideIcon
  src?: string
  label?: string
  size?: number
  strokeWidth?: number
  motion?: 'spark' | 'swing' | 'nudge' | 'check'
  className?: string
}) {
  const rootRef = useRef<HTMLSpanElement>(null)

  useGSAP(() => {
    const root = rootRef.current
    const target = root?.querySelector('svg, img')
    const trigger = root?.closest('button') ?? root?.parentElement
    if (!root || !target || !trigger) return

    const media = gsap.matchMedia()
    media.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.set(target, { transformOrigin: '50% 50%' })
      const feedback = gsap.timeline({ paused: true })
      if (motion === 'swing') {
        feedback.to(target, { rotation: -10, y: -1, duration: .14, ease: 'power2.out' })
          .to(target, { rotation: 7, duration: .18, ease: 'sine.inOut' })
      } else {
        feedback.to(target, { scale: 1.13, y: -2, rotation: motion === 'spark' ? 7 : 0, duration: .18, ease: 'power2.out' })
      }
      feedback.to(target, { scale: 1, rotation: 0, y: 0, duration: .3, ease: 'back.out(1.4)' })

      if (motion === 'check') {
        gsap.fromTo(target, { scale: .65, opacity: 0 }, { scale: 1, opacity: 1, duration: .3, ease: 'back.out(1.5)' })
      }
      const play = () => {
        if (trigger.matches(':disabled') || root.closest('[hidden]')) return
        feedback.restart()
      }
      trigger.addEventListener('pointerenter', play)
      trigger.addEventListener('focus', play)
      return () => {
        trigger.removeEventListener('pointerenter', play)
        trigger.removeEventListener('focus', play)
      }
    }, rootRef)
    return () => media.revert()
  }, { scope: rootRef, dependencies: [Icon, src, motion], revertOnUpdate: true })

  return (
    <span ref={rootRef} className={`membership-motion-icon ${className}`} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {Icon ? <Icon size={size} strokeWidth={strokeWidth} /> : <img src={src} width={size} height={size} alt="" />}
    </span>
  )
}

export function InspirationIcon({ size = 16 }: { size?: number }) {
  return <SubscriptionIcon src="/inspiration.svg" label="灵感" size={size} motion="spark" className="membership-inspiration-icon" />
}

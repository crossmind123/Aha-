import { useCallback, useEffect, useMemo, useRef } from 'react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import {
  PixelAiApplication,
  PixelArtwork,
  PixelDesignAesthetics,
  PixelExperiment,
  PixelGamepad,
  PixelPersonalHomepage,
  PixelRecommendation,
} from './CategoryIllustrations'

gsap.registerPlugin(useGSAP)

type AnimatedCategoryTabsProps = {
  channels: readonly string[]
  activeChannel: string
  onChange: (channel: string) => void
}

const DESIGN_CHANNELS = new Set(['应用美学', '设计美学'])

const ILLUSTRATED_CHANNELS = new Set([
  '推荐',
  ...DESIGN_CHANNELS,
  '游戏',
  'AI应用',
  '个人主页',
  '艺术作品',
  '实验项目',
])

export function AnimatedCategoryTabs({
  channels,
  activeChannel,
  onChange,
}: AnimatedCategoryTabsProps) {
  const rootRef = useRef<HTMLElement | null>(null)
  const indicatorRef = useRef<HTMLSpanElement | null>(null)
  const buttonRefs = useRef(new Map<string, HTMLButtonElement>())
  const indicatorReadyRef = useRef(false)
  const channelsKey = useMemo(() => channels.join('\u0000'), [channels])

  const registerButton = useCallback((channel: string, node: HTMLButtonElement | null) => {
    if (node) buttonRefs.current.set(channel, node)
    else buttonRefs.current.delete(channel)
  }, [])

  const placeIndicator = useCallback((animate: boolean) => {
    const indicator = indicatorRef.current
    const activeButton = buttonRefs.current.get(activeChannel)
    if (!indicator || !activeButton) return

    const destination = {
      x: activeButton.offsetLeft,
      y: activeButton.offsetTop,
      width: activeButton.offsetWidth,
      height: activeButton.offsetHeight,
      autoAlpha: 1,
    }

    if (!animate) {
      gsap.set(indicator, { ...destination, scale: 1 })
      return
    }

    gsap.killTweensOf(indicator)
    gsap.fromTo(
      indicator,
      { scaleX: 0.92, scaleY: 0.88 },
      {
        ...destination,
        scaleX: 1,
        scaleY: 1,
        duration: 0.46,
        ease: 'expo.out',
        overwrite: 'auto',
      },
    )
  }, [activeChannel])

  useGSAP(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const shouldAnimate = indicatorReadyRef.current && !reducedMotion

    placeIndicator(shouldAnimate)
    indicatorReadyRef.current = true
  }, { dependencies: [activeChannel, channelsKey], scope: rootRef })

  useGSAP(() => {
    if (activeChannel !== '推荐') return undefined

    const recommendationButton = buttonRefs.current.get('推荐')
    if (!recommendationButton) return undefined

    const recommendation = recommendationButton.querySelector<SVGSVGElement>('[data-recommendation]')
    const star = recommendationButton.querySelector<SVGGElement>('[data-recommendation-star]')
    const trails = recommendationButton.querySelector<SVGGElement>('[data-recommendation-trails]')
    const trailParts = gsap.utils.toArray<SVGRectElement>('[data-recommendation-trail]')
    const sparks = gsap.utils.toArray<SVGRectElement>('[data-recommendation-spark]')
    if (!recommendation || !star || !trails) return undefined

    const media = gsap.matchMedia()

    media.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.set(recommendation, { autoAlpha: 1, x: 0, y: 0, scale: 1, rotation: -4, transformOrigin: '50% 50%' })
      gsap.set(star, { x: 0, y: 0, scale: 1, svgOrigin: '30 16' })
      gsap.set(trails, { svgOrigin: '18 16' })
      gsap.set(trailParts, { autoAlpha: 0.72, x: 0, transformOrigin: '100% 50%' })
      gsap.set(sparks, { autoAlpha: 0.2, x: 0, scale: 0.7, transformOrigin: '50% 50%' })

      const headMotion = gsap.timeline({
        repeat: -1,
        defaults: { ease: 'sine.inOut' },
      })
      headMotion
        .to(star, { x: 1.4, y: -0.9, duration: 0.16 })
        .to(star, { x: -0.8, y: 0.7, duration: 0.13 })
        .to(star, { x: 0.9, y: 0.35, duration: 0.15 })
        .to(star, { x: -0.35, y: -0.55, duration: 0.12 })
        .to(star, { x: 0, y: 0, duration: 0.14 })

      const trailFlow = gsap.fromTo(
        trailParts,
        { x: 3, autoAlpha: 0.28, scaleX: 0.72 },
        {
          x: -7,
          autoAlpha: 1,
          scaleX: 1.08,
          duration: 0.4,
          stagger: { each: 0.1, repeat: -1 },
          ease: 'none',
        },
      )

      const sparkleFlow = gsap.fromTo(
        sparks,
        { x: 4, autoAlpha: 0.9, scale: 1 },
        {
          x: -10,
          autoAlpha: 0,
          scale: 0.55,
          duration: 0.5,
          stagger: { each: 0.14, repeat: -1 },
          ease: 'none',
        },
      )

      return () => {
        headMotion.kill()
        trailFlow.kill()
        sparkleFlow.kill()
      }
    }, rootRef)

    return () => media.revert()
  }, { dependencies: [activeChannel], scope: rootRef, revertOnUpdate: true })

  useGSAP(() => {
    if (!DESIGN_CHANNELS.has(activeChannel)) return undefined

    const designButton = buttonRefs.current.get(activeChannel)
    if (!designButton) return undefined

    const canvas = designButton.querySelector<SVGSVGElement>('[data-design-canvas]')
    const frame = designButton.querySelector<SVGGElement>('[data-design-frame]')
    const circle = designButton.querySelector<SVGCircleElement>('[data-design-circle]')
    const square = designButton.querySelector<SVGRectElement>('[data-design-square]')
    const triangle = designButton.querySelector<SVGPathElement>('[data-design-triangle]')
    const bar = designButton.querySelector<SVGRectElement>('[data-design-bar]')
    const cursor = designButton.querySelector<SVGPathElement>('[data-design-cursor]')
    if (!canvas || !frame || !circle || !square || !triangle || !bar || !cursor) return undefined

    const media = gsap.matchMedia()

    media.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.set(canvas, { transformOrigin: '50% 50%' })
      gsap.set(frame, { svgOrigin: '28 16' })
      gsap.set(circle, { svgOrigin: '15 11' })
      gsap.set(square, { svgOrigin: '38.5 11.5' })
      gsap.set(triangle, { svgOrigin: '16 22' })
      gsap.set(bar, { svgOrigin: '37.5 22.5' })
      gsap.set(cursor, { svgOrigin: '28 16' })

      const entrance = gsap.timeline({ defaults: { ease: 'power3.out' } })
      entrance
        .fromTo(
          canvas,
          { autoAlpha: 0, scale: 0.56, rotation: -5 },
          { autoAlpha: 1, scale: 1, rotation: 0, duration: 0.38, ease: 'back.out(2)' },
        )
        .fromTo(
          [circle, square, triangle, bar],
          { autoAlpha: 0, scale: 0.45 },
          { autoAlpha: 1, scale: 1, duration: 0.26, stagger: 0.05, ease: 'back.out(2.4)' },
          '<0.08',
        )

      const loop = gsap.timeline({
        repeat: -1,
        repeatDelay: 0.9,
        delay: 0.48,
        defaults: { ease: 'power2.inOut' },
      })

      loop
        .addLabel('compose')
        .to(frame, { scale: 0.97, rotation: -1.2, duration: 0.2 }, 'compose')
        .to(circle, { x: 14, y: 9, scale: 0.72, duration: 0.42, ease: 'back.out(1.8)' }, 'compose+=0.05')
        .to(square, { x: -17, y: 9, rotation: 90, scale: 0.82, duration: 0.44, ease: 'back.out(1.8)' }, 'compose+=0.08')
        .to(triangle, { x: 23, y: -11, rotation: -28, scale: 0.78, duration: 0.46, ease: 'back.out(1.8)' }, 'compose+=0.11')
        .to(bar, { x: -8, y: -10, rotation: 90, scaleX: 0.62, duration: 0.42, ease: 'back.out(1.8)' }, 'compose+=0.14')
        .to(cursor, { rotation: 180, scale: 1.08, duration: 0.5, ease: 'power3.inOut' }, 'compose+=0.04')
        .to(frame, { scale: 1, rotation: 0, duration: 0.28, ease: 'back.out(1.8)' }, 'compose+=0.62')
        .to(circle, { x: 0, y: 0, scale: 1, duration: 0.42, ease: 'back.out(2)' }, 'compose+=0.66')
        .to(square, { x: 0, y: 0, rotation: 0, scale: 1, duration: 0.44, ease: 'back.out(2)' }, 'compose+=0.69')
        .to(triangle, { x: 0, y: 0, rotation: 0, scale: 1, duration: 0.46, ease: 'back.out(2)' }, 'compose+=0.72')
        .to(bar, { x: 0, y: 0, rotation: 0, scaleX: 1, duration: 0.42, ease: 'back.out(2)' }, 'compose+=0.75')
        .to(cursor, { rotation: 0, scale: 1, duration: 0.46, ease: 'power3.inOut' }, 'compose+=0.68')

      return () => {
        entrance.kill()
        loop.kill()
      }
    }, rootRef)

    return () => media.revert()
  }, { dependencies: [activeChannel], scope: rootRef, revertOnUpdate: true })

  useGSAP(() => {
    if (activeChannel !== '游戏') return undefined

    const gameButton = buttonRefs.current.get('游戏')
    if (!gameButton) return undefined

    const gamepad = gameButton.querySelector<SVGSVGElement>('[data-gamepad]')
    const stick = gameButton.querySelector<SVGGElement>('[data-gamepad-stick]')
    const buttonA = gameButton.querySelector<SVGGElement>('[data-game-button-a]')
    const buttonB = gameButton.querySelector<SVGGElement>('[data-game-button-b]')
    const sparks = gsap.utils.toArray<SVGRectElement>('[data-game-spark]')
    if (!gamepad || !stick || !buttonA || !buttonB) return undefined

    const media = gsap.matchMedia()

    media.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.set(gamepad, { transformOrigin: '50% 50%' })
      gsap.set(stick, { svgOrigin: '16 21' })
      gsap.set(buttonA, { svgOrigin: '33.5 17' })
      gsap.set(buttonB, { svgOrigin: '39 22' })
      gsap.set(sparks, { autoAlpha: 0, scale: 0.4, transformOrigin: '50% 50%' })

      const entrance = gsap.timeline({ defaults: { ease: 'power3.out' } })
      entrance.fromTo(
        gamepad,
        { autoAlpha: 0, scale: 0.5, rotation: -7, y: 2 },
        { autoAlpha: 1, scale: 1, rotation: 0, y: 0, duration: 0.38, ease: 'back.out(2)' },
      )

      const loop = gsap.timeline({
        repeat: -1,
        repeatDelay: 0.9,
        delay: 0.42,
        defaults: { ease: 'power2.out' },
      })

      loop
        .addLabel('input')
        .to(gamepad, { y: -1, rotation: -1.2, scale: 1.035, duration: 0.18 }, 'input')
        .to(stick, { rotation: -18, x: -1, duration: 0.22, ease: 'back.out(2)' }, 'input')
        .to(buttonA, { scaleY: 0.58, y: 1.2, duration: 0.11, ease: 'power2.in' }, 'input+=0.07')
        .to(buttonA, { scaleY: 1, y: 0, duration: 0.2, ease: 'back.out(2.5)' }, 'input+=0.18')
        .to(stick, { rotation: 16, x: 1, duration: 0.26, ease: 'power2.inOut' }, 'input+=0.32')
        .to(buttonB, { scaleY: 0.55, y: 1.1, duration: 0.1, ease: 'power2.in' }, 'input+=0.38')
        .to(buttonB, { scaleY: 1, y: 0, duration: 0.2, ease: 'back.out(2.5)' }, 'input+=0.49')
        .to(gamepad, { y: 0, rotation: 0, scale: 1, duration: 0.32, ease: 'elastic.out(1, 0.55)' }, 'input+=0.5')
        .to(stick, { rotation: 0, x: 0, duration: 0.34, ease: 'elastic.out(1, 0.5)' }, 'input+=0.58')
        .fromTo(
          sparks,
          { autoAlpha: 0, scale: 0.4, rotation: -45 },
          {
            autoAlpha: 1,
            scale: 1,
            rotation: 0,
            duration: 0.18,
            stagger: 0.06,
            ease: 'back.out(2.5)',
            immediateRender: false,
          },
          'input+=0.04',
        )
        .to(sparks, { autoAlpha: 0, scale: 0.45, duration: 0.18, stagger: 0.05 }, 'input+=0.36')

      return () => {
        entrance.kill()
        loop.kill()
      }
    }, rootRef)

    return () => media.revert()
  }, { dependencies: [activeChannel], scope: rootRef, revertOnUpdate: true })

  useGSAP(() => {
    if (activeChannel !== 'AI应用') return undefined

    const aiButton = buttonRefs.current.get('AI应用')
    if (!aiButton) return undefined

    const chip = aiButton.querySelector<SVGSVGElement>('[data-ai-chip]')
    const core = aiButton.querySelector<SVGGElement>('[data-ai-core]')
    const scan = aiButton.querySelector<SVGRectElement>('[data-ai-scan]')
    const signalLeft = aiButton.querySelector<SVGRectElement>('[data-ai-signal-left]')
    const signalRight = aiButton.querySelector<SVGRectElement>('[data-ai-signal-right]')
    const signalTop = aiButton.querySelector<SVGRectElement>('[data-ai-signal-top]')
    const signalBottom = aiButton.querySelector<SVGRectElement>('[data-ai-signal-bottom]')
    const pins = Array.from(aiButton.querySelectorAll<SVGRectElement>('[data-ai-pin]'))
    if (!chip || !core || !scan || !signalLeft || !signalRight || !signalTop || !signalBottom || pins.length === 0) {
      return undefined
    }

    const media = gsap.matchMedia()

    media.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.set(chip, { transformOrigin: '50% 50%' })
      gsap.set(core, { svgOrigin: '29 16' })
      gsap.set(scan, { autoAlpha: 0, x: -8 })
      gsap.set([signalLeft, signalRight, signalTop, signalBottom], { autoAlpha: 0 })
      gsap.set(pins, { autoAlpha: 0.42, transformOrigin: '50% 50%' })

      const entrance = gsap.timeline({ defaults: { ease: 'power3.out' } })
      entrance
        .fromTo(
          chip,
          { autoAlpha: 0, scale: 0.58, rotation: -5 },
          { autoAlpha: 1, scale: 1, rotation: 0, duration: 0.4, ease: 'back.out(2)' },
        )
        .fromTo(
          pins,
          { autoAlpha: 0, scale: 0.45 },
          { autoAlpha: 0.42, scale: 1, duration: 0.2, stagger: 0.025 },
          '<0.08',
        )

      const coreSpin = gsap.to(core, {
        rotation: 360,
        duration: 2.4,
        repeat: -1,
        ease: 'none',
      })

      const scanFlow = gsap.timeline({ repeat: -1, repeatDelay: 0.12, delay: 0.25 })
      scanFlow
        .fromTo(
          scan,
          { x: -8, autoAlpha: 0 },
          { x: 31, autoAlpha: 0.72, duration: 0.7, ease: 'none', immediateRender: false },
        )
        .to(scan, { autoAlpha: 0, duration: 0.12, ease: 'none' })

      const signalFlow = gsap.timeline({ repeat: -1, repeatDelay: 0.18, delay: 0.42 })
      signalFlow
        .addLabel('transmit')
        .fromTo(
          signalLeft,
          { x: 0, autoAlpha: 1 },
          { x: -10, autoAlpha: 0, duration: 0.48, ease: 'none', immediateRender: false },
          'transmit',
        )
        .fromTo(
          signalRight,
          { x: 0, autoAlpha: 1 },
          { x: 10, autoAlpha: 0, duration: 0.48, ease: 'none', immediateRender: false },
          'transmit',
        )
        .fromTo(
          signalTop,
          { y: 0, autoAlpha: 1 },
          { y: -7, autoAlpha: 0, duration: 0.48, ease: 'none', immediateRender: false },
          'transmit+=0.1',
        )
        .fromTo(
          signalBottom,
          { y: 0, autoAlpha: 1 },
          { y: 7, autoAlpha: 0, duration: 0.48, ease: 'none', immediateRender: false },
          'transmit+=0.1',
        )

      const pinFlow = gsap.timeline({ repeat: -1, delay: 0.35 })
      pinFlow
        .to(pins, {
          autoAlpha: 1,
          scale: 1.12,
          duration: 0.12,
          stagger: { each: 0.045, from: 'random' },
          ease: 'power1.out',
        })
        .to(pins, {
          autoAlpha: 0.42,
          scale: 1,
          duration: 0.16,
          stagger: { each: 0.035, from: 'random' },
          ease: 'power1.inOut',
        }, '<0.18')

      return () => {
        entrance.kill()
        coreSpin.kill()
        scanFlow.kill()
        signalFlow.kill()
        pinFlow.kill()
      }
    }, rootRef)

    return () => media.revert()
  }, { dependencies: [activeChannel], scope: rootRef, revertOnUpdate: true })

  useGSAP(() => {
    if (activeChannel !== '个人主页') return undefined

    const profileButton = buttonRefs.current.get('个人主页')
    if (!profileButton) return undefined

    const card = profileButton.querySelector<SVGSVGElement>('[data-profile-card]')
    const avatar = profileButton.querySelector<SVGGElement>('[data-profile-avatar]')
    const eyes = profileButton.querySelector<SVGGElement>('[data-profile-eyes]')
    const orbit = profileButton.querySelector<SVGGElement>('[data-profile-orbit]')
    const status = profileButton.querySelector<SVGRectElement>('[data-profile-status]')
    const lines = Array.from(profileButton.querySelectorAll<SVGRectElement>('[data-profile-line]'))
    if (!card || !avatar || !eyes || !orbit || !status || lines.length === 0) return undefined

    const media = gsap.matchMedia()

    media.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.set(card, { transformOrigin: '50% 50%' })
      gsap.set(avatar, { svgOrigin: '17 18' })
      gsap.set(eyes, { svgOrigin: '17 14.6' })
      gsap.set(orbit, { svgOrigin: '17 17' })
      gsap.set(status, { svgOrigin: '49 9' })
      gsap.set(lines, { transformOrigin: '0% 50%' })

      const entrance = gsap.timeline({ defaults: { ease: 'power3.out' } })
      entrance
        .fromTo(
          card,
          { autoAlpha: 0, scale: 0.58, rotation: -4 },
          { autoAlpha: 1, scale: 1, rotation: 0, duration: 0.4, ease: 'back.out(2)' },
        )
        .fromTo(
          lines,
          { autoAlpha: 0, scaleX: 0.2 },
          { autoAlpha: 1, scaleX: 1, duration: 0.28, stagger: 0.06 },
          '<0.1',
        )

      const orbitFlow = gsap.to(orbit, {
        rotation: 360,
        duration: 4.2,
        repeat: -1,
        ease: 'none',
      })

      const profileFlow = gsap.timeline({
        repeat: -1,
        defaults: { ease: 'sine.inOut' },
      })
      profileFlow
        .addLabel('identify')
        .to(avatar, { x: -1, y: -0.6, rotation: -2.5, duration: 0.42 }, 'identify')
        .to(lines, { x: 1.6, autoAlpha: 0.68, duration: 0.32, stagger: 0.06 }, 'identify+=0.08')
        .to(avatar, { x: 1, y: 0.2, rotation: 2.5, duration: 0.46 }, 'identify+=0.42')
        .to(lines, { x: 0, autoAlpha: 1, duration: 0.34, stagger: 0.05 }, 'identify+=0.48')
        .to(avatar, { x: 0, y: 0, rotation: 0, duration: 0.42 }, 'identify+=0.88')
        .to(status, { scale: 1.35, autoAlpha: 0.55, duration: 0.24 }, 'identify+=0.18')
        .to(status, { scale: 1, autoAlpha: 1, duration: 0.3 }, 'identify+=0.46')

      const blinkFlow = gsap.timeline({ repeat: -1, repeatDelay: 2.1, delay: 1.2 })
      blinkFlow
        .to(eyes, { scaleY: 0.08, duration: 0.07, ease: 'power2.in' })
        .to(eyes, { scaleY: 1, duration: 0.1, ease: 'power2.out' })

      return () => {
        entrance.kill()
        orbitFlow.kill()
        profileFlow.kill()
        blinkFlow.kill()
      }
    }, rootRef)

    return () => media.revert()
  }, { dependencies: [activeChannel], scope: rootRef, revertOnUpdate: true })

  useGSAP(() => {
    if (activeChannel !== '艺术作品') return undefined

    const artButton = buttonRefs.current.get('艺术作品')
    if (!artButton) return undefined

    const canvas = artButton.querySelector<SVGSVGElement>('[data-art-canvas]')
    const brush = artButton.querySelector<SVGGElement>('[data-art-brush]')
    const strokes = Array.from(artButton.querySelectorAll<SVGRectElement>('[data-art-stroke]'))
    const drops = Array.from(artButton.querySelectorAll<SVGRectElement>('[data-art-drop]'))
    if (!canvas || !brush || strokes.length !== 3 || drops.length === 0) return undefined

    const media = gsap.matchMedia()

    media.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.set(canvas, { transformOrigin: '50% 50%' })
      gsap.set(brush, { svgOrigin: '36 17' })
      gsap.set(strokes, { autoAlpha: 0.16, scaleX: 0.08, transformOrigin: '0% 50%' })
      gsap.set(drops, { autoAlpha: 0, scale: 0.4, transformOrigin: '50% 50%' })

      const entrance = gsap.fromTo(
        canvas,
        { autoAlpha: 0, scale: 0.58, rotation: 5 },
        { autoAlpha: 1, scale: 1, rotation: 0, duration: 0.4, ease: 'back.out(2)' },
      )

      const paintFlow = gsap.timeline({
        repeat: -1,
        repeatDelay: 0.6,
        delay: 0.4,
        defaults: { ease: 'power2.inOut' },
      })
      paintFlow
        .addLabel('paint')
        .set(strokes, { autoAlpha: 0.16, scaleX: 0.08 }, 'paint')
        .set(brush, { x: 0, y: 0, rotation: 0 }, 'paint')
        .to(brush, { x: -7, y: -10, rotation: -7, duration: 0.32 }, 'paint')
        .to(strokes[0], { autoAlpha: 1, scaleX: 1, duration: 0.42, ease: 'power1.out' }, 'paint+=0.12')
        .to(brush, { x: 3, y: -4, rotation: 6, duration: 0.4 }, 'paint+=0.34')
        .to(strokes[1], { autoAlpha: 1, scaleX: 1, duration: 0.46, ease: 'power1.out' }, 'paint+=0.44')
        .to(brush, { x: -5, y: 3, rotation: -5, duration: 0.4 }, 'paint+=0.76')
        .to(strokes[2], { autoAlpha: 1, scaleX: 1, duration: 0.42, ease: 'power1.out' }, 'paint+=0.86')
        .fromTo(
          drops,
          { autoAlpha: 0, scale: 0.4, rotation: -35 },
          { autoAlpha: 1, scale: 1, rotation: 0, duration: 0.2, stagger: 0.07, ease: 'back.out(2.5)', immediateRender: false },
          'paint+=0.95',
        )
        .to(drops, { autoAlpha: 0, scale: 0.45, duration: 0.24, stagger: 0.05 }, 'paint+=1.28')
        .to(brush, { x: 0, y: 0, rotation: 0, duration: 0.38, ease: 'back.out(1.8)' }, 'paint+=1.18')
        .to(strokes, { autoAlpha: 0.16, duration: 0.28, stagger: 0.04 }, 'paint+=1.72')

      return () => {
        entrance.kill()
        paintFlow.kill()
      }
    }, rootRef)

    return () => media.revert()
  }, { dependencies: [activeChannel], scope: rootRef, revertOnUpdate: true })

  useGSAP(() => {
    if (activeChannel !== '实验项目') return undefined

    const experimentButton = buttonRefs.current.get('实验项目')
    if (!experimentButton) return undefined

    const experiment = experimentButton.querySelector<SVGSVGElement>('[data-experiment]')
    const flask = experimentButton.querySelector<SVGGElement>('[data-experiment-flask]')
    const liquid = experimentButton.querySelector<SVGPathElement>('[data-experiment-liquid]')
    const bubbles = Array.from(experimentButton.querySelectorAll<SVGCircleElement>('[data-experiment-bubble]'))
    const sparks = Array.from(experimentButton.querySelectorAll<SVGRectElement>('[data-experiment-spark]'))
    if (!experiment || !flask || !liquid || bubbles.length === 0 || sparks.length === 0) return undefined

    const media = gsap.matchMedia()

    media.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.set(experiment, { transformOrigin: '50% 50%' })
      gsap.set(flask, { svgOrigin: '29 27' })
      gsap.set(liquid, { svgOrigin: '29 25' })
      gsap.set(bubbles, { autoAlpha: 0, scale: 0.5, transformOrigin: '50% 50%' })
      gsap.set(sparks, { autoAlpha: 0.25, scale: 0.65, transformOrigin: '50% 50%' })

      const entrance = gsap.fromTo(
        experiment,
        { autoAlpha: 0, scale: 0.55, rotation: -5 },
        { autoAlpha: 1, scale: 1, rotation: 0, duration: 0.42, ease: 'back.out(2)' },
      )

      const flaskFlow = gsap.timeline({ repeat: -1, defaults: { ease: 'sine.inOut' } })
      flaskFlow
        .to(flask, { rotation: -2.2, x: -0.6, duration: 0.42 })
        .to(flask, { rotation: 2.2, x: 0.6, duration: 0.5 })
        .to(flask, { rotation: 0, x: 0, duration: 0.42 })

      const liquidFlow = gsap.timeline({ repeat: -1, defaults: { ease: 'sine.inOut' } })
      liquidFlow
        .to(liquid, { rotation: 4, x: 0.8, duration: 0.45 })
        .to(liquid, { rotation: -4, x: -0.8, duration: 0.52 })
        .to(liquid, { rotation: 0, x: 0, duration: 0.45 })

      const bubbleFlow = gsap.fromTo(
        bubbles,
        { y: 2, autoAlpha: 0.15, scale: 0.5 },
        {
          y: -14,
          autoAlpha: 0,
          scale: 1.15,
          duration: 1.15,
          stagger: { each: 0.3, repeat: -1 },
          ease: 'none',
        },
      )

      const sparkFlow = gsap.fromTo(
        sparks,
        { autoAlpha: 0.18, scale: 0.55, rotation: -35 },
        {
          autoAlpha: 1,
          scale: 1,
          rotation: 0,
          duration: 0.32,
          stagger: { each: 0.18, repeat: -1, yoyo: true },
          ease: 'sine.inOut',
        },
      )

      return () => {
        entrance.kill()
        flaskFlow.kill()
        liquidFlow.kill()
        bubbleFlow.kill()
        sparkFlow.kill()
      }
    }, rootRef)

    return () => media.revert()
  }, { dependencies: [activeChannel], scope: rootRef, revertOnUpdate: true })

  useEffect(() => {
    const root = rootRef.current
    if (!root) return undefined

    const syncIndicator = () => placeIndicator(false)
    const resizeObserver = new ResizeObserver(syncIndicator)
    resizeObserver.observe(root)
    window.addEventListener('resize', syncIndicator)

    return () => {
      resizeObserver.disconnect()
      window.removeEventListener('resize', syncIndicator)
    }
  }, [channelsKey, placeIndicator])

  return (
    <nav
      ref={rootRef}
      className={`aha-channel-row aha-category-tabs${ILLUSTRATED_CHANNELS.has(activeChannel) ? ' is-illustrated-mode' : ''}`}
      aria-label="作品频道"
    >
      <span ref={indicatorRef} className="aha-category-selection" aria-hidden="true" />
      {channels.map((channel) => {
        const isActive = activeChannel === channel
        const isGame = channel === '游戏'
        const isRecommendation = channel === '推荐'
        const isDesign = DESIGN_CHANNELS.has(channel)
        const isAi = channel === 'AI应用'
        const isProfile = channel === '个人主页'
        const isArtwork = channel === '艺术作品'
        const isExperiment = channel === '实验项目'

        return (
          <button
            ref={(node) => registerButton(channel, node)}
            className={`${isActive ? 'is-active' : ''}${isGame ? ' is-game-category' : ''}${isRecommendation ? ' is-recommendation-category' : ''}${isDesign ? ' is-design-category' : ''}${isAi ? ' is-ai-category' : ''}${isProfile ? ' is-profile-category' : ''}${isArtwork ? ' is-art-category' : ''}${isExperiment ? ' is-experiment-category' : ''}`.trim()}
            type="button"
            aria-pressed={isActive}
            onClick={() => onChange(channel)}
            key={channel}
          >
            {isGame ? <PixelGamepad /> : null}
            {isRecommendation ? <PixelRecommendation /> : null}
            {isDesign ? <PixelDesignAesthetics /> : null}
            {isAi ? <PixelAiApplication /> : null}
            {isProfile ? <PixelPersonalHomepage /> : null}
            {isArtwork ? <PixelArtwork /> : null}
            {isExperiment ? <PixelExperiment /> : null}
            <span data-category-label>{channel}</span>
          </button>
        )
      })}
    </nav>
  )
}

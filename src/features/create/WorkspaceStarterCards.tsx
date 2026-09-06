import { useRef } from 'react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'

gsap.registerPlugin(useGSAP)

export type WorkspaceStarterKind = 'app' | 'game' | 'dashboard' | 'portfolio' | 'marketing' | 'free' | 'skill' | 'method'

export type WorkspaceStarterOption = {
  id: string
  label: string
  prompt: string
  kind: WorkspaceStarterKind
}

type WorkspaceStarterCardsProps = {
  options: WorkspaceStarterOption[]
  selectedId: string
  disabled: boolean
  hidden: boolean
  onSelect: (option: WorkspaceStarterOption) => void
}

function StarterIllustration({ kind }: { kind: WorkspaceStarterKind }) {
  if (kind === 'app') {
    return (
      <svg viewBox="0 0 80 64" shapeRendering="crispEdges" role="presentation" data-starter-illustration="app">
        <g data-app-device>
          <rect className="starter-strong" x="20" y="5" width="40" height="54" />
          <rect className="starter-surface" x="23" y="8" width="34" height="48" />
          <rect className="starter-muted" x="27" y="12" width="12" height="3" />
          <rect className="starter-accent" x="45" y="11" width="3" height="3" />
          <rect className="starter-accent" x="50" y="11" width="3" height="3" />
          <g data-app-pulse>
            <rect className="starter-accent" x="27" y="23" width="5" height="3" />
            <rect className="starter-accent" x="32" y="20" width="3" height="6" />
            <rect className="starter-accent" x="35" y="16" width="3" height="10" />
            <rect className="starter-accent" x="38" y="23" width="5" height="3" />
            <rect className="starter-accent" x="43" y="20" width="3" height="6" />
            <rect className="starter-accent" x="46" y="23" width="8" height="3" />
          </g>
          <g data-app-bars>
            <rect className="starter-muted" x="27" y="45" width="5" height="7" data-app-bar />
            <rect className="starter-muted" x="35" y="40" width="5" height="12" data-app-bar />
            <rect className="starter-muted" x="43" y="36" width="5" height="16" data-app-bar />
            <rect className="starter-accent" x="51" y="31" width="3" height="21" data-app-bar />
          </g>
        </g>
        <g data-app-dumbbell>
          <rect className="starter-strong" x="27" y="31" width="26" height="3" />
          <rect className="starter-accent" x="24" y="27" width="4" height="11" />
          <rect className="starter-accent" x="20" y="29" width="4" height="7" />
          <rect className="starter-accent" x="52" y="27" width="4" height="11" />
          <rect className="starter-accent" x="56" y="29" width="4" height="7" />
        </g>
        <rect className="starter-spark" x="15" y="12" width="3" height="3" data-app-spark />
        <rect className="starter-spark" x="63" y="18" width="3" height="3" data-app-spark />
      </svg>
    )
  }

  if (kind === 'game') {
    return (
      <svg viewBox="0 0 80 64" shapeRendering="crispEdges" role="presentation" data-starter-illustration="game">
        <g data-game-tank>
          <rect className="starter-strong" x="10" y="15" width="49" height="11" />
          <rect className="starter-strong" x="10" y="38" width="49" height="11" />
          <g data-game-treads>
            <rect className="starter-muted" x="13" y="17" width="6" height="7" data-game-tread />
            <rect className="starter-muted" x="22" y="17" width="6" height="7" data-game-tread />
            <rect className="starter-muted" x="31" y="17" width="6" height="7" data-game-tread />
            <rect className="starter-muted" x="40" y="17" width="6" height="7" data-game-tread />
            <rect className="starter-muted" x="49" y="17" width="7" height="7" data-game-tread />
            <rect className="starter-muted" x="13" y="40" width="6" height="7" data-game-tread />
            <rect className="starter-muted" x="22" y="40" width="6" height="7" data-game-tread />
            <rect className="starter-muted" x="31" y="40" width="6" height="7" data-game-tread />
            <rect className="starter-muted" x="40" y="40" width="6" height="7" data-game-tread />
            <rect className="starter-muted" x="49" y="40" width="7" height="7" data-game-tread />
          </g>
          <path className="starter-accent" d="M14 24H51L60 29V35L51 40H14Z" />
          <rect className="starter-surface" x="16" y="28" width="37" height="8" />
          <g data-game-turret>
            <path className="starter-strong" d="M25 22H41L47 28V36L41 42H25L19 36V28Z" />
            <rect className="starter-accent" x="25" y="27" width="16" height="10" />
            <rect className="starter-surface" x="27" y="29" width="5" height="5" />
          </g>
          <g data-game-barrel>
            <rect className="starter-strong" x="41" y="30" width="29" height="5" />
            <rect className="starter-accent" x="68" y="28" width="6" height="9" />
          </g>
        </g>
        <rect className="starter-spark" x="75" y="30" width="4" height="5" data-game-shell />
        <g data-game-muzzle>
          <rect className="starter-spark" x="74" y="23" width="4" height="4" />
          <rect className="starter-spark" x="74" y="38" width="4" height="4" />
          <rect className="starter-spark" x="76" y="30" width="4" height="5" />
        </g>
      </svg>
    )
  }

  if (kind === 'dashboard') {
    return (
      <svg viewBox="0 0 80 64" role="presentation" data-starter-illustration="dashboard">
        <rect className="starter-surface" x="11" y="9" width="58" height="46" rx="10" />
        <path className="starter-grid" d="M20 19H60M20 31H60M20 43H60" />
        <rect className="starter-accent" x="21" y="35" width="7" height="13" rx="2" data-dashboard-bar />
        <rect className="starter-accent" x="33" y="28" width="7" height="20" rx="2" data-dashboard-bar />
        <rect className="starter-accent" x="45" y="22" width="7" height="26" rx="2" data-dashboard-bar />
        <path className="starter-strong starter-chart-line" d="M21 32L33 25L44 29L58 17" data-dashboard-line />
        <circle className="starter-spark" cx="58" cy="17" r="3" data-dashboard-dot />
      </svg>
    )
  }

  if (kind === 'portfolio') {
    return (
      <svg viewBox="0 0 80 64" shapeRendering="crispEdges" role="presentation" data-starter-illustration="portfolio">
        <rect className="starter-strong" x="7" y="7" width="66" height="50" />
        <rect className="starter-surface" x="10" y="10" width="60" height="44" />
        <rect className="starter-muted" x="10" y="10" width="60" height="8" />
        <rect className="starter-accent" x="13" y="12" width="3" height="3" />
        <rect className="starter-accent" x="18" y="12" width="3" height="3" />
        <g data-portfolio-hero>
          <rect className="starter-accent" x="14" y="22" width="13" height="13" />
          <rect className="starter-surface" x="18" y="24" width="5" height="5" />
          <rect className="starter-strong" x="16" y="30" width="9" height="3" />
          <rect className="starter-strong" x="32" y="22" width="27" height="4" />
          <rect className="starter-muted" x="32" y="29" width="21" height="3" />
          <rect className="starter-muted" x="32" y="34" width="15" height="3" />
        </g>
        <g data-portfolio-projects>
          <g data-portfolio-project>
            <rect className="starter-strong" x="14" y="41" width="14" height="9" />
            <rect className="starter-accent" x="17" y="44" width="8" height="3" />
          </g>
          <g data-portfolio-project>
            <rect className="starter-strong" x="33" y="41" width="14" height="9" />
            <rect className="starter-accent" x="36" y="44" width="8" height="3" />
          </g>
          <g data-portfolio-project>
            <rect className="starter-strong" x="52" y="41" width="14" height="9" />
            <rect className="starter-accent" x="55" y="44" width="8" height="3" />
          </g>
        </g>
        <rect className="starter-spark" x="18" y="37" width="3" height="3" data-portfolio-spark />
        <rect className="starter-spark" x="37" y="37" width="3" height="3" data-portfolio-spark />
        <rect className="starter-spark" x="56" y="37" width="3" height="3" data-portfolio-spark />
        <path className="starter-cursor" d="M64 48V59L67 56L70 62L74 60L70 54H75Z" data-portfolio-cursor />
      </svg>
    )
  }

  if (kind === 'marketing') {
    return (
      <svg viewBox="0 0 80 64" role="presentation" data-starter-illustration="marketing">
        <g data-marketing-megaphone>
          <path className="starter-accent" d="M17 27H30L52 17V47L30 37H17Z" />
          <rect className="starter-strong" x="15" y="28" width="8" height="8" rx="3" />
          <path className="starter-strong" d="M26 37H35L31 52H23Z" />
        </g>
        <path className="starter-wave" d="M57 24C61 27 61 37 57 40" data-marketing-wave />
        <path className="starter-wave" d="M63 19C70 25 70 39 63 45" data-marketing-wave />
        <circle className="starter-spark" cx="60" cy="13" r="2.5" data-marketing-spark />
        <circle className="starter-spark" cx="70" cy="30" r="2" data-marketing-spark />
      </svg>
    )
  }

  if (kind === 'free') {
    return (
      <svg viewBox="0 0 80 64" role="presentation" data-starter-illustration="free">
        <circle className="starter-surface" cx="40" cy="32" r="22" />
        <g data-free-orbit>
          <ellipse className="starter-orbit" cx="40" cy="32" rx="27" ry="13" />
          <circle className="starter-accent" cx="67" cy="32" r="4" />
          <circle className="starter-spark" cx="18" cy="25" r="3" />
        </g>
        <path className="starter-accent" d="M40 18L44 28L54 32L44 36L40 47L36 36L26 32L36 28Z" data-free-star />
        <circle className="starter-strong" cx="40" cy="32" r="3" />
      </svg>
    )
  }

  return (
    <svg viewBox="0 0 80 64" role="presentation" data-starter-illustration={kind}>
      <rect className="starter-surface" x="14" y="8" width="52" height="48" rx="12" />
      <path className="starter-accent" d="M26 23H54M26 32H49M26 41H45" />
      <path className="starter-strong" d="M55 39L60 44L52 50" />
    </svg>
  )
}

export function WorkspaceStarterCards({ options, selectedId, disabled, hidden, onSelect }: WorkspaceStarterCardsProps) {
  const rootRef = useRef<HTMLDivElement | null>(null)

  useGSAP(() => {
    const root = rootRef.current
    if (!root || hidden) return undefined
    const media = gsap.matchMedia()

    media.add('(prefers-reduced-motion: no-preference)', () => {
      const motions: Array<{ kill: () => void }> = []
      const illustration = (kind: WorkspaceStarterKind) => root.querySelector<SVGSVGElement>(`[data-starter-illustration="${kind}"]`)

      const app = illustration('app')
      if (app) {
        const device = app.querySelector('[data-app-device]')
        const pulse = app.querySelector('[data-app-pulse]')
        const bars = Array.from(app.querySelectorAll('[data-app-bar]'))
        const dumbbell = app.querySelector('[data-app-dumbbell]')
        const sparks = Array.from(app.querySelectorAll('[data-app-spark]'))
        gsap.set(bars, { transformOrigin: '50% 100%' })
        gsap.set(sparks, { autoAlpha: 0, transformOrigin: '50% 50%' })
        motions.push(gsap.to(device, { y: -1, duration: 1.4, repeat: -1, yoyo: true, ease: 'sine.inOut' }))
        motions.push(gsap.to(pulse, { x: 2, duration: 0.8, repeat: -1, yoyo: true, ease: 'steps(2)' }))
        motions.push(gsap.timeline({ repeat: -1, repeatDelay: 0.55, defaults: { ease: 'power2.inOut' } })
          .addLabel('rep')
          .to(dumbbell, { y: -5, duration: 0.34 }, 'rep')
          .to(bars, { scaleY: 0.45, duration: 0.28, stagger: 0.07 }, 'rep')
          .to(dumbbell, { y: 0, duration: 0.42, ease: 'back.out(1.8)' })
          .to(bars, { scaleY: 1, duration: 0.38, stagger: 0.07, ease: 'back.out(1.7)' }, '<-0.15')
          .fromTo(
            sparks,
            { autoAlpha: 0, scale: 0.5 },
            { autoAlpha: 1, scale: 1, duration: 0.16, stagger: 0.08, immediateRender: false },
            'rep+=0.2',
          )
          .to(sparks, { autoAlpha: 0, scale: 0.5, duration: 0.2, stagger: 0.06 }, 'rep+=0.48'))
      }

      const game = illustration('game')
      if (game) {
        const tank = game.querySelector('[data-game-tank]')
        const barrel = game.querySelector('[data-game-barrel]')
        const shell = game.querySelector('[data-game-shell]')
        const treads = Array.from(game.querySelectorAll('[data-game-tread]'))
        const muzzle = game.querySelector('[data-game-muzzle]')
        gsap.set([shell, muzzle], { autoAlpha: 0, transformOrigin: '50% 50%' })
        motions.push(gsap.to(tank, { y: -1, duration: 0.54, repeat: -1, yoyo: true, ease: 'steps(2)' }))
        motions.push(gsap.fromTo(
          treads,
          { opacity: 0.35 },
          { opacity: 1, duration: 0.16, repeat: -1, yoyo: true, stagger: { each: 0.06, from: 'end' }, ease: 'steps(1)' },
        ))
        motions.push(gsap.timeline({ repeat: -1, repeatDelay: 0.7 })
          .to(barrel, { x: -5, duration: 0.09, ease: 'power3.out' })
          .to(tank, { x: -1.5, duration: 0.09, ease: 'power3.out' }, '<')
          .fromTo(muzzle, { autoAlpha: 1, scale: 0.55 }, { autoAlpha: 0, scale: 1.35, duration: 0.22, ease: 'power2.out' }, '<')
          .fromTo(shell, { x: 0, autoAlpha: 1 }, { x: 13, autoAlpha: 0, duration: 0.34, ease: 'power1.out' }, '<0.03')
          .to(barrel, { x: 0, duration: 0.82, ease: 'power2.out' }, '>')
          .to(tank, { x: 0, duration: 0.48, ease: 'power2.out' }, '<0.14'))
      }

      const dashboard = illustration('dashboard')
      if (dashboard) {
        const bars = Array.from(dashboard.querySelectorAll('[data-dashboard-bar]'))
        const line = dashboard.querySelector('[data-dashboard-line]')
        const dot = dashboard.querySelector('[data-dashboard-dot]')
        gsap.set(bars, { transformOrigin: '50% 100%' })
        motions.push(gsap.timeline({ repeat: -1, repeatDelay: 0.35 })
          .to(bars, { scaleY: 0.35, duration: 0.32, stagger: 0.1, ease: 'power2.inOut' })
          .to(bars, { scaleY: 1, duration: 0.5, stagger: 0.1, ease: 'back.out(1.7)' }, 0.2))
        motions.push(gsap.to([line, dot], { y: -1.5, duration: 0.8, repeat: -1, yoyo: true, ease: 'sine.inOut' }))
      }

      const portfolio = illustration('portfolio')
      if (portfolio) {
        const hero = portfolio.querySelector('[data-portfolio-hero]')
        const projects = Array.from(portfolio.querySelectorAll('[data-portfolio-project]'))
        const sparks = Array.from(portfolio.querySelectorAll('[data-portfolio-spark]'))
        const cursor = portfolio.querySelector('[data-portfolio-cursor]')
        gsap.set(projects, { transformOrigin: '50% 50%' })
        gsap.set(sparks, { autoAlpha: 0, transformOrigin: '50% 50%' })
        gsap.set(cursor, { transformOrigin: '15% 15%' })
        motions.push(gsap.to(hero, { y: -1, duration: 1.15, repeat: -1, yoyo: true, ease: 'steps(2)' }))
        const portfolioTimeline = gsap.timeline({ repeat: -1, repeatDelay: 0.45, defaults: { ease: 'power2.inOut' } })
        const cursorTargets = [
          { x: -45, y: -9 },
          { x: -26, y: -9 },
          { x: -7, y: -9 },
        ]
        projects.forEach((project, index) => {
          const position = `project-${index}`
          portfolioTimeline
            .addLabel(position)
            .to(cursor, { ...cursorTargets[index], duration: 0.42 }, position)
            .to(cursor, { scale: 0.72, duration: 0.09 })
            .to(project, { y: -3, scale: 1.1, duration: 0.16 }, '<')
            .fromTo(
              sparks[index],
              { autoAlpha: 0, scale: 0.5 },
              { autoAlpha: 1, scale: 1.2, duration: 0.16, immediateRender: false },
              '<',
            )
            .to(cursor, { scale: 1, duration: 0.12 })
            .to(sparks[index], { autoAlpha: 0, scale: 0.5, duration: 0.18 }, '<')
            .to(project, { y: 0, scale: 1, duration: 0.26 }, '+=0.18')
        })
        portfolioTimeline.to(cursor, { x: 0, y: 0, duration: 0.5 })
        motions.push(portfolioTimeline)
      }

      const marketing = illustration('marketing')
      if (marketing) {
        const megaphone = marketing.querySelector('[data-marketing-megaphone]')
        const waves = Array.from(marketing.querySelectorAll('[data-marketing-wave]'))
        const sparks = Array.from(marketing.querySelectorAll('[data-marketing-spark]'))
        gsap.set(waves, { transformOrigin: '0% 50%' })
        motions.push(gsap.to(megaphone, { rotation: -2, y: -1, duration: 0.7, repeat: -1, yoyo: true, svgOrigin: '28 34', ease: 'sine.inOut' }))
        motions.push(gsap.timeline({ repeat: -1, repeatDelay: 0.35 })
          .fromTo(waves, { autoAlpha: 0.15, scale: 0.72 }, { autoAlpha: 1, scale: 1, duration: 0.55, stagger: 0.16, ease: 'power2.out' })
          .to(waves, { autoAlpha: 0.15, duration: 0.35, stagger: 0.1 }, 0.55))
        motions.push(gsap.to(sparks, { scale: 1.35, autoAlpha: 0.35, duration: 0.55, repeat: -1, yoyo: true, stagger: 0.22, transformOrigin: '50% 50%' }))
      }

      const free = illustration('free')
      if (free) {
        const orbit = free.querySelector('[data-free-orbit]')
        const star = free.querySelector('[data-free-star]')
        motions.push(gsap.to(orbit, { rotation: 360, duration: 5.5, repeat: -1, svgOrigin: '40 32', ease: 'none' }))
        motions.push(gsap.timeline({ repeat: -1, defaults: { ease: 'sine.inOut' } })
          .to(star, { scale: 1.12, rotation: 5, duration: 0.75, svgOrigin: '40 32' })
          .to(star, { scale: 0.94, rotation: -4, duration: 0.65 })
          .to(star, { scale: 1, rotation: 0, duration: 0.55 }))
      }

      return () => motions.forEach((motion) => motion.kill())
    }, root)

    return () => media.revert()
  }, { dependencies: [hidden], scope: rootRef, revertOnUpdate: true })

  return (
    <div
      ref={rootRef}
      className={`ai-editor-conversation-starters${hidden ? ' is-hidden-by-input' : ''}`}
      aria-label="开始创作"
      aria-hidden={hidden}
    >
      {options.map((option) => (
        <button
          type="button"
          className={`is-${option.kind}${selectedId === option.id ? ' is-selected' : ''}`}
          disabled={disabled || hidden}
          onClick={() => onSelect(option)}
          key={option.id}
        >
          <span className="ai-editor-conversation-starter-visual" aria-hidden="true">
            <StarterIllustration kind={option.kind} />
          </span>
          <span className="ai-editor-conversation-starter-copy">
            <span>{option.label}</span>
          </span>
        </button>
      ))}
    </div>
  )
}

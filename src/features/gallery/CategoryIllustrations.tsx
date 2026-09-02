export function PixelGamepad() {
  return (
    <span className="aha-pixel-gamepad-stage" aria-hidden="true">
      <svg className="aha-pixel-gamepad" viewBox="0 0 48 32" shapeRendering="crispEdges" data-gamepad>
        <g data-gamepad-shell>
          <path className="aha-pixel-gamepad-outline" d="M8 7H14V4H34V7H40V10H43V24H40V27H34V24H14V27H8V24H5V10H8Z" />
          <path className="aha-pixel-gamepad-body" d="M9 9H15V7H33V9H39V11H41V22H38V24H34V21H14V24H10V22H7V11H9Z" />
          <rect className="aha-pixel-gamepad-highlight" x="15" y="7" width="18" height="2" />
          <rect className="aha-pixel-gamepad-slot" x="22" y="14" width="4" height="2" />
        </g>
        <g data-gamepad-stick>
          <rect className="aha-pixel-gamepad-control-dark" x="10" y="18" width="12" height="4" />
          <rect className="aha-pixel-gamepad-stick-stem" x="15" y="12" width="2" height="7" />
          <rect className="aha-pixel-gamepad-control-dark" x="12" y="9" width="8" height="5" />
          <rect className="aha-pixel-gamepad-stick-top" x="13" y="10" width="6" height="3" />
        </g>
        <g data-game-button-a>
          <rect className="aha-pixel-gamepad-control-dark" x="30" y="11" width="7" height="7" />
          <rect className="aha-pixel-gamepad-button-a" x="31" y="12" width="5" height="5" />
        </g>
        <g data-game-button-b>
          <rect className="aha-pixel-gamepad-control-dark" x="36" y="16" width="6" height="6" />
          <rect className="aha-pixel-gamepad-button-b" x="37" y="17" width="4" height="4" />
        </g>
        <rect className="aha-pixel-gamepad-spark is-spark-one" x="3" y="5" width="3" height="3" data-game-spark />
        <rect className="aha-pixel-gamepad-spark is-spark-two" x="42" y="7" width="2" height="2" data-game-spark />
        <rect className="aha-pixel-gamepad-spark is-spark-three" x="44" y="24" width="2" height="2" data-game-spark />
      </svg>
    </span>
  )
}

export function PixelRecommendation() {
  return (
    <span className="aha-pixel-recommendation-stage" aria-hidden="true">
      <svg className="aha-pixel-recommendation" viewBox="0 0 48 32" shapeRendering="crispEdges" data-recommendation>
        <g data-recommendation-trails>
          <rect className="aha-pixel-recommendation-trail is-trail-blue" x="5" y="10" width="11" height="3" data-recommendation-trail />
          <rect className="aha-pixel-recommendation-trail is-trail-teal" x="2" y="15" width="16" height="4" data-recommendation-trail />
          <rect className="aha-pixel-recommendation-trail is-trail-coral" x="7" y="22" width="12" height="3" data-recommendation-trail />
        </g>
        <g data-recommendation-star>
          <path className="aha-pixel-recommendation-outline" d="M27 3H32V9H38V12H44V18H38V22H32V28H27V22H21V18H15V12H21V9H27Z" />
          <path className="aha-pixel-recommendation-star" d="M28 7H31V11H36V14H40V17H36V20H31V24H28V20H24V17H19V14H24V11H28Z" />
          <rect className="aha-pixel-recommendation-core" x="28" y="13" width="5" height="5" />
        </g>
        <rect className="aha-pixel-recommendation-spark is-spark-one" x="11" y="4" width="3" height="3" data-recommendation-spark />
        <rect className="aha-pixel-recommendation-spark is-spark-two" x="42" y="5" width="2" height="2" data-recommendation-spark />
        <rect className="aha-pixel-recommendation-spark is-spark-three" x="4" y="25" width="2" height="2" data-recommendation-spark />
      </svg>
    </span>
  )
}

export function PixelDesignAesthetics() {
  return (
    <span className="aha-pixel-design-stage" aria-hidden="true">
      <svg className="aha-pixel-design" viewBox="0 0 56 32" shapeRendering="geometricPrecision" data-design-canvas>
        <g data-design-frame>
          <rect className="aha-pixel-design-outline" x="3" y="3" width="50" height="26" rx="3" />
          <rect className="aha-pixel-design-surface" x="5" y="5" width="46" height="22" rx="2" />
          <path className="aha-pixel-design-grid" d="M28 6V26M6 16H50" />
        </g>
        <circle className="aha-pixel-design-circle" cx="15" cy="11" r="5" data-design-circle />
        <rect className="aha-pixel-design-square" x="34" y="7" width="9" height="9" rx="1" data-design-square />
        <path className="aha-pixel-design-triangle" d="M10 25L16 17L22 25Z" data-design-triangle />
        <rect className="aha-pixel-design-bar" x="29" y="21" width="17" height="3" rx="1.5" data-design-bar />
        <path className="aha-pixel-design-cursor" d="M47 3H53V9H51V5H47ZM3 23H5V27H9V29H3Z" data-design-cursor />
      </svg>
    </span>
  )
}

export function PixelAiApplication() {
  return (
    <span className="aha-pixel-ai-stage" aria-hidden="true">
      <svg className="aha-pixel-ai" viewBox="0 0 58 32" shapeRendering="crispEdges" data-ai-chip>
        <defs>
          <clipPath id="aha-ai-chip-clip">
            <rect x="9" y="5" width="40" height="22" rx="3" />
          </clipPath>
        </defs>
        <g data-ai-shell>
          <g className="aha-pixel-ai-pins">
            <rect x="14" y="2" width="4" height="4" data-ai-pin />
            <rect x="23" y="2" width="4" height="4" data-ai-pin />
            <rect x="32" y="2" width="4" height="4" data-ai-pin />
            <rect x="41" y="2" width="4" height="4" data-ai-pin />
            <rect x="14" y="26" width="4" height="4" data-ai-pin />
            <rect x="23" y="26" width="4" height="4" data-ai-pin />
            <rect x="32" y="26" width="4" height="4" data-ai-pin />
            <rect x="41" y="26" width="4" height="4" data-ai-pin />
            <rect x="5" y="8" width="5" height="4" data-ai-pin />
            <rect x="5" y="14" width="5" height="4" data-ai-pin />
            <rect x="5" y="20" width="5" height="4" data-ai-pin />
            <rect x="48" y="8" width="5" height="4" data-ai-pin />
            <rect x="48" y="14" width="5" height="4" data-ai-pin />
            <rect x="48" y="20" width="5" height="4" data-ai-pin />
          </g>
          <rect className="aha-pixel-ai-outline" x="8" y="4" width="42" height="24" rx="4" />
          <rect className="aha-pixel-ai-surface" x="10" y="6" width="38" height="20" rx="2" />
          <path className="aha-pixel-ai-circuit" d="M12 10H20V13H24M46 10H38V13H34M12 22H20V19H24M46 22H38V19H34M29 7V11M29 21V25" />
        </g>
        <g clipPath="url(#aha-ai-chip-clip)">
          <rect className="aha-pixel-ai-scan" x="8" y="6" width="7" height="20" data-ai-scan />
        </g>
        <g data-ai-core>
          <path className="aha-pixel-ai-core-outline" d="M29 9L36 16L29 23L22 16Z" />
          <path className="aha-pixel-ai-core" d="M29 12L33 16L29 20L25 16Z" />
          <rect className="aha-pixel-ai-core-dot" x="27" y="14" width="4" height="4" />
        </g>
        <rect className="aha-pixel-ai-signal" x="21" y="15" width="3" height="2" data-ai-signal-left />
        <rect className="aha-pixel-ai-signal" x="34" y="15" width="3" height="2" data-ai-signal-right />
        <rect className="aha-pixel-ai-signal" x="28" y="10" width="2" height="3" data-ai-signal-top />
        <rect className="aha-pixel-ai-signal" x="28" y="19" width="2" height="3" data-ai-signal-bottom />
      </svg>
    </span>
  )
}

export function PixelPersonalHomepage() {
  return (
    <span className="aha-pixel-profile-stage" aria-hidden="true">
      <svg className="aha-pixel-profile" viewBox="0 0 58 32" shapeRendering="geometricPrecision" data-profile-card>
        <rect className="aha-pixel-profile-outline" x="3" y="4" width="52" height="24" rx="4" />
        <rect className="aha-pixel-profile-surface" x="5" y="6" width="48" height="20" rx="2" />
        <rect className="aha-pixel-profile-header" x="5" y="6" width="48" height="4" rx="2" />
        <g data-profile-avatar>
          <circle className="aha-pixel-profile-avatar-head" cx="17" cy="15" r="4" />
          <path className="aha-pixel-profile-avatar-body" d="M10 25C10 20.5 12.8 18 17 18C21.2 18 24 20.5 24 25Z" />
          <g className="aha-pixel-profile-eyes" data-profile-eyes>
            <rect x="15" y="14" width="1.2" height="1.2" rx="0.4" />
            <rect x="18.3" y="14" width="1.2" height="1.2" rx="0.4" />
          </g>
        </g>
        <g data-profile-orbit>
          <rect className="aha-pixel-profile-orbit-dot is-dot-one" x="16" y="8" width="2" height="2" />
          <rect className="aha-pixel-profile-orbit-dot is-dot-two" x="25" y="16" width="2" height="2" />
          <rect className="aha-pixel-profile-orbit-dot is-dot-three" x="8" y="18" width="2" height="2" />
        </g>
        <g className="aha-pixel-profile-lines">
          <rect x="30" y="12" width="16" height="3" rx="1.5" data-profile-line />
          <rect x="30" y="17" width="20" height="2" rx="1" data-profile-line />
          <rect x="30" y="21" width="12" height="2" rx="1" data-profile-line />
        </g>
        <rect className="aha-pixel-profile-status" x="47" y="7" width="4" height="4" rx="2" data-profile-status />
      </svg>
    </span>
  )
}

export function PixelArtwork() {
  return (
    <span className="aha-pixel-art-stage" aria-hidden="true">
      <svg className="aha-pixel-art" viewBox="0 0 58 32" shapeRendering="geometricPrecision" data-art-canvas>
        <rect className="aha-pixel-art-outline" x="3" y="3" width="47" height="26" rx="4" />
        <rect className="aha-pixel-art-surface" x="5" y="5" width="43" height="22" rx="2" />
        <rect className="aha-pixel-art-stroke is-coral" x="9" y="9" width="19" height="4" rx="2" data-art-stroke />
        <rect className="aha-pixel-art-stroke is-blue" x="14" y="15" width="26" height="4" rx="2" data-art-stroke />
        <rect className="aha-pixel-art-stroke is-yellow" x="9" y="21" width="22" height="3" rx="1.5" data-art-stroke />
        <g data-art-brush>
          <path className="aha-pixel-art-brush-outline" d="M44 2L48 5L36 23L32 20Z" />
          <path className="aha-pixel-art-brush-handle" d="M44 4L46 5.5L35 21L33.5 20Z" />
          <path className="aha-pixel-art-brush-tip" d="M32 20L36 23L31 27L28 26Z" />
        </g>
        <rect className="aha-pixel-art-drop is-drop-one" x="51" y="8" width="3" height="3" rx="1" data-art-drop />
        <rect className="aha-pixel-art-drop is-drop-two" x="52" y="16" width="2" height="2" rx="1" data-art-drop />
        <rect className="aha-pixel-art-drop is-drop-three" x="49" y="24" width="3" height="3" rx="1" data-art-drop />
      </svg>
    </span>
  )
}

export function PixelExperiment() {
  return (
    <span className="aha-pixel-experiment-stage" aria-hidden="true">
      <svg className="aha-pixel-experiment" viewBox="0 0 58 32" shapeRendering="geometricPrecision" data-experiment>
        <g data-experiment-flask>
          <path className="aha-pixel-experiment-outline" d="M22 2H36V6H34V13L44 25V28H42V30H16V28H14V25L24 13V6H22Z" />
          <path className="aha-pixel-experiment-glass" d="M26 6H32V14L40 25V27H18V25L26 14Z" />
          <path className="aha-pixel-experiment-liquid" d="M20 22C24 19 28 24 32 21C35 19 37 21 39 23L41 26H17Z" data-experiment-liquid />
          <rect className="aha-pixel-experiment-neck" x="25" y="3" width="8" height="3" />
        </g>
        <circle className="aha-pixel-experiment-bubble is-bubble-one" cx="25" cy="23" r="2" data-experiment-bubble />
        <circle className="aha-pixel-experiment-bubble is-bubble-two" cx="31" cy="21" r="1.5" data-experiment-bubble />
        <circle className="aha-pixel-experiment-bubble is-bubble-three" cx="35" cy="24" r="1" data-experiment-bubble />
        <rect className="aha-pixel-experiment-spark is-spark-one" x="7" y="9" width="3" height="3" data-experiment-spark />
        <rect className="aha-pixel-experiment-spark is-spark-two" x="48" y="6" width="2" height="2" data-experiment-spark />
        <rect className="aha-pixel-experiment-spark is-spark-three" x="49" y="22" width="3" height="3" data-experiment-spark />
      </svg>
    </span>
  )
}

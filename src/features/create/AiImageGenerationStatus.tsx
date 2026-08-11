import './AiImageGenerationStatus.css'

export type AiImageGenerationStatusState = 'generating' | 'failed'

export function AiImageGenerationStatus({
  state,
  detail,
}: {
  state: AiImageGenerationStatusState
  detail?: string
}) {
  const text = state === 'failed' ? '图片生成失败' : '正在生成图片'

  return (
    <section
      className={`ai-image-generation-status is-${state}`}
      role="status"
      aria-live="polite"
      aria-label={state === 'failed' && detail ? `${text}：${detail}` : text}
      title={state === 'failed' ? detail : undefined}
    >
      <div className="ai-image-generation-artboard" aria-hidden="true">
        <svg className="ai-image-generation-scene" viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice">
          <rect className="ai-image-generation-sky" width="800" height="500" />
          <circle className="ai-image-generation-sun" cx="608" cy="112" r="58" />
          <path className="ai-image-generation-mountain-back" d="M0 310 155 168l96 95 92-118 160 165 93-95 204 165v120H0Z" />
          <path className="ai-image-generation-mountain-front" d="M0 355 150 244l96 76 138-111 180 147 104-84 132 103v125H0Z" />
          <path className="ai-image-generation-lake" d="M0 338c142 26 229-13 366 5 151 20 286-13 434 14v143H0Z" />
          <path className="ai-image-generation-shore" d="M0 403c175-38 298 8 443-18 121-21 235 10 357-5v120H0Z" />
          <g transform="translate(475 294)">
            <rect className="ai-image-generation-cabin" x="0" y="43" width="123" height="82" rx="3" />
            <path className="ai-image-generation-roof" d="m-13 52 75-57 77 57Z" />
            <rect className="ai-image-generation-window" x="26" y="69" width="25" height="30" rx="2" />
            <rect className="ai-image-generation-window" x="74" y="69" width="25" height="30" rx="2" />
          </g>
          <path className="ai-image-generation-tree" d="M102 358h27l-4-42h25l-34-94-35 94h25Zm77 23h24l-4-37h22l-30-85-32 85h23Z" />
          <path className="ai-image-generation-tree" d="M677 383h27l-4-44h25l-35-96-36 96h27Zm65 13h22l-3-33h19l-27-73-28 73h20Z" />
        </svg>
        <div className="ai-image-generation-color-wash" />
        <div className="ai-image-generation-light-sweep" />
        <div className="ai-image-generation-grain" />
        <div className="ai-image-generation-edge-glow" />
        <div className="ai-image-generation-center-status"><span>{text}</span></div>
      </div>
    </section>
  )
}

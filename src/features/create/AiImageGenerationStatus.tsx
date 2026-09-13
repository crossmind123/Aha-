import { RemixAmbientLight } from '../../components/RemixAmbientLight'
import './AiImageGenerationStatus.css'

export type AiImageGenerationStatusState = 'queued' | 'generating' | 'failed'

export function AiImageGenerationStatus({
  state,
  detail,
}: {
  state: AiImageGenerationStatusState
  detail?: string
}) {
  const text = state === 'failed' ? '图片生成失败' : state === 'queued' ? '图片排队中' : '正在生成图片'

  return (
    <section
      className={`ai-image-generation-status is-${state}`}
      role="status"
      aria-live="polite"
      aria-label={detail ? `${text}：${detail}` : text}
      title={detail || undefined}
    >
      <RemixAmbientLight />
      <div className="ai-image-generation-artboard" aria-hidden="true">
        <div className="ai-image-generation-frame">
          <i />
          <i />
          <i />
          <i />
        </div>
        <div className="ai-image-generation-center-status"><span>{text}</span></div>
      </div>
      {detail ? <p className="ai-image-generation-detail">{detail}</p> : null}
    </section>
  )
}

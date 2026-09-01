import { RectangleHorizontal, RectangleVertical } from 'lucide-react'

export type WorkPreviewViewport = 'desktop' | 'mobile-portrait' | 'mobile-landscape'

type WorkPreviewViewportControlsProps = {
  value: WorkPreviewViewport
  onChange: (viewport: WorkPreviewViewport) => void
}

export function WorkPreviewViewportControls({ value, onChange }: WorkPreviewViewportControlsProps) {
  function toggle(viewport: Exclude<WorkPreviewViewport, 'desktop'>) {
    onChange(value === viewport ? 'desktop' : viewport)
  }

  return (
    <div className="aha-work-preview-mode-controls" aria-label="手机预览方向">
      <button
        type="button"
        className={value === 'mobile-portrait' ? 'is-active' : ''}
        aria-label="切换至手机竖屏"
        aria-pressed={value === 'mobile-portrait'}
        onClick={() => toggle('mobile-portrait')}
      >
        <RectangleVertical size={18} aria-hidden="true" />
        <span className="ai-editor-toolbar-tooltip">切换至手机竖屏</span>
      </button>
      <button
        type="button"
        className={value === 'mobile-landscape' ? 'is-active' : ''}
        aria-label="切换至手机横屏"
        aria-pressed={value === 'mobile-landscape'}
        onClick={() => toggle('mobile-landscape')}
      >
        <RectangleHorizontal size={18} aria-hidden="true" />
        <span className="ai-editor-toolbar-tooltip">切换至手机横屏</span>
      </button>
    </div>
  )
}

import { BadgeCheck } from 'lucide-react'

type CreatorCertificationBadgeProps = {
  showTooltip?: boolean
  variant?: 'label' | 'icon'
}

export function CreatorCertificationBadge({ showTooltip = false, variant = 'label' }: CreatorCertificationBadgeProps) {
  const iconVariant = variant === 'icon'
  return (
    <span
      className={`aha-creator-certification-badge${iconVariant ? ' is-icon' : ''}${showTooltip ? ' has-toolbar-tooltip' : ''}`}
      title={showTooltip ? undefined : '宝藏创作者'}
      aria-label="宝藏创作者"
      tabIndex={showTooltip ? 0 : undefined}
    >
      {iconVariant ? <BadgeCheck aria-hidden="true" /> : <span className="aha-creator-certification-label">宝藏创作者</span>}
      {showTooltip ? <span className="ai-editor-toolbar-tooltip">宝藏创作者</span> : null}
    </span>
  )
}

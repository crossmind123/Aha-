type SendSpinnerProps = {
  className?: string
  label?: string
  showLabel?: boolean
}

export function SendSpinner({ className = '', label = '正在发送', showLabel = false }: SendSpinnerProps) {
  const classes = ['send-spinner-wrap', showLabel ? 'has-label' : '', className].filter(Boolean).join(' ')

  return (
    <span className={classes} role="status" aria-live="polite" aria-label={label}>
      <span className="send-spinner" aria-hidden="true">
        {Array.from({ length: 10 }, (_, index) => (
          <span key={index} />
        ))}
      </span>
      {showLabel ? <span className="send-spinner-label">{label}</span> : null}
    </span>
  )
}

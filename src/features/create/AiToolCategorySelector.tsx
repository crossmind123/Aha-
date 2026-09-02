import type { AiToolGalleryTag } from '../../lib/aiWorkspaceApi'
import { useAiToolCategories } from '../../hooks/useAiToolCategories'
import { toUserError } from '../../lib/userError'

export function AiToolCategorySelector({
  value,
  disabled = false,
  onChange,
}: {
  value: AiToolGalleryTag | ''
  disabled?: boolean
  onChange: (value: AiToolGalleryTag) => void
}) {
  const directory = useAiToolCategories()

  return (
    <fieldset className="ai-publish-tags" disabled={disabled}>
      <legend>分类</legend>
      {directory.loading ? <p className="ai-publish-directory-state">正在读取分类</p> : null}
      {directory.error ? (
        <p className="ai-publish-directory-state is-error">
          <span>{toUserError(directory.error).message}</span>
          <button type="button" onClick={directory.retry}>重试</button>
        </p>
      ) : null}
      <div role="radiogroup" aria-label="AI 应用分类">
        {directory.categories.map((option) => {
          const active = value === option.id
          return (
            <button
              type="button"
              role="radio"
              aria-checked={active}
              className={active ? 'is-active' : ''}
              onClick={() => onChange(option.id as AiToolGalleryTag)}
              key={option.id}
            >
              <span>{option.name}</span>
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

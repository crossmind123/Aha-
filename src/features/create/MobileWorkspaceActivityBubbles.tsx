import { FilePenLine, Loader2, MessageCircle, Terminal } from 'lucide-react'

export type MobileWorkspaceActivityBubble = {
  id: string
  kind: 'assistant' | 'command' | 'status'
  text: string
  active?: boolean
  statusMode?: 'thinking' | 'image' | 'file' | 'progress' | 'error'
}

type MobileWorkspaceActivityBubblesProps = {
  items: MobileWorkspaceActivityBubble[]
  fading: boolean
}

function normalizeBubbleText(value: string) {
  return value
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[`#>*_~\[\]()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function ActivityIcon({ item }: { item: MobileWorkspaceActivityBubble }) {
  if (item.active) return <Loader2 className="ai-editor-spinner" size={15} aria-hidden="true" />
  if (item.kind === 'assistant') return <MessageCircle size={15} aria-hidden="true" />
  if (item.kind === 'command') return <Terminal size={15} aria-hidden="true" />
  return <FilePenLine size={15} aria-hidden="true" />
}

export function MobileWorkspaceActivityBubbles({ items, fading }: MobileWorkspaceActivityBubblesProps) {
  if (!items.length) return null

  return (
    <section
      className={`ai-editor-mobile-activity-bubbles${fading ? ' is-fading' : ''}`}
      aria-live="polite"
      aria-label="AI 实时动态"
    >
      {items.slice(-2).map((item) => (
        <div className={`ai-editor-mobile-activity-bubble is-${item.kind}${item.statusMode ? ` is-${item.statusMode}` : ''}`} key={item.id}>
          <span className="ai-editor-mobile-activity-icon">
            <ActivityIcon item={item} />
          </span>
          <span>{normalizeBubbleText(item.text)}</span>
        </div>
      ))}
    </section>
  )
}

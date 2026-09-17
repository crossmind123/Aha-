import { useEffect, useRef, useState } from 'react'
import { Ellipsis, Trash2 } from 'lucide-react'
import { GalleryInspirationMetric, GalleryWorkCard } from '../gallery/GalleryWorkCard'

type Work = {
  detailRoute: string
  title: string
  imageUrl?: string | null
  source: string
  authorAvatarUrl: string | null
  aiTreasureEngineer: boolean
  likes: number
  comments: number
  consumedLychee?: number
  canRemix?: boolean
}

export function ProfileWorkCard({ item, ownWork, busy, actionsDisabled, onOpen, onDelete }: {
  item: Work
  ownWork: boolean
  busy: boolean
  actionsDisabled: boolean
  onOpen: () => void
  onDelete: () => void
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!menuOpen) return
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !menuRef.current?.contains(event.target)) setMenuOpen(false)
    }
    const closeEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setMenuOpen(false); menuRef.current?.querySelector('button')?.focus() }
    }
    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('keydown', closeEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOutside)
      document.removeEventListener('keydown', closeEscape)
    }
  }, [menuOpen])
  return <article className="profile-work-card" aria-busy={busy}>
    <GalleryWorkCard title={item.title} cover={item.imageUrl} author={item.source}
      avatar={item.authorAvatarUrl} certified={item.aiTreasureEngineer} creatorBadgeIcon
      favorites={item.likes} comments={item.comments} canRemix={item.canRemix}
      inspiration={<GalleryInspirationMetric value={item.consumedLychee ?? 0} />}
      renderLink={(className, children) => <a href={item.detailRoute} target="_blank" rel="noreferrer" className={className}
        onClick={(event) => { if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && event.button === 0) { event.preventDefault(); onOpen() } }}
      >{children}</a>}
    />
    {ownWork ? <div className={`profile-work-menu${menuOpen ? ' is-open' : ''}`} ref={menuRef}>
      <button className="profile-work-menu-trigger" type="button" aria-label={`${item.title}的更多操作`} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}><Ellipsis size={19} /></button>
      {menuOpen ? <div className="profile-work-menu-panel"><button type="button" disabled={actionsDisabled} onClick={() => { setMenuOpen(false); onDelete() }}><Trash2 size={15} />删除作品</button></div> : null}
    </div> : null}
  </article>
}

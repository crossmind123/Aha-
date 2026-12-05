import { lazy, useState, type MouseEvent } from 'react'
import { MapPin } from 'lucide-react'
import { noviceVillageEvent, noviceVillageHref, noviceVillageRegistrationHref, prizePool, winnerCount } from './noviceVillageEvent'
import './ActivityIntroductionPage.css'

const NoviceVillageDetail = lazy(() => import('./NoviceVillageDetail'))
const filters = [
  ['all', '所有'], ['registration', '正在报名'], ['started', '已开始'], ['ended', '已结束'],
] as const
type ActivityFilter = (typeof filters)[number][0]

const pastActivities = [
  { id: 'founders-chat', category: '创业交流', title: '大湾区 Founders Chat', date: '11 月 20 日', venue: '深圳欢乐海岸 · Blend Social', cover: 'founders-chat/assets/listening-room.jpg' },
  { id: 'baidu-workshop', category: '校园工作坊', title: '百度搭子 × Aha · AI 短视频内容 Workshop', date: '11 月 4 日', venue: '深圳大学 · 汇星楼 2 号报告厅', cover: 'baidu-cover.jpg' },
  { id: 'trae-campus', category: '校园工作坊', title: 'TRAE on Campus · AI 编程实践', date: '9 月 28–29 日', venue: '深圳大学 · 粤海与丽湖校区', cover: 'trae-cover.jpg' },
] as const

function ActivityCover({ cover }: { cover?: string }) {
  return <div className="activity-directory-cover">
    {cover ? <img className="activity-directory-photo" src={`/activity-recaps/${cover}`} alt="" loading="lazy" decoding="async" />
      : <img className="activity-directory-logo" src="/aha-logo-horizontal-night.svg" alt="" loading="lazy" decoding="async" />}
  </div>
}

export default function ActivityIntroductionPage({ search, navigate }: { search: string; navigate: (path: string) => void }) {
  const [filter, setFilter] = useState<ActivityFilter>('all')
  const params = new URLSearchParams(search)
  const selectedId = params.get('recap')
  const selected = pastActivities.find((event) => event.id === selectedId)
  const showUpcoming = filter === 'all' || filter === 'registration'
  const visibleRecaps = filter === 'all' || filter === 'ended' ? pastActivities : []

  function follow(event: MouseEvent<HTMLAnchorElement>) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    navigate(event.currentTarget.getAttribute('href')!)
  }

  if (params.get('event') === noviceVillageEvent.id) return <NoviceVillageDetail onBack={follow} />

  if (selected) return <main className="activity-recap-page">
    <div className="activity-recap-toolbar">
      <a className="activity-directory-button" href="/activity" onClick={follow}>← 返回活动列表</a>
    </div>
    <iframe key={selected.id} className="activity-recap-frame" src={`/activity-recaps/${selected.id}/index.html`}
      title={`${selected.title}活动回顾`} sandbox="allow-scripts" />
  </main>

  return <main className="activity-introduction">
    <h1>活动</h1>
    <nav className="activity-directory-filters" aria-label="按活动状态筛选">
      {filters.map(([id, label]) => <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</button>)}
    </nav>
    {showUpcoming || visibleRecaps.length ? (
      <div className="activity-directory-grid" aria-label="活动列表">
        {showUpcoming && <article className="activity-directory-card activity-directory-card-link activity-directory-upcoming">
          <ActivityCover />
          <div className="activity-directory-body">
            <div className="activity-directory-labels">
              <span className="activity-directory-status" data-open="true">{noviceVillageEvent.status}</span>
              <span className="activity-directory-category">{noviceVillageEvent.category}</span>
            </div>
            <h2><a className="activity-directory-card-overlay" href={noviceVillageHref} onClick={follow}>{noviceVillageEvent.listTitle}</a></h2>
            <p><strong>总奖金 {prizePool.toLocaleString('zh-CN')} 元</strong>，共 {winnerCount} 个获奖名额，冠军奖金 {noviceVillageEvent.awards[0].amount.toLocaleString('zh-CN')} 元。</p>
            <div className="activity-directory-meta">
              <p>{noviceVillageEvent.listTime}</p>
              <p><MapPin size={16} aria-hidden="true" />{noviceVillageEvent.listVenue}</p>
              {noviceVillageRegistrationHref ? <a className="activity-directory-button activity-directory-registration" href={noviceVillageRegistrationHref} target="_blank" rel="noreferrer" onClick={(event) => event.stopPropagation()}>报名</a>
                : <a className="activity-directory-button activity-directory-registration" href={noviceVillageHref} onClick={follow}>报名</a>}
            </div>
          </div>
        </article>}
        {visibleRecaps.map((event) => (
          <a className="activity-directory-card activity-directory-card-link" key={event.id}
            href={`/activity?recap=${event.id}`} onClick={follow}>
            <ActivityCover cover={'cover' in event ? event.cover : undefined} />
            <div className="activity-directory-body">
              <div className="activity-directory-labels">
                <span className="activity-directory-status">已结束</span>
                <span className="activity-directory-category">{event.category}</span>
              </div>
              <h2>{event.title}</h2>
              <div className="activity-directory-meta"><p>{event.date}</p><p><MapPin size={16} aria-hidden="true" />{event.venue}</p></div>
            </div>
          </a>
        ))}
      </div>
    ) : <p className="activity-directory-empty" role="status">目前没有进行中的活动。</p>}
  </main>
}

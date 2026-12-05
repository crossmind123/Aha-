import { useState, type MouseEventHandler } from 'react'
import { noviceVillageRegistrationHref, noviceVillageEvent as event, prizePool, winnerCount } from './noviceVillageEvent'
import './NoviceVillageDetail.css'

export default function NoviceVillageDetail({ onBack }: { onBack: MouseEventHandler<HTMLAnchorElement> }) {
  const [showNotice, setShowNotice] = useState(false)
  return <main className="activity-introduction novice-village-detail">
    <a className="activity-directory-button" href="/activity" onClick={onBack}>← 返回活动列表</a>
    <header className="novice-event-panel novice-event-hero">
      <div className="activity-directory-labels">
        <span className="activity-directory-status" data-open="true">{event.status}</span>
        <span className="activity-directory-category">{event.category}</span>
      </div>
      <h1>{event.title}</h1>
      <p>{event.subtitle}</p>
      <dl className="novice-event-info">{event.info.map(([label, value]) => <div key={label}>
        <dt>{label}</dt><dd>{value}</dd>
      </div>)}</dl>
      <div className="novice-event-actions">
        {noviceVillageRegistrationHref ? <a className="activity-directory-button novice-event-primary" href={noviceVillageRegistrationHref} target="_blank" rel="noreferrer">立即报名</a>
          : <button className="activity-directory-button novice-event-primary" type="button" onClick={() => setShowNotice(true)}>立即报名</button>}
        <button className="activity-directory-button" type="button" onClick={() => {
          const target = document.getElementById('novice-village-awards')
          target?.focus({ preventScroll: true })
          target?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
        }}>查看评奖标准</button>
      </div>
      {showNotice && <p className="novice-event-notice" role="status">{event.registrationNotice}</p>}
    </header>

    <section aria-labelledby="novice-event-timeline">
      <h2 id="novice-event-timeline">9 天活动流程</h2>
      <ol className="novice-event-timeline">{event.timeline.map(([title, date, description]) => <li className="novice-event-panel" key={title}>
        <span>{date}</span><h3>{title}</h3><p>{description}</p>
      </li>)}</ol>
      <details className="novice-event-panel novice-event-agenda">
        <summary>12 月 12 日开村仪式完整议程</summary>
        <dl>{event.agenda.map(([time, title]) => <div key={time}><dt>{time}</dt><dd>{title}</dd></div>)}</dl>
      </details>
    </section>

    <section id="novice-village-awards" tabIndex={-1} aria-labelledby="novice-event-awards-title">
      <h2 id="novice-event-awards-title">奖金池与评选标准</h2>
      <div className="novice-event-panel">
        <p className="novice-event-prize"><strong>{prizePool.toLocaleString('zh-CN')} 元现金奖金池</strong> · 共 {winnerCount} 个获奖名额</p>
        <ul className="novice-event-awards">{event.awards.map(({ title, winners, amount, basis }) => <li key={title}>
          <strong>{title}</strong><span>{winners} 名 · {amount.toLocaleString('zh-CN')} 元／名</span>{basis && <p>{basis}</p>}
        </li>)}</ul>
        <p>{event.selection}</p>
        <h3>专业评审维度（满分 100 分）</h3>
        <div className="novice-event-criteria">{event.criteria.map(({ title, weight, description }) => <article key={title}>
          <h4>{title}</h4><p>{weight}%</p>
          <progress max={100} value={weight} aria-label={`${title}占比`} />
          <p>{description}</p>
        </article>)}</div>
        <h3>作品提交与人气说明</h3>
        <p>{event.submission}</p>
      </div>
    </section>
  </main>
}

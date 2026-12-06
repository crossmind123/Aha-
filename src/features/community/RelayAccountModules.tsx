import { relayMoney, relayPaidMoney } from '../../lib/relayMoney'
import { modelProduct, relayPoints, sourceName, usageSource } from '../../lib/relayProducts'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  createRelayKey, deleteRelayKey, fetchRelayKeys, fetchRelayModels, fetchRelayOrders, fetchRelayRedemptions, fetchRelayReferral,
  fetchRelayUsage, fetchSubscriptionOrders, redeemComputeCode, relayHttpsUrl, relaySite, relayUserError,
  type RelayModel, type RelayOrder, type RelayPage, type RelayProduct, type RelayRedemption, type RelayReferral,
} from '../../lib/communityComputeApi'
import type { UserError } from '../../lib/userError'
import { RelayInlineError, RelayOrderCard, relayDate, relayOrderStatus } from './RelayOrderCard'

const numberFormat = new Intl.NumberFormat('zh-CN')
export const relayNumber = (value?: number | null) => value != null && Number.isFinite(value) ? numberFormat.format(value) : '—'

const modelCopy: Record<string, [string, string]> = {
  'deepseek-v4.1-flash-1017': ['DeepSeek V4.1 Flash', '适合日常问答、代码辅助和批量文本处理。'],
  'glm-5.3': ['GLM-5.3', '适合复杂指令、长文撰写和需要多步分析的任务。'],
  'glm-5.3-flash': ['GLM-5.3 Flash', '适合摘要、分类和高频交互。'],
  hy4: ['混元 Hy4', '适合中文对话、内容创作和文档分析。'],
  'hy4-flash': ['混元 Hy4 Flash', '适合短文本改写、信息提取和实时问答。'],
}

function RelayModelCards({ models }: { models: RelayModel[] }) {
  const [choice, setChoice] = useState('')
  const groups = new Map(models.map((model) => [String(model.group_id), model]))
  const current = groups.has(choice) ? choice : String(models.find((model) => modelProduct(model) === 'wallet')?.group_id ?? models[0]?.group_id)
  const cards = new Map(models.filter((model) => String(model.group_id) === current).map((model) => [model.id, model]))
  return <section aria-label="可用模型" className="relay-stack">
    <label className="community-field">查看计价来源<select value={current} onChange={(event) => setChoice(event.target.value)}>
      {[...groups].map(([id, model]) => <option key={id} value={id}>{sourceName(modelProduct(model))} · {model.group_name}</option>)}
    </select></label>
    <p>当前每 100 万 Token 的算力点数。输入、输出和命中缓存分别计价，按量钱包每 2,000 点折合 ¥1。</p>
    <div className="relay-shop-grid">{[...cards.values()].map((model) => {
      const copy = modelCopy[model.id.toLowerCase()]
      const price = model.points_per_million
      return <article key={model.id} className="relay-model-card">
        <h3>{copy?.[0] || model.display_name || model.id}</h3><code>{model.id}</code>
        {copy && <p>{copy[1]}</p>}
        {price && price.input != null && price.output != null ? <dl className="relay-model-rates">
          <div><dt>输入</dt><dd>{relayPoints(price.input)}</dd></div>
          <div><dt>输出</dt><dd>{relayPoints(price.output)}</dd></div>
          {price.cached_input != null && <div><dt>命中缓存</dt><dd>{relayPoints(price.cached_input)}</dd></div>}
        </dl> : <p>此模型的计价请查看使用记录。</p>}
      </article>
    })}</div>
  </section>
}

function useRelayPage<T>(loader: (page: number, signal: AbortSignal) => Promise<RelayPage<T>>) {
  const [page, setPage] = useState(1)
  const [data, setData] = useState<RelayPage<T> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<UserError | null>(null)
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    const request = new AbortController()
    setLoading(true)
    setError(null)
    loader(page, request.signal).then(
      (value) => {
        if (request.signal.aborted) return
        setData(value)
        setLoading(false)
      },
      (reason) => {
        if (request.signal.aborted) return
        setData(null)
        setError(relayUserError(reason, '暂时无法读取记录。'))
        setLoading(false)
      },
    )
    return () => request.abort()
  }, [loader, page, revision])
  return { page, data, loading, error, setPage, refresh: () => setRevision((value) => value + 1) }
}

function RelayPagination({ page, pages, disabled, onPage }: { page: number; pages: number; disabled: boolean; onPage: (value: number) => void }) {
  return <div className="relay-actions">
    <button className="community-button" type="button" disabled={disabled || page <= 1} onClick={() => onPage(page - 1)}>上一页</button>
    <span>第 {page} 页，共 {Math.max(pages, 1)} 页</span>
    <button className="community-button" type="button" disabled={disabled || page >= pages} onClick={() => onPage(page + 1)}>下一页</button>
  </div>
}

export function RelayUsageModule() {
  const [filters, setFilters] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState('')
  const load = useCallback((page: number, signal: AbortSignal) => fetchRelayUsage(page, signal, filters), [filters])
  const list = useRelayPage(load)
  return <section className="relay-card">
    <h2>使用记录</h2>
    <form className="community-filters" onSubmit={(event) => {
      event.preventDefault()
      const form = new FormData(event.currentTarget)
      const start = String(form.get('start_date') ?? '')
      const end = String(form.get('end_date') ?? '')
      const model = String(form.get('model') ?? '').trim()
      if (Boolean(start) !== Boolean(end) || (start && start > end)) {
        setFormError('请填写完整的起止日期，并确保开始日期早于或等于结束日期。')
        return
      }
      setFormError('')
      list.setPage(1)
      setFilters({ ...(start && end ? { start_date: start, end_date: end } : {}), ...(model ? { model } : {}) })
    }}>
      <label className="community-field">开始日期<input type="date" name="start_date" /></label>
      <label className="community-field">结束日期<input type="date" name="end_date" /></label>
      <label className="community-field">请求模型<input type="search" name="model" /></label>
      <button className="community-button" type="submit">筛选</button>
      <button className="community-button" type="reset" onClick={() => { setFormError(''); list.setPage(1); setFilters({}) }}>清空筛选</button>
    </form>
    <p>日期范围按北京时间计算，包含起止日期。留空查看全部记录。</p>
    {formError ? <p role="alert">{formError}</p> : null}
    {list.error ? <RelayInlineError error={list.error} /> : null}
    {list.loading ? <p role="status">正在读取使用记录。</p> : null}
    {list.data ? <>
      <div className="compute-table-wrap" tabIndex={0} role="region" aria-label="使用记录表格">
        <table className="compute-table">
          <thead><tr><th scope="col">调用时间</th><th scope="col">模型</th><th scope="col">扣费来源</th><th scope="col">实扣算力</th><th scope="col">输入 Token</th><th scope="col">输出 Token</th><th scope="col">写入缓存</th><th scope="col">读取缓存</th></tr></thead>
          <tbody>{list.data.items.map((item) => <tr key={item.id}>
            <td>{relayDate(item.created_at)}</td><th scope="row">{item.model}{item.response_model && item.response_model !== item.model ? <small>实际响应 {item.response_model}</small> : null}</th>
            <td><span className="relay-source-tag" data-source={usageSource(item)}>{sourceName(usageSource(item))}</span>
              {item.billing_group_name ? <small>{item.billing_group_name}</small> : item.billing_type === 1 && item.subscription_id ? <small>权益 #{item.subscription_id}</small> : null}</td>
            <td title={item.charged_points != null ? `${item.charged_points.toLocaleString('zh-CN', { maximumFractionDigits: 8 })} 点` : undefined}>{relayPoints(item.charged_points)}{item.billing_type === 0 ? <small>{relayMoney(item.actual_cost, 'CNY')}</small> : null}</td>
            <td>{relayNumber(item.input_tokens)}</td><td>{relayNumber(item.output_tokens)}</td><td>{relayNumber(item.cache_creation_tokens)}</td><td>{relayNumber(item.cache_read_tokens)}</td>
          </tr>)}{list.data.items.length === 0 ? <tr><td colSpan={8}>暂无符合条件的使用记录。</td></tr> : null}</tbody>
        </table>
      </div>
      <RelayPagination page={list.page} pages={list.data.pages} disabled={list.loading} onPage={list.setPage} />
    </> : null}
  </section>
}

export function RelayOrdersModule({ revision, subscription, onSwitch, onOrderChange }: { revision: number; subscription: boolean; onSwitch: (value: boolean) => void; onOrderChange: (order: RelayOrder) => void }) {
  const load = useCallback((page: number, signal: AbortSignal) => {
    void revision
    return (subscription ? fetchSubscriptionOrders : fetchRelayOrders)(page, signal)
  }, [revision, subscription])
  const list = useRelayPage(load)
  const [orderId, setOrderId] = useState('')
  return <section className="relay-stack">
    <div className="relay-card">
      <h2>我的订单</h2>
      <div className="relay-actions" role="group" aria-label="订单类型">
        <button className="community-button" aria-pressed={!subscription} onClick={() => onSwitch(false)}>钱包充值</button>
        <button className="community-button" aria-pressed={subscription} onClick={() => onSwitch(true)}>流量包与 Token Plan</button>
      </div>
      {list.error ? <RelayInlineError error={list.error} /> : null}
      {list.loading ? <p role="status">正在读取订单。</p> : null}
      {list.data ? <>
        <div className="compute-table-wrap" tabIndex={0} role="region" aria-label="订单表格">
          <table className="compute-table">
            <thead><tr><th scope="col">订单号</th><th scope="col">金额</th><th scope="col">{subscription ? '权益期限' : '到账面额'}</th><th scope="col">状态</th><th scope="col">操作</th></tr></thead>
            <tbody>{list.data.items.map((order) => <tr key={order.order_id}>
              <th scope="row">{order.order_id}</th><td>{relayPaidMoney(order.pay_amount, order.pay_currency)}</td><td>{subscription ? `${sourceName(order.product_type ?? 'subscription')} · ${order.validity_days} 天` : relayMoney(order.credit_amount, order.balance_unit)}</td><td>{relayOrderStatus(order.status)}</td>
              <td><button className="community-button" type="button" onClick={() => setOrderId(String(order.order_id))}>查询订单</button></td>
            </tr>)}{list.data.items.length === 0 ? <tr><td colSpan={5}>暂无此类订单。</td></tr> : null}</tbody>
          </table>
        </div>
        <RelayPagination page={list.page} pages={list.data.pages} disabled={list.loading} onPage={list.setPage} />
      </> : null}
      <button className="community-button" type="button" onClick={list.refresh}>刷新订单列表</button>
    </div>
    {orderId ? <div className="relay-stack">
      <RelayOrderCard key={orderId} orderId={orderId} subscription={subscription} onUpdate={onOrderChange} />
      <button className="community-button" type="button" onClick={() => setOrderId('')}>关闭订单详情</button>
    </div> : null}
  </section>
}

function redemptionValue(item: RelayRedemption) {
  return item.type === 'balance' ? relayMoney(item.value) : `${item.type} ${relayNumber(item.value)}`
}

export function RelayRedeemModule({ enabled, onRedeemed }: { enabled: boolean; onRedeemed: () => void }) {
  const list = useRelayPage(fetchRelayRedemptions)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<UserError | null>(null)
  const [redeemed, setRedeemed] = useState<RelayRedemption>()
  const pending = useRef<AbortController | null>(null)
  useEffect(() => () => pending.current?.abort(), [])

  async function redeem() {
    if (!enabled || !code.trim() || pending.current) return
    const request = new AbortController()
    pending.current = request
    setError(null)
    setRedeemed(undefined)
    setBusy(true)
    try {
      const item = await redeemComputeCode(code.trim(), request.signal)
      if (request.signal.aborted) return
      setRedeemed(item)
      setCode('')
      list.setPage(1)
      list.refresh()
      onRedeemed()
    } catch (reason) {
      if (request.signal.aborted) return
      const detail = relayUserError(reason, '兑换暂未完成。')
      setError(detail)
      if (detail.status === null || (detail.status ?? 0) >= 500) {
        list.refresh()
        onRedeemed()
      }
    } finally {
      if (pending.current === request) pending.current = null
      if (!request.signal.aborted) setBusy(false)
    }
  }

  return <section className="relay-card">
    <h2>兑换算力</h2>
    {enabled ? <form className="community-filters" onSubmit={(event) => { event.preventDefault(); void redeem() }}>
      <label className="community-field">算力兑换码<input value={code} onChange={(event) => setCode(event.target.value)} autoComplete="off" required disabled={busy} /></label>
      <button className="community-button is-primary" type="submit" disabled={busy}>{busy ? '正在兑换' : '兑换算力'}</button>
    </form> : <p>算力兑换暂未开放。</p>}
    {redeemed ? <p role="status">兑换成功，获得 {redemptionValue(redeemed)}。</p> : null}
    {error ? <RelayInlineError error={error} /> : null}
    <h3>兑换历史</h3>
    {list.error ? <RelayInlineError error={list.error} /> : null}
    {list.loading ? <p role="status">正在读取兑换历史。</p> : null}
    {list.data ? <>
      <div className="compute-table-wrap" tabIndex={0} role="region" aria-label="兑换历史表格">
        <table className="compute-table">
          <thead><tr><th scope="col">记录编号</th><th scope="col">兑换额度或权益</th><th scope="col">兑换时间</th><th scope="col">状态</th></tr></thead>
          <tbody>{list.data.items.map((item) => <tr key={item.id}>
            <th scope="row">{item.id}</th><td>{redemptionValue(item)}</td><td>{relayDate(item.used_at || item.created_at)}</td><td>{item.status === 'used' ? '已兑换' : item.status}</td>
          </tr>)}{list.data.items.length === 0 ? <tr><td colSpan={4}>暂无兑换记录。</td></tr> : null}</tbody>
        </table>
      </div>
      <RelayPagination page={list.page} pages={list.data.pages} disabled={list.loading} onPage={list.setPage} />
    </> : null}
    <button className="community-button" type="button" onClick={list.refresh}>刷新兑换历史</button>
  </section>
}

const optionalUnavailable = (error: UserError) => error.status === 404 || error.status === 501 || error.code === 'RELAY_UNAVAILABLE'

export function RelayKeysModule({ preferredGroup }: { preferredGroup?: number }) {
  const list = useRelayPage(fetchRelayKeys)
  const keys = list.data?.items
  const error = list.error
  const [models, setModels] = useState<RelayModel[] | null>(null)
  const [modelRevision, setModelRevision] = useState(0)
  const [source, setSource] = useState<RelayProduct | ''>('')
  const [selection, setSelection] = useState('')
  const [modelError, setModelError] = useState<UserError | null>(null)
  const [actionError, setActionError] = useState<UserError | null>(null)
  const [busy, setBusy] = useState(false)
  const [secret, setSecret] = useState('')
  const [copyStatus, setCopyStatus] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  const pending = useRef<AbortController | null>(null)

  useEffect(() => () => pending.current?.abort(), [])
  useEffect(() => {
    const request = new AbortController()
    setModelError(null)
    fetchRelayModels(request.signal).then(
      (items) => { if (!request.signal.aborted) setModels(items) },
      (reason) => {
        if (request.signal.aborted) return
        setModelError(relayUserError(reason, '暂时无法读取可用模型。'))
      },
    )
    return () => request.abort()
  }, [modelRevision])
  useEffect(() => {
    if (secret && dialog.current && !dialog.current.open) dialog.current.showModal()
  }, [secret])

  async function action(operation: (signal: AbortSignal) => Promise<unknown>) {
    if (pending.current) return
    const request = new AbortController()
    pending.current = request
    setBusy(true)
    setActionError(null)
    try {
      await operation(request.signal)
      if (!request.signal.aborted) list.refresh()
    } catch (reason) {
      if (!request.signal.aborted) {
        list.refresh()
        setActionError(relayUserError(reason, '密钥操作失败。'))
      }
    } finally {
      if (pending.current === request) pending.current = null
      if (!request.signal.aborted) setBusy(false)
    }
  }

  const groups = new Map(models?.map((model) => [model.group_id, model]))
  const preferred = preferredGroup ? groups.get(preferredGroup) : undefined
  const product = source || (preferred ? modelProduct(preferred) : '')
  const eligible = [...groups.values()].filter((model) => modelProduct(model) === product && product !== 'unknown')
  const selected = selection || (!source && preferred ? String(preferred.group_id) : eligible.length === 1 ? String(eligible[0].group_id) : '')
  const availableSources = new Set([...groups.values()].map(modelProduct))
  const sources: RelayProduct[] = ['wallet', 'traffic_pack', 'token_plan']
  if (availableSources.has('subscription')) sources.push('subscription')
  return <section className="relay-card">
    <h2>API Key</h2>
    {error && optionalUnavailable(error) ? <p>主站密钥管理暂未开放。你可以在中转站管理现有密钥。</p>
      : error ? <RelayInlineError error={error} /> : null}
    {error ? <button className="community-button" type="button" onClick={list.refresh}>重新读取密钥</button> : null}
    {!keys && !error ? <p role="status">正在读取 API 密钥。</p> : null}
    {keys ? <>
      <form className="community-filters" onSubmit={(event) => {
        event.preventDefault()
        const form = event.currentTarget
        const values = new FormData(form)
        const name = String(values.get('name') ?? '').trim()
        const groupId = Number(values.get('group_id'))
        if (!name || !eligible.some((model) => model.group_id === groupId)) return
        void action(async (signal) => {
          const value = await createRelayKey(name, groupId, signal)
          if (signal.aborted) return
          if (!value?.key) throw new Error('密钥响应未提供明文，请核对密钥列表。')
          setSecret(value.key)
          form.reset()
        })
      }}>
        <label className="community-field">密钥名称<input name="name" required maxLength={80} disabled={busy} /></label>
        <label className="community-field">扣费来源<select name="billing_source" value={product} required disabled={busy || !models?.length} onChange={(event) => { setSource(event.target.value as RelayProduct); setSelection('') }}>
          <option value="">请选择扣费来源</option>
          {sources.map((kind) => <option key={kind} value={kind} disabled={!availableSources.has(kind)}>{sourceName(kind)}{!availableSources.has(kind) ? '（当前不可用）' : ''}</option>)}
        </select></label>
        <label className="community-field">模型分组<select name="group_id" value={selected} onChange={(event) => setSelection(event.target.value)} required disabled={busy || !eligible.length}>
          <option value="">请选择分组</option>
          {eligible.map((model) => <option key={model.group_id} value={model.group_id}>{model.group_name}</option>)}
        </select></label>
        <button className="community-button is-primary" type="submit" disabled={busy || !selected || !eligible.some((m) => String(m.group_id) === selected)}>新建密钥</button>
      </form>
      {actionError ? <RelayInlineError error={actionError} /> : null}
      <div className="compute-table-wrap" tabIndex={0} role="region" aria-label="密钥表格">
        <table className="compute-table">
          <thead><tr><th scope="col">名称</th><th scope="col">脱敏前缀</th><th scope="col">状态</th><th scope="col">创建时间</th><th scope="col">消耗</th><th scope="col">操作</th></tr></thead>
          <tbody>{keys.map((key) => {
            const enabled = ['active', 'enabled'].includes(key.status?.toLowerCase() ?? '')
            return <tr key={key.id}>
              <th scope="row">{key.name}<small>{sourceName(key.product_type ?? (groups.has(key.group_id) ? modelProduct(groups.get(key.group_id)!) : 'unknown'))} · {groups.get(key.group_id)?.group_name ?? `分组 #${key.group_id}`}</small></th><td><code>{key.masked_key}</code></td><td>{enabled ? '已启用' : key.status}</td><td>{relayDate(key.created_at)}</td><td>{relayPoints(key.total_points)}</td>
              <td><div className="compute-row-actions">
                <button className="community-button" type="button" disabled={busy} onClick={() => {
                  if (window.confirm(`删除密钥「${key.name}」？`)) void action((signal) => deleteRelayKey(key.id, signal))
                }}>删除</button>
              </div></td>
            </tr>
          })}{keys.length === 0 ? <tr><td colSpan={6}>暂无密钥。</td></tr> : null}</tbody>
        </table>
      </div>
      <RelayPagination page={list.page} pages={list.data?.pages ?? 0} disabled={busy || list.loading} onPage={list.setPage} />
    </> : null}
    <h2>可用模型</h2>
    {modelError && <><RelayInlineError error={modelError} /><button className="community-button" type="button" onClick={() => setModelRevision((value) => value + 1)}>重新读取模型</button></>}
    {!models && !modelError && <p role="status">正在读取可用模型。</p>}
    {models?.length === 0 && <p>暂无可用模型。</p>}
    {models && models.length > 0 && <RelayModelCards models={models} />}
    <dialog className="community-dialog" ref={dialog} onClose={() => { setSecret(''); setCopyStatus('') }} aria-label="新建 API Key">
      {secret ? <><h2>保存新建的密钥</h2><p>明文仅显示这一次，请在关闭前复制保存。</p><code>{secret}</code>
        <button className="community-button" type="button" onClick={() => {
          void navigator.clipboard.writeText(secret).then(() => setCopyStatus('已复制密钥。'), () => setCopyStatus('复制失败，请手动选择并复制。'))
        }}>复制密钥</button>
        {copyStatus ? <p role="status">{copyStatus}</p> : null}
      </> : null}
      <form method="dialog"><button className="community-button" onClick={() => { setSecret(''); setCopyStatus('') }}>关闭</button></form>
    </dialog>
  </section>
}

export function RelayReferralModule() {
  const [referral, setReferral] = useState<RelayReferral>()
  const [error, setError] = useState<UserError>()
  const [copyStatus, setCopyStatus] = useState('')
  useEffect(() => {
    const request = new AbortController()
    fetchRelayReferral(request.signal).then(
      (value) => { if (!request.signal.aborted) setReferral(value) },
      (reason) => { if (!request.signal.aborted) setError(relayUserError(reason, '主站邀请返利暂不可用。')) },
    )
    return () => request.abort()
  }, [])

  const invite = relayHttpsUrl(referral?.invite_url ?? referral?.invite_link)?.href
  const rules = typeof referral?.rules === 'string' ? [referral.rules] : referral?.rules ?? []
  return <section className="relay-card">
    <h2>邀请返利</h2>
    {error && optionalUnavailable(error) ? <p>主站邀请返利暂未开放。</p> : error ? <RelayInlineError error={error} /> : null}
    {error ? <a className="community-button" href={relaySite} target="_blank" rel="noreferrer">前往中转站</a> : null}
    {!referral && !error ? <p role="status">正在读取邀请返利信息。</p> : null}
    {referral ? <>
      {invite ? <div className="relay-stack"><p>专属邀请链接 <a className="community-text-link" href={invite} target="_blank" rel="noreferrer">{invite}</a></p>
        <button className="community-button" type="button" onClick={() => {
          void navigator.clipboard.writeText(invite).then(() => setCopyStatus('已复制邀请链接。'), () => setCopyStatus('复制失败，请手动选择并复制。'))
        }}>复制邀请链接</button>
      </div> : null}
      {referral.invite_code ? <p>邀请码 <code>{referral.invite_code}</code></p> : null}
      {copyStatus ? <p role="status">{copyStatus}</p> : null}
      <p>已邀请人数 {relayNumber(referral.invited_count)}</p>
      {rules.length ? <><h3>返利规则</h3><ul>{rules.map((rule, index) => <li key={index}>{rule}</li>)}</ul></> : null}
      <h3>返利记录</h3>
      {referral.records?.length ? <ul>{referral.records.map((record, index) => <li key={record.id ?? index}>
        {relayDate(record.created_at)} · {relayMoney(record.amount)}{record.status ? ` · ${record.status}` : ''}
      </li>)}</ul> : <p>暂无返利记录。</p>}
    </> : null}
  </section>
}

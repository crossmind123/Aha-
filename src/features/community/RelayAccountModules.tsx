import { relayMoney } from '../../lib/relayMoney'
import { modelProduct, relayPoints, sourceName, usageSource } from '../../lib/relayProducts'
import * as RadioGroup from '@radix-ui/react-radio-group'
import * as Dialog from '@radix-ui/react-dialog'
import { Activity, Gift, KeyRound, Layers3, Package, Plus, Wallet } from 'lucide-react'
import { RelayGroupPicker, RelayModelCatalog } from './RelayModelCatalog'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  createRelayKey, deleteRelayKey, fetchRelayKeys, fetchRelayModels, fetchRelayRedemptions, fetchRelayReferral,
  fetchRelayUsage, redeemComputeCode, relayHttpsUrl, relayUserError,
  type RelayKey, type RelayModel, type RelayPage, type RelayProduct, type RelayRedemption, type RelayReferral,
} from '../../lib/communityComputeApi'
import type { UserError } from '../../lib/userError'
import { RelayInlineError, relayDate } from './RelayOrderCard'

const numberFormat = new Intl.NumberFormat('zh-CN')
const keyStatuses: Record<string, string> = { active: '已启用', enabled: '已启用', disabled: '已停用', inactive: '已停用', expired: '已到期', quota_exhausted: '额度已用尽' }
export const relayNumber = (value?: number | null) => value != null && Number.isFinite(value) ? numberFormat.format(value) : '—'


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
  if (pages <= 1 && page === 1) return null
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
    <h2 className="relay-icon-title"><span><Activity size={19} aria-hidden="true" /></span>使用记录</h2>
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
    <small>日期按北京时间计算</small>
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
    <h2 className="relay-icon-title"><span><Gift size={19} aria-hidden="true" /></span>兑换算力</h2>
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
  const [remove, setRemove] = useState<RelayKey | null>(null)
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
  const availableSources = new Set([...groups.values()].map(modelProduct))
  const product = source || (preferred ? modelProduct(preferred) : availableSources.has('wallet') ? 'wallet' : [...availableSources][0])
  const eligible = [...groups.values()].filter((model) => modelProduct(model) === product && product !== 'unknown')
  const selected = eligible.some((group) => String(group.group_id) === selection) ? selection :
    String((!source && preferred ? preferred.group_id : eligible[0]?.group_id) ?? '')
  const sources: RelayProduct[] = ['wallet', 'traffic_pack', 'token_plan']
  if (availableSources.has('subscription')) sources.push('subscription')
  return <div className="relay-stack relay-key-workspace"><section className="relay-card">
    <h2 className="relay-icon-title"><span><KeyRound size={19} /></span>API Key</h2>
    {error && optionalUnavailable(error) ? <p>密钥管理暂未开放。</p>
      : error ? <RelayInlineError error={error} /> : null}
    {error ? <button className="community-button" type="button" onClick={list.refresh}>重新读取密钥</button> : null}
    {!keys && !error ? <p role="status">正在读取 API 密钥。</p> : null}
    {keys ? <>
      <form className="relay-key-form" onSubmit={(event) => {
        event.preventDefault()
        const form = event.currentTarget
        const values = new FormData(form)
        const name = String(values.get('name') ?? '').trim()
        const groupId = Number(selected)
        if (!name || !eligible.some((model) => model.group_id === groupId)) return
        void action(async (signal) => {
          const value = await createRelayKey(name, groupId, signal)
          if (signal.aborted) return
          if (!value?.key) throw new Error('密钥响应未提供明文，请核对密钥列表。')
          setSecret(value.key)
          form.reset()
        })
      }}>
        <fieldset className="relay-funding"><legend>扣费来源</legend>
          <RadioGroup.Root value={product ?? ''} aria-label="扣费来源" disabled={busy} onValueChange={(next) => { setSource(next as RelayProduct); setSelection('') }}>
            {sources.filter((kind) => availableSources.has(kind)).map((kind) => {
              const Icon = kind === 'wallet' ? Wallet : kind === 'traffic_pack' ? Package : Layers3
              return <RadioGroup.Item key={kind} value={kind} type="button"><Icon size={16} />{sourceName(kind)}</RadioGroup.Item>
            })}
          </RadioGroup.Root>
        </fieldset>
        <div className="relay-key-fields">
          <label className="community-field">密钥名称<input name="name" placeholder="例如：我的工作台" required maxLength={80} disabled={busy} /></label>
          {eligible.length > 1 && <RelayGroupPicker groups={eligible} value={selected} onChange={setSelection} disabled={busy} />}
          <button className="community-button is-primary" type="submit" disabled={busy || !selected}><Plus size={16} />新建密钥</button>
        </div>
      </form>
      {actionError ? <RelayInlineError error={actionError} /> : null}
      <div className="compute-table-wrap" tabIndex={0} role="region" aria-label="密钥表格">
        <table className="compute-table">
          <thead><tr><th scope="col">名称</th><th scope="col">脱敏前缀</th><th scope="col">状态</th><th scope="col">创建时间</th><th scope="col">消耗</th><th scope="col">操作</th></tr></thead>
          <tbody>{keys.map((key) => {
            const state = key.status?.toLowerCase() || 'unknown'
            return <tr key={key.id}>
              <th scope="row">{key.name}<small>{sourceName(key.product_type ?? (groups.has(key.group_id) ? modelProduct(groups.get(key.group_id)!) : 'unknown'))} · {groups.get(key.group_id)?.group_name ?? `分组 #${key.group_id}`}</small></th><td><code>{key.masked_key}</code></td><td><span className="relay-key-state" data-state={state}>{keyStatuses[state] ?? (key.status || '状态未知')}</span></td><td>{relayDate(key.created_at)}</td><td>{relayPoints(key.total_points)}</td>
              <td><div className="compute-row-actions">
                <button className="community-button" type="button" disabled={busy} onClick={() => setRemove(key)}>删除</button>
              </div></td>
            </tr>
          })}{keys.length === 0 ? <tr><td colSpan={6}>暂无密钥。</td></tr> : null}</tbody>
        </table>
      </div>
      <RelayPagination page={list.page} pages={list.data?.pages ?? 0} disabled={busy || list.loading} onPage={list.setPage} />
    </> : null}
    </section>
    {modelError && <><RelayInlineError error={modelError} /><button className="community-button" type="button" onClick={() => setModelRevision((value) => value + 1)}>重新读取模型</button></>}
    {!models && !modelError && <p role="status">正在读取可用模型。</p>}
    {models?.length === 0 && <p>暂无可用模型。</p>}
    {models && models.length > 0 && <RelayModelCatalog models={models.filter((model) => String(model.group_id) === selected)} />}
    <Dialog.Root open={Boolean(secret)} onOpenChange={(open) => { if (!open) { setSecret(''); setCopyStatus('') } }}>
      <Dialog.Portal><Dialog.Overlay className="relay-dialog-overlay" /><Dialog.Content className="relay-checkout relay-key-dialog">
        <Dialog.Title>保存新建的密钥</Dialog.Title><Dialog.Description>密钥仅显示一次，请先复制保存。</Dialog.Description>
        <code>{secret}</code>
        <button className="relay-confirm-payment" type="button" onClick={() => {
          void navigator.clipboard.writeText(secret).then(() => setCopyStatus('已复制密钥。'), () => setCopyStatus('复制失败，请手动选择并复制。'))
        }}>复制密钥</button>
        {copyStatus ? <p role="status">{copyStatus}</p> : null}
        <Dialog.Close className="relay-dialog-secondary">关闭</Dialog.Close>
      </Dialog.Content></Dialog.Portal>
    </Dialog.Root>
    <Dialog.Root open={Boolean(remove)} onOpenChange={(open) => { if (!open && !busy) setRemove(null) }}>
      <Dialog.Portal><Dialog.Overlay className="relay-dialog-overlay" /><Dialog.Content className="relay-checkout">
        <Dialog.Title>删除密钥「{remove?.name}」？</Dialog.Title><Dialog.Description>使用此 Key 的应用将无法继续调用模型。</Dialog.Description>
        <div className="relay-dialog-actions"><Dialog.Close className="relay-dialog-secondary" disabled={busy}>保留密钥</Dialog.Close>
          <button className="relay-danger-button" disabled={busy} onClick={() => {
            if (remove) void action(async (signal) => { await deleteRelayKey(remove.id, signal); if (!signal.aborted) setRemove(null) })
          }}>删除密钥</button>
        </div>{actionError && <RelayInlineError error={actionError} />}
      </Dialog.Content></Dialog.Portal>
    </Dialog.Root>
  </div>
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

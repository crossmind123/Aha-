import * as Select from '@radix-ui/react-select'
import { Check, ChevronDown } from 'lucide-react'
import type { RelayModel } from '../../lib/communityComputeApi'
import { modelProduct, relayModelCopy, relayPoints, relayRateLabel, sourceName } from '../../lib/relayProducts'
import deepseekArt from '../../assets/compute/deepseek-studio.jpg'
import glmArt from '../../assets/compute/glm-studio.jpg'
import hunyuanArt from '../../assets/compute/hunyuan-studio.jpg'

const families = {
  deepseek: { name: 'DeepSeek', art: deepseekArt },
  glm: { name: '智谱 GLM', art: glmArt },
  hunyuan: { name: '腾讯混元', art: hunyuanArt },
} as const

export function modelFamily(id: string) {
  if (/^deepseek[-.]/i.test(id)) return 'deepseek'
  if (/^glm[-.]/i.test(id)) return 'glm'
  if (/^(hy\d|hy[-.]|hunyuan)/i.test(id)) return 'hunyuan'
  return 'other'
}

export function RelayGroupPicker({ groups, value, disabled, onChange }: {
  groups: RelayModel[]; value: string; disabled: boolean; onChange: (id: string) => void
}) {
  return <div className="community-field"><span id="relay-key-group-label">模型分组</span>
    <Select.Root value={value} onValueChange={onChange} disabled={disabled}>
      <Select.Trigger className="relay-select-trigger" aria-labelledby="relay-key-group-label">
        <Select.Value placeholder="选择分组" /><Select.Icon><ChevronDown size={15} /></Select.Icon>
      </Select.Trigger>
      <Select.Portal><Select.Content className="relay-select-menu" position="popper" sideOffset={5} collisionPadding={12}>
        <Select.Viewport>{groups.map((group) => <Select.Item className="relay-select-item" key={group.group_id} value={String(group.group_id)}>
          <Select.ItemText>{group.group_name}</Select.ItemText><Select.ItemIndicator><Check size={15} /></Select.ItemIndicator>
        </Select.Item>)}</Select.Viewport>
      </Select.Content></Select.Portal>
    </Select.Root>
  </div>
}

export function RelayModelCatalog({ models }: { models: RelayModel[] }) {
  const group = models[0]
  const cards = [...new Map(models.map((item) => [item.id, item])).values()]
  return <section aria-label="可用模型" className="relay-catalog">
    <header><h2>可用模型</h2>{group && <p>{sourceName(modelProduct(group))} · {relayRateLabel(group.rate_multiplier)} · 每百万 Token 的算力点{modelProduct(group) === 'wallet' && ' · ¥1 = 2,000 点'}</p>}</header>
    {!group && <p>此分组暂无可用模型。</p>}
    <div className="relay-family-grid">{(['deepseek', 'glm', 'hunyuan', 'other'] as const).map((family) => {
      const entries = cards.filter((model) => modelFamily(model.id) === family)
      if (!entries.length) return null
      const design = family === 'other' ? null : families[family]
      return <div key={family} className="relay-family" data-family={family}>
        {design && <div className="relay-family-cover"><img src={design.art} alt="" loading="lazy" decoding="async" /><span>{design.name}</span></div>}
        {entries.map((model) => {
          const copy = relayModelCopy[model.id.toLowerCase()]
          const price = model.points_per_million
          return <article key={model.id} className="relay-catalog-model">
            <h3>{copy?.[0] || model.display_name || model.id}</h3>
            <code>{model.id}</code>
            {copy && <p>{copy[1]}</p>}
            {price?.input != null && price.output != null ? <dl>
              <div><dt>输入</dt><dd>{relayPoints(price.input)}</dd></div>
              <div><dt>输出</dt><dd>{relayPoints(price.output)}</dd></div>
              {price.cached_input != null && <div><dt>命中缓存</dt><dd>{relayPoints(price.cached_input)}</dd></div>}
            </dl> : <p>单价暂未提供</p>}
          </article>
        })}
      </div>
    })}</div>
  </section>
}

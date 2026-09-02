import { apiFetch } from './api'

export type AiToolCategoryOption = {
  id: string
  name: string
  sortOrder: number
}

let categoryCache: AiToolCategoryOption[] | null = null
let categoryRequest: Promise<AiToolCategoryOption[]> | null = null

const CATEGORY_DISPLAY_NAME_ALIASES: Readonly<Record<string, string>> = {
  应用美学: '设计美学',
}

function categoryDisplayName(name: string) {
  return CATEGORY_DISPLAY_NAME_ALIASES[name] ?? name
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value))
}

function normalizeCategory(value: unknown): AiToolCategoryOption | null {
  if (!isRecord(value)) return null
  const id = typeof value.id === 'string' ? value.id.trim() : ''
  const rawName = typeof value.name === 'string' ? value.name.trim() : ''
  const name = categoryDisplayName(rawName)
  const rawSortOrder = value.sort_order ?? value.sortOrder
  const sortOrder = typeof rawSortOrder === 'number' && Number.isFinite(rawSortOrder)
    ? rawSortOrder
    : Number.MAX_SAFE_INTEGER
  if (!id || !name) return null
  return { id, name, sortOrder }
}

function normalizeCategories(value: unknown) {
  const record = isRecord(value) ? value : {}
  const items = Array.isArray(value)
    ? value
    : Array.isArray(record.items)
      ? record.items
      : Array.isArray(record.content)
        ? record.content
        : []
  return items
    .map(normalizeCategory)
    .filter((item): item is AiToolCategoryOption => Boolean(item))
    .sort((left, right) => left.sortOrder - right.sortOrder)
}

export async function fetchAiToolCategories(options: { fresh?: boolean } = {}) {
  if (!options.fresh && categoryCache) return categoryCache
  if (!options.fresh && categoryRequest) return categoryRequest
  const request = apiFetch('/api/ai-tools/categories', { auth: 'optional' })
    .then(normalizeCategories)
    .then((items) => {
      categoryCache = items
      return items
    })
    .finally(() => {
      if (categoryRequest === request) categoryRequest = null
    })
  categoryRequest = request
  return request
}

export function categoryNameById(categories: readonly AiToolCategoryOption[], id: string | null | undefined) {
  const normalizedId = id?.trim().toUpperCase()
  if (!normalizedId) return ''
  return categories.find((item) => item.id.toUpperCase() === normalizedId)?.name ?? ''
}

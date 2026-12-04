/**
 * Pure helpers for the Sales table: multi-column sort with localStorage,
 * accent-insensitive search and channel/payment filters.
 */

import { brlCents } from './findsTable.js'

/** @typedef {{ key: string, dir: 'asc'|'desc' }} SaleSort */

export const SALES_SORTS_STORAGE_KEY = 'leilao-erp.sales.sorts.v1'

const SALES_SORT_KEYS = new Set([
  'soldAt',
  'item',
  'client',
  'channel',
  'gross',
  'fee',
  'shipping',
  'net',
  'payment',
  'id',
])

/** Default when nothing is stored: newest sale first. */
export function defaultSaleSorts() {
  return [{ key: 'soldAt', dir: 'desc' }]
}

/** @param {string} key @returns {'asc'|'desc'} */
export function defaultSaleSortDir(key) {
  return key === 'soldAt' || key === 'item' || key === 'client' || key === 'channel' || key === 'payment'
    ? 'asc'
    : 'desc'
}

/** Lowercase and strip accents so "educarda" matches "Eduarda" and "líquido" matches "liquido". */
export function normalizeText(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

/** @param {object} sale */
export function saleMatchesQuery(sale, query) {
  const q = normalizeText(query).trim()
  if (!q) return true
  const haystack = normalizeText(
    [
      sale?.itemTitle,
      sale?.clientName,
      sale?.channelLabel,
      sale?.paymentLabel,
      sale?.net,
      sale?.gross,
      sale?.id,
    ]
      .filter(Boolean)
      .join(' '),
  )
  return haystack.includes(q)
}

/** Unique channel chips present in the rows, in first-seen order. */
export function saleChannelOptions(sales) {
  const seen = new Map()
  for (const row of Array.isArray(sales) ? sales : []) {
    const value = String(row?.channel || 'other')
    if (!seen.has(value)) seen.set(value, String(row?.channelLabel || value))
  }
  return [...seen.entries()].map(([value, label]) => ({ value, label }))
}

/** Unique payment-status chips present in the rows, in first-seen order. */
export function salePaymentOptions(sales) {
  const seen = new Map()
  for (const row of Array.isArray(sales) ? sales : []) {
    const value = String(row?.paymentStatus || '')
    if (value && !seen.has(value)) seen.set(value, String(row?.paymentLabel || value))
  }
  return [...seen.entries()].map(([value, label]) => ({ value, label }))
}

/**
 * @param {object[]} sales
 * @param {{ query?: string, channel?: string, payment?: string }} [filters]
 * @returns {object[]}
 */
export function filterSales(sales, { query = '', channel = '', payment = '' } = {}) {
  return (Array.isArray(sales) ? sales : []).filter(
    (row) =>
      saleMatchesQuery(row, query) &&
      (!channel || String(row?.channel || 'other') === channel) &&
      (!payment || String(row?.paymentStatus || '') === payment),
  )
}

/** Turns YYYY-MM-DD or RFC3339 into dd-mm-yyyy for the sales table. */
export function formatSaleDate(value) {
  const s = String(value ?? '').trim()
  if (s.length < 10) return s
  const day = s.slice(0, 10)
  if (day[4] !== '-' || day[7] !== '-') return s
  return `${day.slice(8, 10)}-${day.slice(5, 7)}-${day.slice(0, 4)}`
}

function saleSoldAtTime(sale) {
  const raw = sale?.soldAt
  if (raw instanceof Date) return raw.getTime()
  const ms = Date.parse(String(raw ?? ''))
  return Number.isNaN(ms) ? NaN : ms
}

function compareSoldAt(a, b) {
  const ta = saleSoldAtTime(a)
  const tb = saleSoldAtTime(b)
  if (Number.isNaN(ta) || Number.isNaN(tb)) {
    return String(a?.soldAt || '').localeCompare(String(b?.soldAt || ''), 'pt-BR')
  }
  return ta - tb
}

/**
 * @param {object} a
 * @param {object} b
 * @param {string} key
 * @param {'asc'|'desc'} [dir]
 */
export function compareSaleSort(a, b, key, dir = 'asc') {
  const d = dir === 'desc' ? -1 : 1
  switch (key) {
    case 'soldAt':
      return compareSoldAt(a, b) * d
    case 'gross':
    case 'fee':
    case 'shipping':
    case 'net':
      return (brlCents(a?.[key]) - brlCents(b?.[key])) * d
    case 'channel':
      return String(a?.channelLabel || '').localeCompare(String(b?.channelLabel || ''), 'pt-BR') * d
    case 'payment':
      return String(a?.paymentLabel || '').localeCompare(String(b?.paymentLabel || ''), 'pt-BR') * d
    case 'client':
      return String(a?.clientName || '').localeCompare(String(b?.clientName || ''), 'pt-BR') * d
    case 'id':
      return ((Number(a?.id) || 0) - (Number(b?.id) || 0)) * d
    case 'item':
    default:
      return String(a?.itemTitle || '').localeCompare(String(b?.itemTitle || ''), 'pt-BR') * d
  }
}

/** @param {unknown} raw @returns {SaleSort[]} */
export function sanitizeSaleSorts(raw) {
  if (!Array.isArray(raw) || !raw.length) return defaultSaleSorts()
  const out = []
  const seen = new Set()
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const key = String(/** @type {{ key?: string }} */ (item).key || '')
    if (!SALES_SORT_KEYS.has(key) || seen.has(key)) continue
    seen.add(key)
    out.push({ key, dir: /** @type {{ dir?: string }} */ (item).dir === 'desc' ? 'desc' : 'asc' })
    if (out.length >= 6) break
  }
  return out.length ? out : defaultSaleSorts()
}

/** @param {Storage | null | undefined} storage @returns {SaleSort[]} */
export function loadSaleSorts(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return defaultSaleSorts()
  try {
    const raw = storage.getItem(SALES_SORTS_STORAGE_KEY)
    if (!raw) return defaultSaleSorts()
    return sanitizeSaleSorts(JSON.parse(raw))
  } catch {
    return defaultSaleSorts()
  }
}

/** @param {SaleSort[]} sorts @param {Storage | null | undefined} storage */
export function saveSaleSorts(sorts, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return
  try {
    storage.setItem(SALES_SORTS_STORAGE_KEY, JSON.stringify(sanitizeSaleSorts(sorts)))
  } catch {
    // quota / private mode — ignore
  }
}

/**
 * @param {SaleSort[]|null|undefined} sorts
 * @param {string} key
 * @returns {SaleSort[]}
 */
export function stackSaleSort(sorts, key) {
  const list = Array.isArray(sorts)
    ? sorts
        .filter((s) => s && s.key)
        .map((s) => ({ key: String(s.key), dir: s.dir === 'desc' ? 'desc' : 'asc' }))
    : []
  const i = list.findIndex((s) => s.key === key)
  if (i >= 0) {
    const dir = list[i].dir === 'asc' ? 'desc' : 'asc'
    list.splice(i, 1)
    list.unshift({ key, dir })
    return list
  }
  if (list.length === 1 && list[0].key === 'soldAt' && key !== 'soldAt') {
    return [{ key, dir: defaultSaleSortDir(key) }]
  }
  list.unshift({ key, dir: defaultSaleSortDir(key) })
  if (list.length > 6) list.length = 6
  return list
}

/**
 * @param {object[]} sales
 * @param {SaleSort[]|null|undefined} sorts
 * @returns {object[]}
 */
export function sortSales(sales, sorts) {
  const list = Array.isArray(sales) ? sales : []
  const order = sanitizeSaleSorts(sorts)
  return list.slice().sort((a, b) => {
    for (const s of order) {
      const c = compareSaleSort(a, b, s.key, s.dir)
      if (c !== 0) return c
    }
    return compareSaleSort(a, b, 'id', 'desc')
  })
}

/**
 * Pure helpers for the monthly revenue page: enrich, filter, sort, totals,
 * composition slices and CSV export. No DOM, no Svelte.
 */

export const REVENUE_MONTH_NAMES = [
  'jan',
  'fev',
  'mar',
  'abr',
  'mai',
  'jun',
  'jul',
  'ago',
  'set',
  'out',
  'nov',
  'dez',
]

/** YYYY-MM → sortable year*12+month (0 when malformed). */
export function revenueMonthOrder(month) {
  const match = /^(\d{4})-(\d{2})$/.exec(String(month ?? ''))
  if (!match) return 0
  return Number(match[1]) * 12 + Number(match[2])
}

function cents(value) {
  const n = Number(value)
  return Number.isFinite(n) ? Math.round(n) : 0
}

/** Adds derived fields used by the table, cards and charts. */
export function enrichRevenueRow(row) {
  const sales = Number(row?.sales) || 0
  const grossCents = cents(row?.grossCents)
  const feeCents = cents(row?.feeCents)
  const netCents = cents(row?.netCents)
  const costCents = cents(row?.costCents)
  const profitCents = cents(row?.profitCents)
  const order = revenueMonthOrder(row?.month)
  return {
    ...row,
    sales,
    grossCents,
    feeCents,
    netCents,
    costCents,
    profitCents,
    order,
    year: Math.trunc((order - 1) / 12),
    ticketCents: sales > 0 ? Math.round(grossCents / sales) : 0,
    marginPct: grossCents > 0 ? (profitCents / grossCents) * 100 : 0,
  }
}

/** Unique years present in the rows, newest first. */
export function revenueYears(rows) {
  const years = new Set()
  for (const row of Array.isArray(rows) ? rows : []) {
    const order = revenueMonthOrder(row?.month)
    const year = order ? Math.trunc((order - 1) / 12) : 0
    if (year > 0) years.add(year)
  }
  return [...years].sort((a, b) => b - a)
}

function emptyMonth(year, monthIndex) {
  const month = `${year}-${String(monthIndex).padStart(2, '0')}`
  return enrichRevenueRow({
    month,
    label: `${REVENUE_MONTH_NAMES[monthIndex - 1]}/${year}`,
    sales: 0,
  })
}

function expandFullYears(rows, years) {
  const byMonth = new Map(rows.map((row) => [row.month, row]))
  const out = []
  for (const year of years) {
    for (let monthIndex = 1; monthIndex <= 12; monthIndex += 1) {
      const key = `${year}-${String(monthIndex).padStart(2, '0')}`
      out.push(byMonth.get(key) || emptyMonth(year, monthIndex))
    }
  }
  return out
}

/** Unique months present in the rows (year 0 = all years), newest first. */
export function revenueMonths(rows, year = 0) {
  const wantedYear = Number(year) || 0
  const byMonth = new Map()
  for (const row of Array.isArray(rows) ? rows : []) {
    const enriched = enrichRevenueRow(row)
    if (!enriched.order) continue
    if (wantedYear && enriched.year !== wantedYear) continue
    byMonth.set(enriched.month, {
      month: enriched.month,
      label: enriched.label || enriched.month,
      order: enriched.order,
    })
  }
  return [...byMonth.values()].sort((a, b) => b.order - a.order)
}

/** Lowercase and strip accents so "dez" matches "dez/2026". */
export function normalizeRevenueQuery(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

/**
 * @param {object[]} rows enriched or raw month rows
 * @param {{ year?: number|string, mode?: 'active'|'full', month?: string, query?: string }} [opts]
 */
export function filterRevenueRows(rows, { year = '', mode = 'active', month = '', query = '' } = {}) {
  const all = (Array.isArray(rows) ? rows : []).map(enrichRevenueRow)
  const wantedYear = Number(year) || 0
  const wantedMonth = /^\d{4}-\d{2}$/.test(String(month ?? '')) ? String(month) : ''
  const scoped = wantedYear ? all.filter((row) => row.year === wantedYear) : all
  const years = revenueYears(scoped)
  const expanded = mode === 'full' ? expandFullYears(scoped, years) : scoped
  const inMonth = wantedMonth ? expanded.filter((row) => row.month === wantedMonth) : expanded
  const q = normalizeRevenueQuery(query)
  const filtered = q
    ? inMonth.filter((row) => normalizeRevenueQuery(row.label || row.month).includes(q))
    : inMonth
  return filtered.sort((a, b) => b.order - a.order)
}

const SORTABLE = new Set(['order', 'sales', 'grossCents', 'feeCents', 'netCents', 'costCents', 'profitCents'])

/** Sort rows by a numeric column; newest month first when key is unknown. */
export function sortRevenueRows(rows, key = 'order', dir = 'desc') {
  const field = SORTABLE.has(key) ? key : 'order'
  const sign = dir === 'asc' ? 1 : -1
  return (Array.isArray(rows) ? rows : []).slice().sort((a, b) => {
    const diff = (Number(a?.[field]) || 0) - (Number(b?.[field]) || 0)
    return diff === 0 ? b.order - a.order : diff * sign
  })
}

/** Aggregate totals (cents + percentages) for the given rows. */
export function computeRevenueTotals(rows) {
  const list = Array.isArray(rows) ? rows : []
  const totals = {
    sales: 0,
    grossCents: 0,
    feeCents: 0,
    netCents: 0,
    costCents: 0,
    profitCents: 0,
  }
  for (const row of list) {
    totals.sales += Number(row?.sales) || 0
    totals.grossCents += cents(row?.grossCents)
    totals.feeCents += cents(row?.feeCents)
    totals.netCents += cents(row?.netCents)
    totals.costCents += cents(row?.costCents)
    totals.profitCents += cents(row?.profitCents)
  }
  totals.ticketCents = totals.sales > 0 ? Math.round(totals.grossCents / totals.sales) : 0
  totals.feePct = pctOf(totals.feeCents, totals.grossCents)
  totals.costPct = pctOf(totals.costCents, totals.grossCents)
  totals.marginPct = pctOf(totals.profitCents, totals.grossCents)
  return totals
}

function pctOf(part, total) {
  return total > 0 ? (part / total) * 100 : 0
}

/** Gross composition: margin (profit), product cost and fees/shipping. */
export function compositionSlices(totals) {
  const gross = cents(totals?.grossCents)
  const profit = cents(totals?.profitCents)
  const cost = cents(totals?.costCents)
  const fee = cents(totals?.feeCents) + cents(totals?.shippingCents)
  const share = (value) => (gross > 0 ? (value / gross) * 100 : 0)
  return [
    { key: 'profit', label: 'Margem líquida', cents: profit, pct: share(profit) },
    { key: 'cost', label: 'Custo de produtos', cents: cost, pct: share(cost) },
    { key: 'fee', label: 'Taxas e frete', cents: fee, pct: share(fee) },
  ]
}

/**
 * Slice key under a clockwise angle from 12 o'clock (0–360), the same
 * orientation as a CSS conic-gradient; null when no slice covers it.
 */
export function compositionSliceAtAngle(slices, degrees) {
  const list = Array.isArray(slices) ? slices : []
  if (list.length === 0) return null
  const angle = (((Number(degrees) || 0) % 360) + 360) % 360
  let acc = 0
  for (const slice of list) {
    acc += Math.max(0, Number(slice?.pct) || 0)
    if (angle < acc) return slice.key ?? null
  }
  return list[list.length - 1].key ?? null
}

/** pt-BR currency from cents (R$ 1.234,56). */
export function formatRevenueBRL(valueCents) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
    .format((Number(valueCents) || 0) / 100)
    .replace(/\u00A0/g, ' ')
}

/** pt-BR percentage with one decimal (12,3%). */
export function formatRevenuePct(value) {
  const n = Number(value)
  const safe = Number.isFinite(n) ? n : 0
  return `${safe.toFixed(1).replace('.', ',')}%`
}

/** CSV (semicolon-separated, comma decimals) for the visible rows. */
export function revenueCsv(rows) {
  const header = 'Mês;Vendas;Bruto;Taxas;Líquido;Custo;Margem;Margem %'
  const lines = (Array.isArray(rows) ? rows : []).map((row) => {
    const money = (value) => (cents(value) / 100).toFixed(2).replace('.', ',')
    return [
      row.label || row.month,
      Number(row.sales) || 0,
      money(row.grossCents),
      money(row.feeCents),
      money(row.netCents),
      money(row.costCents),
      money(row.profitCents),
      formatRevenuePct(row.marginPct),
    ].join(';')
  })
  return [header, ...lines].join('\n')
}

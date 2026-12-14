import { describe, expect, it } from 'vitest'
import {
  compositionSlices,
  compositionSliceAtAngle,
  computeRevenueTotals,
  enrichRevenueRow,
  filterRevenueRows,
  formatRevenueBRL,
  formatRevenuePct,
  revenueCsv,
  revenueMonthOrder,
  revenueMonths,
  revenueYears,
  sortRevenueRows,
} from './revenueTable.js'

const rows = [
  {
    month: '2026-11',
    label: 'nov/2026',
    sales: 2,
    grossCents: 5000,
    feeCents: 0,
    netCents: 5000,
    costCents: 1000,
    profitCents: 4000,
  },
  {
    month: '2026-12',
    label: 'dez/2026',
    sales: 1,
    grossCents: 3490,
    feeCents: 628,
    netCents: 2862,
    costCents: 515,
    profitCents: 2347,
  },
]

describe('revenueTable', () => {
  it('orders months and lists years newest first', () => {
    expect(revenueMonthOrder('2026-12')).toBe(2026 * 12 + 12)
    expect(revenueMonthOrder('nope')).toBe(0)
    expect(revenueYears(rows)).toEqual([2026])
  })

  it('enriches ticket and margin percentage', () => {
    const row = enrichRevenueRow(rows[1])
    expect(row.order).toBe(2026 * 12 + 12)
    expect(row.year).toBe(2026)
    expect(row.ticketCents).toBe(3490)
    expect(row.marginPct).toBeCloseTo((2347 / 3490) * 100, 5)
  })

  it('filters by year and search, newest first', () => {
    const filtered = filterRevenueRows(rows, { year: 2026, query: 'dez' })
    expect(filtered.map((r) => r.label)).toEqual(['dez/2026'])
  })

  it('expands full year with zero months', () => {
    const full = filterRevenueRows(rows, { year: 2026, mode: 'full' })
    expect(full).toHaveLength(12)
    expect(full[0].label).toBe('dez/2026')
    expect(full[0].sales).toBe(1)
    expect(full[1].label).toBe('nov/2026')
    expect(full[1].sales).toBe(2)
    expect(full[2].sales).toBe(0)
    expect(full[11].label).toBe('jan/2026')
  })

  it('lists available months newest first, scoped by year', () => {
    expect(revenueMonths(rows)).toEqual([
      { month: '2026-12', label: 'dez/2026', order: 2026 * 12 + 12 },
      { month: '2026-11', label: 'nov/2026', order: 2026 * 12 + 11 },
    ])
    expect(revenueMonths(rows, 2025)).toEqual([])
  })

  it('filters by a single month', () => {
    const filtered = filterRevenueRows(rows, { month: '2026-11' })
    expect(filtered.map((r) => r.label)).toEqual(['nov/2026'])
    const full = filterRevenueRows(rows, { year: 2026, mode: 'full', month: '2026-12' })
    expect(full.map((r) => r.label)).toEqual(['dez/2026'])
    expect(filterRevenueRows(rows, { month: 'all' })).toHaveLength(2)
  })

  it('sorts by numeric column', () => {
    const asc = sortRevenueRows(rows, 'grossCents', 'asc')
    expect(asc.map((r) => r.grossCents)).toEqual([3490, 5000])
    const desc = sortRevenueRows(rows, 'sales', 'desc')
    expect(desc.map((r) => r.sales)).toEqual([2, 1])
  })

  it('computes totals and composition', () => {
    const totals = computeRevenueTotals(rows)
    expect(totals.sales).toBe(3)
    expect(totals.grossCents).toBe(8490)
    expect(totals.feeCents).toBe(628)
    expect(totals.netCents).toBe(7862)
    expect(totals.costCents).toBe(1515)
    expect(totals.profitCents).toBe(6347)
    expect(totals.ticketCents).toBe(2830)
    expect(totals.marginPct).toBeCloseTo((6347 / 8490) * 100, 5)

    const slices = compositionSlices({ ...totals, shippingCents: 0 })
    expect(slices.map((s) => s.key)).toEqual(['profit', 'cost', 'fee'])
    const pctSum = slices.reduce((sum, s) => sum + s.pct, 0)
    expect(pctSum).toBeCloseTo(100, 5)
    expect(slices[2].cents).toBe(628)
  })

  it('maps donut angles to slices clockwise from the top', () => {
    const slices = [
      { key: 'profit', pct: 50 },
      { key: 'cost', pct: 30 },
      { key: 'fee', pct: 20 },
    ]
    expect(compositionSliceAtAngle(slices, 0)).toBe('profit')
    expect(compositionSliceAtAngle(slices, 49)).toBe('profit')
    expect(compositionSliceAtAngle(slices, 50)).toBe('cost')
    expect(compositionSliceAtAngle(slices, 79.9)).toBe('cost')
    expect(compositionSliceAtAngle(slices, 80)).toBe('fee')
    expect(compositionSliceAtAngle(slices, 359)).toBe('fee')
    expect(compositionSliceAtAngle(slices, -10)).toBe('fee')
    expect(compositionSliceAtAngle([], 10)).toBeNull()
  })

  it('formats BRL, percent and CSV', () => {
    expect(formatRevenueBRL(123456)).toBe('R$ 1.234,56')
    expect(formatRevenuePct(12.345)).toBe('12,3%')
    expect(formatRevenuePct(Number.NaN)).toBe('0,0%')

    const csv = revenueCsv([enrichRevenueRow(rows[1])])
    const [header, line] = csv.split('\n')
    expect(header).toBe('Mês;Vendas;Bruto;Taxas;Líquido;Custo;Margem;Margem %')
    expect(line).toBe('dez/2026;1;34,90;6,28;28,62;5,15;23,47;67,2%')
  })
})

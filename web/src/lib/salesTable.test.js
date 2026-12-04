import { describe, expect, it } from 'vitest'
import {
  compareSaleSort,
  defaultSaleSorts,
  filterSales,
  formatSaleDate,
  loadSaleSorts,
  normalizeText,
  saleChannelOptions,
  saleMatchesQuery,
  salePaymentOptions,
  sanitizeSaleSorts,
  saveSaleSorts,
  sortSales,
  stackSaleSort,
} from './salesTable.js'

const rows = [
  {
    id: 3,
    itemTitle: 'CB-17 Cabo turbo USB para Tipo C 66W',
    clientName: 'Eduarda Do Carmo',
    channel: 'facebook',
    channelLabel: 'Facebook',
    soldAt: '2026-11-28T12:00:00Z',
    gross: 'R$ 18,00',
    fee: 'R$ 0,00',
    shipping: 'R$ 0,00',
    net: 'R$ 18,00',
    paymentStatus: 'received',
    paymentLabel: 'Recebido',
  },
  {
    id: 2,
    itemTitle: 'Samsung Galaxy S9+ preto',
    clientName: '',
    channel: 'olx',
    channelLabel: 'OLX',
    soldAt: '2026-11-27T12:00:00Z',
    gross: 'R$ 349,00',
    fee: 'R$ 25,00',
    shipping: 'R$ 0,00',
    net: 'R$ 324,00',
    paymentStatus: 'pending',
    paymentLabel: 'A receber',
  },
  {
    id: 1,
    itemTitle: 'Monitor LG 29WL500 29" IPS',
    clientName: 'Igreja Assembleia de Deus',
    channel: 'direct',
    channelLabel: 'Direto',
    soldAt: '2026-09-04',
    gross: 'R$ 900,00',
    fee: 'R$ 0,00',
    shipping: 'R$ 0,00',
    net: 'R$ 900,00',
    paymentStatus: 'received',
    paymentLabel: 'Recebido',
  },
]

describe('sort da tabela de vendas', () => {
  it('ordena por data desc por padrão', () => {
    expect(sortSales(rows, defaultSaleSorts()).map((r) => r.id)).toEqual([3, 2, 1])
  })

  it('ordena por dinheiro e por texto em pt-BR', () => {
    expect(sortSales(rows, [{ key: 'gross', dir: 'asc' }]).map((r) => r.id)).toEqual([3, 2, 1])
    expect(sortSales(rows, [{ key: 'net', dir: 'desc' }]).map((r) => r.id)).toEqual([1, 2, 3])
    expect(sortSales(rows, [{ key: 'item', dir: 'asc' }]).map((r) => r.id)).toEqual([3, 1, 2])
    expect(sortSales(rows, [{ key: 'channel', dir: 'asc' }]).map((r) => r.id)).toEqual([1, 3, 2])
  })

  it('ordena por data misturando date-only e datetime', () => {
    expect(sortSales(rows, [{ key: 'soldAt', dir: 'asc' }]).map((r) => r.id)).toEqual([1, 2, 3])
  })

  it('empilha colunas: último clique vira principal', () => {
    let sorts = stackSaleSort(defaultSaleSorts(), 'channel')
    sorts = stackSaleSort(sorts, 'net')
    expect(sorts).toEqual([
      { key: 'net', dir: 'desc' },
      { key: 'channel', dir: 'asc' },
    ])
  })

  it('inverte a direção ao clicar de novo na mesma coluna', () => {
    const sorts = stackSaleSort(stackSaleSort([], 'net'), 'net')
    expect(sorts).toEqual([{ key: 'net', dir: 'asc' }])
  })

  it('persiste e saneia a ordem no storage', () => {
    const mem = new Map()
    const storage = {
      getItem: (k) => (mem.has(k) ? mem.get(k) : null),
      setItem: (k, v) => mem.set(k, v),
    }
    saveSaleSorts([{ key: 'net', dir: 'desc' }, { key: 'hack', dir: 'asc' }], storage)
    expect(loadSaleSorts(storage)).toEqual([{ key: 'net', dir: 'desc' }])
    expect(sanitizeSaleSorts('nope')).toEqual(defaultSaleSorts())
    expect(sanitizeSaleSorts([{ key: 'net', dir: 'desc' }, { key: 'net', dir: 'asc' }])).toEqual([
      { key: 'net', dir: 'desc' },
    ])
  })

  it('desempata por id desc quando os valores empatam', () => {
    const tie = [
      { ...rows[0], id: 9 },
      { ...rows[0], id: 7 },
    ]
    expect(sortSales(tie, [{ key: 'net', dir: 'asc' }]).map((r) => r.id)).toEqual([9, 7])
  })
})

describe('busca da tabela de vendas', () => {
  it('ignora acento e caixa', () => {
    expect(normalizeText('Eduárda Líquido')).toBe('eduarda liquido')
    expect(saleMatchesQuery(rows[0], 'EDUARDA')).toBe(true)
    expect(saleMatchesQuery(rows[0], '18,00')).toBe(true)
    expect(saleMatchesQuery(rows[0], 'liquido')).toBe(false)
  })

  it('busca por item, cliente, canal e pagamento', () => {
    expect(filterSales(rows, { query: 'cabo' }).map((r) => r.id)).toEqual([3])
    expect(filterSales(rows, { query: 'eduarda' }).map((r) => r.id)).toEqual([3])
    expect(filterSales(rows, { query: 'facebook' }).map((r) => r.id)).toEqual([3])
    expect(filterSales(rows, { query: 'recebido' }).map((r) => r.id)).toEqual([3, 1])
    expect(filterSales(rows, { query: 'inexistente' })).toEqual([])
  })

  it('busca vazia devolve tudo', () => {
    expect(filterSales(rows, { query: '   ' }).length).toBe(3)
  })
})

describe('filtros de canal e pagamento', () => {
  it('deriva chips únicos de canal e pagamento', () => {
    expect(saleChannelOptions(rows)).toEqual([
      { value: 'facebook', label: 'Facebook' },
      { value: 'olx', label: 'OLX' },
      { value: 'direct', label: 'Direto' },
    ])
    expect(salePaymentOptions(rows)).toEqual([
      { value: 'received', label: 'Recebido' },
      { value: 'pending', label: 'A receber' },
    ])
  })

  it('filtra por canal e por status', () => {
    expect(filterSales(rows, { channel: 'facebook' }).map((r) => r.id)).toEqual([3])
    expect(filterSales(rows, { payment: 'pending' }).map((r) => r.id)).toEqual([2])
    expect(filterSales(rows, { channel: 'facebook', payment: 'pending' })).toEqual([])
  })

  it('combina busca com filtros', () => {
    expect(filterSales(rows, { query: 'monitor', channel: 'direct' }).map((r) => r.id)).toEqual([1])
  })

  it('compareSaleSort trata canal ausente como vazio', () => {
    expect(compareSaleSort({ channelLabel: 'Direto' }, { channelLabel: 'Facebook' }, 'channel')).toBeLessThan(0)
  })
})

describe('formatSaleDate', () => {
  it('mostra YYYY-MM-DD e RFC3339 como dd-mm-yyyy', () => {
    expect(formatSaleDate('2026-12-04')).toBe('04-12-2026')
    expect(formatSaleDate('2026-11-28T12:00:00Z')).toBe('28-11-2026')
  })

  it('deixa vazio e texto curto como estão', () => {
    expect(formatSaleDate('')).toBe('')
    expect(formatSaleDate(null)).toBe('')
    expect(formatSaleDate('04')).toBe('04')
  })
})

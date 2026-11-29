import { describe, expect, it } from 'vitest'
import { buildIFoodListingText } from './shopIFood.js'

const cabo = {
  name: 'CB-17 Cabo turbo USB para Tipo C 66W',
  ifoodEligible: true,
  ifoodTitle: 'Cabo 66W USB-A para USB-C',
  ifoodDescription:
    'Cabo turbo de carga rápida 66W, ponta USB-A para USB-C. Serve na maioria dos Android, fones e power banks com entrada USB-C. Carga e dados. Produto novo, na embalagem.',
  ifoodPrice: 'R$ 23,90',
  ifoodPriceCents: 2390,
  qtyInStock: 11,
}

describe('buildIFoodListingText', () => {
  it('monta título, descrição, preço e estoque', () => {
    const text = buildIFoodListingText(cabo)
    expect(text).toContain('Título: Cabo 66W USB-A para USB-C')
    expect(text).toContain('Descrição: Cabo turbo de carga rápida 66W')
    expect(text).toContain('Preço: R$ 23,90')
    expect(text).toContain('Estoque: 11 un.')
  })

  it('usa o nome do produto quando não há título iFood', () => {
    const text = buildIFoodListingText({ ...cabo, ifoodTitle: '' })
    expect(text).toContain('Título: CB-17 Cabo turbo USB para Tipo C 66W')
  })

  it('não monta anúncio de item fora do iFood (celular, monitor)', () => {
    expect(buildIFoodListingText(null)).toBe('')
    expect(buildIFoodListingText({ ...cabo, ifoodEligible: false })).toBe('')
  })
})

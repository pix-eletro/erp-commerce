import { describe, expect, it } from 'vitest'
import { buildIFoodCopyText } from './shopIFood.js'

describe('buildIFoodCopyText', () => {
  it('junta nome, descrição e preço com linha em branco', () => {
    const text = buildIFoodCopyText({
      name: 'CB-16 Fonte 30W H\'Maston Tipo C',
      ifoodDescription: 'Fonte USB-C 30W.',
      ifoodPrice: 'R$ 36,90',
    })
    expect(text).toBe("CB-16 Fonte 30W H'Maston Tipo C\n\nFonte USB-C 30W.\n\nR$ 36,90")
  })

  it('omite partes vazias sem buraco extra', () => {
    expect(
      buildIFoodCopyText({ name: 'C-43', ifoodDescription: '', ifoodPrice: 'R$ 45,90' }),
    ).toBe('C-43\n\nR$ 45,90')
    expect(buildIFoodCopyText({ name: 'C-43', ifoodDescription: 'Wallo.', ifoodPrice: '' })).toBe(
      'C-43\n\nWallo.',
    )
  })

  it('volta vazio quando não há nome, descrição nem preço', () => {
    expect(buildIFoodCopyText(null)).toBe('')
    expect(buildIFoodCopyText({})).toBe('')
    expect(buildIFoodCopyText({ name: '  ', ifoodDescription: '', ifoodPrice: '' })).toBe('')
  })
})

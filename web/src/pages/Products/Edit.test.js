import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const page = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), 'Edit.svelte'), 'utf8')

describe('Products Edit iFood', () => {
  it('manda preço e descrição iFood no mesmo Salvar', () => {
    expect(page).toMatch(/save_ifood: '1'/)
    expect(page).toMatch(/ifood_price: ifoodPrice/)
    expect(page).toMatch(/ifood_description: ifoodDescription/)
    expect(page).toMatch(/let ifoodPrice = product\.ifoodPriceRaw/)
    expect(page).toMatch(/let ifoodDescription = product\.ifoodDescription/)
  })

  it('tem o card iFood com preço e textarea', () => {
    expect(page).toMatch(/>iFood</)
    expect(page).toMatch(/id="ifood_price"/)
    expect(page).toMatch(/id="ifood_description"/)
    expect(page).toMatch(/Preço iFood/)
    expect(page).toMatch(/Descrição iFood/)
  })
})

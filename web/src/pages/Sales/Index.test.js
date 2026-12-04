import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const dir = dirname(fileURLToPath(import.meta.url))
const indexPage = readFileSync(resolve(dir, 'Index.svelte'), 'utf8')
const showPage = readFileSync(resolve(dir, 'Show.svelte'), 'utf8')

describe('datas das vendas', () => {
  it('lista e ficha usam formatSaleDate em vez do ISO cru', () => {
    expect(indexPage).toMatch(/formatSaleDate\(sale\.soldAt\)/)
    expect(showPage).toMatch(/formatSaleDate\(sale\.soldAt\)/)
    expect(indexPage).not.toMatch(/soldAt\?\.slice/)
    expect(showPage).not.toMatch(/soldAt\?\.slice/)
  })
})

describe('editar venda', () => {
  it('lista mostra Editar quando canEdit, não só quando pode cancelar', () => {
    expect(indexPage).toMatch(/\{#if sale\.canEdit\}/)
    expect(indexPage).toMatch(/\/sales\/\$\{sale\.id\}\/edit/)
    expect(showPage).toMatch(/\{#if sale\.canEdit\}/)
    expect(showPage).toMatch(/Editar/)
  })
})

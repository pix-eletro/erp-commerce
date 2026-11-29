import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const shell = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), 'AppShell.svelte'), 'utf8')

describe('AppShell', () => {
  it('abre o atalho Catálogo em nova aba', () => {
    const match = shell.match(/<a\s+href="\/"[\s\S]*?<\/a>/)
    expect(match).toBeTruthy()
    expect(match[0]).toMatch(/Catálogo/)
    expect(match[0]).toMatch(/target="_blank"/)
    expect(match[0]).toMatch(/rel="noopener noreferrer"/)
    expect(match[0]).not.toMatch(/use:inertia/)
  })

  it('não tem atalho /ifood no admin', () => {
    expect(shell).not.toMatch(/href: '\/ifood'/)
    expect(shell).not.toMatch(/key: 'ifood'/)
  })

  it('usa a marca pixel e PIX ELETRO. no casco', () => {
    expect(shell).toMatch(/import PixEletroMark from '@\/components\/PixEletroMark\.svelte'/)
    expect(shell).toMatch(/companyName = 'Pix Eletro'/)
    expect(shell).not.toMatch(/AuctionHQ/)
    expect(shell).toMatch(/<PixEletroMark /)
    expect(shell).toMatch(/\{brand\}<span class="text-secondary">\.<\/span>/)
    expect(shell).not.toMatch(/brandMain/)
    expect(shell).not.toMatch(/font-black/)
    expect(shell).not.toMatch(/Admin · ERP/)
    expect(shell).not.toMatch(/uppercase tracking/)
  })
})

import { describe, expect, it } from 'vitest'
import { ADMIN_SIDEBAR_STORAGE_KEY, loadSidebarOpen, saveSidebarOpen } from './adminSidebar.js'

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial))
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
  }
}

describe('adminSidebar', () => {
  it('defaults to open when nothing is stored', () => {
    expect(loadSidebarOpen(memoryStorage())).toBe(true)
  })

  it('reads stored closed state', () => {
    expect(loadSidebarOpen(memoryStorage({ [ADMIN_SIDEBAR_STORAGE_KEY]: '0' }))).toBe(false)
  })

  it('saves open and closed states', () => {
    const storage = memoryStorage()
    saveSidebarOpen(false, storage)
    expect(storage.getItem(ADMIN_SIDEBAR_STORAGE_KEY)).toBe('0')
    saveSidebarOpen(true, storage)
    expect(storage.getItem(ADMIN_SIDEBAR_STORAGE_KEY)).toBe('1')
  })

  it('survives storage that throws', () => {
    const broken = {
      getItem() {
        throw new Error('blocked')
      },
      setItem() {
        throw new Error('blocked')
      },
    }
    expect(loadSidebarOpen(broken)).toBe(true)
    expect(() => saveSidebarOpen(false, broken)).not.toThrow()
  })
})

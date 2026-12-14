/**
 * Persist whether the admin desktop sidebar is open. Default: open.
 * Stored as '1'/'0' so a stale value never crashes the shell.
 */

export const ADMIN_SIDEBAR_STORAGE_KEY = 'leilao-erp.admin.sidebar.open'

function storageOrNull(storage) {
  if (storage) return storage
  return typeof localStorage !== 'undefined' ? localStorage : null
}

/** @param {Storage | null | undefined} [storage] */
export function loadSidebarOpen(storage) {
  const store = storageOrNull(storage)
  if (!store) return true
  try {
    return store.getItem(ADMIN_SIDEBAR_STORAGE_KEY) !== '0'
  } catch {
    return true
  }
}

/** @param {boolean} open @param {Storage | null | undefined} [storage] */
export function saveSidebarOpen(open, storage) {
  const store = storageOrNull(storage)
  if (!store) return
  try {
    store.setItem(ADMIN_SIDEBAR_STORAGE_KEY, open ? '1' : '0')
  } catch {
    // private mode / quota — ignore
  }
}

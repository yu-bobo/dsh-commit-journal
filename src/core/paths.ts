import { existsSync, mkdirSync } from 'fs'
import { join } from 'path'
import { ensureDataRoot } from './dataRoot.js'
import {
  ACCOUNT_EXPORTS_SUBDIR,
  migrateAccountExportDirs
} from './exportLayout.js'
import { getExportsPathSetting } from './settings.js'

export {
  legacyDataRoot,
  migrateLegacyDataRoot,
  resolveDefaultDataRoot,
  resolveDshHome
} from './dataRoot.js'

export { migrateAccountExportDirs } from './exportLayout.js'

export function getDataRoot(): string {
  return ensureDataRoot()
}

export function defaultExportsDir(): string {
  return join(getDataRoot(), 'exports')
}

export function exportsDir(): string {
  const custom = getExportsPathSetting()
  const root = custom || defaultExportsDir()
  mkdirSync(root, { recursive: true })
  migrateAccountExportDirs(root)
  mkdirSync(join(root, ACCOUNT_EXPORTS_SUBDIR), { recursive: true })
  mkdirSync(join(root, 'reports'), { recursive: true })
  return root
}

/**
 * 同步按日导出目录：exports/accounts/<accountId>/
 */
export function accountExportsDir(accountId: string): string {
  const dir = join(exportsDir(), ACCOUNT_EXPORTS_SUBDIR, accountId)
  mkdirSync(dir, { recursive: true })
  return dir
}

export function reportsDir(): string {
  const dir = join(exportsDir(), 'reports')
  mkdirSync(dir, { recursive: true })
  return dir
}

export function accountsPath(): string {
  return join(getDataRoot(), 'accounts.json')
}

export function settingsPath(): string {
  return join(getDataRoot(), 'settings.json')
}

// UI 进程 listen 后写入，面板侧可读以解析自定义 uiPort
export function uiListenPath(): string {
  return join(getDataRoot(), 'ui-listen.json')
}

export function secretPath(name: string): string {
  return join(getDataRoot(), 'secrets', `${name}.bin`)
}

export function dbPath(): string {
  return join(getDataRoot(), 'data.json')
}

export function achievementsPath(): string {
  return join(getDataRoot(), 'achievements.json')
}

export function holidayCacheDir(): string {
  const dir = join(getDataRoot(), 'holiday-cache')
  mkdirSync(dir, { recursive: true })
  return dir
}

export function ensureDataLayout(): void {
  getDataRoot()
  if (!existsSync(exportsDir())) mkdirSync(exportsDir(), { recursive: true })
}

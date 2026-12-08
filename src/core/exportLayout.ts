import { existsSync, mkdirSync, readdirSync, renameSync } from 'fs'
import { join } from 'path'

export const ACCOUNT_EXPORTS_SUBDIR = 'accounts'

// 账号 id 目录名（uuid）；旧版按日落盘曾直接挂在 exports/ 根下
const ACCOUNT_DIR_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * 把 exports/<accountId>/ 迁到 exports/accounts/<accountId>/（仅迁 uuid 目录）
 */
export function migrateAccountExportDirs(exportsRoot: string): void {
  if (!existsSync(exportsRoot)) return
  const accountsRoot = join(exportsRoot, ACCOUNT_EXPORTS_SUBDIR)
  for (const name of readdirSync(exportsRoot)) {
    if (name === 'reports' || name === ACCOUNT_EXPORTS_SUBDIR) continue
    if (!ACCOUNT_DIR_RE.test(name)) continue
    const from = join(exportsRoot, name)
    const to = join(accountsRoot, name)
    if (existsSync(to)) continue
    mkdirSync(accountsRoot, { recursive: true })
    try {
      renameSync(from, to)
    } catch {
      // 占用中则跳过，下次启动再试
    }
  }
}

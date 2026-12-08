import { existsSync, mkdirSync, readdirSync, renameSync, rmdirSync } from 'fs'
import { homedir } from 'os'
import { dirname, join } from 'path'

const PLUGIN_DIR_NAME = 'commit-journal'
const LEGACY_HOME_DIR_NAME = '.dsh-commit-journal'

/**
 * DSH 家目录：DSH_HOME → ~/.dsh
 */
export function resolveDshHome(env: NodeJS.ProcessEnv = process.env): string {
  const fromEnv = env.DSH_HOME?.trim()
  if (fromEnv) return fromEnv
  return join(homedir(), '.dsh')
}

/**
 * 旧版独立数据根（家目录下的 .dsh-commit-journal）
 */
export function legacyDataRoot(): string {
  return join(homedir(), LEGACY_HOME_DIR_NAME)
}

/**
 * 默认数据根：DSH_COMMIT_JOURNAL_HOME → ~/.dsh/commit-journal（或 $DSH_HOME/commit-journal）
 */
export function resolveDefaultDataRoot(env: NodeJS.ProcessEnv = process.env): string {
  const override = env.DSH_COMMIT_JOURNAL_HOME?.trim()
  if (override) return override
  return join(resolveDshHome(env), PLUGIN_DIR_NAME)
}

function dirLooksPopulated(root: string): boolean {
  if (!existsSync(root)) return false
  return (
    existsSync(join(root, 'accounts.json')) ||
    existsSync(join(root, 'data.json')) ||
    existsSync(join(root, 'settings.json')) ||
    existsSync(join(root, 'secrets'))
  )
}

/**
 * 若新目录尚无数据且旧 ~/.dsh-commit-journal 有数据，则迁到 ~/.dsh/commit-journal
 */
export function migrateLegacyDataRoot(nextRoot: string, legacyRoot = legacyDataRoot()): void {
  if (nextRoot === legacyRoot) return
  if (!dirLooksPopulated(legacyRoot)) return
  if (dirLooksPopulated(nextRoot)) return

  mkdirSync(dirname(nextRoot), { recursive: true })
  if (!existsSync(nextRoot)) {
    renameSync(legacyRoot, nextRoot)
    return
  }

  for (const name of readdirSync(legacyRoot)) {
    const from = join(legacyRoot, name)
    const to = join(nextRoot, name)
    if (existsSync(to)) continue
    renameSync(from, to)
  }
  try {
    if (readdirSync(legacyRoot).length === 0) rmdirSync(legacyRoot)
  } catch {
    // 忽略清理失败
  }
}

/**
 * 解析并确保数据根存在；默认路径下会尝试从旧目录迁移。
 */
export function ensureDataRoot(env: NodeJS.ProcessEnv = process.env): string {
  const root = resolveDefaultDataRoot(env)
  if (!env.DSH_COMMIT_JOURNAL_HOME?.trim()) {
    migrateLegacyDataRoot(root)
  }
  mkdirSync(root, { recursive: true })
  mkdirSync(join(root, 'secrets'), { recursive: true })
  return root
}

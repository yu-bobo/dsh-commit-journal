import type { Account } from './types.js'

// 空覆盖 → 只默认同步分支；有覆盖 → 精确列表
export function resolveSyncBranches(
  account: Account,
  repo: { id: string; defaultBranch?: string }
): string[] {
  const override = account.repoBranches[repo.id]
  if (override && override.length > 0) return [...override]
  const fallback =
    (repo.defaultBranch || '').trim() ||
    (account.defaultBranch || '').trim() ||
    'master'
  return [fallback]
}

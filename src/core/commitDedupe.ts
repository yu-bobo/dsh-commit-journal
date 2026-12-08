import type { StoredCommit } from './types.js'

function statsScore(c: StoredCommit): number {
  return (c.additions != null ? 1 : 0) + (c.deletions != null ? 1 : 0)
}

/**
 * 按 sha 去重；保留首次出现顺序。同 sha 优先保留带增删行统计的一条。
 */
export function dedupeCommitsBySha(commits: StoredCommit[]): StoredCommit[] {
  const best = new Map<string, StoredCommit>()
  for (const c of commits) {
    const prev = best.get(c.sha)
    if (!prev || statsScore(c) > statsScore(prev)) {
      best.set(c.sha, c)
    }
  }
  const out: StoredCommit[] = []
  const seen = new Set<string>()
  for (const c of commits) {
    if (seen.has(c.sha)) continue
    seen.add(c.sha)
    out.push(best.get(c.sha)!)
  }
  return out
}

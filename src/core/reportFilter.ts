import type { StoredCommit } from './types.js'
import { authorMatchesAny } from './authorMatch.js'
import { commitTitleLine } from './commitText.js'
import { extractCommitType } from './commitParse.js'

export { extractCommitType } from './commitParse.js'

export interface ReportFilterOptions {
  // 默认 true
  excludeMerge?: boolean
  // 小写 type 黑名单，默认空
  excludeTypes?: string[]
  // 作者名/邮箱子串白名单（小写比较）；非空时只保留匹配项
  includeAuthors?: string[]
  // 作者名/邮箱子串黑名单（小写比较），默认空
  excludeAuthors?: string[]
}

export interface ReportFilterStats {
  merge: number
  type: number
  author: number
}

export interface ReportFilterResult {
  kept: StoredCommit[]
  rawCount: number
  excluded: ReportFilterStats
}

// Merge branch / Merge pull request / Merge remote-tracking …
const MERGE_TITLE =
  /^(merge\s+(branch|pull\s+request|remote-tracking)\b|merge\s+[0-9a-f]{7,}\s+into\b)/i

/**
 * 判断是否为合并类提交（仅看标题行）
 */
export function isMergeCommit(commit: StoredCommit): boolean {
  return MERGE_TITLE.test(commitTitleLine(commit))
}

/**
 * 报告侧过滤：归组前去掉噪音。默认只排除 merge。
 */
export function filterReportCommits(
  commits: StoredCommit[],
  opts: ReportFilterOptions = {}
): ReportFilterResult {
  const excludeMerge = opts.excludeMerge !== false
  const excludeTypes = (opts.excludeTypes || []).map((t) => t.trim().toLowerCase()).filter(Boolean)
  const includeAuthors = (opts.includeAuthors || [])
    .map((a) => a.trim().toLowerCase())
    .filter(Boolean)
  const excludeAuthors = (opts.excludeAuthors || [])
    .map((a) => a.trim().toLowerCase())
    .filter(Boolean)
  const typeSet = new Set(excludeTypes)

  const excluded: ReportFilterStats = { merge: 0, type: 0, author: 0 }
  const kept: StoredCommit[] = []

  for (const c of commits) {
    if (excludeMerge && isMergeCommit(c)) {
      excluded.merge++
      continue
    }
    if (typeSet.size > 0) {
      const type = extractCommitType(c)
      if (type && typeSet.has(type)) {
        excluded.type++
        continue
      }
    }
    // 先白名单（作者别名），再黑名单
    if (
      includeAuthors.length > 0 &&
      !authorMatchesAny(c.authorName, c.authorEmail, includeAuthors)
    ) {
      excluded.author++
      continue
    }
    if (
      excludeAuthors.length > 0 &&
      authorMatchesAny(c.authorName, c.authorEmail, excludeAuthors)
    ) {
      excluded.author++
      continue
    }
    kept.push(c)
  }

  return { kept, rawCount: commits.length, excluded }
}

/**
 * 报告头用的排除说明
 */
export function formatExclusionSummary(excluded: ReportFilterStats): string {
  const parts: string[] = []
  if (excluded.merge) parts.push(`merge ${excluded.merge}`)
  if (excluded.type) parts.push(`type ${excluded.type}`)
  if (excluded.author) parts.push(`author ${excluded.author}`)
  return parts.length ? parts.join(' / ') : ''
}

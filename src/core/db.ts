import { existsSync, readFileSync, writeFileSync } from 'fs'
import dayjs, { type Dayjs } from 'dayjs'
import { dbPath } from './paths.js'
import type {
  ActivityData,
  ActivityDay,
  RepoRef,
  StoredCommit,
  SyncLog,
  SyncState
} from './types.js'
import { mergeBranchLists } from './commitBranches.js'
import { dedupeCommitsBySha } from './commitDedupe.js'
import { isMergeCommit } from './reportFilter.js'

export interface RepoRecord extends RepoRef {
  accountId: string
}

interface DbData {
  repos: RepoRecord[]
  commits: StoredCommit[]
  syncState: SyncState[]
  syncLogs: SyncLog[]
}

const empty: DbData = {
  repos: [],
  commits: [],
  syncState: [],
  syncLogs: []
}

function migrateCommit(raw: any): StoredCommit {
  const branches = mergeBranchLists(
    Array.isArray(raw.branches) ? raw.branches : undefined
  )
  return {
    ...raw,
    repoId: String(raw.repoId),
    ...(branches.length ? { branches } : {})
  }
}

function migrateRepo(raw: any): RepoRecord {
  return {
    accountId: String(raw.accountId),
    id: String(raw.id),
    name: String(raw.name || ''),
    fullName: String(raw.fullName || raw.pathWithNamespace || raw.name || ''),
    webUrl: String(raw.webUrl || ''),
    lastActivityAt: raw.lastActivityAt,
    defaultBranch: raw.defaultBranch,
    accessLevel: raw.accessLevel,
    visibility: raw.visibility,
    starred: raw.starred,
    participating: raw.participating
  }
}

function migrateSyncState(raw: any): SyncState {
  const branch =
    raw.branch != null && String(raw.branch).trim()
      ? String(raw.branch).trim()
      : undefined
  return {
    accountId: String(raw.accountId),
    repoId: String(raw.repoId),
    ...(branch ? { branch } : {}),
    lastSyncedAt: String(raw.lastSyncedAt || ''),
    lookbackDays: raw.lookbackDays
  }
}

function load(): DbData {
  const path = dbPath()
  if (!existsSync(path)) return structuredClone(empty)
  try {
    const raw = JSON.parse(readFileSync(path, 'utf8'))
    return {
      repos: (raw.repos || []).map(migrateRepo),
      commits: (raw.commits || []).map(migrateCommit),
      syncState: (raw.syncState || []).map(migrateSyncState),
      syncLogs: raw.syncLogs || []
    }
  } catch {
    return structuredClone(empty)
  }
}

function save(data: DbData): void {
  writeFileSync(dbPath(), JSON.stringify(data, null, 2), 'utf8')
}

const ACTIVITY_MAX_YEARS = 8

function mondayOf(d: Dayjs): Dayjs {
  return d.subtract((d.day() + 6) % 7, 'day')
}

function resolveActivityRange(year?: number): { from: Dayjs; to: Dayjs } {
  const today = dayjs().startOf('day')
  if (year != null && Number.isFinite(year)) {
    const start = dayjs(`${year}-01-01`).startOf('day')
    const end = dayjs(`${year}-12-31`).endOf('day')
    return { from: start, to: end.isAfter(today) ? today : end }
  }
  return { from: mondayOf(today).subtract(52, 'week'), to: today }
}

export const db = {
  upsertRepos(accountId: string, repos: RepoRef[]): void {
    const data = load()
    const others = data.repos.filter((r) => r.accountId !== accountId)
    data.repos = [...others, ...repos.map((r) => ({ ...r, accountId }))]
    save(data)
  },

  listRepos(accountId: string): RepoRecord[] {
    return load().repos.filter((r) => r.accountId === accountId)
  },

  listReposWithCommits(accountId: string): RepoRecord[] {
    const data = load()
    const nameById = new Map<string, string>()
    for (const c of data.commits) {
      if (c.accountId !== accountId) continue
      if (!nameById.has(c.repoId)) nameById.set(c.repoId, c.repoName)
    }
    if (nameById.size === 0) return []
    const byId = new Map(
      data.repos.filter((r) => r.accountId === accountId).map((r) => [r.id, r])
    )
    const list: RepoRecord[] = []
    for (const [id, repoName] of nameById) {
      const existing = byId.get(id)
      if (existing) list.push(existing)
      else {
        list.push({
          accountId,
          id,
          name: repoName,
          fullName: repoName,
          webUrl: ''
        })
      }
    }
    list.sort((a, b) => (a.fullName || a.name).localeCompare(b.fullName || b.name))
    return list
  },

  getSyncState(
    accountId: string,
    repoId: string,
    branch: string
  ): SyncState | undefined {
    const rows = load().syncState.filter(
      (s) => s.accountId === accountId && s.repoId === repoId
    )
    const exact = rows.find((s) => (s.branch || '') === branch)
    if (exact) return exact
    // 旧数据无 branch：仅在查该仓「默认分支」时由调用方决定是否回退
    return undefined
  },

  // 无 branch 字段的旧同步状态（升级前一仓一条）
  getLegacySyncState(accountId: string, repoId: string): SyncState | undefined {
    return load().syncState.find(
      (s) => s.accountId === accountId && s.repoId === repoId && !s.branch
    )
  },

  setSyncState(state: SyncState): void {
    const data = load()
    const branch = (state.branch || '').trim()
    const next: SyncState = { ...state, branch }
    const idx = data.syncState.findIndex(
      (s) =>
        s.accountId === next.accountId &&
        s.repoId === next.repoId &&
        (s.branch || '') === branch
    )
    if (idx >= 0) data.syncState[idx] = next
    else data.syncState.push(next)
    // 写入带 branch 的新行后，清掉同仓无 branch 的旧行，避免重复回退
    if (branch) {
      data.syncState = data.syncState.filter(
        (s) =>
          !(
            s.accountId === next.accountId &&
            s.repoId === next.repoId &&
            !s.branch
          )
      )
    }
    save(data)
  },

  getCommit(accountId: string, sha: string): StoredCommit | undefined {
    return load().commits.find((c) => c.accountId === accountId && c.sha === sha)
  },

  getCommitById(accountId: string, id: string): StoredCommit | undefined {
    return load().commits.find((c) => c.accountId === accountId && c.id === id)
  },

  // 缺增删行汇总的提交（按 committedAt 新→旧），用于同步后补拉
  listCommitsMissingStats(accountId: string, limit = 80): StoredCommit[] {
    return load()
      .commits.filter(
        (c) =>
          c.accountId === accountId && c.additions == null && c.deletions == null
      )
      .sort((a, b) => b.committedAt.localeCompare(a.committedAt))
      .slice(0, Math.max(0, limit))
      .map((c) => ({ ...c }))
  },

  insertCommits(commits: StoredCommit[]): { inserted: number; updated: number } {
    if (commits.length === 0) return { inserted: 0, updated: 0 }
    const data = load()
    const index = new Map(data.commits.map((c, i) => [`${c.accountId}:${c.sha}`, i]))
    let inserted = 0
    let updated = 0
    for (const c of commits) {
      const key = `${c.accountId}:${c.sha}`
      const incomingBranches = mergeBranchLists(c.branches)
      const normalized: StoredCommit = {
        ...c,
        ...(incomingBranches.length ? { branches: incomingBranches } : {})
      }
      const idx = index.get(key)
      if (idx == null) {
        data.commits.push(normalized)
        index.set(key, data.commits.length - 1)
        inserted++
        continue
      }
      const prev = data.commits[idx]
      const nextMsg = (normalized.message || '').trim()
      const prevMsg = (prev.message || '').trim()
      const msgUpgrade = Boolean(nextMsg && nextMsg.length > prevMsg.length)
      const statsUpgrade =
        prev.additions == null &&
        prev.deletions == null &&
        (normalized.additions != null ||
          normalized.deletions != null ||
          normalized.filesChanged != null)
      const mergedBranches = mergeBranchLists(prev.branches, normalized.branches)
      const branchChanged =
        mergedBranches.join('\0') !== mergeBranchLists(prev.branches).join('\0')
      if (!msgUpgrade && !statsUpgrade && !branchChanged) continue
      data.commits[idx] = {
        ...prev,
        title: msgUpgrade ? normalized.title || prev.title : prev.title,
        message: msgUpgrade ? nextMsg : prev.message,
        webUrl: normalized.webUrl || prev.webUrl,
        syncedAt: normalized.syncedAt || prev.syncedAt,
        ...(statsUpgrade
          ? {
              additions: normalized.additions,
              deletions: normalized.deletions,
              filesChanged: normalized.filesChanged
            }
          : {}),
        ...(mergedBranches.length ? { branches: mergedBranches } : {})
      }
      updated++
    }
    if (inserted > 0 || updated > 0) save(data)
    return { inserted, updated }
  },

  queryCommits(opts: {
    accountId?: string
    // 多账号查询；有值时优先于 accountId
    accountIds?: string[]
    repoId?: string
    from?: string
    to?: string
    keyword?: string
    limit?: number
    offset?: number
    // 默认排除 merge（与活跃/报告默认一致）；报告出勤等需原始条数时传 false
    excludeMerge?: boolean
  }): { items: StoredCommit[]; total: number } {
    const idList =
      opts.accountIds && opts.accountIds.length > 0
        ? [...new Set(opts.accountIds.map(String))]
        : opts.accountId
          ? [opts.accountId]
          : []
    const idSet = new Set(idList)
    let items = load().commits.filter((c) => idSet.has(c.accountId))
    if (opts.excludeMerge !== false) {
      items = items.filter((c) => !isMergeCommit(c))
    }
    if (opts.repoId != null) items = items.filter((c) => c.repoId === opts.repoId)
    if (opts.from) {
      const from = opts.from
      items = items.filter((c) => c.committedAt >= from)
    }
    if (opts.to) {
      const to =
        opts.to.endsWith('Z') || opts.to.includes('T')
          ? opts.to
          : `${opts.to}T23:59:59.999Z`
      items = items.filter((c) => c.committedAt <= to)
    }
    if (opts.keyword) {
      const kw = opts.keyword.toLowerCase()
      items = items.filter(
        (c) =>
          c.title.toLowerCase().includes(kw) ||
          c.message.toLowerCase().includes(kw) ||
          c.repoName.toLowerCase().includes(kw)
      )
    }
    items.sort((a, b) => b.committedAt.localeCompare(a.committedAt))
    items = dedupeCommitsBySha(items)
    const total = items.length
    const offset = opts.offset ?? 0
    const limit = opts.limit ?? 200
    return { items: items.slice(offset, offset + limit), total }
  },

  getActivity(accountId: string, year?: number): ActivityData {
    const data = load()
    const { from, to } = resolveActivityRange(year)
    const today = dayjs().startOf('day')
    const yearSet = new Set<number>([today.year()])
    const byDay = new Map<
      string,
      { count: number; additions: number; deletions: number; filesChanged: number; withStats: number; withFiles: number }
    >()

    for (const c of data.commits) {
      if (c.accountId !== accountId) continue
      const at = dayjs(c.committedAt)
      if (!at.isValid()) continue
      // 年份下拉仍按全部提交推算；热力只计非 merge（与报告默认一致）
      yearSet.add(at.year())
      if (isMergeCommit(c)) continue
      if (at.isBefore(from, 'day') || at.isAfter(to, 'day')) continue
      const key = at.format('YYYY-MM-DD')
      let bucket = byDay.get(key)
      if (!bucket) {
        bucket = {
          count: 0,
          additions: 0,
          deletions: 0,
          filesChanged: 0,
          withStats: 0,
          withFiles: 0
        }
        byDay.set(key, bucket)
      }
      bucket.count++
      if (c.additions != null || c.deletions != null) {
        bucket.withStats++
        bucket.additions += c.additions ?? 0
        bucket.deletions += c.deletions ?? 0
      }
      if (c.filesChanged != null) {
        bucket.withFiles++
        bucket.filesChanged += c.filesChanged
      }
    }

    const days: ActivityDay[] = Array.from(byDay.entries())
      .map(([date, b]) => {
        const day: ActivityDay = { date, count: b.count }
        if (b.withStats > 0) {
          day.additions = b.additions
          day.deletions = b.deletions
        }
        if (b.withFiles > 0) day.filesChanged = b.filesChanged
        return day
      })
      .sort((a, b) => a.date.localeCompare(b.date))

    let longestStreak = 0
    let streak = 0
    let maxDayCount = 0
    let maxDayDate: string | null = null
    let totalAdditions = 0
    let totalDeletions = 0
    let totalFilesChanged = 0
    let commitsWithStats = 0
    for (const d of days) {
      if (d.additions != null || d.deletions != null) {
        totalAdditions += d.additions ?? 0
        totalDeletions += d.deletions ?? 0
      }
      if (d.filesChanged != null) totalFilesChanged += d.filesChanged
    }
    for (const b of byDay.values()) commitsWithStats += b.withStats

    for (let cur = from, guard = 0; !cur.isAfter(to, 'day') && guard < 1000; guard++) {
      const count = byDay.get(cur.format('YYYY-MM-DD'))?.count ?? 0
      if (count > 0) {
        streak++
        if (streak > longestStreak) longestStreak = streak
        if (count > maxDayCount) {
          maxDayCount = count
          maxDayDate = cur.format('YYYY-MM-DD')
        }
      } else {
        streak = 0
      }
      cur = cur.add(1, 'day')
    }

    const years = Array.from(yearSet)
      .sort((a, b) => b - a)
      .slice(0, ACTIVITY_MAX_YEARS)

    return {
      years,
      from: from.format('YYYY-MM-DD'),
      to: to.format('YYYY-MM-DD'),
      days,
      stats: {
        totalCommits: days.reduce((sum, d) => sum + d.count, 0),
        activeDays: days.length,
        longestStreak,
        maxDayCount,
        maxDayDate,
        totalAdditions,
        totalDeletions,
        totalFilesChanged,
        commitsWithStats
      }
    }
  },

  listDayCommits(accountId: string, date: string): StoredCommit[] {
    const target = dayjs(date)
    if (!target.isValid()) return []
    const key = target.format('YYYY-MM-DD')
    return load()
      .commits.filter(
        (c) =>
          c.accountId === accountId &&
          dayjs(c.committedAt).format('YYYY-MM-DD') === key &&
          !isMergeCommit(c)
      )
      .sort((a, b) => b.committedAt.localeCompare(a.committedAt))
  },

  addSyncLog(log: SyncLog): void {
    const data = load()
    data.syncLogs.unshift(log)
    data.syncLogs = data.syncLogs.slice(0, 500)
    save(data)
  },

  listSyncLogs(
    accountId: string,
    limit = 20,
    offset = 0
  ): { items: SyncLog[]; total: number } {
    const all = load().syncLogs.filter((l) => l.accountId === accountId)
    return { items: all.slice(offset, offset + limit), total: all.length }
  },

  // 清除同步日志；不传 accountId 时清空全部
  clearSyncLogs(accountId?: string): number {
    const data = load()
    const before = data.syncLogs.length
    data.syncLogs = accountId
      ? data.syncLogs.filter((l) => l.accountId !== accountId)
      : []
    const deleted = before - data.syncLogs.length
    if (deleted > 0) save(data)
    return deleted
  },

  deleteAccountData(accountId: string): void {
    const data = load()
    data.repos = data.repos.filter((r) => r.accountId !== accountId)
    data.commits = data.commits.filter((c) => c.accountId !== accountId)
    data.syncState = data.syncState.filter((s) => s.accountId !== accountId)
    data.syncLogs = data.syncLogs.filter((l) => l.accountId !== accountId)
    save(data)
  },

  clearCommits(accountId: string, repoId?: string): { deletedCommits: number } {
    const data = load()
    const before = data.commits.length
    if (repoId != null) {
      data.commits = data.commits.filter(
        (c) => !(c.accountId === accountId && c.repoId === repoId)
      )
      data.syncState = data.syncState.filter(
        (s) => !(s.accountId === accountId && s.repoId === repoId)
      )
    } else {
      data.commits = data.commits.filter((c) => c.accountId !== accountId)
      data.syncState = data.syncState.filter((s) => s.accountId !== accountId)
    }
    const deletedCommits = before - data.commits.length
    save(data)
    return { deletedCommits }
  }
}

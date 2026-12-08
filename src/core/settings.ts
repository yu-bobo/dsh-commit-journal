import { existsSync, readFileSync, writeFileSync } from 'fs'
import {
  AppSettings,
  DEFAULT_REPORT_EXCLUDE_MERGE,
  DEFAULT_REPORT_GROUP_BY,
  DEFAULT_SYNC_INTERVAL_MINUTES,
  DEFAULT_SYNC_LOOKBACK_DAYS,
  DEFAULT_UI_PORT,
  type ReportGroupBy
} from './types.js'
import { defaultExportsDir, settingsPath } from './paths.js'

const defaults: AppSettings = {
  exportsPath: '',
  syncIntervalMinutes: DEFAULT_SYNC_INTERVAL_MINUTES,
  syncLookbackDays: DEFAULT_SYNC_LOOKBACK_DAYS,
  uiPort: DEFAULT_UI_PORT,
  reportExcludeMerge: DEFAULT_REPORT_EXCLUDE_MERGE,
  reportExcludeTypes: [],
  reportExcludeAuthors: [],
  reportAuthorAliases: [],
  reportGroupBy: DEFAULT_REPORT_GROUP_BY
}

function load(): AppSettings {
  const path = settingsPath()
  if (!existsSync(path)) return { ...defaults }
  try {
    return { ...defaults, ...JSON.parse(readFileSync(path, 'utf8')) }
  } catch {
    return { ...defaults }
  }
}

function save(settings: AppSettings): void {
  writeFileSync(settingsPath(), JSON.stringify(settings, null, 2), 'utf8')
}

export function getSettings(): AppSettings {
  return load()
}

function normalizeStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.map((v) => String(v).trim()).filter(Boolean)
}

export function updateSettings(patch: Partial<AppSettings>): AppSettings {
  // 省略 undefined，避免面板只改同步项时清空报告列表设置
  const cleaned: Partial<AppSettings> = {}
  for (const [key, value] of Object.entries(patch)) {
    if (value !== undefined) {
      ;(cleaned as Record<string, unknown>)[key] = value
    }
  }
  const next = { ...load(), ...cleaned }
  if (next.syncIntervalMinutes < 5) next.syncIntervalMinutes = 5
  if (next.syncLookbackDays < 1) next.syncLookbackDays = 1
  if (next.uiPort < 1024 || next.uiPort > 65535) next.uiPort = DEFAULT_UI_PORT
  if (cleaned.reportExcludeMerge !== undefined) {
    next.reportExcludeMerge = Boolean(cleaned.reportExcludeMerge)
  }
  if (cleaned.reportExcludeTypes !== undefined) {
    next.reportExcludeTypes = normalizeStringList(cleaned.reportExcludeTypes)
  }
  if (cleaned.reportExcludeAuthors !== undefined) {
    next.reportExcludeAuthors = normalizeStringList(cleaned.reportExcludeAuthors)
  }
  if (cleaned.reportAuthorAliases !== undefined) {
    next.reportAuthorAliases = normalizeStringList(cleaned.reportAuthorAliases)
  }
  if (cleaned.reportGroupBy !== undefined) {
    next.reportGroupBy = normalizeGroupBy(cleaned.reportGroupBy)
  }
  save(next)
  return next
}

function normalizeGroupBy(value: unknown): ReportGroupBy {
  if (value === 'day' || value === 'flat' || value === 'repo' || value === 'ticket') return value
  return DEFAULT_REPORT_GROUP_BY
}

export function getExportsPathSetting(): string {
  return (load().exportsPath || '').trim()
}

export function getSyncIntervalMinutes(): number {
  return load().syncIntervalMinutes || DEFAULT_SYNC_INTERVAL_MINUTES
}

export function getSyncLookbackDays(): number {
  return load().syncLookbackDays || DEFAULT_SYNC_LOOKBACK_DAYS
}

export function getUiPort(): number {
  return load().uiPort || DEFAULT_UI_PORT
}

export function getReportExcludeMerge(): boolean {
  const v = load().reportExcludeMerge
  return v === undefined ? DEFAULT_REPORT_EXCLUDE_MERGE : Boolean(v)
}

export function getReportExcludeTypes(): string[] {
  return normalizeStringList(load().reportExcludeTypes)
}

export function getReportExcludeAuthors(): string[] {
  return normalizeStringList(load().reportExcludeAuthors)
}

export function getReportAuthorAliases(): string[] {
  return normalizeStringList(load().reportAuthorAliases)
}

export function getReportGroupBy(): ReportGroupBy {
  return normalizeGroupBy(load().reportGroupBy)
}

export function describeSettings(): Record<string, unknown> {
  const s = load()
  return {
    ...s,
    reportExcludeMerge: getReportExcludeMerge(),
    reportExcludeTypes: getReportExcludeTypes(),
    reportExcludeAuthors: getReportExcludeAuthors(),
    reportAuthorAliases: getReportAuthorAliases(),
    reportGroupBy: getReportGroupBy(),
    resolvedExportsPath: s.exportsPath?.trim() || defaultExportsDir(),
    defaultExportsPath: defaultExportsDir()
  }
}

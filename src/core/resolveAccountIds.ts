/**
 * 将 accountIds 参数规范成去空白的 id 列表（不去重校验）。
 */
export function normalizeAccountIdInput(accountIds?: string[] | string): string[] {
  if (Array.isArray(accountIds)) {
    return accountIds.map((id) => String(id || '').trim()).filter(Boolean)
  }
  if (typeof accountIds === 'string' && accountIds.trim()) {
    return accountIds
      .split(/[,，]/)
      .map((s) => s.trim())
      .filter(Boolean)
  }
  return []
}

/**
 * 校验并去重账号 id；unknown 抛错。
 */
export function assertKnownAccountIds(
  ids: string[],
  availableIds: Iterable<string>
): string[] {
  const available = new Set(availableIds)
  const out: string[] = []
  const seen = new Set<string>()
  for (const id of ids) {
    if (seen.has(id)) continue
    if (!available.has(id)) {
      throw new Error(`账号不存在：${id}`)
    }
    seen.add(id)
    out.push(id)
  }
  return out
}

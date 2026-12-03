// 合并提交来源分支名（去重、保序）
export function mergeBranchLists(
  ...lists: Array<string[] | undefined | null>
): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const list of lists) {
    if (!list) continue
    for (const raw of list) {
      const name = String(raw || '').trim()
      if (!name || seen.has(name)) continue
      seen.add(name)
      out.push(name)
    }
  }
  return out
}

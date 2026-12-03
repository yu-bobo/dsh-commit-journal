// 合并本地 heads 与 remote-tracking：有同名本地分支时优先 heads，远程独有保留 origin/foo 形式

/**
 * 从 for-each-ref short 名列表生成可选分支（可直接给 git log）
 */
export function mergeLocalBranchRefs(
  shortNames: string[],
  defaultBranch?: string
): string[] {
  const heads = new Set<string>()
  const remotes: string[] = []

  for (const raw of shortNames) {
    const name = String(raw || '').trim()
    if (!name) continue
    const slash = name.indexOf('/')
    if (slash < 0) {
      heads.add(name)
      continue
    }
    // origin/HEAD 等符号引用跳过
    if (name.slice(slash + 1) === 'HEAD' || name.endsWith('/HEAD')) continue
    remotes.push(name)
  }

  const unique: string[] = Array.from(heads)
  for (const remoteRef of remotes) {
    const slash = remoteRef.indexOf('/')
    if (slash < 0) continue
    const short = remoteRef.slice(slash + 1)
    if (!short || short === 'HEAD' || heads.has(short)) continue
    if (!unique.includes(remoteRef)) unique.push(remoteRef)
  }

  const def = (defaultBranch || '').trim()
  if (def) {
    const hasDef =
      unique.includes(def) ||
      unique.some((n) => n === `origin/${def}` || n.endsWith(`/${def}`))
    if (!hasDef) unique.unshift(def)
  }

  return unique
}

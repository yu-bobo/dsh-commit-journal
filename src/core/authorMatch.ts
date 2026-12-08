/**
 * 作者名/邮箱是否匹配任一子串（小写 includes）。
 */
export function authorMatchesAny(
  authorName: string,
  authorEmail: string,
  needles: string[]
): boolean {
  if (!needles.length) return false
  const hay = `${authorName} ${authorEmail}`.toLowerCase()
  return needles.some((a) => hay.includes(a))
}

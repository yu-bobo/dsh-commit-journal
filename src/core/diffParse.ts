// 单文件 patch 超过此大小则只标 tooLarge，不解析行
export const MAX_PATCH_BYTES = 100 * 1024

// 与 GitHub commit files 上限对齐
export const MAX_DIFF_FILES = 300

export type DiffLineType = 'context' | 'add' | 'del'

export interface DiffLine {
  type: DiffLineType
  text: string
  oldNo?: number
  newNo?: number
}

export interface DiffHunk {
  oldStart: number
  oldLines: number
  newStart: number
  newLines: number
  lines: DiffLine[]
}

export type DiffFileStatus = 'added' | 'modified' | 'deleted' | 'renamed'

export interface DiffFile {
  path: string
  oldPath?: string
  status: DiffFileStatus
  additions: number
  deletions: number
  binary?: boolean
  tooLarge?: boolean
  hunks: DiffHunk[]
}

export interface CommitDiff {
  files: DiffFile[]
  truncated?: boolean
}

export interface UnifiedPatchInput {
  path: string
  oldPath?: string
  status: DiffFileStatus
  patch?: string
  binary?: boolean
  tooLarge?: boolean
  additions?: number
  deletions?: number
}

const HUNK_HEADER = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/

function finiteNum(value: unknown): number | undefined {
  if (value == null || value === '') return undefined
  const n = Number(value)
  return Number.isFinite(n) ? n : undefined
}

function asText(value: unknown): string {
  return value == null ? '' : String(value)
}

function asBool(value: unknown): boolean {
  return value === true || value === 'true' || value === 1
}

// 读 git 引号路径（含 \ooo 与简单转义）；否则读到空白
function readGitPathToken(input: string, start: number): { raw: string; next: number } | null {
  let i = start
  while (i < input.length && input[i] === ' ') i++
  if (i >= input.length) return null
  if (input[i] !== '"') {
    const j = input.indexOf(' ', i)
    const end = j === -1 ? input.length : j
    return { raw: input.slice(i, end), next: end }
  }
  i++
  let out = ''
  while (i < input.length) {
    const ch = input[i]
    if (ch === '\\') {
      const n = input[i + 1]
      if (n == null) break
      if (/[0-7]/.test(n) && /^[0-7]{3}/.test(input.slice(i + 1, i + 4))) {
        out += String.fromCharCode(parseInt(input.slice(i + 1, i + 4), 8))
        i += 4
        continue
      }
      const simple: Record<string, string> = { n: '\n', t: '\t', '\\': '\\', '"': '"' }
      out += simple[n] ?? n
      i += 2
      continue
    }
    if (ch === '"') {
      i++
      break
    }
    out += ch
    i++
  }
  return { raw: out, next: i }
}

function stripAbPrefix(path: string): string {
  if (!path || path === '/dev/null') return ''
  if (path.startsWith('a/') || path.startsWith('b/')) return path.slice(2)
  return path
}

function unquoteGitPath(raw: string): string {
  const text = raw.trim()
  if (!text.startsWith('"')) return text
  const tok = readGitPathToken(text, 0)
  return tok ? tok.raw : text
}

function pathFromFileHeader(line: string): string {
  let rest = line.slice(4)
  if (rest.startsWith('"')) {
    const tok = readGitPathToken(rest, 0)
    return stripAbPrefix(tok ? tok.raw : rest)
  }
  const tab = rest.indexOf('\t')
  if (tab >= 0) rest = rest.slice(0, tab)
  return stripAbPrefix(rest.trim())
}

function parseDiffGitPaths(line: string): { oldPath: string; newPath: string } | null {
  const prefix = line.startsWith('diff --git ')
    ? 'diff --git '
    : line.startsWith('diff --cc ')
      ? 'diff --cc '
      : ''
  if (!prefix) return null
  const a = readGitPathToken(line, prefix.length)
  if (!a) return null
  const b = readGitPathToken(line, a.next)
  if (!b) return null
  return { oldPath: stripAbPrefix(a.raw), newPath: stripAbPrefix(b.raw) }
}

export function isBinaryDiff(patch: string): boolean {
  return /^Binary files .+ differ$/m.test(patch) || /^GIT binary patch/m.test(patch)
}

export function countHunkStats(hunks: DiffHunk[]): { additions: number; deletions: number } {
  let additions = 0
  let deletions = 0
  for (const hunk of hunks) {
    for (const line of hunk.lines) {
      if (line.type === 'add') additions++
      else if (line.type === 'del') deletions++
    }
  }
  return { additions, deletions }
}

// 解析单个文件的 hunk 正文（可含 diff 头，头会被跳过）
export function parseHunks(patch: string): DiffHunk[] {
  const hunks: DiffHunk[] = []
  let cur: DiffHunk | null = null
  let oldNo = 0
  let newNo = 0
  for (const line of patch.split(/\r?\n/)) {
    const header = HUNK_HEADER.exec(line)
    if (header) {
      cur = {
        oldStart: Number(header[1]),
        oldLines: header[2] != null ? Number(header[2]) : 1,
        newStart: Number(header[3]),
        newLines: header[4] != null ? Number(header[4]) : 1,
        lines: []
      }
      hunks.push(cur)
      oldNo = cur.oldStart
      newNo = cur.newStart
      continue
    }
    if (!cur) continue
    if (line.startsWith('\\') || line === '') continue
    if (line.startsWith('+')) {
      cur.lines.push({ type: 'add', text: line.slice(1), newNo: newNo > 0 ? newNo : undefined })
      newNo++
      continue
    }
    if (line.startsWith('-')) {
      cur.lines.push({ type: 'del', text: line.slice(1), oldNo: oldNo > 0 ? oldNo : undefined })
      oldNo++
      continue
    }
    if (line.startsWith(' ')) {
      cur.lines.push({
        type: 'context',
        text: line.slice(1),
        ...(oldNo > 0 ? { oldNo } : {}),
        ...(newNo > 0 ? { newNo } : {})
      })
      oldNo++
      newNo++
    }
  }
  return hunks
}

// 把一段 unified patch 收成文件；超大或二进制不带 hunks
export function fileFromUnifiedPatch(input: UnifiedPatchInput): DiffFile {
  const patch = input.patch || ''
  const binary = Boolean(input.binary) || isBinaryDiff(patch)
  const tooLarge =
    !binary &&
    (Boolean(input.tooLarge) || Buffer.byteLength(patch, 'utf8') > MAX_PATCH_BYTES)
  const hunks = binary || tooLarge || !patch ? [] : parseHunks(patch)
  const stats = countHunkStats(hunks)
  const additions = hunks.length ? stats.additions : (input.additions ?? stats.additions)
  const deletions = hunks.length ? stats.deletions : (input.deletions ?? stats.deletions)
  const oldPath = input.oldPath && input.oldPath !== input.path ? input.oldPath : undefined
  return {
    path: input.path,
    ...(oldPath ? { oldPath } : {}),
    status: input.status,
    additions,
    deletions,
    ...(binary ? { binary: true } : {}),
    ...(tooLarge ? { tooLarge: true } : {}),
    hunks
  }
}

// GitLab / Codeup 单文件 diff 对象（camelCase 或 snake_case）
export function fileFromProviderDiff(item: any): DiffFile | null {
  const oldPath = asText(item?.old_path ?? item?.oldPath)
  const newPath = asText(item?.new_path ?? item?.newPath)
  const deleted = asBool(item?.deleted_file ?? item?.deletedFile)
  const added = asBool(item?.new_file ?? item?.newFile)
  const renamed =
    asBool(item?.renamed_file ?? item?.renamedFile) ||
    (!deleted && !added && oldPath !== '' && newPath !== '' && oldPath !== newPath)
  const status: DiffFileStatus = deleted
    ? 'deleted'
    : added
      ? 'added'
      : renamed
        ? 'renamed'
        : 'modified'
  const path = deleted ? oldPath || newPath : newPath || oldPath
  if (!path) return null
  return fileFromUnifiedPatch({
    path,
    oldPath: renamed ? oldPath : undefined,
    status,
    patch: asText(item?.diff ?? item?.patch),
    binary: asBool(item?.binary ?? item?.is_binary ?? item?.isBinary),
    tooLarge: asBool(item?.too_large ?? item?.tooLarge),
    additions: finiteNum(item?.additions),
    deletions: finiteNum(item?.deletions)
  })
}

function parseGitSection(lines: string[]): DiffFile | null {
  const paths = parseDiffGitPaths(lines[0] || '')
  if (!paths) return null
  let oldPath = paths.oldPath
  let newPath = paths.newPath
  let status: DiffFileStatus = 'modified'
  let binary = false
  for (const line of lines.slice(1)) {
    if (line.startsWith('@@ ') || line.startsWith('Binary files ') || line.startsWith('GIT binary patch')) {
      if (line.startsWith('Binary files ') || line.startsWith('GIT binary patch')) binary = true
      break
    }
    if (line.startsWith('new file mode ')) status = 'added'
    else if (line.startsWith('deleted file mode ')) status = 'deleted'
    else if (line.startsWith('rename from ')) {
      oldPath = unquoteGitPath(line.slice('rename from '.length))
      status = 'renamed'
    } else if (line.startsWith('rename to ')) {
      newPath = unquoteGitPath(line.slice('rename to '.length))
      status = 'renamed'
    } else if (line.startsWith('copy from ')) {
      oldPath = unquoteGitPath(line.slice('copy from '.length))
      status = 'renamed'
    } else if (line.startsWith('copy to ')) {
      newPath = unquoteGitPath(line.slice('copy to '.length))
      status = 'renamed'
    } else if (line.startsWith('--- ')) {
      const p = pathFromFileHeader(line)
      if (!p) {
        if (status !== 'deleted' && status !== 'renamed') status = 'added'
      } else if (status !== 'renamed') oldPath = p
    } else if (line.startsWith('+++ ')) {
      const p = pathFromFileHeader(line)
      if (!p) status = 'deleted'
      else newPath = p
    }
  }
  if (status === 'modified' && oldPath && newPath && oldPath !== newPath) status = 'renamed'
  const path = status === 'deleted' ? oldPath || newPath : newPath || oldPath
  if (!path) return null
  return fileFromUnifiedPatch({
    path,
    oldPath: status === 'renamed' ? oldPath : undefined,
    status,
    patch: lines.join('\n'),
    binary
  })
}

// 解析 `git show` / `git diff` 全文
export function parseGitDiff(text: string): CommitDiff {
  const lines = text.split(/\r?\n/)
  const starts: number[] = []
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].startsWith('diff --git ') || lines[i].startsWith('diff --cc ')) starts.push(i)
  }
  const files: DiffFile[] = []
  let truncated = false
  for (let s = 0; s < starts.length; s++) {
    if (files.length >= MAX_DIFF_FILES) {
      truncated = true
      break
    }
    const from = starts[s]
    const to = s + 1 < starts.length ? starts[s + 1] : lines.length
    const file = parseGitSection(lines.slice(from, to))
    if (file) files.push(file)
  }
  return truncated ? { files, truncated: true } : { files }
}

export function finishDiff(files: DiffFile[], more: boolean): CommitDiff {
  const truncated = more || files.length > MAX_DIFF_FILES
  const sliced = files.slice(0, MAX_DIFF_FILES)
  return truncated ? { files: sliced, truncated: true } : { files: sliced }
}

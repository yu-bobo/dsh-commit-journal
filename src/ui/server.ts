import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'http'
import { appendFileSync, existsSync, readFileSync, unlinkSync, writeFileSync } from 'fs'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'
import {
  createAccount,
  deleteAccount,
  getAccount,
  getAccountToken,
  getActiveAccountId,
  listAccounts,
  setActiveAccountId,
  updateAccount
} from '../core/accounts.js'
import { evaluateAchievements } from '../core/achievements.js'
import { db } from '../core/db.js'
import { shortRepoPath } from '../core/repoDisplay.js'
import { openPathInFileManager } from '../core/openPath.js'
import { describeSettings, getUiPort, updateSettings } from '../core/settings.js'
import { exportsDir, getDataRoot, uiListenPath } from '../core/paths.js'
import { syncAccount } from '../core/sync.js'
import { getProvider } from '../providers/index.js'

// 打包后在 lib/index.js；开发拆文件时可能在 lib/ui/server.js
function resolvePackageRoot(): string {
  const here = dirname(fileURLToPath(import.meta.url))
  const candidates = [join(here, '..'), join(here, '../..')]
  for (const root of candidates) {
    if (existsSync(join(root, 'assets', 'achievements'))) return root
    if (existsSync(join(root, 'package.json'))) return root
  }
  return join(here, '..')
}

const PACKAGE_ROOT = resolvePackageRoot()

let server: Server | null = null
let listenPort: number | null = null

function corsHeaders(): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  }
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  const raw = JSON.stringify(body)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    ...corsHeaders()
  })
  res.end(raw)
}

function sendPng(
  res: ServerResponse,
  status: number,
  buf: Buffer,
  cacheControl = 'public, max-age=86400'
): void {
  res.writeHead(status, {
    'Content-Type': 'image/png',
    'Cache-Control': cacheControl,
    ...corsHeaders()
  })
  res.end(buf)
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    req.on('data', (c) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)))
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

async function readJson(req: IncomingMessage): Promise<any> {
  const raw = await readBody(req)
  if (!raw.trim()) return {}
  return JSON.parse(raw)
}

function accountPublic(a: ReturnType<typeof listAccounts>[number], activeId: string | null) {
  return {
    id: a.id,
    name: a.name,
    mode: a.mode,
    provider: a.provider,
    edition: a.edition,
    organizationId: a.organizationId,
    apiBaseUrl: a.apiBaseUrl,
    insecureSsl: Boolean(a.insecureSsl),
    localRoots: a.localRoots || [],
    authorFilters: a.authorFilters,
    defaultBranch: a.defaultBranch,
    watchedRepoIds: a.watchedRepoIds,
    repoBranches: a.repoBranches,
    createdAt: a.createdAt,
    updatedAt: a.updatedAt,
    active: a.id === activeId
  }
}

function matchRoute(
  pathname: string,
  pattern: string
): Record<string, string> | null {
  const pp = pattern.split('/').filter(Boolean)
  const ap = pathname.split('/').filter(Boolean)
  if (pp.length !== ap.length) return null
  const params: Record<string, string> = {}
  for (let i = 0; i < pp.length; i++) {
    if (pp[i].startsWith(':')) params[pp[i].slice(1)] = decodeURIComponent(ap[i])
    else if (pp[i] !== ap[i]) return null
  }
  return params
}

async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const url = new URL(req.url || '/', `http://127.0.0.1`)
  const method = req.method || 'GET'
  if (method === 'OPTIONS') {
    res.writeHead(204, corsHeaders())
    res.end()
    return
  }

  try {
    if (method === 'GET' && (url.pathname === '/' || url.pathname === '/api/health')) {
      sendJson(res, 200, {
        ok: true,
        port: listenPort,
        listenPort,
        apiBase: listenPort ? `http://127.0.0.1:${listenPort}` : null,
        dataRoot: getDataRoot()
      })
      return
    }

    // --- accounts ---
    if (method === 'GET' && url.pathname === '/api/accounts') {
      const activeId = getActiveAccountId()
      sendJson(res, 200, {
        dataRoot: getDataRoot(),
        activeAccountId: activeId,
        accounts: listAccounts().map((a) => accountPublic(a, activeId))
      })
      return
    }

    if (method === 'POST' && url.pathname === '/api/accounts') {
      const body = await readJson(req)
      const mode = body.mode === 'local' ? 'local' : 'remote'
      const account = createAccount({
        name: body.name,
        mode,
        provider: mode === 'local' ? 'local' : body.provider || 'codeup',
        edition: body.edition || 'central',
        organizationId: body.organizationId,
        apiBaseUrl: body.apiBaseUrl,
        insecureSsl: body.insecureSsl,
        localRoots: Array.isArray(body.localRoots)
          ? body.localRoots
          : typeof body.localRootsText === 'string'
            ? String(body.localRootsText).split(/\r?\n/)
            : undefined,
        token: body.token,
        authorFilters: body.authorFilters || [],
        defaultBranch: body.defaultBranch,
        watchedRepoIds: body.watchedRepoIds,
        repoBranches: body.repoBranches
      })
      if (body.setActive !== false) setActiveAccountId(account.id)
      let test: { repoCount: number } | undefined
      if (body.test !== false) {
        const token = account.mode === 'local' ? '' : getAccountToken(account.id)
        test = await getProvider(account).testConnection(account, token)
      }
      sendJson(res, 200, {
        account: accountPublic(account, getActiveAccountId()),
        test
      })
      return
    }

    {
      const m = matchRoute(url.pathname, '/api/accounts/:id')
      if (m) {
        if (method === 'PATCH' || method === 'PUT') {
          const body = await readJson(req)
          const account = updateAccount({
            id: m.id,
            name: body.name,
            mode: body.mode,
            provider: body.provider,
            edition: body.edition,
            organizationId: body.organizationId,
            apiBaseUrl: body.apiBaseUrl,
            insecureSsl: body.insecureSsl,
            localRoots: Array.isArray(body.localRoots)
              ? body.localRoots
              : typeof body.localRootsText === 'string'
                ? String(body.localRootsText).split(/\r?\n/)
                : undefined,
            token: body.token,
            authorFilters: body.authorFilters,
            defaultBranch: body.defaultBranch,
            watchedRepoIds: body.watchedRepoIds,
            repoBranches: body.repoBranches
          })
          sendJson(res, 200, { account: accountPublic(account, getActiveAccountId()) })
          return
        }
        if (method === 'DELETE') {
          deleteAccount(m.id)
          sendJson(res, 200, { ok: true, removed: m.id })
          return
        }
      }
    }

    {
      const m = matchRoute(url.pathname, '/api/accounts/:id/activate')
      if (m && method === 'POST') {
        if (!getAccount(m.id)) return sendJson(res, 404, { error: '账号不存在' })
        setActiveAccountId(m.id)
        sendJson(res, 200, { ok: true, activeAccountId: m.id })
        return
      }
    }

    {
      const m = matchRoute(url.pathname, '/api/accounts/:id/test')
      if (m && method === 'POST') {
        const account = getAccount(m.id)
        if (!account) return sendJson(res, 404, { error: '账号不存在' })
        const token = account.mode === 'local' ? '' : getAccountToken(m.id)
        const test = await getProvider(account).testConnection(account, token)
        sendJson(res, 200, { ok: true, ...test })
        return
      }
    }

    // --- repos ---
    if (method === 'GET' && url.pathname === '/api/repos') {
      const accountId = url.searchParams.get('accountId') || getActiveAccountId() || ''
      if (!accountId) return sendJson(res, 400, { error: 'accountId required' })
      const account = getAccount(accountId)
      if (!account) return sendJson(res, 404, { error: '账号不存在' })
      const withCommitsOnly = url.searchParams.get('withCommitsOnly') === '1'
      const list = withCommitsOnly
        ? db.listReposWithCommits(accountId)
        : db.listRepos(accountId)
      sendJson(res, 200, {
        accountId,
        watchedRepoIds: account.watchedRepoIds,
        repoBranches: account.repoBranches,
        repos: list.map((r) => {
          const displayName = shortRepoPath(r.fullName || r.name, account.organizationId)
          return {
            id: r.id,
            name: r.name,
            fullName: displayName,
            displayName,
            webUrl: r.webUrl,
            defaultBranch: r.defaultBranch,
            lastActivityAt: r.lastActivityAt,
            participating: r.participating,
            watched: account.watchedRepoIds.length === 0 || account.watchedRepoIds.includes(r.id),
            // 多分支覆盖；空 = 只同步默认分支
            branches: account.repoBranches[r.id] || [],
            // 兼容旧面板：单字符串摘要
            branchOverride: (account.repoBranches[r.id] || [])[0] || ''
          }
        })
      })
      return
    }

    // 分支列表：优先 query repoId（兼容 GitHub owner/repo）；旧路径 /api/repos/:id/branches 仍可用
    if (method === 'GET' && url.pathname === '/api/repo-branches') {
      const accountId = url.searchParams.get('accountId') || getActiveAccountId() || ''
      const repoId = String(url.searchParams.get('repoId') || '').trim()
      const account = getAccount(accountId)
      if (!account) return sendJson(res, 404, { error: '账号不存在' })
      if (!repoId) return sendJson(res, 400, { error: '缺少 repoId' })
      const token = getAccountToken(accountId)
      const branches = await getProvider(account).listBranches(account, token, repoId)
      sendJson(res, 200, {
        repoId,
        branches: branches.map((b) => ({
          name: b.name,
          defaultBranch: b.defaultBranch,
          protected: b.protected
        }))
      })
      return
    }

    {
      // 兼容旧客户端；id 可能含 %2F（GitHub owner/repo）
      const branchPath = url.pathname.match(/^\/api\/repos\/(.+)\/branches\/?$/)
      if (branchPath && method === 'GET') {
        const accountId = url.searchParams.get('accountId') || getActiveAccountId() || ''
        const repoId = decodeURIComponent(branchPath[1])
        const account = getAccount(accountId)
        if (!account) return sendJson(res, 404, { error: '账号不存在' })
        const token = getAccountToken(accountId)
        const branches = await getProvider(account).listBranches(account, token, repoId)
        sendJson(res, 200, {
          repoId,
          branches: branches.map((b) => ({
            name: b.name,
            defaultBranch: b.defaultBranch,
            protected: b.protected
          }))
        })
        return
      }
    }

    if (method === 'POST' && url.pathname === '/api/repos/refresh') {
      const body = await readJson(req)
      const accountId = String(body.accountId || getActiveAccountId() || '')
      const account = getAccount(accountId)
      if (!account) return sendJson(res, 404, { error: '账号不存在' })
      const token = getAccountToken(accountId)
      const repos = await getProvider(account).listRepos(account, token)
      db.upsertRepos(accountId, repos)
      sendJson(res, 200, {
        accountId,
        count: repos.length,
        repos: db.listRepos(accountId)
      })
      return
    }

    if (method === 'PUT' && url.pathname === '/api/repos/watch') {
      const body = await readJson(req)
      const accountId = String(body.accountId || '')
      if (!getAccount(accountId)) return sendJson(res, 404, { error: '账号不存在' })
      // 缺省字段不覆盖：避免只改一项时清空 repoBranches / 关注列表
      const patch: Parameters<typeof updateAccount>[0] = { id: accountId }
      if (Array.isArray(body.watchedRepoIds)) {
        patch.watchedRepoIds = body.watchedRepoIds.map(String)
      }
      if (body.repoBranches !== undefined) {
        patch.repoBranches = body.repoBranches && typeof body.repoBranches === 'object'
          ? body.repoBranches
          : {}
      }
      const account = updateAccount(patch)
      sendJson(res, 200, {
        ok: true,
        watchedRepoIds: account.watchedRepoIds,
        repoBranches: account.repoBranches
      })
      return
    }

    // --- sync ---
    if (method === 'POST' && url.pathname === '/api/sync') {
      const body = await readJson(req)
      const accountId = String(body.accountId || getActiveAccountId() || '')
      if (!accountId) return sendJson(res, 400, { error: 'accountId required' })
      const repoIds = Array.isArray(body.repoIds) ? body.repoIds.map(String) : undefined
      const result = await syncAccount(accountId, repoIds)
      sendJson(res, 200, result)
      return
    }

    // --- commits ---
    if (method === 'GET' && url.pathname === '/api/commits') {
      const accountIdsRaw = (url.searchParams.get('accountIds') || '').trim()
      const accountIds = accountIdsRaw
        ? accountIdsRaw
            .split(/[,，]/)
            .map((s) => s.trim())
            .filter(Boolean)
        : []
      const accountId =
        accountIds[0] || url.searchParams.get('accountId') || getActiveAccountId() || ''
      if (!accountId && accountIds.length === 0) {
        return sendJson(res, 400, { error: 'accountId required' })
      }
      const limit = Number(url.searchParams.get('limit') || 20)
      const offset = Number(url.searchParams.get('offset') || 0)
      const result = db.queryCommits({
        accountId: accountIds.length ? undefined : accountId,
        accountIds: accountIds.length ? accountIds : undefined,
        repoId: url.searchParams.get('repoId') || undefined,
        from: url.searchParams.get('from') || undefined,
        to: url.searchParams.get('to') || undefined,
        keyword: url.searchParams.get('keyword') || undefined,
        limit,
        offset
      })
      sendJson(res, 200, result)
      return
    }

    // 点开提交时现拉 diff，不写入本地库
    if (method === 'GET' && url.pathname === '/api/commits/diff') {
      const accountId = url.searchParams.get('accountId') || getActiveAccountId() || ''
      const id = url.searchParams.get('id') || ''
      if (!accountId || !id) return sendJson(res, 400, { error: 'accountId/id required' })
      const account = getAccount(accountId)
      if (!account) return sendJson(res, 404, { error: '账号不存在' })
      const commit = db.getCommitById(accountId, id)
      if (!commit) return sendJson(res, 404, { error: '提交不存在' })
      const token = account.mode === 'local' ? '' : getAccountToken(accountId)
      const diff = await getProvider(account).getCommitDiff(account, token, commit.repoId, commit.sha)
      sendJson(res, 200, {
        commit: {
          id: commit.id,
          sha: commit.sha,
          shortId: commit.shortId,
          title: commit.title,
          repoName: shortRepoPath(commit.repoName, account.organizationId),
          authorName: commit.authorName,
          committedAt: commit.committedAt,
          webUrl: commit.webUrl,
          branches: commit.branches || [],
          additions: commit.additions,
          deletions: commit.deletions,
          filesChanged: commit.filesChanged
        },
        truncated: Boolean(diff.truncated),
        files: diff.files
      })
      return
    }

    if (method === 'POST' && url.pathname === '/api/commits/clear') {
      const body = await readJson(req)
      const accountId = String(body.accountId || '')
      if (!accountId) return sendJson(res, 400, { error: 'accountId required' })
      const cleared = db.clearCommits(accountId, body.repoId ? String(body.repoId) : undefined)
      sendJson(res, 200, cleared)
      return
    }

    // --- achievements ---
    if (method === 'GET' && url.pathname === '/api/achievements') {
      const accountId = url.searchParams.get('accountId') || getActiveAccountId() || ''
      if (!accountId) return sendJson(res, 400, { error: 'accountId required' })
      sendJson(res, 200, {
        accountId,
        achievements: evaluateAchievements(accountId)
      })
      return
    }

    // 成就徽章静态图：assets/achievements/{id}.png
    if (method === 'GET' && url.pathname.startsWith('/assets/achievements/')) {
      const name = url.pathname.slice('/assets/achievements/'.length)
      if (!/^[a-z0-9-]+\.png$/i.test(name)) {
        return sendJson(res, 400, { error: 'invalid asset name' })
      }
      const file = join(PACKAGE_ROOT, 'assets', 'achievements', name)
      if (!existsSync(file)) return sendJson(res, 404, { error: 'not found' })
      // 成就图常替换，避免面板长时间吃旧缓存
      sendPng(res, 200, readFileSync(file), 'no-cache')
      return
    }

    // --- activity ---
    if (method === 'GET' && url.pathname === '/api/activity') {
      const accountId = url.searchParams.get('accountId') || getActiveAccountId() || ''
      const yearRaw = url.searchParams.get('year')
      const year = yearRaw ? Number(yearRaw) : undefined
      if (!accountId) return sendJson(res, 400, { error: 'accountId required' })
      sendJson(res, 200, db.getActivity(accountId, year))
      return
    }

    if (method === 'GET' && url.pathname === '/api/activity/day') {
      const accountId = url.searchParams.get('accountId') || getActiveAccountId() || ''
      const date = url.searchParams.get('date') || ''
      if (!accountId || !date) return sendJson(res, 400, { error: 'accountId/date required' })
      const items = db.listDayCommits(accountId, date)
      sendJson(res, 200, {
        commits: items.map((c) => ({
          id: c.id,
          time: c.committedAt,
          repo: c.repoName,
          title: c.title,
          message: c.message,
          authorName: c.authorName,
          sha: c.shortId,
          webUrl: c.webUrl,
          branches: c.branches || [],
          additions: c.additions,
          deletions: c.deletions,
          filesChanged: c.filesChanged
        }))
      })
      return
    }

    // --- logs ---
    if (method === 'GET' && url.pathname === '/api/logs') {
      const accountId = url.searchParams.get('accountId') || getActiveAccountId() || ''
      if (!accountId) return sendJson(res, 400, { error: 'accountId required' })
      const limit = Number(url.searchParams.get('limit') || 50)
      const offset = Number(url.searchParams.get('offset') || 0)
      sendJson(res, 200, db.listSyncLogs(accountId, limit, offset))
      return
    }

    if (method === 'DELETE' && url.pathname === '/api/logs') {
      const accountId =
        url.searchParams.get('accountId') ||
        (await readJson(req).then((b) => b.accountId).catch(() => '')) ||
        ''
      const deleted = db.clearSyncLogs(accountId || undefined)
      sendJson(res, 200, { deleted })
      return
    }

    // --- settings ---
    if (method === 'GET' && url.pathname === '/api/settings') {
      sendJson(res, 200, {
        ...describeSettings(),
        listenPort,
        apiBase: listenPort ? `http://127.0.0.1:${listenPort}` : null
      })
      return
    }

    if ((method === 'PUT' || method === 'PATCH') && url.pathname === '/api/settings') {
      const body = await readJson(req)
      const next = updateSettings({
        exportsPath: body.exportsPath,
        syncIntervalMinutes: body.syncIntervalMinutes,
        syncLookbackDays: body.syncLookbackDays,
        uiPort: body.uiPort,
        reportExcludeMerge: body.reportExcludeMerge,
        reportExcludeTypes: body.reportExcludeTypes,
        reportExcludeAuthors: body.reportExcludeAuthors,
        reportAuthorAliases: body.reportAuthorAliases,
        reportGroupBy: body.reportGroupBy
      })
      sendJson(res, 200, { ok: true, settings: describeSettings(), saved: next })
      return
    }

    // 打开导出目录（系统文件管理器）
    if (method === 'POST' && url.pathname === '/api/exports/open') {
      const body = await readJson(req).catch(() => ({} as Record<string, unknown>))
      const custom = String((body as any)?.path || '').trim()
      const dir = custom || exportsDir()
      const opened = openPathInFileManager(dir)
      sendJson(res, 200, { ok: true, path: opened })
      return
    }

    sendJson(res, 404, { error: 'not found' })
  } catch (e: any) {
    sendJson(res, 500, { error: e?.message || String(e) })
  }
}

export function getHeatmapUrl(): string | null {
  return listenPort ? `http://127.0.0.1:${listenPort}/` : null
}

function writeBootLog(message: string): void {
  try {
    appendFileSync(
      join(getDataRoot(), 'ui-server.log'),
      `[${new Date().toISOString()}] ${message}\n`,
      'utf8'
    )
  } catch {
    // ignore
  }
}

function writeListenFile(port: number): void {
  try {
    writeFileSync(
      uiListenPath(),
      JSON.stringify({
        listenPort: port,
        apiBase: `http://127.0.0.1:${port}`,
        at: new Date().toISOString()
      }),
      'utf8'
    )
  } catch {
    // ignore
  }
}

function clearListenFile(): void {
  try {
    if (existsSync(uiListenPath())) unlinkSync(uiListenPath())
  } catch {
    // ignore
  }
}

export async function startUiServer(port = getUiPort()): Promise<string> {
  if (server && listenPort) return `http://127.0.0.1:${listenPort}/`
  const p = port || getUiPort()
  const s = createServer((req, res) => {
    void handler(req, res)
  })
  try {
    await new Promise<void>((resolve, reject) => {
      const onErr = (e: Error) => reject(e)
      s.once('error', onErr)
      s.listen(p, '127.0.0.1', () => {
        s.off('error', onErr)
        resolve()
      })
    })
  } catch (e) {
    try {
      s.close()
    } catch {
      // ignore
    }
    writeBootLog(`listen ${p} failed: ${(e as Error)?.message || e}`)
    throw e
  }
  server = s
  listenPort = p
  writeListenFile(p)
  writeBootLog(`listening on 127.0.0.1:${p}`)
  return `http://127.0.0.1:${p}/`
}

export async function stopUiServer(): Promise<void> {
  if (!server) return
  const s = server
  server = null
  listenPort = null
  clearListenFile()
  await new Promise<void>((resolve) => s.close(() => resolve()))
}

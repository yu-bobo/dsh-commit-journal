# Changelog

## Unreleased

- CI: add `unrun` devDependency; Release workflow uses Node 22（tsdown 需要 Promise.withResolvers）

## 0.9.3

- Growth: clearer one-liner + keywords（日报/周报/heatmap）; bilingual README
- Panel: empty-state onboarding（本地扫描 → 同步 → 复制日报提示词）
- Release: `scripts/release.ps1` + GitHub Actions tag release with `dsh-commit-journal.tgz`
- Docs: content drafts, growth metrics checklist, awesome-dsh-plugin entry notes

## 0.9.2

- Compat: `engines.dsh` is now `>=0.2.0-0` (no upper bound)

## 0.9.1

- Reports / Agent: `query_commits` and `get_period_report` accept `accountIds` (merge caches, dedupe by sha; multi-account exports go to `_merged/`)
- Settings: `reportAuthorAliases` whitelist for period reports (panel + `update_journal_settings`); applied before `reportExcludeAuthors`
- API: `GET /api/commits?accountIds=id1,id2`
- Docs: drop unused roadmap items (sidebar report page, MR/PR narrative unit, activity week-over-week)
- Data root: default `~/.dsh/commit-journal` (honors `DSH_HOME`); auto-migrate from `~/.dsh-commit-journal` when the new path is empty; `DSH_COMMIT_JOURNAL_HOME` still overrides
- Panel: Settings → Exports folder has an “Open folder” action (`POST /api/exports/open`)
- Exports: daily sync markdown moves under `exports/accounts/<accountId>/` (auto-migrate from old top-level uuid folders); `reports/` unchanged

## 0.9.0

- Sync: watched repos can sync multiple branches; commits still dedupe by SHA
- Accounts: `repoBranches` is now `repoId → string[]` (legacy single string still migrates)
- Sync state: per-branch incremental cursor (`SyncState.branch`); old per-repo rows fall back for the default branch once
- Commits: store display-only `branches[]`; same SHA merges branch names; commits table / diff meta show them (reports unchanged)
- Activity / Commits: heatmap counts, day drawer, and commits list default to non-merge commits (same `isMergeCommit` as reports); reports still load raw cache then apply settings
- Panel: branch column is a multi-select (empty = default branch only); move “reset local commits” to Repos; per-repo reset button on each row
- Agent: `upsert_account` accepts `watchedRepoIds` / `repoBranches`; `list_repos` returns sync branch overrides
- UI: short retry when local API is not ready yet; write `ui-server.log` on listen failure; log timestamps use local time
- Fix: `/api/repos/watch` no longer wipes omitted fields; Repos page resets state on account switch and blocks save until loaded
- Fix: BranchSelect default aligns with sync (`repo → account → master`); sync stats dedupe SHA across branches; log/toast report updates
- Fix: local `listBranches` includes remote-tracking refs (remote-only → `origin/foo`)
- Fix: panel API base probes `/api/health`, `ui-listen.json`, and remembered `listenPort` (custom `uiPort` no longer stuck on 39282)

## 0.8.0

- Diff: open on-demand commit diffs from the commits list or activity day cards (side-by-side / inline); not persisted locally
- Diff: providers pull live via local `git show`, GitHub, GitLab, or Codeup; root/merge commits handled safely
- Diff viewer: file list as a collapsible directory tree; prev/next hunk across files; filter with clear; sticky file name and red/green line stats

## 0.7.0

- Achievements: 20 commit-based badges with bronze/silver/gold tiers (UI x2/x3/x4); unlocks persist in `achievements.json`
- Achievements: added Midnight Oil / One-Liner / Fixer / Shipper / Repo Loyalist / Yearbook / Ticket Tracker / Scope Smith / Refactor Ranger
- Activity achievements modal: 4-column badge grid; click opens detail overlay
- Docs: achievement rules live in `docs/ACHIEVEMENTS.md` (not README); keep in sync with `src/core/achievements.ts`
- Activity panel: achievements entry chip opens a modal (no separate tab); badge PNGs under `assets/achievements/`
- API / Agent: `GET /api/achievements`, tool `get_achievements`; recompute after sync; clear unlocks on account delete

## 0.6.0

- Sync: store per-commit diff stats (`additions` / `deletions` / optional `filesChanged`); no file path list; no bulk backfill of old rows
- Providers: local via `git log --numstat`; GitLab `with_stats`; Codeup/GitHub per-SHA GetCommit (concurrency 4, 429 backoff) when list omits stats; each sync backfills up to 100 older rows missing stats
- Codeup: no `/diff` fallback (GetCommit stats only); GitHub omits `filesChanged` when files list is truncated at 300
- Reports / daily exports / panel: show `+a −d` (and files when known); report header sums stats over included commits
- Activity: range totals `+/−` in stats cards; per-day tooltip includes line stats when present

## 0.5.0

- Reports (optional): `groupBy=ticket` merges commits by ticket id (`[ABC-123]` / `#123` / `ABC-123`); no-ticket commits stay repo-grouped
- Reports: conventional message parse (`type`/`scope`/`ticket`/bullets); failure degrades safely
- Settings: `reportGroupBy` default remains `repo`

## 0.4.0

- Reports: default exclude merge commits; optional type/author blacklists via settings
- Reports: `groupBy` = `repo` (default) | `day` | `flat`; header shows raw → included counts
- Reports: week/month attendance section vs statutory workdays (local cache; wording avoids “didn’t work”)
- Agent tools: `get_period_report` gains `groupBy` / `excludeMerge` / `includeAttendance`; settings update for report filters

## 0.3.0

- Providers: GitLab (incl. self-hosted) and GitHub / GitHub Enterprise adapters (GitLab pending live verification; GitHub tested)
- Accounts: remote provider picker (codeup | gitlab | github); optional org/group filter; apiBaseUrl defaults for gitlab.com / github.com
- TLS: clearer fetch/cert errors; auto-retry on cert failure; per-account `insecureSsl` (and env `DSH_COMMIT_JOURNAL_TLS_INSECURE`)
- Panel: wider account modal (2-col), compact icon actions, local mode default; branch API via `repoId` query
- Agent tools: provider-specific fields and copy; roadmap notes verification status

## 0.2.0

- Accounts: per-account `mode` — `remote` (Codeup PAT) or `local` (scan `localRoots` for `.git`)
- Local provider: list/branches/`git log` into the same sync → DB → commits/activity/report pipeline
- Panel & Agent tools show mode-specific fields and copy (rescan vs API refresh)

## 0.1.7

- Repos: All / Watched / Unwatched filter
- Notices use panel theme tokens (no always-dark Toast)
- Logs page: 10-per-page pagination

## 0.1.6

- Action feedback via Toast (success/error) for sync and other ops
- Activity: weekdays on the left, month labels, weekday distribution + streak/avg insights

## 0.1.5

- Repos page: keyword search, 10-per-page pager, and an “Open” button instead of a bare ↗

## 0.1.4

- Sync actions use download icon (refresh stays for list reload); connection test uses globe
- Commits/repos UI strips Codeup organization id from repo labels
- Commits pager defaults to 10 per page
- Settings: clarify exports folder purpose (sync daily Markdown + period reports)

## 0.1.3

- Use official `@deepseek-ai/dsh-client-ui-primitives` (Button / Modal / Input / icons); polish pager
- Modal mask respects `--dsh-frame-chrome-top` so DSH top-right window controls stay clickable
- Activity heatmap: fixed green contribution colors; weekday labels on the right, row-aligned with cells

## 0.1.2

- Native horizontal tabs: Accounts / Repos / Commits / Activity / Logs / Settings
- DSH dual-theme via `--dsw-alias-*` tokens; no top bar (activate account on Accounts tab)
- Expand local UI HTTP API for panel CRUD; remove standalone heatmap HTML page

## 0.1.1

- Fix Desktop web boot: ship `client.js` as `__ModuleLoader__` CJS factory (not ESM)
- Sidebar panel embeds local heatmap UI; align `dsh.client.inject` with locale/layout/sidebar

## 0.1.0

- Initial open-source release as a DeepSeek Harness (`dsh`) plugin
- Multi-VCS provider abstraction (`codeup` | `gitlab` | `github`)
- Codeup adapter: sync commits, list repos/branches, connection test
- Agent tools: accounts, sync, query, period report, activity heatmap
- Local GitHub-style activity heatmap Web UI (`http://127.0.0.1:39282/`)
- Roadmap stubs for enterprise GitLab / GitHub

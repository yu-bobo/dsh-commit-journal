# dsh-commit-journal

[中文](README.md)

Sync commits from **Codeup / GitLab / GitHub** or **local git roots**, then let the Agent write **day / week / month work reports** — with an activity heatmap, on-demand diffs, and achievements.

[![npm](https://img.shields.io/npm/v/dsh-commit-journal.svg)](https://www.npmjs.com/package/dsh-commit-journal)
[![npm downloads](https://img.shields.io/npm/dm/dsh-commit-journal.svg)](https://www.npmjs.com/package/dsh-commit-journal)
[![license](https://img.shields.io/npm/l/dsh-commit-journal.svg)](LICENSE)

**Keywords**: daily report · weekly report · standup · git heatmap · Codeup · GitLab · GitHub · work report

## Install

```sh
dsh plugin --profile web add dsh-commit-journal
```

Restart DSH, then open **Commit Journal** in the sidebar.

Also: `dsh plugin --profile web add github:yu-bobo/dsh-commit-journal`  
Local link: `dsh plugin --profile web add link:<path-to-this-repo>`

## 30-second path (no PAT)

1. Sidebar **Commit Journal** → **Accounts** → **New** → mode **Local scan**, fill scan roots (one absolute path per line)
2. **Repos** → **Rescan** → watch repos/branches → **Sync watched (local)**
3. Tell the Agent:

```text
Run list_accounts, sync_commits on the active account, then give me yesterday's daily report (get_period_report kind=day). Rewrite from commit bodies (what changed / impact) — do not only list titles.
```

Add Codeup / GitLab / GitHub PATs when you need remote pulls; local mode fits multi-root indexing on one machine.

| Feature | Notes |
|---------|--------|
| Dual modes | **remote**: provider PAT; **local**: scan `.git` under roots, no token |
| Multi-account | PATs encrypted on disk (remote only) |
| Incremental sync | Watched repos / **multi-branch** / author filters; shared scheduler |
| Panel | Accounts · Repos · Commits · Activity · Logs · Settings |
| Diff | On-demand side-by-side or inline; file tree; not persisted |
| Achievements | 20 badges; see [docs/ACHIEVEMENTS.md](docs/ACHIEVEMENTS.md) |
| Providers | **Codeup / GitLab (self-hosted) / GitHub (GHE) / local git** |

## Agent tools (high level)

`list_accounts` · `upsert_account` · `remove_account` · `sync_commits` · `list_repos` · `query_commits` · `get_period_report` · `get_activity_heatmap` · `get_achievements` · `update_journal_settings`

Full Chinese usage, PAT scopes, report options, and data paths: see [README.md](README.md).

Growth / release notes: [docs/GROWTH.md](docs/GROWTH.md). Content drafts: [docs/content/](docs/content/).

## License

MIT

# dsh-commit-journal

[English](README.en.md)

从 **Codeup / GitLab / GitHub** 或 **本机 git 根目录**同步提交，交给 Agent **一键写日 / 周 / 月报**；附活跃热力图、按需 diff、提交成就。

[![npm](https://img.shields.io/npm/v/dsh-commit-journal.svg)](https://www.npmjs.com/package/dsh-commit-journal)
[![npm downloads](https://img.shields.io/npm/dm/dsh-commit-journal.svg)](https://www.npmjs.com/package/dsh-commit-journal)
[![license](https://img.shields.io/npm/l/dsh-commit-journal.svg)](LICENSE)

**关键词**：日报 · 周报 · 月报 · standup · git heatmap · Codeup / 云效 · GitLab · GitHub

## 安装

```sh
dsh plugin --profile web add dsh-commit-journal
```

重启 DSH 后，侧栏打开「提交日志」。

也可：`dsh plugin --profile web add github:yu-bobo/dsh-commit-journal`  
本地开发：`dsh plugin --profile web add link:<本仓库路径>`

## 30 秒最短路径（无需 PAT）

1. 侧栏「提交日志」→ **账号** → **新建** → 模式选 **本地扫描**，填扫描根目录（每行一个绝对路径）
2. **仓库** → **重新扫描** → 勾选关注与分支 → **同步关注（本地）**
3. 对 Agent 说：

```text
先 list_accounts，用当前账号 sync_commits，再给我昨天的工作日报（get_period_report kind=day）。按提交正文里的功能点与影响范围改写，不要只列 commit 标题。
```

有远程仓再配 Codeup / GitLab / GitHub PAT；本地模式适合「本机多根目录批量索引」。

| 能力 | 说明 |
|------|------|
| 双模式账号 | **remote**：平台 PAT 拉仓；**local**：手填根目录扫 `.git`，无需令牌 |
| 多账号 | 本机加密存放 PAT（仅 remote）；local 只存根路径 |
| 增量同步 | 按关注仓库 / **多分支** / 作者过滤；定时任务两种模式共用 |
| 面板 | 账号 · 仓库 · 提交 · 活跃 · 日志 · 设置 |
| 提交对比 | 按需拉取 diff（并排或内联）；目录树文件列表；不落本地库 |
| 成就 | 20 枚提交徽章；规则见 [docs/ACHIEVEMENTS.md](docs/ACHIEVEMENTS.md) |
| Provider | **Codeup / GitLab（含自建） / GitHub（含 GHE） / 本机 git** |

![账号面板](assets/screenshot-accounts.png)

![活跃热力图](assets/screenshot-activity.png)

![成就弹窗](assets/screenshot-achievements.png)

![提交变更对比](assets/screenshot-diff.png)

## 使用

### 远程账号（Codeup）

1. 打开侧栏「提交日志」→ **账号** → 新建，模式选 **远程拉取**，平台选 **Codeup**
2. 中心版填 organizationId + PAT；Region 版填 API Base
3. 点 **使用** 切换当前账号 → **仓库** 刷新、关注、勾选同步分支（可多选；不选则只默认同步分支）、「同步关注」

### 远程账号（GitLab / 自建）

1. 模式选 **远程拉取**，平台选 **GitLab**
2. `gitlab.com` 可留空 API Base；自建填主机（如 `https://gitlab.example.com`，缺 `/api/v4` 会自动补）
3. 可选填 Group（路径或 ID）缩小项目范围；留空则列 membership 项目
4. PAT 至少：`read_api`、`read_repository`

### 远程账号（GitHub / GitHub Enterprise）

1. 模式选 **远程拉取**，平台选 **GitHub / 企业版**
2. `github.com` 可留空 API Base；GHE 填主机（如 `https://github.example.com`，缺 `/api/v3` 会自动补）
3. 「组织 / 用户」可填 org 或个人 login（如 `yu-bobo`，也支持主页 URL）；留空则列令牌可见全部仓库
4. 创建 PAT：头像 → **Settings** → **Developer settings** → **Personal access tokens** → Fine-grained / Classic。私有仓 classic 需 `repo`；fine-grained 至少 **Contents: Read**
5. 若测连/刷新报 `fetch failed` / 证书错误（常见于公司代理），勾选 **跳过 TLS 证书校验**，或设 `DSH_COMMIT_JOURNAL_TLS_INSECURE=1` 后重启 DSH

### 本地账号（扫描）

1. 新建账号，模式选 **本地扫描**
2. 「扫描根目录」每行一个绝对路径（如 `F:\Personal\projects`）
3. **仓库** → **重新扫描** → 勾选关注与同步分支（可多选）→ **同步关注（本地）**（对关注仓各分支跑 `git log` 入库，按 sha 去重）

### 共用

- **提交 / 活跃 / 日志** 读本地缓存；**设置** 调整同步间隔与回溯天数（对 remote API 与 local 重扫均生效）
- **提交对比**：在「提交」点标题或「变更」列，或在「活跃」日明细点对比图标；按需向 local / GitHub / GitLab / Codeup 拉取，不写入本地库
- **成就**：同步后自动评估；在「活跃」左上角入口打开徽章墙（规则与图标见 [docs/ACHIEVEMENTS.md](docs/ACHIEVEMENTS.md)）

### 云效 PAT 权限（仅 Codeup）

个人访问令牌至少：代码仓库、提交 → 只读。建议同时：代码组、分支 → 只读。改权限后请新建令牌。

## 提交信息格式

写代码时建议按 [git-commit](https://github.com/yu-bobo/awesome-skills/tree/master/git-commit) 规范提交，正文写清「做了什么 / 影响范围」，便于后续从提交材料改写日/周/月报：

```text
type(scope): [TICKET-ID] 简述

- 详细说明 1
- 详细说明 2
- 影响范围：...
```

示例：

```text
feat(smart-patrol): H5 今日任务对接分页并触底无限加载

- 列表接口改为分页请求，首次加载 + 触底加载更多
- 加载完毕展示无更多数据提示
- 影响智能巡检 H5 今日任务列表页
```

## Agent 能做什么

插件把同步到的提交交给 Agent 工具调用。适合：

- 写日报 / 周报 / 月报（按提交材料改写，保留具体功能点与影响范围）
- 查某段时间、某个仓库、某个关键词的提交
- 看活跃热力、某天具体改了什么（面板可再点开该提交的 diff）
- 查看成就进度（`get_achievements`）
- 先同步再汇总（数据以本地缓存为准；diff 本身不入库）

面板负责配账号、关注仓库、看 UI；报告类能力主要走对话里的 tools（无「报告」页签）。

## Agent 工具

| Tool | 说明 |
|------|------|
| `list_accounts` | 列本地账号（含 `mode` / `provider` / `localRoots`）与当前活跃账号 |
| `upsert_account` / `remove_account` | 创建、更新、删除；`mode=local` 时填 `localRoots`，无需 token |
| `sync_commits` | 增量同步（remote API 或 local `git log`） |
| `list_repos` | 仓库列表；`refresh` 时 remote 拉 API / local 重扫 |
| `query_commits` | 按日期 / 仓库 / 关键词查本地提交（含增删行汇总字段，旧数据可缺）；可传 `accountIds` 多账号合并（按 sha 去重） |
| `get_period_report` | 日 / 周 / 月 / 自定义区间 Markdown（默认排除 merge、按仓库分组；可选 `groupBy=ticket`；周/月含出勤对照；页头/条目含 `+/−` 汇总；可落盘；可传 `accountIds` 合成多账号） |
| `get_activity_heatmap` | 热力统计；传 `date` 可取单日明细 |
| `get_achievements` | 成就列表（进度、档位、解锁时间） |
| `update_journal_settings` | 同步间隔、回溯、导出目录、报告过滤 / `reportAuthorAliases` 与默认 `reportGroupBy` 等 |

## 可直接对 Agent 说的提示词

```text
先 list_accounts，用当前账号 sync_commits，再给我昨天的工作日报（get_period_report kind=day）。按提交正文里的功能点与影响范围改写，不要只列 commit 标题。
```

```text
新建一个本地扫描账号，localRoots 为 F:\Personal\projects，作者过滤我的邮箱，然后 refresh 仓库并 sync。
```

```text
新建 GitLab 账号，provider=gitlab，apiBaseUrl 为我的自建地址，填 token 后 test 并 sync。
```

```text
查本周我在各仓库的提交，按仓库分组总结做了什么（query_commits + 必要时 get_period_report kind=week；多账号先 list_accounts 再传 accountIds）。输出保留具体改动点与影响范围。
```

建议流程：`list_accounts` →（缺数据则）`sync_commits` → `query_commits` / `get_period_report` / `get_activity_heatmap`。

### 报告选项

**通用底座（默认）**

- **过滤**：默认排除 merge；可用设置 `reportExcludeTypes` / `reportExcludeAuthors`（默认空），或单次传 `excludeMerge`；`reportAuthorAliases` 非空时作作者白名单（先白名单再黑名单）
- **多账号**：`accountIds` 合成一份报告（按 sha 去重；落盘目录 `_merged`）
- **分组**：`groupBy=repo`（默认）| `day` | `flat`
- **出勤对照**：仅周/月；按法定工作日对照本地缓存是否有提交（文案为「本地缓存无提交」）；`includeAttendance=false` 可关

**可选增强**

- **`groupBy=ticket`**：按提交说明中的工单号归并（`[ABC-123]` / `#123` / `ABC-123`）；无工单仍按仓库列出。也可用设置 `reportGroupBy=ticket` 作为默认。

发版与内容素材见 [docs/GROWTH.md](docs/GROWTH.md)、[docs/content/](docs/content/)。

## 数据目录

```text
~/.dsh/commit-journal/   # 随 DSH_HOME；也可用 DSH_COMMIT_JOURNAL_HOME 覆盖
  accounts.json
  settings.json
  secrets/*.bin          # 仅 remote 账号
  data.json
  achievements.json      # 成就解锁（按账号）
  holiday-cache/
  exports/
    accounts/<accountId>/YYYY-MM-DD.md   # 同步按日落盘
    reports/<accountId| _merged>/…       # 周期报告
```

首次启动若仍只有旧目录 `~/.dsh-commit-journal`，会自动迁到上述路径。

## 路线图

- [x] Codeup（阿里云云效）远程拉取
- [x] 本机 git 根目录扫描（按账号）
- [x] GitLab（含自建）— 已接入，**待实测**
- [x] GitHub / GitHub Enterprise — 已接入并实测（含公司代理 TLS）
- [x] 报告通用底座（merge 过滤、按仓库/按日、法定工作日出勤对照）
- [x] 报告可选增强（conventional 解析 / `groupBy=ticket`）
- [x] 变更汇总（增删行 / 可得时的文件数；不存路径；同步写入，并每轮最多回填 100 条缺 stats 历史）
- [x] 提交成就（20 徽章 · 铜银金 / x2x3x4；活跃页弹窗；规则见 [docs/ACHIEVEMENTS.md](docs/ACHIEVEMENTS.md)）
- [x] 提交变更对比（按需拉取 · 并排/内联 · 目录树文件列表；提交页 / 活跃日入口）
- [x] 多分支同步（关注仓可多选分支；按分支增量；sha 去重）
- [x] 作者别名 / 多账号合成一份报告（`accountIds` + `reportAuthorAliases`；无需重拉缓存）
- [x] 空状态引导（本地扫描 → 同步 → 复制日报提示词）

## License

MIT

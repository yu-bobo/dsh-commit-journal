/**
 * Commit Journal browser UI: horizontal tabs, DSH dual-theme tokens.
 * Account switching lives on the Accounts tab (no global top bar).
 * Settings sits as a trailing icon and opens a modal (same shell as New account).
 */
window.__ModuleLoader__.load({
  id: 'dsh-commit-journal',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } = React
    let ReactDOM = null
    try { ReactDOM = require('react-dom') } catch { ReactDOM = null }

    let ui = null
    try { ui = require('@deepseek-ai/dsh-client-ui-primitives') } catch { ui = null }
    const UiButton = ui && ui.Button
    const UiModal = ui && ui.Modal
    const UiTag = ui && ui.Tag
    const UiMenu = ui && ui.Menu
    const UiToast = ui && ui.Toast
    const UiTooltip = ui && ui.Tooltip
    const IconPlus = ui && ui.IconPlusOutlineRegular
    const IconRefresh = ui && ui.IconRefreshOutlineRegular
    const IconEdit = ui && ui.IconEditOutlineRegular
    const IconTrash = ui && ui.IconTrashOutlineRegular
    const IconCheck = ui && ui.IconCheckOutlineRegular
    const IconSearch = ui && ui.IconSearchOutlineRegular
    const IconSave = ui && ui.IconSaveOutlineRegular
    const IconClose = ui && ui.IconCloseOutlineRegular
    const IconChevronLeft = ui && ui.IconChevronLeftOutlineRegular
    const IconChevronRight = ui && ui.IconChevronRightOutlineRegular
    const IconChevronDown = ui && ui.IconChevronDownOutlineRegular
    const IconDownload = ui && ui.IconDownloadOutlineRegular
    const IconGlobe = ui && ui.IconGlobeOutlineRegular
    const IconLink = ui && (ui.IconRightUpOutlineRegular || ui.IconLinkOutlineRegular)
    const IconSettings = ui && (
      ui.IconSettingOutlineRegular ||
      ui.IconSettingsOutlineRegular ||
      ui.IconGearOutlineRegular
    )
    const UiSeg = ui && ui.SegmentedControl

    const PANEL_ID = 'commit-journal'
    const NS = 'commitJournal'
    const DEFAULT_API = 'http://127.0.0.1:39282'
    const API_BASE_KEY = 'dsh-cj-api-base'
    let API = DEFAULT_API

    function isApiBase(v) {
      return Boolean(v && /^http:\/\/127\.0\.0\.1:\d{2,5}$/.test(String(v)))
    }

    function readStoredApiBase() {
      try {
        const v = localStorage.getItem(API_BASE_KEY)
        if (isApiBase(v)) return v
      } catch { /* ignore */ }
      return null
    }

    // DSH 面板可 require fs 时，读宿主写入的 listen 文件 / settings.uiPort
    function readHostApiBase() {
      try {
        const fs = require('fs')
        const os = require('os')
        const path = require('path')
        const env = (typeof process !== 'undefined' && process.env) || {}
        const dshHome = (env.DSH_HOME && String(env.DSH_HOME).trim()) || path.join(os.homedir(), '.dsh')
        const roots = []
        if (env.DSH_COMMIT_JOURNAL_HOME && String(env.DSH_COMMIT_JOURNAL_HOME).trim()) {
          roots.push(String(env.DSH_COMMIT_JOURNAL_HOME).trim())
        } else {
          roots.push(path.join(dshHome, 'commit-journal'))
          roots.push(path.join(os.homedir(), '.dsh-commit-journal'))
        }
        for (let ri = 0; ri < roots.length; ri++) {
          const root = roots[ri]
          const listenFile = path.join(root, 'ui-listen.json')
          if (fs.existsSync(listenFile)) {
            const j = JSON.parse(fs.readFileSync(listenFile, 'utf8'))
            if (j && isApiBase(j.apiBase)) return j.apiBase
            if (j && j.listenPort) {
              const b = 'http://127.0.0.1:' + j.listenPort
              if (isApiBase(b)) return b
            }
          }
          const settingsFile = path.join(root, 'settings.json')
          if (fs.existsSync(settingsFile)) {
            const j = JSON.parse(fs.readFileSync(settingsFile, 'utf8'))
            if (j && j.uiPort) {
              const b = 'http://127.0.0.1:' + j.uiPort
              if (isApiBase(b)) return b
            }
          }
        }
      } catch { /* 浏览器或无 fs */ }
      return null
    }

    function setApiBase(base) {
      const next = String(base || '').replace(/\/$/, '')
      if (!isApiBase(next)) return
      API = next
      try { localStorage.setItem(API_BASE_KEY, next) } catch { /* ignore */ }
    }

    // 宿主 listen 文件 → localStorage → 默认；连上后以 /api/health 为准
    async function probeApiBase() {
      const host = readHostApiBase()
      const saved = readStoredApiBase()
      if (host) API = host
      else if (saved) API = saved
      const candidates = []
      if (host) candidates.push(host)
      if (saved && !candidates.includes(saved)) candidates.push(saved)
      if (!candidates.includes(DEFAULT_API)) candidates.push(DEFAULT_API)
      let lastErr = null
      for (const base of candidates) {
        try {
          const res = await fetch(base + '/api/health', { method: 'GET' })
          if (!res.ok) throw new Error('health ' + res.status)
          let data = null
          try { data = await res.json() } catch { data = null }
          const next =
            (data && data.apiBase) ||
            (data && data.listenPort ? 'http://127.0.0.1:' + data.listenPort : null) ||
            (data && data.port ? 'http://127.0.0.1:' + data.port : null) ||
            base
          setApiBase(next)
          return API
        } catch (e) {
          lastErr = e
        }
      }
      throw lastErr || new Error('无法连接本地提交日志服务')
    }
    const TABS = [
      { id: 'accounts', zh: '账号', en: 'Accounts' },
      { id: 'repos', zh: '仓库', en: 'Repos' },
      { id: 'commits', zh: '提交', en: 'Commits' },
      { id: 'activity', zh: '活跃', en: 'Activity' },
      { id: 'logs', zh: '日志', en: 'Logs' }
    ]

    const DICTIONARIES = {
      en: {
        panelLabel: 'Commit Journal',
        accounts: 'Accounts',
        repos: 'Repos',
        commits: 'Commits',
        activity: 'Activity',
        logs: 'Logs',
        settings: 'Settings',
        emptyAccount: 'Add an account first.',
        onboardTitle: 'Get a daily report in 3 steps',
        onboardStep1: 'Create a Local scan account (no PAT) and add git roots.',
        onboardStep2: 'Repos → Rescan → watch repos/branches → Sync watched (local).',
        onboardStep3: 'Ask the Agent for yesterday’s report (prompt below).',
        onboardCta: 'New local account',
        onboardPromptLabel: 'Copy Agent prompt',
        onboardPrompt:
          'Run list_accounts, sync_commits on the active account, then give me yesterday’s daily report (get_period_report kind=day). Rewrite from commit bodies (what changed / impact) — do not only list titles.',
        copyOk: 'Copied',
        copyFail: 'Copy failed',
        newAccount: 'New account',
        save: 'Save',
        cancel: 'Cancel',
        edit: 'Edit',
        remove: 'Delete',
        test: 'Test',
        testScan: 'Scan test',
        activate: 'Switch to this',
        currentAccount: 'Current account',
        switchAccount: 'Switch account',
        active: 'Active',
        refresh: 'Refresh',
        refreshScan: 'Rescan',
        sync: 'Sync',
        syncWatched: 'Sync watched',
        syncWatchedLocal: 'Sync watched (local)',
        saveWatch: 'Save watched',
        query: 'Query',
        clearCommits: 'Reset local commits',
        clearRepoCommits: 'Reset',
        clearLogs: 'Clear logs',
        accountMode: 'Mode',
        modeRemote: 'Remote pull',
        modeLocal: 'Local scan (git)',
        modeRemoteShort: 'Remote',
        modeLocalShort: 'Local',
        modeHintRemote: 'Pull commits via provider API with a personal access token.',
        modeHintLocal: 'Scans git repos under the folders you list — no token needed.',
        provider: 'Provider',
        providerCodeup: 'Codeup (Yunxiao)',
        providerGitlab: 'GitLab',
        providerGithub: 'GitHub / GHE',
        localRoots: 'Scan roots',
        localRootsPh: 'One absolute path per line\ne.g. F:\\Personal\\projects',
        localRootsHint: 'Recursively find .git under each root (depth ≤ 5).',
        name: 'Display name',
        namePh: 'e.g. Work account',
        edition: 'Org type',
        editionCentral: 'Central (public cloud)',
        editionRegion: 'Region (dedicated / private)',
        editionHintCentral: 'Uses codeup.aliyun.com — fill organization ID below.',
        editionHintRegion: 'Fill your dedicated instance API Base URL below.',
        org: 'Organization / API',
        orgId: 'organizationId',
        orgIdPh: 'Org ID from Yunxiao org admin → Basic info',
        orgIdPhGithub: 'Org or user login (e.g. yu-bobo); empty = all token-visible repos',
        orgIdPhGitlab: 'Optional group path/id; empty = membership projects',
        orgIdLabelGithub: 'Org / user (optional)',
        orgIdLabelGitlab: 'Group (optional)',
        apiBase: 'API Base URL',
        apiBasePh: 'e.g. https://xxx.devops.aliyuncs.com',
        apiBasePhGithub: 'Leave empty for github.com; GHE e.g. https://github.example.com',
        apiBasePhGitlab: 'Leave empty for gitlab.com; self-hosted e.g. https://gitlab.example.com',
        apiBaseHintGithub: 'Empty → api.github.com; Enterprise Server host gets /api/v3 appended if missing.',
        apiBaseHintGitlab: 'Empty → gitlab.com/api/v4; self-hosted host gets /api/v4 appended if missing.',
        authors: 'Author filters',
        authorsHint: 'Email or name, comma-separated; empty = no filter',
        authorsPh: 'you@example.com, Alice',
        token: 'Personal access token',
        tokenPh: 'Yunxiao → Personal settings → Personal access token',
        tokenPhGithub:
          'Avatar → Settings → Developer settings → Personal access tokens → Fine-grained or Tokens (classic)',
        tokenPhGitlab: 'GitLab → Preferences → Access tokens (read_api / read_repository)',
        tokenPhEdit: 'Leave blank to keep unchanged',
        insecureSsl: 'Skip TLS certificate verification',
        insecureSslHint:
          'Use for corporate HTTPS proxy or self-signed certs (e.g. GitHub fetch failed / UNABLE_TO_VERIFY_LEAF_SIGNATURE). Less safe.',
        defaultBranch: 'Default sync branch',
        defaultBranchPh: 'master / main / develop',
        watched: 'Watched',
        branch: 'Branches',
        branchFilterPh: 'Filter branches',
        branchLoading: 'Loading branches…',
        branchNoMatch: 'No matching branches',
        branchMultiHint: 'Check branches to sync; none = default only',
        branchMore: '+{n}',
        branches: 'Branches',
        branchUnknown: '—',
        branchUnknownHint:
          'No branch metadata yet (synced before this field existed). Reset local commits on the Repos tab, then sync again.',
        time: 'Time',
        repo: 'Repo',
        title: 'Message',
        author: 'Author',
        sha: 'SHA',
        diff: 'Diff',
        level: 'Level',
        levelInfo: 'Info',
        levelWarn: 'Warn',
        levelError: 'Error',
        message: 'Message',
        syncInterval: 'Sync interval (min)',
        syncIntervalHint: 'Applies to every account (remote API or local rescan).',
        lookback: 'Lookback days',
        lookbackHint:
          'Used on first sync, after reset, and once after you raise the window (backfills that range).\nOtherwise sync stays incremental from the last run.',
        exportsPath: 'Exports folder',
        exportsPathHint: 'Markdown from sync / period reports.\nLeave empty for ~/.dsh/commit-journal/exports',
        openExportsFolder: 'Open folder',
        authorAliases: 'Author aliases (report)',
        authorAliasesHint:
          'Comma-separated name/email substrings. When set, period reports keep only matching authors.\nLeave empty to keep all (after other filters).',
        authorAliasesPh: 'you@work.com, you@personal.com',
        recentYear: 'Past year',
        totalCommits: 'Commits',
        activeDays: 'Active days',
        longestStreak: 'Longest streak',
        maxDay: 'Peak day',
        diffTotal: 'Diff',
        noteDiff: '{n} commits with line stats',
        noteDiffEmpty: 'Sync again to fill line stats',
        noData: 'No data yet. Sync commits first.',
        confirmDelete: 'Delete this account?',
        confirmClearCommits: 'Clear local commits for this account?',
        confirmClearRepoCommits: 'Clear local commits for this repository?',
        confirmClearLogs: 'Clear sync logs?',
        keyword: 'Keyword',
        from: 'From',
        to: 'To',
        allRepos: 'All repos',
        openRepo: 'Open',
        repoKeyword: 'Search repos',
        pageOf: 'Page',
        pageSizeLabel: '/ page',
        totalItems: '{n} total',
        syncOk: 'Synced: +{n} new ({f} fetched)',
        syncUpdated: ', updated {u}',
        syncPartial: 'Synced +{n}, {e} repo error(s)',
        refreshOk: 'Repos refreshed',
        saveWatchOk: 'Watched repos saved',
        testOk: 'Connection OK',
        testScanOk: 'Scan OK ({n} repos)',
        activateOk: 'Account activated',
        saveOk: 'Saved',
        clearOk: 'Cleared',
        queryOk: 'Updated',
        refreshScanOk: 'Rescanned roots',
        currentStreak: 'Current streak',
        avgPerDay: 'Avg / active day',
        peakOn: 'Peak on',
        weekdayDist: 'By weekday',
        heatHint: 'Click a day with commits to open the side drawer.',
        activityFootnote:
          'Only locally synced non-merge commits are counted, bucketed by local calendar day. Merge commits (Merge branch / PR / remote-tracking…) are excluded, same as reports. The first sync only looks back the days in Settings; earlier years may look sparse. For fuller history, raise lookback under Settings → Sync, reset local commits, then sync again.',
        dayEmpty: 'No commits on this day.',
        less: 'Less',
        more: 'More',
        noteTotal: 'Non-merge commits in range',
        noteActiveDays: 'At least one commit',
        noteStreak: 'Consecutive days with commits',
        notePeak: 'No record yet',
        unitDay: 'd',
        unitCommit: '',
        heatSummary: '{w} weeks · {a} active days · {c} commits',
        dayLoading: 'Loading…',
        dayCommits: '{n} commits',
        filterAll: 'All',
        filterWatched: 'Watched',
        filterUnwatched: 'Unwatched',
        descAccounts:
          'Each account is remote (Codeup / GitLab / GitHub PAT) or local (scan roots). Switch the active account to change which data other tabs use.',
        descRepos:
          '“Sync watched” pulls all watched repos; each row can sync alone. With nothing watched, full sync covers every visible repo.',
        descReposLocal:
          'Rescan discovers git repos under your roots. Watch the ones to index; sync runs git log into the local cache.',
        descCommits: 'Browse locally synced non-merge commits. Click a message or the diff column to load its diff.',
        diffBack: 'Back',
        diffSplit: 'Side by side',
        diffInline: 'Inline',
        diffPrev: 'Previous change',
        diffNext: 'Next change',
        diffPrevHint: 'Previous change. At the start of a file, opens the previous file.',
        diffNextHint: 'Next change. At the end of a file, opens the next file.',
        diffLoading: 'Loading diff…',
        diffFailed: 'Could not load diff',
        diffStale: 'The panel server is still on the previous build. Restart DSH, then open the diff again.',
        diffEmpty: 'This commit has no file changes.',
        diffBinary: 'Binary file. No text diff.',
        diffTooLarge: 'This diff is too large to show.',
        diffNoHunks: 'No line changes to show.',
        diffTruncated: 'File list truncated at the host limit.',
        diffFilter: 'Filter files',
        diffFilterClear: 'Clear filter',
        diffNoFile: 'No matching files.',
        diffFiles: 'Files',
        descActivity: 'Contribution heatmap for the selected range.',
        descLogs: 'Sync log for the current account; error rows show which repo failed.',
        close: 'Close',
        achievements: 'Achievements',
        achievementsHint: 'View commit achievements',
        achievementsEmpty: 'No achievement data yet. Sync commits first.',
        achievementsProgress: '{cur} / {next}',
        achievementsUnlockedAt: 'Unlocked {at}',
        achievementsLocked: 'Locked',
        achievementsTierBronze: 'Bronze',
        achievementsTierSilver: 'Silver',
        achievementsTierGold: 'Gold',
        achievementsSummary: '{n} / {total} unlocked',
        achievementsTiers: 'Tiers',
        achievementsThreshold: 'Need {n}'
      },
      zh: {
        panelLabel: '提交日志',
        accounts: '账号',
        repos: '仓库',
        commits: '提交',
        activity: '活跃',
        logs: '日志',
        settings: '设置',
        emptyAccount: '请先添加账号。',
        onboardTitle: '3 步写出昨天日报',
        onboardStep1: '新建「本地扫描」账号（无需 PAT），填写 git 根目录。',
        onboardStep2: '仓库 → 重新扫描 → 勾选关注与分支 → 同步关注（本地）。',
        onboardStep3: '把下方提示词发给 Agent，生成昨天日报。',
        onboardCta: '新建本地账号',
        onboardPromptLabel: '复制 Agent 提示词',
        onboardPrompt:
          '先 list_accounts，用当前账号 sync_commits，再给我昨天的工作日报（get_period_report kind=day）。按提交正文里的功能点与影响范围改写，不要只列 commit 标题。',
        copyOk: '已复制',
        copyFail: '复制失败',
        newAccount: '新建账号',
        save: '保存',
        cancel: '取消',
        edit: '编辑',
        remove: '删除',
        test: '测试',
        testScan: '扫描测试',
        activate: '切换为当前',
        currentAccount: '当前账号',
        switchAccount: '切换账号',
        active: '当前',
        refresh: '刷新',
        refreshScan: '重新扫描',
        sync: '同步',
        syncWatched: '同步关注',
        syncWatchedLocal: '同步关注（本地）',
        saveWatch: '保存关注',
        query: '查询',
        clearCommits: '重置本地提交',
        clearRepoCommits: '重置',
        clearLogs: '清除日志',
        accountMode: '模式',
        modeRemote: '远程拉取',
        modeLocal: '本地扫描（git）',
        modeRemoteShort: '远程',
        modeLocalShort: '本地',
        modeHintRemote: '使用对应平台的个人访问令牌，经 API 拉取提交。',
        modeHintLocal: '扫描下方根目录中的本机 git 仓库，无需令牌。',
        provider: '平台',
        providerCodeup: 'Codeup（云效）',
        providerGitlab: 'GitLab',
        providerGithub: 'GitHub / 企业版',
        localRoots: '扫描根目录',
        localRootsPh: '每行一个绝对路径\n例如 F:\\Personal\\projects',
        localRootsHint: '在各根目录下递归查找 .git（深度 ≤ 5）。',
        name: '显示名称',
        namePh: '例如：公司主账号',
        edition: '组织类型',
        editionCentral: '中心版（公共云）',
        editionRegion: 'Region 版（专有云 / 独立实例）',
        editionHintCentral: '走 codeup.aliyun.com，请在下方填写组织 ID。',
        editionHintRegion: '请在下方填写专有云 / 独立实例的 API Base URL。',
        org: '组织 / 接入点',
        orgId: 'organizationId',
        orgIdPh: '组织管理后台 → 基本信息里的组织 ID',
        orgIdPhGithub: '组织或用户 login（如 yu-bobo）；留空=令牌可见全部仓库',
        orgIdPhGitlab: '可选 group 路径/ID；留空列出 membership 项目',
        orgIdLabelGithub: '组织 / 用户（可选）',
        orgIdLabelGitlab: 'Group（可选）',
        apiBase: 'API Base URL',
        apiBasePh: '实例访问域名，如 https://xxx.devops.aliyuncs.com',
        apiBasePhGithub: 'github.com 可留空；GHE 如 https://github.example.com',
        apiBasePhGitlab: 'gitlab.com 可留空；自建如 https://gitlab.example.com',
        apiBaseHintGithub: '留空 → api.github.com；企业版主机缺 /api/v3 时会自动补。',
        apiBaseHintGitlab: '留空 → gitlab.com/api/v4；自建主机缺 /api/v4 时会自动补。',
        authors: '作者过滤',
        authorsHint: '邮箱或姓名，逗号分隔；留空不过滤',
        authorsPh: 'you@example.com, 张三',
        token: '个人访问令牌',
        tokenPh: '云效个人设置 → 个人访问令牌',
        tokenPhGithub:
          '头像 → Settings → Developer settings → Personal access tokens → Fine-grained 或 Tokens (classic)',
        tokenPhGitlab: 'GitLab → Preferences → Access tokens（read_api / read_repository）',
        tokenPhEdit: '留空则不修改',
        insecureSsl: '跳过 TLS 证书校验',
        insecureSslHint:
          '公司代理 / HTTPS 解密 / 自签证书导致 fetch failed（如 UNABLE_TO_VERIFY_LEAF_SIGNATURE）时可勾选；安全性较低。',
        defaultBranch: '默认同步分支',
        defaultBranchPh: 'master / main / develop',
        watched: '关注',
        branch: '分支',
        branches: '分支',
        branchFilterPh: '过滤分支',
        branchLoading: '分支加载中…',
        branchNoMatch: '没有匹配的分支',
        branchMultiHint: '勾选要同步的分支；不选则只同步默认分支',
        branchMore: '+{n}',
        branchUnknown: '—',
        branchUnknownHint:
          '尚无分支信息（旧数据同步时未记录）。请到「仓库」页重置本地提交后再同步。',
        time: '时间',
        repo: '仓库',
        title: '说明',
        author: '作者',
        sha: 'SHA',
        diff: '变更',
        level: '级别',
        levelInfo: '信息',
        levelWarn: '警告',
        levelError: '错误',
        message: '内容',
        syncInterval: '同步间隔（分钟）',
        syncIntervalHint: '对所有账号生效（远程拉 API 或本地重扫）。',
        lookback: '回溯天数',
        lookbackHint:
          '用于首次同步、重置记录后，以及调大该值后的下一次同步（按新窗口回填一次）。\n其余时间按上次同步时间增量拉取。',
        exportsPath: '导出目录',
        exportsPathHint: '同步按日落盘与周期报告的 Markdown 目录。\n留空默认 ~/.dsh/commit-journal/exports',
        openExportsFolder: '打开文件夹',
        authorAliases: '作者别名（报告）',
        authorAliasesHint:
          '逗号分隔的姓名/邮箱子串。填写后，周期报告只保留匹配作者的提交。\n留空则不过滤（仍应用其它排除规则）。',
        authorAliasesPh: 'you@work.com, you@personal.com',
        recentYear: '近一年',
        totalCommits: '提交总数',
        activeDays: '活跃天数',
        longestStreak: '最长连续',
        maxDay: '单日最高',
        diffTotal: '变更',
        noteDiff: '{n} 条提交含行数统计',
        noteDiffEmpty: '重新同步后可填充行数',
        noData: '暂无数据，请先同步提交。',
        confirmDelete: '确定删除该账号？',
        confirmClearCommits: '清除该账号本地提交记录？',
        confirmClearRepoCommits: '清除该仓库的本地提交记录？',
        confirmClearLogs: '清除同步日志？',
        keyword: '关键词',
        from: '开始',
        to: '结束',
        allRepos: '全部仓库',
        openRepo: '打开',
        repoKeyword: '搜索仓库',
        pageOf: '页',
        pageSizeLabel: '条/页',
        totalItems: '共 {n} 条',
        syncOk: '同步完成：新增 {n} 条（拉取 {f}）',
        syncUpdated: '，更新 {u}',
        syncPartial: '同步部分完成：新增 {n}，{e} 个仓库出错',
        refreshOk: '仓库列表已刷新',
        saveWatchOk: '关注列表已保存',
        testOk: '连接测试通过',
        testScanOk: '扫描通过（发现 {n} 个仓库）',
        activateOk: '已切换为当前账号',
        saveOk: '已保存',
        clearOk: '已清除',
        queryOk: '已更新',
        refreshScanOk: '已按根目录重新扫描',
        currentStreak: '当前连续',
        avgPerDay: '活跃日均',
        peakOn: '峰值日期',
        weekdayDist: '星期分布',
        heatHint: '点击有提交的日期，右侧抽屉查看当日明细。',
        activityFootnote:
          '仅统计本地已同步的非合并提交，按本地时区自然日归档；合并提交（Merge branch / PR / remote-tracking…）不计入，与报告默认一致。首次同步只回溯设置中的天数，更早的历史年份可能偏少；需要更完整的历史可在「设置 → 同步」调大回溯天数后重置记录再同步。',
        dayEmpty: '当天没有提交记录',
        less: '少',
        more: '多',
        noteTotal: '所选区间内非合并提交',
        noteActiveDays: '至少有一次提交',
        noteStreak: '连续每天都有提交',
        notePeak: '暂无记录',
        unitDay: '天',
        unitCommit: '条',
        heatSummary: '共 {w} 周 · 活跃 {a} 天 · 合计 {c} 条',
        dayLoading: '加载中',
        dayCommits: '{n} 条提交',
        filterAll: '全部',
        filterWatched: '已关注',
        filterUnwatched: '未关注',
        descAccounts:
          '每个账号可选远程（Codeup / GitLab / GitHub PAT）或本地（扫描根目录）。切换当前账号后，其它页签使用该账号数据。',
        descRepos:
          '「同步关注」拉取全部关注仓；单行可单独同步。未关注任何仓库时全量同步会覆盖全部可见仓。',
        descReposLocal:
          '「重新扫描」按根目录发现本机 git 仓；勾选关注后同步会执行 git log 写入本地缓存。',
        descCommits: '查询本地已同步的非合并提交。点击标题或「变更」列查看本次变更对比。',
        diffBack: '返回',
        diffSplit: '并排',
        diffInline: '内联',
        diffPrev: '上一处',
        diffNext: '下一处',
        diffPrevHint: '上一处变更；当前文件开头则切到上一个文件',
        diffNextHint: '下一处变更；当前文件末尾则切到下一个文件',
        diffLoading: '正在拉取变更…',
        diffFailed: '变更拉取失败',
        diffStale: '面板服务还是上一版，没有变更接口。请重启 DSH 后再打开。',
        diffEmpty: '这次提交没有文件变更。',
        diffBinary: '二进制文件，无法展示文本对比。',
        diffTooLarge: '变更过大，无法展示。',
        diffNoHunks: '没有可展示的行级变更。',
        diffTruncated: '文件过多，列表已按平台上限截断。',
        diffFilter: '筛选文件',
        diffFilterClear: '清空筛选',
        diffNoFile: '没有匹配的文件。',
        diffFiles: '文件',
        descActivity: '近一年 / 指定年份的提交活跃度。',
        descLogs: '当前账号同步记录；错误行可查看具体仓库失败原因。',
        close: '关闭',
        achievements: '成就',
        achievementsHint: '查看提交成就',
        achievementsEmpty: '暂无成就数据，请先同步提交。',
        achievementsProgress: '{cur} / {next}',
        achievementsUnlockedAt: '解锁于 {at}',
        achievementsLocked: '未解锁',
        achievementsTierBronze: '铜',
        achievementsTierSilver: '银',
        achievementsTierGold: '金',
        achievementsSummary: '已解锁 {n} / {total}',
        achievementsTiers: '档位',
        achievementsThreshold: '需达到 {n}'
      }
    }

    const CSS = `
      /* 与侧栏「新会话」同档（实测 #e5e5e5）；挂 :root 以便 Modal/Toast portal 也能用 */
      :root, .dsh-cj-root {
        --dsh-cj-border: #e5e5e5;
        --dsh-cj-border: color-mix(in srgb, var(--dsw-alias-label-primary, #000) 10%, transparent);
      }
      .dsh-cj-root {
        --dsh-cj-heat-0: #ebedf0;
        --dsh-cj-heat-1: #9be9a8;
        --dsh-cj-heat-2: #40c463;
        --dsh-cj-heat-3: #30a14e;
        --dsh-cj-heat-4: #216e39;
        --dsh-cj-add: var(--dsw-alias-state-success-primary, #16a34a);
        --dsh-cj-del: var(--dsw-alias-state-error-primary, #dc2626);
        position: relative;
        box-sizing: border-box;
        height: 100%;
        display: flex;
        flex-direction: column;
        background: var(--dsw-alias-bg-base);
        color: var(--dsw-alias-label-primary);
        font-size: 13px;
        line-height: 1.45;
        overflow: hidden;
      }
      .dsh-cj-root[data-scheme="dark"],
      :root[data-theme="dark"] .dsh-cj-root,
      :root[data-color-scheme="dark"] .dsh-cj-root {
        --dsh-cj-heat-0: #161b22;
        --dsh-cj-heat-1: #0e4429;
        --dsh-cj-heat-2: #006d32;
        --dsh-cj-heat-3: #26a641;
        --dsh-cj-heat-4: #39d353;
      }
      @media (prefers-color-scheme: dark) {
        .dsh-cj-root:not([data-scheme="light"]) {
          --dsh-cj-heat-0: #161b22;
          --dsh-cj-heat-1: #0e4429;
          --dsh-cj-heat-2: #006d32;
          --dsh-cj-heat-3: #26a641;
          --dsh-cj-heat-4: #39d353;
        }
      }
      .dsh-cj-root *, .dsh-cj-root *::before, .dsh-cj-root *::after { box-sizing: border-box; }
      .dsh-cj-tabs {
        display: flex;
        gap: 4px;
        align-items: stretch;
        padding: calc(var(--dsh-frame-top-clearance, 0px) + 12px) 20px 0;
        border-bottom: 1px solid var(--dsh-cj-border);
        flex-shrink: 0;
      }
      .dsh-cj-tab {
        appearance: none;
        border: 0;
        background: transparent;
        color: var(--dsw-alias-label-secondary);
        padding: 10px 14px;
        margin-bottom: -1px;
        border-bottom: 2px solid transparent;
        cursor: pointer;
        font-size: 13px;
        border-radius: 8px 8px 0 0;
      }
      .dsh-cj-tab[data-active="1"] {
        color: var(--dsw-alias-label-primary);
        border-bottom-color: var(--dsw-alias-brand-primary);
        font-weight: 600;
      }
      .dsh-cj-tabs-trail {
        margin-left: auto;
        display: flex;
        align-items: stretch;
      }
      .dsh-cj-tab-icon {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 10px 12px;
        line-height: 0;
      }
      .dsh-cj-tab-icon svg { display: block; }
      .dsh-cj-label-row {
        display: inline-flex;
        align-items: center;
        gap: 0;
      }
      .dsh-cj-hint-btn {
        appearance: none;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 18px;
        height: 18px;
        margin: 0;
        padding: 0;
        border: 0;
        background: transparent;
        color: var(--dsw-alias-label-tertiary, var(--dsw-alias-label-secondary));
        cursor: help;
        line-height: 0;
        border-radius: 50%;
        flex-shrink: 0;
      }
      .dsh-cj-hint-btn:hover,
      .dsh-cj-hint-btn:focus-visible,
      .dsh-cj-tooltip-anchor:hover .dsh-cj-hint-btn,
      .dsh-cj-tooltip-anchor:focus-within .dsh-cj-hint-btn {
        color: var(--dsw-alias-label-secondary);
        outline: none;
      }
      .dsh-cj-hint-btn svg {
        display: block;
        width: 15px;
        height: 15px;
        overflow: visible;
      }
      .dsh-cj-tooltip {
        position: fixed;
        /* 需高于 UiModal / Toast 遮罩层，否则 portal 到 body 后会被盖住 */
        z-index: 10050;
        width: max-content;
        max-width: min(260px, calc(100vw - 24px));
        padding: 6px 8px;
        border-radius: 6px;
        border: 1px solid color-mix(in srgb, var(--dsw-alias-label-primary, #000) 8%, transparent);
        background: var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-layer-1, #fff));
        color: var(--dsw-alias-label-primary);
        font-size: 12px;
        font-weight: 400;
        line-height: 1.45;
        white-space: pre-line;
        text-align: left;
        box-shadow: 0 2px 10px color-mix(in srgb, #000 8%, transparent);
        pointer-events: none;
      }
      .dsh-cj-body {
        flex: 1;
        min-height: 0;
        overflow: hidden;
        padding: 16px 20px 16px;
        display: flex;
        flex-direction: column;
        position: relative;
      }
      /* Table pages: fill remaining height; table scrolls; pager stays put */
      .dsh-cj-page-fill {
        flex: 1;
        min-height: 0;
        display: flex;
        flex-direction: column;
        overflow: hidden;
      }
      .dsh-cj-page-fill > .dsh-cj-page-head,
      .dsh-cj-page-fill > .dsh-cj-row,
      .dsh-cj-page-fill > .dsh-cj-pager,
      .dsh-cj-page-fill > .dsh-cj-muted,
      .dsh-cj-page-fill > .dsh-cj-error {
        flex-shrink: 0;
      }
      /* Non-table pages keep a single scroll area */
      .dsh-cj-page-scroll {
        flex: 1;
        min-height: 0;
        overflow: auto;
      }
      .dsh-cj-row {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: center;
        margin-bottom: 12px;
      }
      .dsh-cj-row-end { justify-content: space-between; }
      .dsh-cj-actions { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
      .dsh-cj-modal-footer-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: center;
        justify-content: flex-end;
        width: 100%;
      }
      .dsh-cj-table .dsh-cj-actions {
        flex-wrap: nowrap;
        gap: 6px;
        justify-content: flex-end;
      }
      .dsh-cj-td-actions {
        white-space: nowrap;
        width: 1%;
        vertical-align: middle !important;
      }
      .dsh-cj-td-clip {
        max-width: 140px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .dsh-cj-btn-icon.dsh-cj-btn-sized,
      .dsh-cj-btn.dsh-cj-btn-icon {
        padding: 0 8px !important;
        min-width: 32px;
        justify-content: center !important;
      }
      /* Size only — do not override official Button primary/outline colors */
      .dsh-cj-btn-sized {
        box-sizing: border-box !important;
        height: 32px !important;
        min-height: 32px !important;
        max-height: 32px !important;
        padding: 0 12px !important;
        font-size: 12px !important;
        line-height: 18px !important;
        display: inline-flex !important;
        align-items: center !important;
        white-space: nowrap;
        vertical-align: middle;
      }
      .dsh-cj-btn {
        appearance: none;
        box-sizing: border-box;
        height: 32px;
        min-height: 32px;
        padding: 0 12px;
        margin: 0;
        border: 1px solid var(--dsh-cj-border, #e5e5e5);
        background: var(--dsw-alias-bg-layer-1);
        color: var(--dsw-alias-label-primary);
        border-radius: var(--dsw-radius-sm, 8px);
        font-size: 12px;
        line-height: 18px;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 4px;
        white-space: nowrap;
        vertical-align: middle;
      }
      .dsh-cj-btn:disabled { opacity: .45; cursor: not-allowed; }
      .dsh-cj-btn[data-primary="1"] {
        background: var(--dsw-alias-brand-primary);
        border-color: transparent;
        color: #fff;
      }
      .dsh-cj-btn[data-danger="1"] {
        color: var(--dsw-alias-state-error-primary);
        border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 35%, transparent);
      }
      .dsh-cj-btn-danger {
        color: var(--dsw-alias-state-error-primary) !important;
      }
      /* 控件描边与 --dsh-cj-border 同档；打到控件本身，不走官方 Input 偏浅的 l4 */
      .dsh-cj-control,
      .dsh-cj-input,
      .dsh-cj-select,
      .dsh-cj-select-trigger,
      .dsh-cj-textarea {
        box-sizing: border-box;
        border: 1px solid var(--dsh-cj-border, #e5e5e5) !important;
        border-radius: var(--dsw-radius-sm, 8px) !important;
        background: var(--dsw-alias-bg-layer-1, #fff);
        color: var(--dsw-alias-label-primary, #111);
      }
      .dsh-cj-control:focus-within,
      .dsh-cj-input:focus,
      .dsh-cj-select:focus,
      .dsh-cj-select-trigger:focus,
      .dsh-cj-select-trigger[aria-expanded="true"],
      .dsh-cj-textarea:focus {
        border-color: var(--dsw-alias-state-business-primary, var(--dsw-alias-brand-primary, #1677ff)) !important;
        outline: none !important;
      }
      .dsh-cj-input, .dsh-cj-select {
        height: 32px;
        min-height: 32px;
        padding: 0 10px;
        font-size: 12px;
        line-height: 18px;
        min-width: 0;
        vertical-align: middle;
      }
      .dsh-cj-input[type="date"] {
        min-width: 140px;
        color-scheme: inherit;
      }
      .dsh-cj-select-trigger {
        display: inline-flex !important;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        width: auto;
        max-width: 100%;
        min-width: 0;
        height: 32px !important;
        min-height: 32px !important;
        max-height: 32px !important;
        padding: 0 10px !important;
        font-size: 12px !important;
        line-height: 18px !important;
        font-weight: 400 !important;
      }
      .dsh-cj-select-anchor {
        display: block;
        width: 100%;
        max-width: 100%;
        min-width: 0;
      }
      .dsh-cj-select-anchor .dsh-cj-select-trigger,
      .dsh-cj-field .dsh-cj-select-trigger {
        width: 100% !important;
      }
      .dsh-cj-select-trigger .dsh-cj-select-label {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        min-width: 0;
        flex: 1;
        text-align: left;
      }
      .dsh-cj-select-trigger .dsh-cj-select-caret {
        flex-shrink: 0;
        opacity: 0.7;
        font-size: 11px;
        line-height: 1;
      }
      .dsh-cj-select-menu {
        position: fixed;
        z-index: 60;
        max-height: min(280px, 50vh);
        overflow: auto;
        padding: 4px;
        border-radius: var(--dsw-radius-sm, 8px);
        border: 1px solid var(--dsh-cj-border);
        background: var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-layer-1));
        box-shadow: var(--dsw-elevation-prominent, 0 8px 24px rgba(0,0,0,.18));
      }
      /* 表体内的下拉挂在表体层，滚动时从下方穿过表头，不会盖住表头 */
      .dsh-cj-select-menu.is-bound {
        position: absolute;
        z-index: 2;
      }
      .dsh-cj-select-menu.is-filterable {
        display: flex;
        flex-direction: column;
        overflow: hidden;
        padding: 0;
      }
      .dsh-cj-select-filter {
        flex: none;
        padding: 6px;
        border-bottom: 1px solid var(--dsh-cj-border);
      }
      .dsh-cj-select-filter .dsh-cj-input {
        display: block;
        width: 100%;
        height: 28px;
        min-height: 28px;
      }
      .dsh-cj-select-list {
        overflow: auto;
        min-height: 0;
        padding: 4px;
      }
      .dsh-cj-select-status {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 10px;
        color: var(--dsw-alias-label-secondary);
        font-size: 12px;
        line-height: 18px;
      }
      .dsh-cj-select-spin {
        width: 14px;
        height: 14px;
        flex: none;
        border-radius: 50%;
        border: 2px solid var(--dsh-cj-border);
        border-top-color: var(--dsw-alias-brand-primary, #1677ff);
        animation: dsh-cj-spin 0.7s linear infinite;
      }
      @keyframes dsh-cj-spin { to { transform: rotate(360deg); } }
      .dsh-cj-select-option {
        appearance: none;
        display: block;
        width: 100%;
        border: 0;
        background: transparent;
        color: var(--dsw-alias-label-primary);
        text-align: left;
        border-radius: 6px;
        padding: 8px 10px;
        font-size: 14px;
        line-height: 22px;
        cursor: pointer;
      }
      .dsh-cj-select-option:hover,
      .dsh-cj-select-option[data-active="1"] {
        background: var(--dsw-alias-bg-layer-1);
      }
      .dsh-cj-select-option[data-selected="1"] {
        color: var(--dsw-alias-brand-primary);
        font-weight: 600;
      }
      .dsh-cj-select-option.is-multi {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .dsh-cj-select-option.is-multi input {
        margin: 0;
        flex: none;
      }
      .dsh-cj-select-option:disabled {
        opacity: 0.45;
        cursor: not-allowed;
      }
      .dsh-cj-textarea {
        display: block;
        width: 100%;
        max-width: 100%;
        min-width: 0;
        padding: 8px 10px;
        margin: 0;
        font-size: 12px;
        line-height: 18px;
        font-family: inherit;
        min-height: 72px;
        resize: vertical;
        outline: none;
      }
      /* dimmed 太浅；用 secondary 并取消 Firefox 默认降低透明度 */
      .dsh-cj-textarea::placeholder,
      .dsh-cj-input::placeholder {
        color: var(--dsw-alias-label-secondary, #737373);
        opacity: 1;
      }
      /* Official Input wrapper also lands at 32px */
      .dsh-cj-row > span {
        vertical-align: middle;
      }
      .dsh-cj-field { display: flex; flex-direction: column; gap: 6px; margin-bottom: 10px; }
      .dsh-cj-field-with-action {
        display: flex;
        gap: 8px;
        align-items: center;
      }
      .dsh-cj-field-with-action .dsh-cj-input {
        flex: 1;
        min-width: 0;
      }
      .dsh-cj-account-form {
        width: min(640px, calc(100vw - 48px));
        max-width: 100%;
      }
      .dsh-cj-form-row {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0 12px;
        align-items: start;
      }
      .dsh-cj-form-span {
        grid-column: 1 / -1;
      }
      .dsh-cj-field-check {
        margin-top: 2px;
      }
      .dsh-cj-field-check .dsh-cj-label {
        display: flex;
        align-items: center;
        gap: 8px;
        font-weight: 400;
        cursor: pointer;
        user-select: none;
      }
      @media (max-width: 560px) {
        .dsh-cj-form-row { grid-template-columns: 1fr; }
        .dsh-cj-account-form { width: 100%; }
      }
      /* 官方 Input 外层是 inline-flex + align-items:center；拉满宽度时不能改成 block，否则 placeholder 不垂直居中 */
      .dsh-cj-field > span {
        display: inline-flex;
        align-items: center;
        box-sizing: border-box;
        width: 100%;
        max-width: 100%;
        min-width: 0;
      }
      .dsh-cj-field .dsh-cj-input {
        box-sizing: border-box;
        width: 100%;
        max-width: 100%;
        min-width: 0;
      }
      .dsh-cj-label { color: var(--dsw-alias-label-secondary); font-size: 12px; }
      .dsh-cj-muted { color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.45; }
      .dsh-cj-page-head { margin-bottom: 14px; }
      .dsh-cj-page-title {
        margin: 0 0 6px;
        font-size: 16px;
        font-weight: 650;
        color: var(--dsw-alias-label-primary);
      }
      .dsh-cj-page-desc {
        margin: 0;
        color: var(--dsw-alias-label-secondary);
        font-size: 12px;
        line-height: 1.55;
      }
      .dsh-cj-footnote {
        margin: 12px 0 0;
        color: var(--dsw-alias-label-secondary);
        font-size: 12px;
        line-height: 1.55;
      }
      .dsh-cj-onboard {
        margin: 12px 0 16px;
        padding: 14px 16px;
        border: 1px solid var(--dsh-cj-border);
        border-radius: 10px;
        background: color-mix(in srgb, var(--dsw-alias-brand-primary, #2563eb) 6%, transparent);
      }
      .dsh-cj-onboard h3 {
        margin: 0 0 8px;
        font-size: 14px;
        font-weight: 600;
      }
      .dsh-cj-onboard ol {
        margin: 0 0 12px;
        padding-left: 1.25em;
        color: var(--dsw-alias-label-secondary);
        font-size: 12px;
        line-height: 1.55;
      }
      .dsh-cj-onboard-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: center;
      }
      .dsh-cj-onboard-prompt {
        margin-top: 10px;
        padding: 8px 10px;
        border-radius: 8px;
        background: var(--dsw-alias-bg-base, #fff);
        border: 1px dashed var(--dsh-cj-border);
        font-size: 11px;
        line-height: 1.45;
        white-space: pre-wrap;
        word-break: break-word;
        color: var(--dsw-alias-label-secondary);
      }
      .dsh-cj-error { color: var(--dsw-alias-state-error-primary); font-size: 12px; margin: 0 0 10px; }
      /* 表头固定在滚动区外；滚动条只出现在表体 */
      .dsh-cj-table-wrap {
        flex: 1;
        min-height: 0;
        border: 1px solid var(--dsh-cj-border);
        border-radius: 12px;
        overflow: hidden;
        background: var(--dsw-alias-bg-layer-1);
        display: flex;
        flex-direction: column;
      }
      .dsh-cj-page-scroll > .dsh-cj-table-wrap {
        flex: initial;
        min-height: auto;
        max-height: none;
      }
      .dsh-cj-table-head {
        flex: none;
        overflow: hidden;
        position: relative;
        z-index: 5;
        background: var(--dsw-alias-bg-layer-2);
        border-bottom: 1px solid var(--dsh-cj-border);
      }
      .dsh-cj-table-body {
        flex: 1 1 auto;
        min-height: 0;
        overflow: auto;
        position: relative;
        z-index: 1;
      }
      /* 账号页整页滚动，表格随内容增高，不单独出滚动条 */
      .dsh-cj-page-scroll .dsh-cj-table-body {
        flex: none;
        min-height: auto;
        overflow: visible;
      }
      .dsh-cj-table { width: 100%; border-collapse: collapse; }
      .dsh-cj-table th, .dsh-cj-table td {
        padding: 10px 12px;
        text-align: left;
        border-bottom: 1px solid var(--dsh-cj-border);
        vertical-align: top;
        overflow-wrap: anywhere;
      }
      .dsh-cj-table th {
        font-weight: 600;
        color: var(--dsw-alias-label-secondary);
        background: var(--dsw-alias-bg-layer-2);
        border-bottom: 0;
      }
      .dsh-cj-table tr:last-child td { border-bottom: 0; }
      .dsh-cj-table-wrap .dsh-cj-td-clip { max-width: none; }
      .dsh-cj-table .dsh-cj-td-actions { overflow-wrap: normal; }
      /* Fallback Tag tones (match official Tag.module.css) */
      .dsh-cj-tag {
        display: inline-flex;
        align-items: center;
        border-radius: 999px;
        padding: 1px 8px;
        font-size: 11px;
        line-height: 17px;
        font-weight: 500;
        white-space: nowrap;
      }
      .dsh-cj-tag[data-tone="outline"] {
        border: 0.5px solid var(--dsw-alias-border-l4, var(--dsh-cj-border));
        color: var(--dsw-alias-label-tertiary, var(--dsw-alias-label-secondary));
      }
      .dsh-cj-tag[data-tone="solid"] {
        background: var(--dsw-alias-label-primary);
        color: var(--dsw-alias-bg-layer-3, var(--dsw-alias-bg-layer-1));
      }
      .dsh-cj-tag[data-tone="neutral"] {
        background: var(--dsw-alias-bg-module-platform, var(--dsw-alias-bg-layer-2));
        color: var(--dsw-alias-label-secondary);
      }
      .dsh-cj-tag[data-tone="success"] {
        background: color-mix(in srgb, var(--dsw-alias-state-success-primary, #16a34a) 10%, transparent);
        color: var(--dsw-alias-state-success-primary, #16a34a);
      }
      .dsh-cj-tag[data-tone="info"] {
        background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #2563eb) 10%, transparent);
        color: var(--dsw-alias-state-business-primary, #2563eb);
      }
      .dsh-cj-tag[data-tone="warning"] {
        background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #d97706) 12%, transparent);
        color: var(--dsw-alias-state-warn-primary, #d97706);
      }
      .dsh-cj-tag[data-tone="danger"] {
        background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent);
        color: var(--dsw-alias-state-error-primary);
      }
      /* Fallback modal: paint below native caption so top-right DSH controls stay usable */
      .dsh-cj-modal-mask {
        position: fixed;
        inset: var(--dsh-frame-chrome-top, 0px) 0 0;
        background: var(--dsw-alias-bg-mask-1, color-mix(in srgb, #000 40%, transparent));
        display: flex; align-items: center; justify-content: center; z-index: 40;
        padding: max(24px, var(--dsh-frame-overlay-top, 24px)) 24px;
      }
      .dsh-cj-modal {
        width: min(480px, 100%);
        background: var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-layer-1));
        border: 1px solid var(--dsh-cj-border);
        border-radius: var(--dsw-radius-panel, 14px);
        padding: 16px;
        max-height: 100%;
        overflow: auto;
        box-shadow: var(--dsw-elevation-prominent, none);
      }
      .dsh-cj-modal-wide {
        width: min(680px, 100%);
      }
      .dsh-cj-achievements-modal {
        overflow: hidden;
      }
      .dsh-cj-achievements-modal .dsh-cj-achievements-body {
        max-height: min(68vh, 620px);
      }
      .dsh-cj-modal h3 { margin: 0 0 12px; font-size: 15px; }
      .dsh-cj-stats {
        display: grid;
        grid-template-columns: repeat(5, minmax(0, 1fr));
        gap: 10px;
        margin: 4px 0 16px;
      }
      .dsh-cj-add {
        color: var(--dsh-cj-add);
        font-variant-numeric: tabular-nums;
      }
      .dsh-cj-del {
        color: var(--dsh-cj-del);
        font-variant-numeric: tabular-nums;
      }
      .dsh-cj-diff {
        display: inline;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
      }
      .dsh-cj-diff .dsh-cj-diff-sep {
        color: var(--dsw-alias-label-secondary);
      }
      .dsh-cj-stat {
        position: relative;
        overflow: hidden;
        display: flex;
        flex-direction: column;
        min-height: 92px;
        background: var(--dsw-alias-bg-layer-1);
        border: 1px solid var(--dsh-cj-border);
        border-radius: 12px;
        padding: 12px 14px 13px;
      }
      .dsh-cj-stat .l {
        position: relative;
        z-index: 1;
        color: var(--dsw-alias-label-secondary);
        font-size: 12px;
        letter-spacing: 0.04em;
      }
      .dsh-cj-stat .v {
        position: relative;
        z-index: 1;
        margin-top: 4px;
        font-size: 26px;
        font-weight: 700;
        line-height: 32px;
        min-height: 32px;
        color: var(--dsh-cj-heat-3);
        font-variant-numeric: tabular-nums;
      }
      /* 须写在 .v 之后；与其它卡共用行高，底栏才能对齐 */
      .dsh-cj-stat .v.v-diff {
        font-size: 22px;
        letter-spacing: -0.02em;
        line-height: 32px;
        min-height: 32px;
        color: var(--dsw-alias-label-secondary);
        min-width: 0;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .dsh-cj-stat .v small {
        margin-left: 4px;
        font-size: 12px;
        font-weight: 500;
        color: var(--dsw-alias-label-secondary);
      }
      .dsh-cj-stat .n {
        position: relative;
        z-index: 1;
        margin-top: auto;
        padding-top: 0;
        font-size: 12px;
        line-height: 16px;
        color: var(--dsw-alias-label-secondary);
        min-height: 16px;
      }
      .dsh-cj-achievements-entry {
        appearance: none;
        position: relative;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 32px;
        height: 32px;
        padding: 0;
        border: 0;
        border-radius: 50%;
        background: transparent;
        cursor: pointer;
        flex-shrink: 0;
      }
      .dsh-cj-achievements-entry:hover {
        filter: brightness(1.08);
      }
      .dsh-cj-achievements-entry-img {
        width: 32px;
        height: 32px;
        border-radius: 50%;
        object-fit: cover;
        background: #111;
        display: block;
      }
      .dsh-cj-achievements-entry-count {
        position: absolute;
        right: -4px;
        bottom: -3px;
        min-width: 16px;
        height: 16px;
        padding: 0 4px;
        border-radius: 999px;
        background: var(--dsw-alias-brand-primary, #3b82f6);
        color: #fff;
        font-size: 10px;
        line-height: 16px;
        font-variant-numeric: tabular-nums;
        text-align: center;
        box-shadow: 0 0 0 2px var(--dsw-alias-bg-layer-1, #fff);
      }
      .dsh-cj-achievements-body {
        display: flex;
        flex-direction: column;
        gap: 12px;
        max-height: min(68vh, 620px);
        min-height: 280px;
      }
      .dsh-cj-achievements-grid {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 12px;
        flex: 1 1 auto;
        min-height: 0;
        overflow: auto;
        padding: 2px 4px 2px 2px;
        scrollbar-gutter: stable;
      }
      .dsh-cj-achievements-grid::-webkit-scrollbar {
        width: 6px;
      }
      .dsh-cj-achievements-grid::-webkit-scrollbar-thumb {
        background: color-mix(in srgb, var(--dsw-alias-label-primary) 18%, transparent);
        border-radius: 999px;
      }
      .dsh-cj-achievement-card {
        appearance: none;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
        padding: 12px 10px;
        border: 1px solid var(--dsh-cj-border);
        border-radius: 12px;
        background: var(--dsw-alias-bg-layer-1);
        cursor: pointer;
        text-align: center;
        color: inherit;
      }
      .dsh-cj-achievement-card[data-locked="1"]:hover {
        border-color: var(--dsh-cj-border);
      }
      .dsh-cj-achievement-card[data-locked="0"][data-tier="bronze"]:hover {
        border-color: #d08b5a;
      }
      .dsh-cj-achievement-card[data-locked="0"][data-tier="silver"]:hover {
        border-color: #a8b0b8;
      }
      .dsh-cj-achievement-card[data-locked="0"][data-tier="gold"]:hover,
      .dsh-cj-achievement-card[data-locked="0"][data-tier="single"]:hover {
        border-color: #efc14a;
      }
      .dsh-cj-achievement-card[data-locked="1"] .dsh-cj-achievement-badge {
        filter: grayscale(1) opacity(0.45);
      }
      .dsh-cj-achievement-badge-wrap {
        position: relative;
        width: 92px;
        height: 92px;
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: 50%;
      }
      .dsh-cj-achievement-badge-wrap[data-tier="bronze"] {
        background: radial-gradient(circle at 35% 30%, #ffe0cc 0%, #d08b5a 55%, #8a4f2a 100%);
        box-shadow: 0 0 0 1px color-mix(in srgb, #8a4f2a 35%, transparent),
          0 6px 14px color-mix(in srgb, #8a4f2a 28%, transparent);
      }
      .dsh-cj-achievement-badge-wrap[data-tier="silver"] {
        background: radial-gradient(circle at 35% 30%, #ffffff 0%, #c9d0d6 55%, #7d8790 100%);
        box-shadow: 0 0 0 1px color-mix(in srgb, #7d8790 35%, transparent),
          0 6px 14px color-mix(in srgb, #7d8790 22%, transparent);
      }
      .dsh-cj-achievement-badge-wrap[data-tier="gold"],
      .dsh-cj-achievement-badge-wrap[data-tier="single"] {
        background: radial-gradient(circle at 35% 30%, #fff6c2 0%, #efc14a 55%, #b8860b 100%);
        box-shadow: 0 0 0 1px color-mix(in srgb, #b8860b 35%, transparent),
          0 6px 16px color-mix(in srgb, #efc14a 30%, transparent);
      }
      .dsh-cj-achievement-badge {
        width: 84px;
        height: 84px;
        object-fit: contain;
        border-radius: 50%;
      }
      .dsh-cj-achievement-badge-ph {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 84px;
        height: 84px;
        border-radius: 50%;
        background: color-mix(in srgb, var(--dsw-alias-label-primary) 8%, transparent);
        font-size: 28px;
        font-weight: 700;
        color: var(--dsw-alias-label-secondary);
      }
      .dsh-cj-achievement-mult {
        margin-top: 2px;
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.04em;
        font-variant-numeric: tabular-nums;
        line-height: 1;
      }
      .dsh-cj-achievement-mult[data-tier="bronze"] { color: #c47a45; }
      .dsh-cj-achievement-mult[data-tier="silver"] { color: #8a949c; }
      .dsh-cj-achievement-mult[data-tier="gold"],
      .dsh-cj-achievement-mult[data-tier="single"] { color: #c9a227; }
      .dsh-cj-achievement-name {
        font-size: 13px;
        font-weight: 600;
        color: var(--dsw-alias-label-primary);
      }
      .dsh-cj-achievement-tier-dots {
        display: inline-flex;
        gap: 3px;
        align-items: center;
        height: 8px;
      }
      .dsh-cj-achievement-tier-dots i {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: color-mix(in srgb, var(--dsw-alias-label-primary) 18%, transparent);
      }
      .dsh-cj-achievement-tier-dots i[data-on="1"][data-tier="bronze"] { background: #d08b5a; }
      .dsh-cj-achievement-tier-dots i[data-on="1"][data-tier="silver"] { background: #a8b0b8; }
      .dsh-cj-achievement-tier-dots i[data-on="1"][data-tier="gold"] { background: #efc14a; }
      .dsh-cj-achievement-tier-dots i[data-on="1"][data-tier="single"] { background: #efc14a; }
      .dsh-cj-achievement-progress {
        width: 100%;
        height: 4px;
        border-radius: 999px;
        background: color-mix(in srgb, var(--dsw-alias-label-primary) 10%, transparent);
        overflow: hidden;
      }
      .dsh-cj-achievement-progress > span {
        display: block;
        height: 100%;
        background: var(--dsw-alias-brand-primary);
      }
      .dsh-cj-achievement-meta {
        font-size: 11px;
        color: var(--dsw-alias-label-secondary);
        font-variant-numeric: tabular-nums;
      }
      .dsh-cj-achievement-detail-mask {
        position: fixed;
        inset: 0;
        z-index: 10060;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 24px;
        background: color-mix(in srgb, #000 48%, transparent);
      }
      .dsh-cj-achievement-detail-panel {
        width: min(440px, 100%);
        max-height: min(86vh, 720px);
        overflow: auto;
        padding: 20px 20px 18px;
        border-radius: 16px;
        border: 1px solid var(--dsh-cj-border);
        background: var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-layer-1, #fff));
        box-shadow: 0 18px 48px color-mix(in srgb, #000 28%, transparent);
        text-align: center;
      }
      .dsh-cj-achievement-detail-badge-wrap {
        width: 220px;
        height: 220px;
        margin: 4px auto 14px;
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: 50%;
      }
      .dsh-cj-achievement-detail-badge-wrap[data-tier="bronze"] {
        background: radial-gradient(circle at 35% 30%, #ffe0cc 0%, #d08b5a 55%, #8a4f2a 100%);
        box-shadow: 0 10px 28px color-mix(in srgb, #8a4f2a 30%, transparent);
      }
      .dsh-cj-achievement-detail-badge-wrap[data-tier="silver"] {
        background: radial-gradient(circle at 35% 30%, #ffffff 0%, #c9d0d6 55%, #7d8790 100%);
        box-shadow: 0 10px 28px color-mix(in srgb, #7d8790 24%, transparent);
      }
      .dsh-cj-achievement-detail-badge-wrap[data-tier="gold"],
      .dsh-cj-achievement-detail-badge-wrap[data-tier="single"] {
        background: radial-gradient(circle at 35% 30%, #fff6c2 0%, #efc14a 55%, #b8860b 100%);
        box-shadow: 0 10px 28px color-mix(in srgb, #efc14a 32%, transparent);
      }
      .dsh-cj-achievement-detail-badge {
        width: 204px;
        height: 204px;
        object-fit: contain;
        border-radius: 50%;
      }
      .dsh-cj-achievement-detail-badge-ph {
        width: 204px;
        height: 204px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 64px;
        font-weight: 700;
        background: color-mix(in srgb, var(--dsw-alias-label-primary) 8%, transparent);
        color: var(--dsw-alias-label-secondary);
      }
      .dsh-cj-achievement-detail-panel[data-locked="1"] .dsh-cj-achievement-detail-badge {
        filter: grayscale(1) opacity(0.5);
      }
      .dsh-cj-achievement-detail-title {
        margin: 0 0 4px;
        font-size: 18px;
        font-weight: 700;
        color: var(--dsw-alias-label-primary);
      }
      .dsh-cj-achievement-detail-sub {
        margin: 0 0 10px;
        font-size: 13px;
        color: var(--dsw-alias-label-secondary);
      }
      .dsh-cj-achievement-detail-desc {
        margin: 0 0 14px;
        font-size: 13px;
        line-height: 1.55;
        color: var(--dsw-alias-label-secondary);
      }
      .dsh-cj-achievement-detail-meta {
        margin: 0 0 8px;
        font-size: 12px;
        color: var(--dsw-alias-label-secondary);
        font-variant-numeric: tabular-nums;
      }
      .dsh-cj-achievement-detail-tiers {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 0;
        margin: 16px 0 0;
        padding-top: 14px;
        border-top: 1px solid color-mix(in srgb, var(--dsw-alias-label-primary) 8%, transparent);
        position: relative;
      }
      .dsh-cj-achievement-detail-tiers::before {
        content: '';
        position: absolute;
        top: 28px;
        left: 16.66%;
        right: 16.66%;
        height: 2px;
        background: color-mix(in srgb, var(--dsw-alias-label-primary) 12%, transparent);
        z-index: 0;
      }
      .dsh-cj-achievement-detail-tier {
        position: relative;
        z-index: 1;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 6px;
        padding: 0 4px;
        border: 0;
        background: transparent;
      }
      .dsh-cj-achievement-detail-tier-dot {
        width: 28px;
        height: 28px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 10px;
        font-weight: 700;
        letter-spacing: 0.02em;
        color: #5c5346;
        background: color-mix(in srgb, var(--dsw-alias-label-primary) 10%, transparent);
        box-shadow: 0 0 0 3px var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-layer-1, #fff));
      }
      .dsh-cj-achievement-detail-tier[data-unlocked="1"][data-tier="bronze"] .dsh-cj-achievement-detail-tier-dot {
        background: linear-gradient(145deg, #ffd2b3, #d08b5a);
        color: #5a3218;
      }
      .dsh-cj-achievement-detail-tier[data-unlocked="1"][data-tier="silver"] .dsh-cj-achievement-detail-tier-dot {
        background: linear-gradient(145deg, #ffffff, #b8c0c8);
        color: #4a545c;
      }
      .dsh-cj-achievement-detail-tier[data-unlocked="1"][data-tier="gold"] .dsh-cj-achievement-detail-tier-dot {
        background: linear-gradient(145deg, #ffe9a0, #efc14a);
        color: #6a5208;
      }
      .dsh-cj-achievement-detail-tier[data-unlocked="0"] .dsh-cj-achievement-detail-tier-dot {
        opacity: 0.45;
      }
      .dsh-cj-achievement-detail-tier-need {
        font-size: 11px;
        font-weight: 600;
        color: var(--dsw-alias-label-primary);
        font-variant-numeric: tabular-nums;
      }
      .dsh-cj-achievement-detail-tier-time {
        font-size: 10px;
        line-height: 1.3;
        color: var(--dsw-alias-label-secondary);
        font-variant-numeric: tabular-nums;
        min-height: 13px;
      }
      .dsh-cj-heat {
        background: var(--dsw-alias-bg-layer-1);
        border: 1px solid var(--dsh-cj-border);
        border-radius: 12px;
        padding: 14px 16px 12px;
        overflow-x: hidden;
        container-type: inline-size;
      }
      .dsh-cj-heat-body {
        --dsh-cj-cell: clamp(9px, calc((100cqw - 48px) / 53), 13px);
        --dsh-cj-gap: 3px;
        display: flex;
        align-items: flex-start;
        gap: 8px;
        width: 100%;
      }
      .dsh-cj-heat-main { min-width: 0; }
      .dsh-cj-months {
        display: grid;
        grid-auto-flow: column;
        grid-auto-columns: calc(var(--dsh-cj-cell) + var(--dsh-cj-gap));
        height: 16px;
        margin-bottom: 4px;
        color: var(--dsw-alias-label-secondary);
        font-size: 11px;
        line-height: 16px;
        user-select: none;
      }
      .dsh-cj-months .dsh-cj-month {
        white-space: nowrap;
      }
      .dsh-cj-weekdays {
        display: grid;
        grid-template-rows: repeat(7, var(--dsh-cj-cell));
        gap: var(--dsh-cj-gap);
        padding-top: 20px;
        color: var(--dsw-alias-label-secondary);
        font-size: 10px;
        line-height: var(--dsh-cj-cell);
        user-select: none;
        width: 14px;
        flex: none;
      }
      .dsh-cj-weekdays span {
        height: var(--dsh-cj-cell);
        display: flex;
        align-items: center;
        justify-content: flex-end;
      }
      .dsh-cj-grid {
        display: grid;
        grid-auto-flow: column;
        grid-template-rows: repeat(7, var(--dsh-cj-cell));
        grid-auto-columns: var(--dsh-cj-cell);
        gap: var(--dsh-cj-gap);
      }
      .dsh-cj-cell {
        width: var(--dsh-cj-cell);
        height: var(--dsh-cj-cell);
        border-radius: max(3px, calc(var(--dsh-cj-cell) * 0.2));
        border: 0;
        padding: 0;
        background: var(--dsh-cj-heat-0);
      }
      .dsh-cj-cell.lv1 { background: var(--dsh-cj-heat-1); }
      .dsh-cj-cell.lv2 { background: var(--dsh-cj-heat-2); }
      .dsh-cj-cell.lv3 { background: var(--dsh-cj-heat-3); }
      .dsh-cj-cell.lv4 { background: var(--dsh-cj-heat-4); }
      .dsh-cj-cell.is-blank {
        opacity: .45;
        box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--dsh-cj-border) 80%, transparent);
      }
      .dsh-cj-cell.has-commits { cursor: pointer; }
      .dsh-cj-cell.has-commits:hover {
        transform: scale(1.2);
        position: relative;
        z-index: 2;
      }
      .dsh-cj-cell.is-today { outline: 1px solid var(--dsh-cj-heat-3); outline-offset: 1px; }
      .dsh-cj-heat-foot {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 10px;
        margin-top: 14px;
        font-size: 12px;
        color: var(--dsw-alias-label-secondary);
      }
      .dsh-cj-heat-legend {
        display: flex; align-items: center; gap: 5px;
      }
      .dsh-cj-heat-legend .swatch {
        width: 12px; height: 12px; border-radius: 3px; display: inline-block;
        background: var(--dsh-cj-heat-0);
      }
      .dsh-cj-heat-legend .swatch.lv1 { background: var(--dsh-cj-heat-1); }
      .dsh-cj-heat-legend .swatch.lv2 { background: var(--dsh-cj-heat-2); }
      .dsh-cj-heat-legend .swatch.lv3 { background: var(--dsh-cj-heat-3); }
      .dsh-cj-heat-legend .swatch.lv4 { background: var(--dsh-cj-heat-4); }
      .dsh-cj-insights {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 12px;
        margin-top: 14px;
      }
      .dsh-cj-insight {
        background: var(--dsw-alias-bg-layer-1);
        border: 1px solid var(--dsh-cj-border);
        border-radius: 12px;
        padding: 12px 14px;
      }
      .dsh-cj-insight h4 {
        margin: 0 0 10px;
        font-size: 12px;
        font-weight: 600;
        color: var(--dsw-alias-label-secondary);
      }
      .dsh-cj-wd {
        display: grid;
        grid-template-columns: 18px 1fr 28px;
        gap: 8px;
        align-items: center;
        margin-bottom: 6px;
        font-size: 11px;
        color: var(--dsw-alias-label-secondary);
      }
      .dsh-cj-wd:last-child { margin-bottom: 0; }
      .dsh-cj-wd-bar {
        height: 6px;
        border-radius: 999px;
        background: color-mix(in srgb, var(--dsh-cj-border) 70%, transparent);
        overflow: hidden;
      }
      .dsh-cj-wd-bar > i {
        display: block;
        height: 100%;
        border-radius: 999px;
        background: var(--dsh-cj-heat-3);
      }
      .dsh-cj-meta-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
        font-size: 12px;
      }
      .dsh-cj-meta-list div { display: flex; justify-content: space-between; gap: 12px; }
      .dsh-cj-meta-list strong { color: var(--dsw-alias-label-primary); font-weight: 600; }
      @media (max-width: 720px) {
        .dsh-cj-insights { grid-template-columns: 1fr; }
      }
      .dsh-cj-drawer {
        position: absolute;
        top: 0;
        right: 0;
        bottom: 0;
        z-index: 20;
        width: min(400px, 94%);
        display: flex;
        flex-direction: column;
        background: var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-layer-1));
        border-left: 1px solid var(--dsh-cj-border);
        box-shadow: var(--dsw-elevation-prominent, none);
        padding: 14px 16px 16px;
      }
      .dsh-cj-drawer-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 12px;
        flex-shrink: 0;
      }
      .dsh-cj-drawer-body {
        flex: 1;
        min-height: 0;
        overflow: auto;
      }
      .dsh-cj-drawer-title {
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
      }
      .dsh-cj-drawer-title strong { font-size: 15px; font-weight: 600; }
      .dsh-cj-drawer-title span {
        font-size: 12px;
        font-weight: 400;
        color: var(--dsw-alias-label-secondary);
      }
      .dsh-cj-commit {
        padding: 11px 13px 12px;
        margin-bottom: 10px;
        border-radius: 12px;
        border: 1px solid var(--dsh-cj-border);
        background: var(--dsw-alias-bg-layer-1);
      }
      .dsh-cj-commit:last-child { margin-bottom: 0; }
      .dsh-cj-commit-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        font-size: 12px;
        color: var(--dsw-alias-label-secondary);
      }
      .dsh-cj-commit-repo {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .dsh-cj-commit-title {
        margin-top: 5px;
        font-size: 13px;
        line-height: 1.55;
        word-break: break-word;
      }
      .dsh-cj-commit-meta {
        display: flex;
        align-items: center;
        flex-wrap: nowrap;
        gap: 8px;
        margin-top: 6px;
        font-size: 12px;
        color: var(--dsw-alias-label-secondary);
      }
      .dsh-cj-commit-author {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .dsh-cj-commit-meta > .dsh-cj-btn-sized,
      .dsh-cj-commit-meta > .dsh-cj-btn,
      .dsh-cj-commit-sha,
      .dsh-cj-commit-meta .dsh-cj-diff {
        flex-shrink: 0;
      }
      .dsh-cj-commit-sha {
        padding: 1px 6px;
        border-radius: 5px;
        border: 1px solid var(--dsh-cj-border);
        background: var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-layer-1));
        font-size: 11px;
      }
      .dsh-cj-pager {
        flex-shrink: 0;
        display: flex;
        justify-content: flex-end;
        gap: 6px;
        align-items: center;
        margin-top: 4px;
        padding: 12px 0 2px;
        border-top: 1px solid var(--dsh-cj-border);
      }
      .dsh-cj-pager-info {
        margin-right: auto;
        color: var(--dsw-alias-label-secondary);
        font-size: 12px;
      }
      .dsh-cj-pager-size {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        color: var(--dsw-alias-label-secondary);
        font-size: 12px;
      }
      .dsh-cj-pager-size .dsh-cj-select-trigger {
        min-width: 72px;
      }
      .dsh-cj-link {
        color: var(--dsw-alias-brand-primary);
        text-decoration: none;
      }
      .dsh-cj-toast-fallback {
        position: fixed;
        top: 16px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 10000;
        max-width: min(520px, calc(100vw - 24px));
        padding: 10px 14px;
        border-radius: 10px;
        font-size: 12px;
        line-height: 1.45;
        background: var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-layer-1));
        border: 1px solid var(--dsh-cj-border);
        color: var(--dsw-alias-label-primary);
        box-shadow: var(--dsw-elevation-prominent, 0 8px 24px rgba(0,0,0,.18));
        pointer-events: none;
      }
      .dsh-cj-toast-fallback[data-tone="success"] {
        background: color-mix(in srgb, var(--dsh-cj-heat-2) 18%, var(--dsw-alias-bg-layer-1));
        border-color: color-mix(in srgb, var(--dsh-cj-heat-3) 35%, var(--dsh-cj-border));
      }
      .dsh-cj-toast-fallback[data-tone="error"] {
        background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 12%, var(--dsw-alias-bg-layer-1));
        border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 35%, var(--dsh-cj-border));
        color: var(--dsw-alias-state-error-primary);
      }
      .dsh-cj-seg {
        display: inline-flex;
        gap: 2px;
        padding: 2px;
        border-radius: 8px;
        background: var(--dsw-alias-bg-layer-2);
        border: 1px solid var(--dsh-cj-border);
      }
      .dsh-cj-seg button {
        appearance: none;
        border: 0;
        background: transparent;
        color: var(--dsw-alias-label-secondary);
        border-radius: 6px;
        padding: 5px 10px;
        font-size: 12px;
        cursor: pointer;
      }
      .dsh-cj-seg button[data-active="1"] {
        background: var(--dsw-alias-bg-layer-1);
        color: var(--dsw-alias-label-primary);
        font-weight: 600;
        box-shadow: var(--dsw-elevation-subtle, none);
      }
      .dsh-cj-commit-open {
        appearance: none;
        border: 0;
        background: transparent;
        padding: 0;
        margin: 0;
        color: inherit;
        font: inherit;
        text-align: left;
        cursor: pointer;
        word-break: break-word;
      }
      .dsh-cj-commit-open:hover { color: var(--dsw-alias-brand-primary, #2563eb); }
      /* 热力图卡片上的按钮、diff 顶栏：比页面主按钮矮一档。标题栏关闭按钮保持 32px */
      .dsh-cj-drawer-body .dsh-cj-btn-sized,
      .dsh-cj-drawer-body .dsh-cj-btn,
      .dsh-cj-diffview-bar .dsh-cj-btn-sized,
      .dsh-cj-diffview-bar .dsh-cj-btn,
      .dsh-cj-diffview-bar button {
        height: 24px !important;
        min-height: 24px !important;
        max-height: 24px !important;
        padding: 0 8px !important;
        font-size: 12px !important;
        line-height: 16px !important;
        gap: 4px !important;
      }
      .dsh-cj-drawer-body .dsh-cj-btn-icon.dsh-cj-btn-sized,
      .dsh-cj-drawer-body .dsh-cj-btn.dsh-cj-btn-icon {
        min-width: 24px !important;
        padding: 0 6px !important;
      }
      .dsh-cj-diffview-bar .dsh-cj-btn-icon.dsh-cj-btn-sized,
      .dsh-cj-diffview-bar .dsh-cj-btn.dsh-cj-btn-icon {
        width: 24px !important;
        min-width: 24px !important;
        padding: 0 !important;
      }
      .dsh-cj-drawer-body .dsh-cj-btn-sized svg,
      .dsh-cj-drawer-body .dsh-cj-btn svg,
      .dsh-cj-diffview-bar .dsh-cj-btn-sized svg,
      .dsh-cj-diffview-bar .dsh-cj-btn svg,
      .dsh-cj-diffview-bar button svg {
        width: 14px !important;
        height: 14px !important;
      }
      .dsh-cj-diffview {
        position: absolute;
        inset: 0;
        z-index: 30;
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding: 12px 16px 16px;
        background: var(--dsw-alias-bg-base);
      }
      .dsh-cj-diffview-bar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        flex-shrink: 0;
      }
      .dsh-cj-diffview-title { flex: 1; min-width: 160px; }
      .dsh-cj-diffview-title strong {
        display: block;
        font-size: 14px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .dsh-cj-diffview-title span {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        color: var(--dsw-alias-label-secondary);
        font-size: 12px;
      }
      .dsh-cj-diffview-title .dsh-cj-add { color: var(--dsh-cj-add); }
      .dsh-cj-diffview-title .dsh-cj-del { color: var(--dsh-cj-del); }
      .dsh-cj-diff-note {
        margin: 0;
        flex-shrink: 0;
        color: var(--dsw-alias-label-secondary);
        font-size: 12px;
      }
      .dsh-cj-diff-narrow { display: none; }
      .dsh-cj-diffmain {
        flex: 1;
        min-height: 0;
        display: flex;
        gap: 12px;
      }
      .dsh-cj-difffiles {
        width: 320px;
        flex-shrink: 0;
        display: flex;
        flex-direction: column;
        min-height: 0;
        border: 1px solid var(--dsh-cj-border);
        border-radius: 10px;
        background: var(--dsw-alias-bg-layer-1);
        overflow: hidden;
      }
      .dsh-cj-difffilter {
        position: relative;
        margin: 8px;
      }
      .dsh-cj-difffilter .dsh-cj-input {
        display: block;
        width: 100%;
        margin: 0;
        padding-right: 28px;
      }
      .dsh-cj-difffilter-clear {
        position: absolute;
        top: 50%;
        right: 6px;
        transform: translateY(-50%);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 20px;
        height: 20px;
        padding: 0;
        border: 0;
        border-radius: 4px;
        background: transparent;
        color: var(--dsw-alias-label-secondary);
        cursor: pointer;
      }
      .dsh-cj-difffilter-clear:hover {
        color: var(--dsw-alias-label-primary);
        background: color-mix(in srgb, var(--dsw-alias-label-primary, #111) 8%, transparent);
      }
      .dsh-cj-difffilter-clear svg {
        width: 14px;
        height: 14px;
      }
      .dsh-cj-difffiles-list { flex: 1; min-height: 0; overflow: auto; }
      .dsh-cj-diffdir,
      .dsh-cj-difffile {
        appearance: none;
        width: 100%;
        display: flex;
        align-items: center;
        gap: 8px;
        padding-top: 7px;
        padding-bottom: 7px;
        padding-right: 10px;
        border: 0;
        background: transparent;
        color: inherit;
        font: inherit;
        font-size: 13px;
        line-height: 20px;
        text-align: left;
        cursor: pointer;
      }
      .dsh-cj-diffdir { color: var(--dsw-alias-label-secondary); }
      .dsh-cj-diffdir-mark {
        width: 16px;
        flex-shrink: 0;
        font-size: 14px;
        line-height: 1;
      }
      .dsh-cj-diffdir:hover,
      .dsh-cj-difffile:hover {
        background: color-mix(in srgb, var(--dsw-alias-label-primary, #111) 6%, transparent);
      }
      .dsh-cj-difffile[data-active="1"] {
        background: color-mix(in srgb, var(--dsw-alias-brand-primary, #2563eb) 12%, transparent);
      }
      .dsh-cj-diffstatus {
        width: 16px;
        flex-shrink: 0;
        font-weight: 700;
        font-size: 13px;
      }
      .dsh-cj-diffstatus[data-status="added"] { color: var(--dsh-cj-add); }
      .dsh-cj-diffstatus[data-status="deleted"] { color: var(--dsh-cj-del); }
      .dsh-cj-diffstatus[data-status="modified"] { color: #d97706; }
      .dsh-cj-diffstatus[data-status="renamed"] { color: #2563eb; }
      .dsh-cj-difffile-path {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .dsh-cj-diffpane {
        flex: 1;
        min-width: 0;
        min-height: 0;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        border: 1px solid var(--dsh-cj-border);
        border-radius: 10px;
        background: var(--dsw-alias-bg-layer-1);
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        font-size: 12px;
        line-height: 20px;
      }
      .dsh-cj-diffpane-head {
        flex-shrink: 0;
        padding: 8px 12px;
        border-bottom: 1px solid var(--dsh-cj-border);
        background: var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-layer-1));
        font-family: var(--dsh-cj-font, inherit);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .dsh-cj-diffpane-body {
        flex: 1;
        min-height: 0;
        overflow: auto;
      }
      .dsh-cj-diff-empty { padding: 16px; }
      .dsh-cj-hunk-gap {
        text-align: center;
        color: var(--dsw-alias-label-tertiary, var(--dsw-alias-label-secondary));
        background: var(--dsw-alias-bg-layer-2, transparent);
        padding: 2px 0;
      }
      .dsh-cj-dline {
        display: grid;
        grid-template-columns: 48px 48px max-content;
        min-width: 100%;
        min-height: 20px;
      }
      .dsh-cj-dsplit {
        display: grid;
        grid-template-columns: 1fr 1fr;
        min-width: 100%;
        width: max-content;
      }
      .dsh-cj-dsplit-cell {
        display: grid;
        grid-template-columns: 48px max-content;
        min-height: 20px;
        min-width: 0;
      }
      .dsh-cj-dsplit-cell + .dsh-cj-dsplit-cell {
        border-left: 1px solid var(--dsh-cj-border);
      }
      .dsh-cj-dno {
        user-select: none;
        text-align: right;
        padding: 0 8px;
        color: var(--dsw-alias-label-tertiary, var(--dsw-alias-label-secondary));
        font-variant-numeric: tabular-nums;
      }
      .dsh-cj-dcode { white-space: pre; padding-right: 12px; }
      .dsh-cj-dsign { user-select: none; }
      .dsh-cj-dline[data-type="add"],
      .dsh-cj-dsplit-cell[data-type="add"] {
        background: color-mix(in srgb, var(--dsh-cj-add) 16%, transparent);
      }
      .dsh-cj-dline[data-type="del"],
      .dsh-cj-dsplit-cell[data-type="del"] {
        background: color-mix(in srgb, var(--dsh-cj-del) 14%, transparent);
      }
      .dsh-cj-word { border-radius: 2px; background: color-mix(in srgb, var(--dsh-cj-add) 42%, transparent); }
      .dsh-cj-dline[data-type="del"] .dsh-cj-word,
      .dsh-cj-dsplit-cell[data-type="del"] .dsh-cj-word {
        background: color-mix(in srgb, var(--dsh-cj-del) 40%, transparent);
      }
      @media (max-width: 720px) {
        .dsh-cj-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .dsh-cj-difffiles { display: none; }
        .dsh-cj-diff-narrow { display: block; flex-shrink: 0; }
        .dsh-cj-diffmain { flex-direction: column; }
      }
    `

    // Strip Codeup 24-char org id prefix from path_with_namespace for UI labels
    function shortRepoLabel(path) {
      const raw = String(path || '').trim()
      if (!raw) return ''
      const parts = raw.split('/').filter(Boolean)
      if (parts.length <= 1) return raw
      if (/^[a-f0-9]{24}$/i.test(parts[0])) return parts.slice(1).join('/') || raw
      return raw
    }

    // 大数压缩显示，避免窄卡溢出（活跃卡优先短格式，减少省略号）
    function formatCompactNum(n) {
      const num = Number(n) || 0
      const abs = Math.abs(num)
      if (abs >= 1e6) {
        const v = num / 1e6
        return (abs >= 1e7 ? v.toFixed(0) : v.toFixed(1).replace(/\.0$/, '')) + 'M'
      }
      if (abs >= 10000) return Math.round(num / 1000) + 'k'
      if (abs >= 1000) {
        return (num / 1000).toFixed(1).replace(/\.0$/, '') + 'k'
      }
      return String(num)
    }

    // 提交增删行汇总文案（tooltip 等）；无数据返回空
    function formatDiffStats(c) {
      if (!c || (c.additions == null && c.deletions == null)) return ''
      const a = c.additions != null ? c.additions : 0
      const d = c.deletions != null ? c.deletions : 0
      let s = '+' + a + ' −' + d
      if (c.filesChanged != null) s += ' · ' + c.filesChanged + ' files'
      return s
    }

    // 增删分色节点；无数据返回 null。opts: files / compact
    function renderDiffStats(c, opts) {
      if (!c || (c.additions == null && c.deletions == null)) return null
      const a = c.additions != null ? c.additions : 0
      const d = c.deletions != null ? c.deletions : 0
      const compact = Boolean(opts && opts.compact)
      const showFiles = opts && opts.files !== false && c.filesChanged != null
      const aText = '+' + (compact ? formatCompactNum(a) : a)
      const dText = '−' + (compact ? formatCompactNum(d) : d)
      const full = formatDiffStats(c)
      return h('span', { className: 'dsh-cj-diff', title: full },
        h('span', { className: 'dsh-cj-add' }, aText),
        h('span', { className: 'dsh-cj-diff-sep' }, ' '),
        h('span', { className: 'dsh-cj-del' }, dText),
        showFiles
          ? h('span', { className: 'dsh-cj-muted' }, ' · ' + c.filesChanged + ' files')
          : null
      )
    }

    async function copyText(text) {
      const value = String(text || '')
      if (!value) return false
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(value)
          return true
        }
      } catch { /* fall through */ }
      try {
        const ta = document.createElement('textarea')
        ta.value = value
        ta.setAttribute('readonly', '')
        ta.style.position = 'fixed'
        ta.style.left = '-9999px'
        document.body.appendChild(ta)
        ta.select()
        const ok = document.execCommand('copy')
        document.body.removeChild(ta)
        return ok
      } catch {
        return false
      }
    }

    function fillMsg(tpl, vars) {
      return String(tpl || '').replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''))
    }

    function syncToastText(t, result) {
      const inserted = result && result.inserted != null ? result.inserted : 0
      const fetched = result && result.fetched != null ? result.fetched : 0
      const updated = result && result.updated != null ? result.updated : 0
      const errN = result && result.errors ? result.errors.length : 0
      if (errN) return fillMsg(t('syncPartial'), { n: inserted, e: errN })
      return fillMsg(t('syncOk'), { n: inserted, f: fetched }) +
        (updated ? fillMsg(t('syncUpdated'), { u: updated }) : '')
    }

    async function api(path, options) {
      const res = await fetch(API + path, {
        headers: { 'Content-Type': 'application/json', ...(options && options.headers) },
        ...options
      })
      const text = await res.text()
      let data = null
      try { data = text ? JSON.parse(text) : null } catch { data = { error: text } }
      if (!res.ok) throw new Error((data && data.error) || res.statusText || 'request failed')
      return data
    }

    function PageHead({ desc }) {
      if (!desc) return null
      return h('div', { className: 'dsh-cj-page-head' },
        h('p', { className: 'dsh-cj-page-desc' }, desc)
      )
    }

    const PAGE_SIZE_OPTIONS = [10, 20, 50, 100]

    function StatusTag({ tone, children }) {
      if (UiTag) return h(UiTag, { tone: tone || 'outline' }, children)
      return h('span', { className: 'dsh-cj-tag', 'data-tone': tone || 'outline' }, children)
    }

    /**
     * 自定义下拉：弹出层挂到 portal / fixed，避免原生 select 撑出 App 容器
     */
    function SelectField({
      value,
      options,
      onChange,
      disabled,
      style,
      className,
      placeholder,
      onOpen,
      boundScroll,
      filterable,
      filterPlaceholder,
      loading,
      loadingLabel,
      emptyLabel,
      'aria-label': ariaLabel,
      title
    }) {
      const [open, setOpen] = useState(false)
      const [query, setQuery] = useState('')
      const anchorRef = useRef(null)
      const menuRef = useRef(null)
      const filterRef = useRef(null)
      const [menuStyle, setMenuStyle] = useState(null)
      const list = options || []
      const q = filterable ? query.trim().toLowerCase() : ''
      const shown = q
        ? list.filter((o) => String(o.label || '').toLowerCase().includes(q) || String(o.value || '').toLowerCase().includes(q))
        : list
      const selected = list.find((o) => String(o.value) === String(value))
      const label = selected ? selected.label : (placeholder || '')

      const close = useCallback(() => setOpen(false), [])

      const openMenu = useCallback(() => {
        if (disabled) return
        setOpen(true)
        if (onOpen) onOpen()
      }, [disabled, onOpen])

      const pick = useCallback((next) => {
        onChange(next)
        setOpen(false)
      }, [onChange])

      useEffect(() => {
        if (!open) setQuery('')
      }, [open])

      const filterFocused = useRef(false)
      useEffect(() => {
        if (!open) {
          filterFocused.current = false
          return undefined
        }
        if (!filterable || !menuStyle || filterFocused.current) return undefined
        const id = requestAnimationFrame(() => {
          const input = filterRef.current
          if (!input) return
          input.focus({ preventScroll: true })
          filterFocused.current = true
        })
        return () => cancelAnimationFrame(id)
      }, [open, filterable, menuStyle])

      useEffect(() => {
        if (!open || (UiMenu && !boundScroll)) return undefined
        const place = () => {
          const el = anchorRef.current
          if (!el) return
          const scrollBody = boundScroll ? el.closest('.dsh-cj-table-body') : null
          const a = el.getBoundingClientRect()
          if (scrollBody) {
            const b = scrollBody.getBoundingClientRect()
            if (a.bottom <= b.top || a.top >= b.bottom) {
              close()
              return
            }
            const width = Math.max(a.width, filterable ? 220 : 120)
            const rows = loading ? 1 : list.length
            const chrome = filterable ? 44 : 0
            const estimate = Math.min(280, Math.max(rows * 38 + 8 + chrome, 40 + chrome))
            const spaceBelow = Math.max(0, b.bottom - a.bottom - 8)
            const spaceAbove = Math.max(0, a.top - b.top - 8)
            let topVp = a.bottom + 4
            let height = Math.min(estimate, Math.max(spaceBelow, 40))
            if (spaceBelow < Math.min(estimate, 120) && spaceAbove > spaceBelow) {
              height = Math.min(estimate, Math.max(spaceAbove, 40))
              topVp = a.top - 4 - height
            }
            // 不把弹出层钉在可视区顶部：它跟行一起滚，越过表头时由表头盖住
            const leftVp = Math.min(Math.max(a.left, b.left), Math.max(b.left, b.right - width))
            setMenuStyle({
              position: 'absolute',
              left: Math.round(leftVp - b.left + scrollBody.scrollLeft) + 'px',
              top: Math.round(topVp - b.top + scrollBody.scrollTop) + 'px',
              width: Math.round(width) + 'px',
              maxHeight: Math.round(height) + 'px'
            })
            return
          }
          const root = el.closest('.dsh-cj-root') || document.body
          const bound = root.getBoundingClientRect()
          const width = Math.max(a.width, 120)
          const maxH = Math.min(280, Math.max(120, bound.height - 16))
          let left = Math.min(Math.max(a.left, bound.left + 8), bound.right - width - 8)
          let top = a.bottom + 4
          if (top + Math.min(maxH, list.length * 32 + 12) > bound.bottom - 8) {
            top = Math.max(bound.top + 8, a.top - 4 - Math.min(maxH, list.length * 32 + 12))
          }
          setMenuStyle({
            position: 'fixed',
            left: Math.round(left) + 'px',
            top: Math.round(top) + 'px',
            width: Math.round(width) + 'px',
            maxHeight: Math.round(maxH) + 'px'
          })
        }
        place()
        const onDoc = (e) => {
          const t = e.target
          if (anchorRef.current && anchorRef.current.contains(t)) return
          if (menuRef.current && menuRef.current.contains(t)) return
          close()
        }
        const onKey = (e) => { if (e.key === 'Escape') close() }
        window.addEventListener('resize', place)
        window.addEventListener('scroll', place, true)
        document.addEventListener('mousedown', onDoc, true)
        document.addEventListener('keydown', onKey, true)
        return () => {
          window.removeEventListener('resize', place)
          window.removeEventListener('scroll', place, true)
          document.removeEventListener('mousedown', onDoc, true)
          document.removeEventListener('keydown', onKey, true)
        }
      }, [boundScroll, close, filterable, list.length, loading, open])

      const trigger = h('button', {
        ref: anchorRef,
        type: 'button',
        className: ['dsh-cj-btn', 'dsh-cj-btn-sized', 'dsh-cj-control', 'dsh-cj-select-trigger', className].filter(Boolean).join(' '),
        style,
        disabled: !!disabled,
        title: title || ariaLabel || undefined,
        'aria-label': ariaLabel,
        'aria-expanded': open ? 'true' : 'false',
        'aria-haspopup': 'listbox',
        onClick: () => { if (open) close(); else openMenu() }
      },
        h('span', { className: 'dsh-cj-select-label' }, label || '—'),
        h('span', { className: 'dsh-cj-select-caret', 'aria-hidden': true },
          IconChevronDown ? h(IconChevronDown) : '▾'
        )
      )

      if (UiMenu && !boundScroll) {
        const emptyId = '__dsh_cj_empty__'
        const toId = (v) => (v == null || v === '' ? emptyId : String(v))
        const fromId = (id) => {
          if (id === emptyId) {
            const hit = list.find((o) => o.value == null || o.value === '')
            return hit ? hit.value : ''
          }
          const hit = list.find((o) => String(o.value) === id)
          return hit ? hit.value : id
        }
        return h(UiMenu, {
          open,
          onClose: close,
          portal: true,
          minWidthFromAnchor: true,
          selection: 'check',
          selectedId: toId(value),
          items: list.map((o) => ({
            id: toId(o.value),
            label: o.label,
            disabled: !!o.disabled
          })),
          onSelect: (id) => { pick(fromId(id)) },
          anchor: h('span', {
            ref: anchorRef,
            className: 'dsh-cj-select-anchor',
            style: style && style.width === '100%'
              ? { display: 'block', width: '100%', maxWidth: '100%' }
              : { display: 'inline-flex', maxWidth: '100%' },
            onClick: (e) => {
              if (disabled) return
              e.preventDefault()
              if (open) close()
              else openMenu()
            }
          },
            h('button', {
              type: 'button',
              className: ['dsh-cj-btn', 'dsh-cj-btn-sized', 'dsh-cj-control', 'dsh-cj-select-trigger', className].filter(Boolean).join(' '),
              style,
              disabled: !!disabled,
              title: title || ariaLabel || undefined,
              'aria-label': ariaLabel,
              'aria-expanded': open ? 'true' : 'false',
              'aria-haspopup': 'listbox'
            },
              h('span', { className: 'dsh-cj-select-label' }, label || '—'),
              h('span', { className: 'dsh-cj-select-caret', 'aria-hidden': true },
                IconChevronDown ? h(IconChevronDown) : '▾'
              )
            )
          )
        })
      }

      const scrollBody = boundScroll && anchorRef.current
        ? anchorRef.current.closest('.dsh-cj-table-body')
        : null
      const optionNodes = shown.map((o) =>
        h('button', {
          key: String(o.value),
          type: 'button',
          role: 'option',
          className: 'dsh-cj-select-option',
          disabled: !!o.disabled,
          'data-selected': String(o.value) === String(value) ? '1' : '0',
          'aria-selected': String(o.value) === String(value),
          onClick: () => pick(o.value)
        }, o.label)
      )
      const menuBody = loading
        ? h('div', { className: 'dsh-cj-select-status', role: 'status' },
            h('span', { className: 'dsh-cj-select-spin', 'aria-hidden': true }),
            loadingLabel || '…'
          )
        : (optionNodes.length
            ? optionNodes
            : (filterable
                ? h('div', { className: 'dsh-cj-select-status' }, emptyLabel || '—')
                : null))
      const menu = open && menuStyle
        ? h('div', {
            ref: menuRef,
            className: [
              'dsh-cj-select-menu',
              scrollBody ? 'is-bound' : '',
              filterable ? 'is-filterable' : ''
            ].filter(Boolean).join(' '),
            role: 'listbox',
            style: menuStyle,
            onWheel: scrollBody ? (e) => e.stopPropagation() : undefined
          },
            filterable
              ? h('div', { className: 'dsh-cj-select-filter' },
                  h('input', {
                    ref: filterRef,
                    className: 'dsh-cj-input',
                    type: 'text',
                    value: query,
                    placeholder: filterPlaceholder || '',
                    'aria-label': filterPlaceholder || ariaLabel,
                    onChange: (e) => setQuery(e.target.value)
                  })
                )
              : null,
            filterable
              ? h('div', { className: 'dsh-cj-select-list' }, menuBody)
              : menuBody
          )
        : null

      const portalNode = scrollBody || document.body
      return h(React.Fragment, null,
        trigger,
        menu && ReactDOM && ReactDOM.createPortal
          ? ReactDOM.createPortal(menu, portalNode)
          : menu
      )
    }

    /**
     * 表格底部分页：总数、每页条数、左右翻页
     */
    function TablePager({ t, total, page, pageSize, busy, onPageChange, onPageSizeChange }) {
      const totalPages = Math.max(1, Math.ceil((total || 0) / pageSize))
      const safePage = Math.min(Math.max(1, page || 1), totalPages)
      return h('div', { className: 'dsh-cj-pager' },
        h('span', { className: 'dsh-cj-pager-info' },
          fillMsg(t('totalItems'), { n: total || 0 }) + ' · ' + safePage + ' / ' + totalPages
        ),
        h('label', { className: 'dsh-cj-pager-size' },
          h(SelectField, {
            value: pageSize,
            disabled: busy,
            'aria-label': t('pageSizeLabel'),
            style: { minWidth: 72 },
            options: PAGE_SIZE_OPTIONS.map((n) => ({ value: n, label: String(n) })),
            onChange: (n) => onPageSizeChange(Number(n))
          }),
          h('span', null, t('pageSizeLabel'))
        ),
        h(Btn, {
          disabled: busy || safePage <= 1,
          icon: IconChevronLeft ? h(IconChevronLeft) : null,
          onClick: () => onPageChange(safePage - 1)
        }, IconChevronLeft ? null : '‹'),
        h(Btn, {
          disabled: busy || safePage >= totalPages,
          icon: IconChevronRight ? h(IconChevronRight) : null,
          onClick: () => onPageChange(safePage + 1)
        }, IconChevronRight ? null : '›')
      )
    }

    function logLevelTag(t, level) {
      const key = String(level || '').toLowerCase()
      if (key === 'error') return h(StatusTag, { tone: 'danger' }, t('levelError'))
      if (key === 'warn' || key === 'warning') return h(StatusTag, { tone: 'warning' }, t('levelWarn'))
      return h(StatusTag, { tone: 'info' }, t('levelInfo'))
    }

    function Btn(props) {
      const { primary, danger, icon, iconEnd, children, className, ...rest } = props
      const startIcon = iconEnd ? null : icon
      const endIcon = iconEnd ? icon : null
      if (UiButton) {
        return h(UiButton, {
          type: 'button',
          variant: primary ? 'primary' : 'outline',
          size: 'sm',
          icon: startIcon || undefined,
          className: ['dsh-cj-btn-sized', danger ? 'dsh-cj-btn-danger' : '', className].filter(Boolean).join(' ') || undefined,
          ...rest
        }, children, endIcon)
      }
      return h('button', {
        type: 'button',
        className: ['dsh-cj-btn', className].filter(Boolean).join(' '),
        'data-primary': primary ? '1' : undefined,
        'data-danger': danger ? '1' : undefined,
        ...rest
      }, startIcon || null, children, endIcon || null)
    }

    function FieldInput(props) {
      const { className, ...rest } = props
      // 不用官方 Input：其默认 border-l4 比侧栏「新会话」浅，且内部样式会盖过 className
      const merged = ['dsh-cj-input', 'dsh-cj-control', className].filter(Boolean).join(' ')
      return h('input', { className: merged, ...rest })
    }

    function editionLabel(t, edition) {
      return edition === 'region' ? t('editionRegion') : t('editionCentral')
    }

    function accountModeLabel(t, mode) {
      return mode === 'local' ? t('modeLocalShort') : t('modeRemoteShort')
    }

    function providerLabel(t, provider) {
      if (provider === 'gitlab') return t('providerGitlab')
      if (provider === 'github') return t('providerGithub')
      if (provider === 'local') return t('modeLocalShort')
      return t('providerCodeup')
    }

    function accountOrgCell(a) {
      if (a.mode === 'local') {
        const roots = a.localRoots || []
        if (!roots.length) return '-'
        return roots.length === 1 ? roots[0] : roots[0] + ' (+' + (roots.length - 1) + ')'
      }
      return a.organizationId || a.apiBaseUrl || '-'
    }

    function remoteProviderFields(form, setForm, t, mode) {
      const provider = form.provider || 'codeup'
      const tokenPh =
        mode === 'edit'
          ? t('tokenPhEdit')
          : provider === 'github'
            ? t('tokenPhGithub')
            : provider === 'gitlab'
              ? t('tokenPhGitlab')
              : t('tokenPh')

      const providerField = h('div', { className: 'dsh-cj-field' },
        h('label', { className: 'dsh-cj-label' }, t('provider')),
        h(SelectField, {
          value: provider,
          style: { width: '100%' },
          'aria-label': t('provider'),
          options: [
            { value: 'codeup', label: t('providerCodeup') },
            { value: 'gitlab', label: t('providerGitlab') },
            { value: 'github', label: t('providerGithub') }
          ],
          onChange: (v) => setForm({ ...form, provider: v })
        })
      )

      const tokenRow = h(React.Fragment, null,
        h('div', { className: 'dsh-cj-field dsh-cj-form-span' },
          h('label', { className: 'dsh-cj-label' }, t('token')),
          h(FieldInput, {
            type: 'password',
            value: form.token,
            placeholder: tokenPh,
            title: tokenPh,
            onChange: (e) => setForm({ ...form, token: e.target.value })
          })
        ),
        h('div', { className: 'dsh-cj-field dsh-cj-field-check dsh-cj-form-span' },
          h('label', { className: 'dsh-cj-label', title: t('insecureSslHint') },
            h('input', {
              type: 'checkbox',
              checked: !!form.insecureSsl,
              onChange: (e) => setForm({ ...form, insecureSsl: e.target.checked })
            }),
            t('insecureSsl')
          )
        )
      )

      if (provider === 'gitlab' || provider === 'github') {
        return h(React.Fragment, null,
          h('div', { className: 'dsh-cj-form-row' },
            providerField,
            h('div', { className: 'dsh-cj-field' },
              h('label', { className: 'dsh-cj-label' },
                provider === 'github' ? t('orgIdLabelGithub') : t('orgIdLabelGitlab')
              ),
              h(FieldInput, {
                value: form.organizationId,
                placeholder: provider === 'github' ? t('orgIdPhGithub') : t('orgIdPhGitlab'),
                title: provider === 'github' ? t('orgIdPhGithub') : t('orgIdPhGitlab'),
                onChange: (e) => setForm({ ...form, organizationId: e.target.value })
              })
            )
          ),
          h('div', { className: 'dsh-cj-form-row' },
            h('div', { className: 'dsh-cj-field dsh-cj-form-span' },
              h('label', { className: 'dsh-cj-label' }, t('apiBase')),
              h(FieldInput, {
                value: form.apiBaseUrl,
                placeholder: provider === 'github' ? t('apiBasePhGithub') : t('apiBasePhGitlab'),
                title: provider === 'github' ? t('apiBaseHintGithub') : t('apiBaseHintGitlab'),
                onChange: (e) => setForm({ ...form, apiBaseUrl: e.target.value })
              })
            )
          ),
          h('div', { className: 'dsh-cj-form-row' }, tokenRow)
        )
      }

      return h(React.Fragment, null,
        h('div', { className: 'dsh-cj-form-row' },
          providerField,
          h('div', { className: 'dsh-cj-field' },
            h('label', { className: 'dsh-cj-label' }, t('edition')),
            h(SelectField, {
              value: form.edition,
              style: { width: '100%' },
              'aria-label': t('edition'),
              options: [
                { value: 'central', label: t('editionCentral') },
                { value: 'region', label: t('editionRegion') }
              ],
              onChange: (v) => setForm({ ...form, edition: v })
            })
          )
        ),
        h('div', { className: 'dsh-cj-form-row' },
          form.edition === 'central'
            ? h('div', { className: 'dsh-cj-field dsh-cj-form-span' },
                h('label', { className: 'dsh-cj-label' }, t('orgId')),
                h(FieldInput, {
                  value: form.organizationId,
                  placeholder: t('orgIdPh'),
                  title: t('editionHintCentral'),
                  onChange: (e) => setForm({ ...form, organizationId: e.target.value })
                })
              )
            : h('div', { className: 'dsh-cj-field dsh-cj-form-span' },
                h('label', { className: 'dsh-cj-label' }, t('apiBase')),
                h(FieldInput, {
                  value: form.apiBaseUrl,
                  placeholder: t('apiBasePh'),
                  title: t('editionHintRegion'),
                  onChange: (e) => setForm({ ...form, apiBaseUrl: e.target.value })
                })
              )
        ),
        h('div', { className: 'dsh-cj-form-row' }, tokenRow)
      )
    }

    function AccountModal({ open, title, form, setForm, busy, onClose, onSave, t, mode }) {
      const isLocal = form.accountMode === 'local'
      const body = h('div', { className: 'dsh-cj-account-form' },
        h('div', { className: 'dsh-cj-form-row' },
          h('div', { className: 'dsh-cj-field' },
            h('label', { className: 'dsh-cj-label' }, t('name')),
            h(FieldInput, {
              value: form.name,
              placeholder: t('namePh'),
              onChange: (e) => setForm({ ...form, name: e.target.value }),
              'data-modal-autofocus': true
            })
          ),
          h('div', { className: 'dsh-cj-field' },
            h('label', { className: 'dsh-cj-label' }, t('accountMode')),
            h(SelectField, {
              value: form.accountMode || 'remote',
              style: { width: '100%' },
              'aria-label': t('accountMode'),
              title: isLocal ? t('modeHintLocal') : t('modeHintRemote'),
              options: [
                { value: 'remote', label: t('modeRemote') },
                { value: 'local', label: t('modeLocal') }
              ],
              onChange: (v) => setForm({ ...form, accountMode: v })
            })
          )
        ),
        isLocal
          ? h('div', { className: 'dsh-cj-form-row' },
              h('div', { className: 'dsh-cj-field dsh-cj-form-span' },
                h('label', { className: 'dsh-cj-label' }, t('localRoots')),
                h('textarea', {
                  className: 'dsh-cj-textarea',
                  rows: 3,
                  value: form.localRootsText || '',
                  placeholder: t('localRootsPh'),
                  title: t('localRootsHint'),
                  onChange: (e) => setForm({ ...form, localRootsText: e.target.value })
                })
              )
            )
          : remoteProviderFields(form, setForm, t, mode),
        h('div', { className: 'dsh-cj-form-row' },
          h('div', { className: 'dsh-cj-field' },
            h('label', { className: 'dsh-cj-label' }, t('authors')),
            h(FieldInput, {
              value: form.authorFilters,
              placeholder: t('authorsPh'),
              title: t('authorsHint'),
              onChange: (e) => setForm({ ...form, authorFilters: e.target.value })
            })
          ),
          h('div', { className: 'dsh-cj-field' },
            h('label', { className: 'dsh-cj-label' }, t('defaultBranch')),
            h(FieldInput, {
              value: form.defaultBranch,
              placeholder: t('defaultBranchPh'),
              onChange: (e) => setForm({ ...form, defaultBranch: e.target.value })
            })
          )
        )
      )

      const footer = h('div', { className: 'dsh-cj-modal-footer-actions' },
        h(Btn, { onClick: onClose }, t('cancel')),
        h(Btn, { primary: true, disabled: busy, onClick: onSave }, t('save'))
      )

      if (UiModal) {
        return h(UiModal, {
          open: !!open,
          onClose,
          title,
          closeLabel: t('cancel'),
          footer,
          backdropBlur: true,
          className: 'dsh-cj-modal-wide'
        }, body)
      }

      if (!open) return null
      return h('div', { className: 'dsh-cj-modal-mask', onClick: onClose },
        h('div', { className: 'dsh-cj-modal dsh-cj-modal-wide', onClick: (e) => e.stopPropagation() },
          h('h3', null, title),
          body,
          footer
        )
      )
    }

    function PanelIcon(props) {
      return h('svg', {
        width: 18, height: 18, viewBox: '0 0 16 16', fill: 'currentColor', 'aria-hidden': true, ...props
      },
        h('rect', { x: 1, y: 1, width: 3, height: 3, rx: 0.5, opacity: 0.35 }),
        h('rect', { x: 5, y: 1, width: 3, height: 3, rx: 0.5, opacity: 0.55 }),
        h('rect', { x: 9, y: 1, width: 3, height: 3, rx: 0.5, opacity: 0.75 }),
        h('rect', { x: 13, y: 1, width: 2, height: 3, rx: 0.5, opacity: 1 }),
        h('rect', { x: 1, y: 5, width: 3, height: 3, rx: 0.5, opacity: 0.55 }),
        h('rect', { x: 5, y: 5, width: 3, height: 3, rx: 0.5, opacity: 1 }),
        h('rect', { x: 9, y: 5, width: 3, height: 3, rx: 0.5, opacity: 0.35 }),
        h('rect', { x: 13, y: 5, width: 2, height: 3, rx: 0.5, opacity: 0.75 }),
        h('rect', { x: 1, y: 9, width: 3, height: 3, rx: 0.5, opacity: 0.75 }),
        h('rect', { x: 5, y: 9, width: 3, height: 3, rx: 0.5, opacity: 0.35 }),
        h('rect', { x: 9, y: 9, width: 3, height: 3, rx: 0.5, opacity: 1 }),
        h('rect', { x: 13, y: 9, width: 2, height: 3, rx: 0.5, opacity: 0.55 })
      )
    }

    /**
     * 变更对比图标：绿加号在前，红减号在后
     */
    function DiffGlyph(props) {
      return h('svg', {
        width: 16, height: 16, viewBox: '0 0 16 16', fill: 'none',
        strokeLinecap: 'round', 'aria-hidden': true, ...props
      },
        h('path', { d: 'M3.2 5.6v4.8M0.8 8h4.8', stroke: 'var(--dsh-cj-add)', strokeWidth: 2 }),
        h('path', { d: 'M10.4 8h4.8', stroke: 'var(--dsh-cj-del)', strokeWidth: 2 })
      )
    }

    /**
     * 设置齿轮图标（无官方 Icon 时的兜底）
     */
    function SettingsGlyph(props) {
      if (IconSettings) return h(IconSettings, props)
      return h('svg', {
        width: 16, height: 16, viewBox: '0 0 16 16', fill: 'currentColor', 'aria-hidden': true, ...props
      },
        h('path', {
          d: 'M8.7 1.2a.8.8 0 0 0-1.4 0l-.3 1a5 5 0 0 0-1.2.7l-1-.4a.8.8 0 0 0-1 .9l.2 1.1a5 5 0 0 0-.7 1.2l-1.1.2a.8.8 0 0 0 0 1.5l1.1.3c.1.4.3.8.6 1.2l-.4 1a.8.8 0 0 0 .9 1.1l1.1-.2c.4.3.8.5 1.2.6l.2 1.1a.8.8 0 0 0 1.5 0l.3-1.1c.4-.1.8-.3 1.2-.6l1 .2a.8.8 0 0 0 1-1l-.3-1c.3-.4.5-.8.6-1.2l1.1-.3a.8.8 0 0 0 0-1.5l-1.1-.2a5 5 0 0 0-.7-1.2l.3-1.1a.8.8 0 0 0-1-.9l-1 .4a5 5 0 0 0-1.2-.7l-.3-1zM8 10a2 2 0 1 1 0-4 2 2 0 0 1 0 4z'
        })
      )
    }

    /**
     * 打开文件夹图标
     */
    function FolderOpenGlyph(props) {
      return h('svg', {
        width: 16, height: 16, viewBox: '0 0 16 16', fill: 'currentColor', 'aria-hidden': true, ...props
      },
        h('path', {
          d: 'M1.5 3.5A1.5 1.5 0 0 1 3 2h3.2c.3 0 .6.1.8.4L8 4h5a1.5 1.5 0 0 1 1.5 1.5V6H3.2L1.7 12.2A1.5 1.5 0 0 1 1.5 12V3.5z'
        }),
        h('path', {
          d: 'M3.4 7h11.1c.7 0 1.2.7 1 1.3l-1.3 4.2A1.5 1.5 0 0 1 12.8 13.5H2.7c-.7 0-1.2-.7-1-1.3L3.4 7z',
          opacity: 0.85
        })
      )
    }

    function emptyForm() {
      return {
        name: '',
        accountMode: 'local',
        provider: 'codeup',
        edition: 'central',
        organizationId: '',
        apiBaseUrl: '',
        insecureSsl: false,
        localRootsText: '',
        token: '',
        authorFilters: '',
        defaultBranch: 'master'
      }
    }

    /**
     * 表头固定、仅表体滚动的表格
     */
    function TableScroll({ head, children }) {
      const headRef = useRef(null)
      const bodyRef = useRef(null)

      useLayoutEffect(() => {
        const headEl = headRef.current
        const bodyEl = bodyRef.current
        if (!headEl || !bodyEl) return undefined

        const measureRow = (table) => {
          table.style.tableLayout = 'auto'
          table.style.width = 'max-content'
          table.querySelectorAll('th,td').forEach((cell) => { cell.style.width = '' })
          const row = (table.tHead && table.tHead.rows[0]) || table.rows[0]
          if (!row) return []
          return Array.from(row.cells).map((cell) => cell.getBoundingClientRect().width)
        }

        const fitColumns = (cols, target) => {
          const n = cols.length
          if (!n || target <= 0) return cols
          const lock = cols.map((w, i) => i === n - 1 || w < 200)
          let locked = 0
          let flexSum = 0
          cols.forEach((w, i) => {
            if (lock[i]) locked += w
            else flexSum += w
          })
          if (locked >= target || flexSum <= 0) {
            const sum = cols.reduce((a, b) => a + b, 0) || 1
            const out = cols.map((w) => Math.floor((target * w) / sum))
            out[n - 1] = target - out.slice(0, -1).reduce((a, b) => a + b, 0)
            return out
          }
          const remain = target - locked
          const out = cols.slice()
          let used = 0
          const flexIdx = []
          cols.forEach((w, i) => { if (!lock[i]) flexIdx.push(i) })
          flexIdx.forEach((i, k) => {
            const next = k === flexIdx.length - 1
              ? remain - used
              : Math.floor((remain * cols[i]) / flexSum)
            out[i] = next
            used += next
          })
          return out
        }

        const apply = (table, cols) => {
          table.style.tableLayout = 'fixed'
          table.style.width = '100%'
          const row = (table.tHead && table.tHead.rows[0]) || table.rows[0]
          if (!row) return
          Array.from(row.cells).forEach((cell, i) => {
            if (cols[i] > 0) cell.style.width = cols[i] + 'px'
          })
        }

        let running = false
        const sync = () => {
          if (running) return
          running = true
          try {
            const headTable = headEl.querySelector('table')
            const bodyTable = bodyEl.querySelector('table')
            if (!headTable || !bodyTable) return
            for (let pass = 0; pass < 2; pass++) {
              const sb = bodyEl.offsetWidth - bodyEl.clientWidth
              headEl.style.paddingRight = sb > 0 ? sb + 'px' : ''
              const target = bodyEl.clientWidth
              if (!target) return
              const headW = measureRow(headTable)
              const bodyW = measureRow(bodyTable)
              const n = Math.max(headW.length, bodyW.length)
              if (!n) return
              const natural = []
              for (let i = 0; i < n; i++) natural.push(Math.ceil(Math.max(headW[i] || 0, bodyW[i] || 0)))
              const cols = fitColumns(natural, target)
              apply(headTable, cols)
              apply(bodyTable, cols)
              if (bodyEl.offsetWidth - bodyEl.clientWidth === sb) break
            }
            if (headEl.scrollLeft !== bodyEl.scrollLeft) headEl.scrollLeft = bodyEl.scrollLeft
          } finally {
            running = false
          }
        }

        sync()
        const ro = new ResizeObserver(sync)
        ro.observe(bodyEl)
        const onScroll = () => {
          if (headEl.scrollLeft !== bodyEl.scrollLeft) headEl.scrollLeft = bodyEl.scrollLeft
        }
        bodyEl.addEventListener('scroll', onScroll, { passive: true })
        return () => {
          ro.disconnect()
          bodyEl.removeEventListener('scroll', onScroll)
        }
      }, [head, children])

      return h('div', { className: 'dsh-cj-table-wrap' },
        h('div', { className: 'dsh-cj-table-head', ref: headRef },
          h('table', { className: 'dsh-cj-table' }, head)
        ),
        h('div', { className: 'dsh-cj-table-body', ref: bodyRef },
          h('table', { className: 'dsh-cj-table' }, children)
        )
      )
    }

    function AccountsPage({ t, accounts, activeId, onChanged, busy, setBusy, notify }) {
      const [modal, setModal] = useState(null)
      const [form, setForm] = useState(emptyForm())

      const openNew = () => { setForm(emptyForm()); setModal('new') }
      const openNewLocal = () => {
        setForm({ ...emptyForm(), accountMode: 'local', provider: 'local' })
        setModal('new')
      }
      const copyOnboardPrompt = async () => {
        const ok = await copyText(t('onboardPrompt'))
        notify(ok ? t('copyOk') : t('copyFail'), ok ? 'success' : 'error')
      }
      const openEdit = (a) => {
        setForm({
          id: a.id,
          name: a.name || '',
          accountMode: a.mode === 'local' ? 'local' : 'remote',
          provider: a.mode === 'local' ? 'local' : (a.provider || 'codeup'),
          edition: a.edition || 'central',
          organizationId: a.organizationId || '',
          apiBaseUrl: a.apiBaseUrl || '',
          insecureSsl: !!a.insecureSsl,
          localRootsText: (a.localRoots || []).join('\n'),
          token: '',
          authorFilters: (a.authorFilters || []).join(', '),
          defaultBranch: a.defaultBranch || 'master'
        })
        setModal('edit')
      }

      const switchAccount = async (id) => {
        if (!id || id === activeId) return
        setBusy(true)
        try {
          await api('/api/accounts/' + encodeURIComponent(id) + '/activate', { method: 'POST', body: '{}' })
          await onChanged()
          notify(t('activateOk'), 'success')
        } catch (e) { notify(e.message || String(e), 'error') }
        finally { setBusy(false) }
      }

      const save = async () => {
        setBusy(true)
        try {
          const isLocal = form.accountMode === 'local'
          const provider = isLocal ? 'local' : (form.provider || 'codeup')
          const payload = {
            name: form.name,
            mode: isLocal ? 'local' : 'remote',
            provider,
            edition: !isLocal && provider === 'codeup' ? form.edition : undefined,
            organizationId: isLocal ? undefined : form.organizationId,
            apiBaseUrl: isLocal ? undefined : form.apiBaseUrl,
            insecureSsl: isLocal ? undefined : !!form.insecureSsl,
            localRoots: isLocal
              ? String(form.localRootsText || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean)
              : undefined,
            token: isLocal ? undefined : (form.token || undefined),
            authorFilters: form.authorFilters.split(/[,，]/).map((s) => s.trim()).filter(Boolean),
            defaultBranch: form.defaultBranch,
            setActive: true,
            test: true
          }
          if (modal === 'edit') {
            await api('/api/accounts/' + encodeURIComponent(form.id), {
              method: 'PATCH',
              body: JSON.stringify(payload)
            })
          } else {
            await api('/api/accounts', { method: 'POST', body: JSON.stringify(payload) })
          }
          setModal(null)
          await onChanged()
          notify(t('saveOk'), 'success')
        } catch (e) { notify(e.message || String(e), 'error') }
        finally { setBusy(false) }
      }

      const onboard = !accounts.length && h('div', { className: 'dsh-cj-onboard' },
        h('h3', null, t('onboardTitle')),
        h('ol', null,
          h('li', null, t('onboardStep1')),
          h('li', null, t('onboardStep2')),
          h('li', null, t('onboardStep3'))
        ),
        h('div', { className: 'dsh-cj-onboard-actions' },
          h(Btn, { primary: true, icon: IconPlus ? h(IconPlus) : null, onClick: openNewLocal }, t('onboardCta')),
          h(Btn, { onClick: () => { void copyOnboardPrompt() } }, t('onboardPromptLabel'))
        ),
        h('div', { className: 'dsh-cj-onboard-prompt' }, t('onboardPrompt'))
      )

      return h('div', { className: 'dsh-cj-page-scroll' },
        h(PageHead, { desc: t('descAccounts') }),
        onboard,
        h('div', { className: 'dsh-cj-row dsh-cj-row-end' },
          accounts.length
            ? h('div', { className: 'dsh-cj-actions' },
                h('span', { className: 'dsh-cj-muted' }, t('currentAccount')),
                h(SelectField, {
                  style: { minWidth: 180 },
                  value: activeId || '',
                  disabled: busy || accounts.length < 2,
                  'aria-label': t('switchAccount'),
                  placeholder: t('switchAccount'),
                  options: accounts.map((a) => ({
                    value: a.id,
                    label: (a.name || a.id) + ' · ' + accountModeLabel(t, a.mode)
                  })),
                  onChange: (id) => { void switchAccount(id) }
                })
              )
            : h('div', { className: 'dsh-cj-muted' }, t('emptyAccount')),
          h(Btn, { primary: true, icon: IconPlus ? h(IconPlus) : null, onClick: openNew }, t('newAccount'))
        ),
        h(TableScroll, {
          head: h('thead', null, h('tr', null,
            h('th', null, t('name')),
            h('th', null, t('accountMode')),
            h('th', null, t('provider')),
            h('th', null, t('org')),
            h('th', null, t('authors')),
            h('th', null, '')
          )),
          children: h('tbody', null, accounts.map((a) =>
              h('tr', { key: a.id },
                h('td', null,
                  a.name, ' ',
                  a.active ? h(StatusTag, { tone: 'solid' }, t('active')) : null
                ),
                h('td', null, accountModeLabel(t, a.mode)),
                h('td', { className: 'dsh-cj-td-clip', title: a.mode === 'local' ? undefined : providerLabel(t, a.provider) },
                  a.mode === 'local' ? '-' : providerLabel(t, a.provider)
                ),
                h('td', {
                  className: 'dsh-cj-td-clip',
                  title: a.mode === 'local' ? (a.localRoots || []).join('\n') : (a.organizationId || a.apiBaseUrl || '')
                }, accountOrgCell(a)),
                h('td', {
                  className: 'dsh-cj-td-clip',
                  title: (a.authorFilters || []).join(', ') || undefined
                }, (a.authorFilters || []).join(', ') || '-'),
                h('td', { className: 'dsh-cj-td-actions' },
                  h('div', { className: 'dsh-cj-actions' },
                    !a.active && h(Btn, {
                      className: 'dsh-cj-btn-icon',
                      disabled: busy,
                      title: t('activate'),
                      'aria-label': t('activate'),
                      icon: IconCheck ? h(IconCheck) : null,
                      onClick: () => { void switchAccount(a.id) }
                    }, IconCheck ? null : t('activate')),
                    h(Btn, {
                      className: 'dsh-cj-btn-icon',
                      disabled: busy,
                      title: a.mode === 'local' ? t('testScan') : t('test'),
                      'aria-label': a.mode === 'local' ? t('testScan') : t('test'),
                      // 远程测连用地球；本地扫描用搜索，避免纯图标时语义混淆
                      icon: a.mode === 'local'
                        ? (IconSearch ? h(IconSearch) : null)
                        : (IconGlobe ? h(IconGlobe) : null),
                      onClick: async () => {
                        setBusy(true)
                        try {
                          const res = await api(
                            '/api/accounts/' + encodeURIComponent(a.id) + '/test',
                            { method: 'POST', body: '{}' }
                          )
                          if (a.mode === 'local') {
                            notify(fillMsg(t('testScanOk'), { n: res.repoCount || 0 }), 'success')
                          } else {
                            notify(t('testOk'), 'success')
                          }
                        } catch (e) { notify(e.message || String(e), 'error') }
                        finally { setBusy(false) }
                      }
                    }, (a.mode === 'local' ? IconSearch : IconGlobe)
                      ? null
                      : (a.mode === 'local' ? t('testScan') : t('test'))),
                    h(Btn, {
                      className: 'dsh-cj-btn-icon',
                      title: t('edit'),
                      'aria-label': t('edit'),
                      icon: IconEdit ? h(IconEdit) : null,
                      onClick: () => openEdit(a)
                    }, IconEdit ? null : t('edit')),
                    h(Btn, {
                      className: 'dsh-cj-btn-icon',
                      danger: true, disabled: busy,
                      title: t('remove'),
                      'aria-label': t('remove'),
                      icon: IconTrash ? h(IconTrash) : null,
                      onClick: async () => {
                        if (!confirm(t('confirmDelete'))) return
                        setBusy(true)
                        try {
                          await api('/api/accounts/' + encodeURIComponent(a.id), { method: 'DELETE' })
                          await onChanged()
                          notify(t('clearOk'), 'success')
                        } catch (e) { notify(e.message || String(e), 'error') }
                        finally { setBusy(false) }
                      }
                    }, IconTrash ? null : t('remove'))
                  )
                )
              )
            ))
        }),
        h(AccountModal, {
          open: !!modal,
          mode: modal,
          title: modal === 'edit' ? t('edit') : t('newAccount'),
          form, setForm, busy, t,
          onClose: () => setModal(null),
          onSave: save
        })
      )
    }

    /**
     * 仓库分支多选：空数组 = 只同步默认分支；非空 = 精确同步所列分支
     */
    function BranchSelect({ accountId, repo, value, onChange, notify, t, accountDefaultBranch }) {
      const [options, setOptions] = useState([])
      const [loading, setLoading] = useState(false)
      const [open, setOpen] = useState(false)
      const [query, setQuery] = useState('')
      const loaded = React.useRef(false)
      const anchorRef = useRef(null)
      const menuRef = useRef(null)
      const filterRef = useRef(null)
      const [menuStyle, setMenuStyle] = useState(null)
      // 与 resolveSyncBranches 一致：仓默认 → 账号默认 → master
      const fallback =
        (repo.defaultBranch || '').trim() ||
        (accountDefaultBranch || '').trim() ||
        'master'
      const selected = Array.isArray(value) ? value.filter(Boolean) : (value ? [String(value)] : [])

      const ensureLoaded = async () => {
        if (loaded.current || loading) return
        setLoading(true)
        try {
          const data = await api(
            '/api/repo-branches?accountId=' +
              encodeURIComponent(accountId) +
              '&repoId=' +
              encodeURIComponent(repo.id)
          )
          const names = (data.branches || []).map((b) => b.name).filter(Boolean)
          if (fallback && !names.includes(fallback)) names.unshift(fallback)
          setOptions(names)
          loaded.current = true
        } catch (e) {
          if (!options.length) setOptions(fallback ? [fallback] : [])
          notify(e.message || String(e), 'error')
        } finally { setLoading(false) }
      }

      useEffect(() => {
        loaded.current = false
        setOptions(fallback ? [fallback] : [])
      }, [repo.id, fallback])

      useEffect(() => {
        if (!open) setQuery('')
      }, [open])

      const close = useCallback(() => setOpen(false), [])
      const openMenu = useCallback(() => {
        setOpen(true)
        ensureLoaded().catch(() => {})
      }, [accountId, repo.id, loading])

      const list = useMemo(() => {
        const base = options.slice()
        for (const name of selected) {
          if (name && !base.includes(name)) base.unshift(name)
        }
        if (fallback && !base.includes(fallback)) base.unshift(fallback)
        return base
      }, [options, selected, fallback])

      const q = query.trim().toLowerCase()
      const shown = q
        ? list.filter((name) => name.toLowerCase().includes(q))
        : list

      // 无覆盖时视觉上勾选默认分支
      const checkedSet = useMemo(() => {
        if (!selected.length) return new Set(fallback ? [fallback] : [])
        return new Set(selected)
      }, [selected, fallback])

      const emit = useCallback((nextList) => {
        const unique = []
        const seen = new Set()
        for (const name of nextList) {
          const n = String(name || '').trim()
          if (!n || seen.has(n)) continue
          seen.add(n)
          unique.push(n)
        }
        // 仅默认分支 ≡ 无覆盖
        if (unique.length === 1 && unique[0] === fallback) onChange([])
        else onChange(unique)
      }, [fallback, onChange])

      const toggle = useCallback((name) => {
        const on = checkedSet.has(name)
        if (!selected.length) {
          // 从「仅默认」进入显式列表
          if (name === fallback) return
          emit(fallback ? [fallback, name] : [name])
          return
        }
        if (on) {
          const next = selected.filter((x) => x !== name)
          emit(next)
        } else {
          emit(selected.concat([name]))
        }
      }, [checkedSet, selected, fallback, emit])

      const summary = !selected.length
        ? (fallback ? fallback + ' (' + t('defaultBranch') + ')' : '—')
        : selected.length === 1
          ? selected[0]
          : selected[0] + ' ' + String(t('branchMore') || '+{n}').replace('{n}', String(selected.length - 1))

      useEffect(() => {
        if (!open) return undefined
        const place = () => {
          const el = anchorRef.current
          if (!el) return
          const scrollBody = el.closest('.dsh-cj-table-body')
          const a = el.getBoundingClientRect()
          if (scrollBody) {
            const b = scrollBody.getBoundingClientRect()
            if (a.bottom <= b.top || a.top >= b.bottom) {
              close()
              return
            }
            const width = Math.max(a.width, 220)
            const rows = loading ? 1 : Math.max(shown.length, 1)
            const chrome = 44
            const estimate = Math.min(280, Math.max(rows * 38 + 8 + chrome, 40 + chrome))
            const spaceBelow = Math.max(0, b.bottom - a.bottom - 8)
            const spaceAbove = Math.max(0, a.top - b.top - 8)
            let topVp = a.bottom + 4
            let height = Math.min(estimate, Math.max(spaceBelow, 40))
            if (spaceBelow < Math.min(estimate, 120) && spaceAbove > spaceBelow) {
              height = Math.min(estimate, Math.max(spaceAbove, 40))
              topVp = a.top - 4 - height
            }
            const leftVp = Math.min(Math.max(a.left, b.left), Math.max(b.left, b.right - width))
            setMenuStyle({
              position: 'absolute',
              left: Math.round(leftVp - b.left + scrollBody.scrollLeft) + 'px',
              top: Math.round(topVp - b.top + scrollBody.scrollTop) + 'px',
              width: Math.round(width) + 'px',
              maxHeight: Math.round(height) + 'px'
            })
            return
          }
          setMenuStyle({
            position: 'fixed',
            left: Math.round(a.left) + 'px',
            top: Math.round(a.bottom + 4) + 'px',
            width: Math.round(Math.max(a.width, 220)) + 'px',
            maxHeight: '280px'
          })
        }
        place()
        const id = requestAnimationFrame(() => {
          const input = filterRef.current
          if (input) input.focus({ preventScroll: true })
        })
        const onDoc = (e) => {
          const tgt = e.target
          if (anchorRef.current && anchorRef.current.contains(tgt)) return
          if (menuRef.current && menuRef.current.contains(tgt)) return
          close()
        }
        const onKey = (e) => { if (e.key === 'Escape') close() }
        window.addEventListener('resize', place)
        window.addEventListener('scroll', place, true)
        document.addEventListener('mousedown', onDoc, true)
        document.addEventListener('keydown', onKey, true)
        return () => {
          cancelAnimationFrame(id)
          window.removeEventListener('resize', place)
          window.removeEventListener('scroll', place, true)
          document.removeEventListener('mousedown', onDoc, true)
          document.removeEventListener('keydown', onKey, true)
        }
      }, [open, close, loading, shown.length])

      const scrollBody = anchorRef.current
        ? anchorRef.current.closest('.dsh-cj-table-body')
        : null
      const menu = open && menuStyle
        ? h('div', {
            ref: menuRef,
            className: [
              'dsh-cj-select-menu',
              scrollBody ? 'is-bound' : '',
              'is-filterable'
            ].filter(Boolean).join(' '),
            style: menuStyle,
            role: 'listbox',
            'aria-multiselectable': 'true'
          },
            h('div', { className: 'dsh-cj-select-filter' },
              h('input', {
                ref: filterRef,
                className: 'dsh-cj-input',
                type: 'text',
                value: query,
                placeholder: t('branchFilterPh'),
                'aria-label': t('branchFilterPh'),
                onChange: (e) => setQuery(e.target.value),
                onClick: (e) => e.stopPropagation()
              })
            ),
            h('div', { className: 'dsh-cj-select-list' },
              loading
                ? h('div', { className: 'dsh-cj-select-status', role: 'status' },
                    h('span', { className: 'dsh-cj-select-spin', 'aria-hidden': true }),
                    t('branchLoading')
                  )
                : (shown.length
                    ? shown.map((name) => {
                        const checked = checkedSet.has(name)
                        return h('button', {
                          key: name,
                          type: 'button',
                          role: 'option',
                          className: 'dsh-cj-select-option is-multi',
                          'data-selected': checked ? '1' : '0',
                          'aria-selected': checked,
                          title: name === fallback ? t('branchMultiHint') : name,
                          onClick: (e) => {
                            e.preventDefault()
                            e.stopPropagation()
                            toggle(name)
                          }
                        },
                          h('input', {
                            type: 'checkbox',
                            checked,
                            tabIndex: -1,
                            readOnly: true,
                            'aria-hidden': true
                          }),
                          name === fallback ? (name + ' (' + t('defaultBranch') + ')') : name
                        )
                      })
                    : h('div', { className: 'dsh-cj-select-status' }, t('branchNoMatch')))
            )
          )
        : null

      return h(React.Fragment, null,
        h('button', {
          ref: anchorRef,
          type: 'button',
          className: 'dsh-cj-btn dsh-cj-btn-sized dsh-cj-control dsh-cj-select-trigger',
          style: { width: 180 },
          title: t('branchMultiHint'),
          'aria-label': t('branch'),
          'aria-expanded': open ? 'true' : 'false',
          'aria-haspopup': 'listbox',
          onClick: () => { if (open) close(); else openMenu() }
        },
          h('span', { className: 'dsh-cj-select-label' }, summary),
          h('span', { className: 'dsh-cj-select-caret', 'aria-hidden': true },
            IconChevronDown ? h(IconChevronDown) : '▾'
          )
        ),
        menu && scrollBody && ReactDOM && ReactDOM.createPortal
          ? ReactDOM.createPortal(menu, scrollBody)
          : menu
      )
    }

    function WatchFilter({ t, value, onChange }) {
      const options = [
        { value: 'watched', label: t('filterWatched') },
        { value: 'unwatched', label: t('filterUnwatched') },
        { value: 'all', label: t('filterAll') }
      ]
      if (UiSeg) {
        return h(UiSeg, {
          id: 'dsh-cj-watch-filter',
          label: t('watched'),
          value,
          options,
          onChange
        })
      }
      return h('div', { className: 'dsh-cj-seg', role: 'tablist' },
        options.map((o) =>
          h('button', {
            key: o.value,
            type: 'button',
            'data-active': value === o.value ? '1' : '0',
            onClick: () => { if (value !== o.value) onChange(o.value) }
          }, o.label)
        )
      )
    }

    function ReposPage({ t, accountId, accountMode, accountDefaultBranch, busy, setBusy, notify }) {
      const [repos, setRepos] = useState([])
      const [watched, setWatched] = useState([])
      const [branches, setBranches] = useState({})
      const [reposReady, setReposReady] = useState(false)
      const [keyword, setKeyword] = useState('')
      const [watchFilter, setWatchFilter] = useState('watched')
      const [page, setPage] = useState(1)
      const [pageSize, setPageSize] = useState(10)
      const isLocal = accountMode === 'local'
      const loadGen = React.useRef(0)

      const load = useCallback(async () => {
        if (!accountId) return
        const gen = ++loadGen.current
        setReposReady(false)
        const data = await api('/api/repos?accountId=' + encodeURIComponent(accountId))
        if (gen !== loadGen.current) return
        setRepos(data.repos || [])
        setWatched(data.watchedRepoIds || [])
        // repoBranches: repoId -> string[]（兼容旧 string）
        const raw = data.repoBranches || {}
        const next = {}
        for (const [id, v] of Object.entries(raw)) {
          next[id] = Array.isArray(v) ? v.filter(Boolean) : (v ? [String(v)] : [])
        }
        setBranches(next)
        setReposReady(true)
      }, [accountId])

      useEffect(() => {
        setRepos([])
        setWatched([])
        setBranches({})
        setReposReady(false)
        if (!accountId) return
        load().catch((e) => notify(e.message || String(e), 'error'))
      }, [accountId, load, notify])
      useEffect(() => { setPage(1) }, [keyword, watchFilter, accountId, pageSize])

      const allMode = watched.length === 0
      const isWatched = useCallback((id) => allMode || watched.includes(id), [allMode, watched])

      const filtered = useMemo(() => {
        const q = keyword.trim().toLowerCase()
        return repos.filter((r) => {
          const watchedNow = isWatched(r.id)
          if (watchFilter === 'watched' && !watchedNow) return false
          if (watchFilter === 'unwatched' && watchedNow) return false
          if (!q) return true
          const label = shortRepoLabel(r.displayName || r.fullName || r.name).toLowerCase()
          return label.includes(q) || String(r.name || '').toLowerCase().includes(q)
        })
      }, [repos, keyword, watchFilter, isWatched])

      const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
      const safePage = Math.min(page, totalPages)
      const pageRepos = filtered.slice((safePage - 1) * pageSize, safePage * pageSize)

      if (!accountId) {
        return h('div', { className: 'dsh-cj-page-fill' },
          h(PageHead, { desc: t('descRepos') }),
          h('p', { className: 'dsh-cj-muted' }, t('emptyAccount'))
        )
      }

      return h('div', { className: 'dsh-cj-page-fill' },
        h(PageHead, { desc: isLocal ? t('descReposLocal') : t('descRepos') }),
        h('div', { className: 'dsh-cj-row' },
          h(WatchFilter, { t, value: watchFilter, onChange: setWatchFilter }),
          h(FieldInput, {
            style: { width: 180 },
            icon: IconSearch ? h(IconSearch) : undefined,
            placeholder: t('repoKeyword'),
            value: keyword,
            onChange: (e) => setKeyword(e.target.value)
          }),
          h('div', { className: 'dsh-cj-actions' },
            h(Btn, {
              disabled: busy,
              icon: IconRefresh ? h(IconRefresh) : null,
              onClick: async () => {
                setBusy(true)
                try {
                  await api('/api/repos/refresh', { method: 'POST', body: JSON.stringify({ accountId }) })
                  await load()
                  notify(isLocal ? t('refreshScanOk') : t('refreshOk'), 'success')
                } catch (e) { notify(e.message || String(e), 'error') }
                finally { setBusy(false) }
              }
            }, isLocal ? t('refreshScan') : t('refresh')),
            h(Btn, {
              disabled: busy || !reposReady,
              icon: IconSave ? h(IconSave) : null,
              onClick: async () => {
                if (!reposReady) return
                setBusy(true)
                try {
                  await api('/api/repos/watch', {
                    method: 'PUT',
                    body: JSON.stringify({ accountId, watchedRepoIds: watched, repoBranches: branches })
                  })
                  await load()
                  notify(t('saveWatchOk'), 'success')
                } catch (e) { notify(e.message || String(e), 'error') }
                finally { setBusy(false) }
              }
            }, t('saveWatch')),
            h(Btn, {
              primary: true, disabled: busy || !reposReady,
              icon: IconDownload ? h(IconDownload) : null,
              onClick: async () => {
                setBusy(true)
                try {
                  const result = await api('/api/sync', { method: 'POST', body: JSON.stringify({ accountId }) })
                  notify(syncToastText(t, result), (result.errors && result.errors.length) ? 'error' : 'success')
                } catch (e) { notify(e.message || String(e), 'error') }
                finally { setBusy(false) }
              }
            }, isLocal ? t('syncWatchedLocal') : t('syncWatched')),
            h(Btn, {
              danger: true, disabled: busy,
              icon: IconTrash ? h(IconTrash) : null,
              onClick: async () => {
                if (!confirm(t('confirmClearCommits'))) return
                setBusy(true)
                try {
                  await api('/api/commits/clear', { method: 'POST', body: JSON.stringify({ accountId }) })
                  notify(t('clearOk'), 'success')
                } catch (e) { notify(e.message || String(e), 'error') }
                finally { setBusy(false) }
              }
            }, t('clearCommits'))
          )
        ),
        h(TableScroll, {
          head: h('thead', null, h('tr', null,
            h('th', null, t('watched')),
            h('th', null, t('repo')),
            h('th', null, t('branch')),
            h('th', null, '')
          )),
          children: h('tbody', null, pageRepos.map((r) => {
              const checked = isWatched(r.id)
              return h('tr', { key: r.id },
                h('td', null,
                  h('input', {
                    type: 'checkbox',
                    checked,
                    onChange: (e) => {
                      if (allMode) {
                        if (!e.target.checked) setWatched(repos.map((x) => x.id).filter((id) => id !== r.id))
                      } else if (e.target.checked) setWatched(watched.concat([r.id]))
                      else setWatched(watched.filter((id) => id !== r.id))
                    }
                  })
                ),
                h('td', null, shortRepoLabel(r.displayName || r.fullName || r.name)),
                h('td', null,
                  h(BranchSelect, {
                    accountId,
                    repo: r,
                    t,
                    notify,
                    accountDefaultBranch: accountDefaultBranch || 'master',
                    value: branches[r.id] || [],
                    onChange: (next) => {
                      const nextMap = { ...branches }
                      if (!next || !next.length) delete nextMap[r.id]
                      else nextMap[r.id] = next
                      setBranches(nextMap)
                    }
                  })
                ),
                h('td', null,
                  h('div', { className: 'dsh-cj-actions' },
                    h(Btn, {
                      className: 'dsh-cj-btn-icon',
                      disabled: busy,
                      title: t('sync'),
                      'aria-label': t('sync'),
                      icon: IconDownload ? h(IconDownload) : null,
                      onClick: async () => {
                        setBusy(true)
                        try {
                          const result = await api('/api/sync', {
                            method: 'POST',
                            body: JSON.stringify({ accountId, repoIds: [r.id] })
                          })
                          notify(syncToastText(t, result), (result.errors && result.errors.length) ? 'error' : 'success')
                        } catch (e) { notify(e.message || String(e), 'error') }
                        finally { setBusy(false) }
                      }
                    }, IconDownload ? null : t('sync')),
                    r.webUrl
                      ? h(Btn, {
                          className: 'dsh-cj-btn-icon',
                          title: t('openRepo'),
                          'aria-label': t('openRepo'),
                          icon: IconLink ? h(IconLink) : null,
                          onClick: () => {
                            try { window.open(r.webUrl, '_blank', 'noopener,noreferrer') } catch { /* ignore */ }
                          }
                        }, IconLink ? null : t('openRepo'))
                      : null,
                    h(Btn, {
                      className: 'dsh-cj-btn-icon',
                      danger: true,
                      disabled: busy,
                      title: t('clearRepoCommits'),
                      'aria-label': t('clearRepoCommits'),
                      icon: IconTrash ? h(IconTrash) : null,
                      onClick: async () => {
                        if (!confirm(t('confirmClearRepoCommits'))) return
                        setBusy(true)
                        try {
                          await api('/api/commits/clear', {
                            method: 'POST',
                            body: JSON.stringify({ accountId, repoId: r.id })
                          })
                          notify(t('clearOk'), 'success')
                        } catch (e) { notify(e.message || String(e), 'error') }
                        finally { setBusy(false) }
                      }
                    }, IconTrash ? null : t('clearRepoCommits'))
                  )
                )
              )
            }))
        }),
        h(TablePager, {
          t,
          total: filtered.length,
          page: safePage,
          pageSize,
          busy,
          onPageChange: setPage,
          onPageSizeChange: (size) => { setPageSize(size); setPage(1) }
        })
      )
    }

    function CommitsPage({ t, accountId, busy, setBusy, notify, onOpenDiff }) {
      const [repos, setRepos] = useState([])
      const [items, setItems] = useState([])
      const [total, setTotal] = useState(0)
      const [repoId, setRepoId] = useState('')
      const [from, setFrom] = useState('')
      const [to, setTo] = useState('')
      const [keyword, setKeyword] = useState('')
      const [page, setPage] = useState(1)
      const [pageSize, setPageSize] = useState(10)

      const load = useCallback(async (nextPage, nextSize) => {
        if (!accountId) return
        const size = nextSize || pageSize
        const p = nextPage || page
        const q = new URLSearchParams({
          accountId,
          limit: String(size),
          offset: String((p - 1) * size)
        })
        if (repoId) q.set('repoId', repoId)
        if (from) q.set('from', from + 'T00:00:00.000Z')
        if (to) q.set('to', to + 'T23:59:59.999Z')
        if (keyword.trim()) q.set('keyword', keyword.trim())
        const [commits, repoData] = await Promise.all([
          api('/api/commits?' + q.toString()),
          api('/api/repos?accountId=' + encodeURIComponent(accountId) + '&withCommitsOnly=1')
        ])
        setItems(commits.items || [])
        setTotal(commits.total || 0)
        setRepos(repoData.repos || [])
        setPage(p)
        if (nextSize) setPageSize(size)
      }, [accountId, from, keyword, page, pageSize, repoId, to])

      useEffect(() => {
        if (!accountId) return
        load(1).catch((e) => notify(e.message || String(e), 'error'))
      }, [accountId]) // eslint-disable-line

      if (!accountId) {
        return h('div', { className: 'dsh-cj-page-fill' },
          h(PageHead, { desc: t('descCommits') }),
          h('p', { className: 'dsh-cj-muted' }, t('emptyAccount'))
        )
      }

      return h('div', { className: 'dsh-cj-page-fill' },
        h(PageHead, { desc: t('descCommits') }),
        h('div', { className: 'dsh-cj-row' },
          h(SelectField, {
            value: repoId,
            style: { minWidth: 180 },
            'aria-label': t('repo'),
            options: [{ value: '', label: t('allRepos') }].concat(
              repos.map((r) => ({
                value: r.id,
                label: shortRepoLabel(r.displayName || r.fullName || r.name)
              }))
            ),
            onChange: setRepoId
          }),
          h(FieldInput, {
            type: 'date',
            style: { minWidth: 140 },
            value: from,
            onChange: (e) => setFrom(e.target.value),
            title: t('from'),
            'aria-label': t('from')
          }),
          h(FieldInput, {
            type: 'date',
            style: { minWidth: 140 },
            value: to,
            onChange: (e) => setTo(e.target.value),
            title: t('to'),
            'aria-label': t('to')
          }),
          h(FieldInput, {
            style: { minWidth: 160 },
            placeholder: t('keyword'),
            value: keyword,
            onChange: (e) => setKeyword(e.target.value),
            'aria-label': t('keyword')
          }),
          h(Btn, {
            primary: true, disabled: busy,
            icon: IconSearch ? h(IconSearch) : null,
            onClick: () => {
              setBusy(true)
              load(1)
                .then(() => notify(t('queryOk'), 'success'))
                .catch((e) => notify(e.message || String(e), 'error'))
                .finally(() => setBusy(false))
            }
          }, t('query'))
        ),
        h(TableScroll, {
          head: h('thead', null, h('tr', null,
            h('th', null, t('time')), h('th', null, t('repo')), h('th', null, t('branches')),
            h('th', null, t('title')),
            h('th', null, t('diff')), h('th', null, t('author')), h('th', null, t('sha'))
          )),
          children: h('tbody', null, items.map((c) =>
            h('tr', { key: c.id },
              h('td', null, formatLocalDateTime(c.committedAt, false)),
              h('td', null, shortRepoLabel(c.repoName)),
              h('td', {
                className: 'dsh-cj-td-clip',
                title: (c.branches && c.branches.length)
                  ? c.branches.join(', ')
                  : t('branchUnknownHint')
              }, (c.branches && c.branches.length) ? c.branches.join(', ') : t('branchUnknown')),
              h('td', null,
                h('button', {
                  type: 'button',
                  className: 'dsh-cj-commit-open',
                  onClick: () => onOpenDiff && onOpenDiff(c.id)
                }, c.title)
              ),
              h('td', null,
                c.id
                  ? h('button', {
                      type: 'button',
                      className: 'dsh-cj-commit-open',
                      title: t('diff'),
                      'aria-label': t('diff'),
                      onClick: () => onOpenDiff && onOpenDiff(c.id)
                    }, renderDiffStats(c, { compact: true }) || h('span', { className: 'dsh-cj-muted' }, '—'))
                  : (renderDiffStats(c, { compact: true }) || h('span', { className: 'dsh-cj-muted' }, '—'))
              ),
              h('td', null, c.authorName),
              h('td', null,
                c.webUrl
                  ? h('a', { className: 'dsh-cj-link', href: c.webUrl, target: '_blank', rel: 'noreferrer' }, c.shortId)
                  : c.shortId
              )
            )
          ))
        }),
        h(TablePager, {
          t,
          total,
          page,
          pageSize,
          busy,
          onPageChange: (p) => {
            setBusy(true)
            load(p).catch((e) => notify(e.message || String(e), 'error')).finally(() => setBusy(false))
          },
          onPageSizeChange: (size) => {
            setBusy(true)
            load(1, size).catch((e) => notify(e.message || String(e), 'error')).finally(() => setBusy(false))
          }
        })
      )
    }

    function formatDayTitle(iso) {
      const d = new Date(iso + 'T12:00:00')
      if (Number.isNaN(d.getTime())) return iso
      const wd = ['日', '一', '二', '三', '四', '五', '六'][d.getDay()]
      return (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日 周' + wd
    }

    // ISO（含 UTC Z）→ 本机本地时间 YYYY-MM-DD HH:mm[:ss]
    function formatLocalDateTime(iso, withSeconds) {
      if (!iso) return '—'
      const d = new Date(iso)
      if (Number.isNaN(d.getTime())) {
        return String(iso).replace('T', ' ').slice(0, withSeconds ? 19 : 16)
      }
      const y = d.getFullYear()
      const m = String(d.getMonth() + 1).padStart(2, '0')
      const day = String(d.getDate()).padStart(2, '0')
      const hh = String(d.getHours()).padStart(2, '0')
      const mm = String(d.getMinutes()).padStart(2, '0')
      if (!withSeconds) return y + '-' + m + '-' + day + ' ' + hh + ':' + mm
      const ss = String(d.getSeconds()).padStart(2, '0')
      return y + '-' + m + '-' + day + ' ' + hh + ':' + mm + ':' + ss
    }

    function formatUnlockAt(iso) {
      return formatLocalDateTime(iso, false)
    }

    function formatUnlockDate(iso) {
      if (!iso) return ''
      const d = new Date(iso)
      if (Number.isNaN(d.getTime())) return ''
      const y = d.getFullYear()
      const m = String(d.getMonth() + 1).padStart(2, '0')
      const day = String(d.getDate()).padStart(2, '0')
      return y + '-' + m + '-' + day
    }

    // 换图时递增，避免 Electron/WebView 仍命中旧图
    const ACHIEVEMENT_ASSET_VER = '20261127-3'

    function achievementBadgeUrl(id) {
      return (
        API +
        '/assets/achievements/' +
        encodeURIComponent(id) +
        '.png?v=' +
        ACHIEVEMENT_ASSET_VER
      )
    }

    function nextTierThreshold(item) {
      if (!item || !item.tiers || !item.tiers.length) return null
      for (const tier of item.tiers) {
        if (!tier.unlocked) return tier
      }
      return item.tiers[item.tiers.length - 1]
    }

    // GitHub 成就档位标记：铜 x2 / 银 x3 / 金 x4
    function tierMultiplier(tier) {
      if (tier === 'bronze') return 'x2'
      if (tier === 'silver') return 'x3'
      if (tier === 'gold') return 'x4'
      return ''
    }

    function tierRank(tier) {
      if (tier === 'bronze') return 1
      if (tier === 'silver') return 2
      if (tier === 'gold') return 3
      if (tier === 'single') return 1
      return 0
    }

    /**
     * 成就详情浮层：大图 + 介绍 + 档位
     */
    function AchievementDetailOverlay({ item, t, broken, onBroken, onClose }) {
      if (!item) return null
      const locked = !item.highestTier
      const next = nextTierThreshold(item)
      const progressTarget = next ? next.threshold : (item.tiers[item.tiers.length - 1] || {}).threshold || 1
      const mult = tierMultiplier(item.highestTier)
      const panel = h('div', {
        className: 'dsh-cj-achievement-detail-panel',
        'data-locked': locked ? '1' : '0',
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': item.nameZh || item.nameEn,
        onClick: (e) => e.stopPropagation()
      },
        h('div', {
          className: 'dsh-cj-achievement-detail-badge-wrap',
          'data-tier': item.highestTier || undefined
        },
          broken
            ? h('div', { className: 'dsh-cj-achievement-detail-badge-ph' }, (item.nameEn || item.id).slice(0, 1))
            : h('img', {
                className: 'dsh-cj-achievement-detail-badge',
                src: achievementBadgeUrl(item.icon || item.id),
                alt: item.nameEn || item.id,
                onError: onBroken
              })
        ),
        h('h3', { className: 'dsh-cj-achievement-detail-title' },
          item.nameZh || item.nameEn,
          mult ? h('span', {
            className: 'dsh-cj-achievement-mult',
            'data-tier': item.highestTier,
            style: { marginLeft: 8, fontSize: 14 }
          }, mult) : null
        ),
        h('p', { className: 'dsh-cj-achievement-detail-sub' }, item.nameEn),
        h('p', { className: 'dsh-cj-achievement-detail-desc' }, item.descriptionZh || item.descriptionEn),
        h('p', { className: 'dsh-cj-achievement-detail-meta' },
          fillMsg(t('achievementsProgress'), { cur: item.current, next: progressTarget }),
          item.highestTier
            ? ' · ' + fillMsg(t('achievementsUnlockedAt'), {
                at: formatUnlockAt(
                  (item.tiers.find((x) => x.tier === item.highestTier) || {}).unlockedAt
                )
              })
            : ' · ' + t('achievementsLocked')
        ),
        item.tiers && item.tiers.length > 1 && h('div', { className: 'dsh-cj-achievement-detail-tiers' },
          item.tiers.map((tier) =>
            h('div', {
              key: tier.tier,
              className: 'dsh-cj-achievement-detail-tier',
              'data-tier': tier.tier,
              'data-unlocked': tier.unlocked ? '1' : '0'
            },
              h('span', { className: 'dsh-cj-achievement-detail-tier-dot' },
                tierMultiplier(tier.tier) || '✓'
              ),
              h('span', { className: 'dsh-cj-achievement-detail-tier-need' }, String(tier.threshold)),
              h('span', { className: 'dsh-cj-achievement-detail-tier-time' },
                tier.unlocked ? formatUnlockDate(tier.unlockedAt) : '—'
              )
            )
          )
        )
      )

      const node = h('div', {
        className: 'dsh-cj-achievement-detail-mask',
        onClick: onClose
      }, panel)

      if (ReactDOM && ReactDOM.createPortal) {
        return ReactDOM.createPortal(node, document.body)
      }
      return node
    }

    /**
     * 成就弹窗：网格展示徽章与进度
     */
    function AchievementsModal({ open, t, accountId, notify, onClose }) {
      const [items, setItems] = useState([])
      const [loading, setLoading] = useState(false)
      const [detailId, setDetailId] = useState(null)
      const [broken, setBroken] = useState({})

      useEffect(() => {
        if (!open || !accountId) return undefined
        let cancelled = false
        setLoading(true)
        setDetailId(null)
        api('/api/achievements?accountId=' + encodeURIComponent(accountId))
          .then((d) => {
            if (cancelled) return
            setItems(d.achievements || [])
          })
          .catch((e) => {
            if (!cancelled) notify(e.message || String(e), 'error')
          })
          .finally(() => {
            if (!cancelled) setLoading(false)
          })
        return () => { cancelled = true }
      }, [open, accountId, notify])

      const detail = items.find((x) => x.id === detailId) || null
      const unlockedCount = items.filter((x) => x.highestTier).length
      const body = h('div', { className: 'dsh-cj-achievements-body' },
        loading
          ? h('p', { className: 'dsh-cj-muted' }, '…')
          : !items.length
            ? h('p', { className: 'dsh-cj-muted' }, t('achievementsEmpty'))
            : h(React.Fragment, null,
                h('p', { className: 'dsh-cj-muted', style: { margin: 0, flexShrink: 0 } },
                  fillMsg(t('achievementsSummary'), { n: unlockedCount, total: items.length })
                ),
                h('div', { className: 'dsh-cj-achievements-grid' },
                  items.map((item) => {
                    const locked = !item.highestTier
                    const next = nextTierThreshold(item)
                    const progressTarget = next ? next.threshold : (item.tiers[item.tiers.length - 1] || {}).threshold || 1
                    const pct = Math.max(0, Math.min(100, Math.round((item.current / progressTarget) * 100)))
                    const mult = tierMultiplier(item.highestTier)
                    const rank = tierRank(item.highestTier)
                    const maxRank = item.tiers && item.tiers.some((x) => x.tier === 'gold') ? 3 : (item.tiers && item.tiers.length > 1 ? item.tiers.length : 0)
                    return h('button', {
                      key: item.id,
                      type: 'button',
                      className: 'dsh-cj-achievement-card',
                      'data-locked': locked ? '1' : '0',
                      'data-tier': item.highestTier || undefined,
                      onClick: () => setDetailId(item.id)
                    },
                      h('div', {
                        className: 'dsh-cj-achievement-badge-wrap',
                        'data-tier': item.highestTier || undefined
                      },
                        broken[item.id]
                          ? h('div', { className: 'dsh-cj-achievement-badge-ph' }, (item.nameEn || item.id).slice(0, 1))
                          : h('img', {
                              className: 'dsh-cj-achievement-badge',
                              src: achievementBadgeUrl(item.icon || item.id),
                              alt: item.nameEn || item.id,
                              onError: () => setBroken((prev) => ({ ...prev, [item.id]: true }))
                            })
                      ),
                      h('div', { className: 'dsh-cj-achievement-name' }, item.nameZh || item.nameEn),
                      mult
                        ? h('div', { className: 'dsh-cj-achievement-mult', 'data-tier': item.highestTier }, mult)
                        : (maxRank > 0
                          ? h('div', { className: 'dsh-cj-achievement-tier-dots', 'aria-hidden': true },
                              [1, 2, 3].slice(0, maxRank).map((n) =>
                                h('i', { key: n, 'data-on': rank >= n ? '1' : '0', 'data-tier': item.highestTier || 'bronze' })
                              )
                            )
                          : h('div', { className: 'dsh-cj-achievement-mult', style: { visibility: 'hidden' } }, 'x0')),
                      h('div', { className: 'dsh-cj-achievement-progress' },
                        h('span', { style: { width: pct + '%' } })
                      ),
                      h('div', { className: 'dsh-cj-achievement-meta' },
                        fillMsg(t('achievementsProgress'), {
                          cur: item.current,
                          next: progressTarget
                        })
                      )
                    )
                  })
                )
              )
      )

      const detailOverlay = detail && h(AchievementDetailOverlay, {
        item: detail,
        t,
        broken: !!broken[detail.id],
        onBroken: () => setBroken((prev) => ({ ...prev, [detail.id]: true })),
        onClose: () => setDetailId(null)
      })

      if (UiModal) {
        return h(React.Fragment, null,
          h(UiModal, {
            open: !!open,
            onClose,
            title: t('achievements'),
            closeLabel: t('close'),
            backdropBlur: true,
            className: 'dsh-cj-modal-wide dsh-cj-achievements-modal'
          }, body),
          detailOverlay
        )
      }

      if (!open) return null
      return h(React.Fragment, null,
        h('div', { className: 'dsh-cj-modal-mask', onClick: onClose },
          h('div', {
            className: 'dsh-cj-modal dsh-cj-modal-wide dsh-cj-achievements-modal',
            style: { overflow: 'hidden' },
            onClick: (e) => e.stopPropagation()
          },
            h('h3', null, t('achievements')),
            body
          )
        ),
        detailOverlay
      )
    }

    function ActivityPage({ t, accountId, notify, onOpenDiff }) {
      const [year, setYear] = useState(0)
      const [years, setYears] = useState([])
      const [data, setData] = useState(null)
      const [day, setDay] = useState(null)
      const [dayItems, setDayItems] = useState([])
      const [dayLoading, setDayLoading] = useState(false)
      const [showAchievements, setShowAchievements] = useState(false)
      const [achUnlocked, setAchUnlocked] = useState(0)
      const [achTotal, setAchTotal] = useState(0)
      const [entryBroken, setEntryBroken] = useState(false)
      const weekLabels = ['一', '二', '三', '四', '五', '六', '日']
      const dayReq = React.useRef(0)

      useEffect(() => {
        setYear(0)
        setData(null)
        setYears([])
        setDay(null)
        setDayItems([])
        setShowAchievements(false)
        setAchUnlocked(0)
        setAchTotal(0)
        setEntryBroken(false)
      }, [accountId])

      useEffect(() => {
        if (!accountId) return
        const q = new URLSearchParams({ accountId })
        if (year) q.set('year', String(year))
        api('/api/activity?' + q.toString())
          .then((d) => {
            setData(d)
            setYears(d.years || [])
            setDay(null)
            setDayItems([])
          })
          .catch((e) => notify(e.message || String(e), 'error'))
      }, [accountId, year, notify])

      useEffect(() => {
        if (!accountId) return undefined
        let cancelled = false
        api('/api/achievements?accountId=' + encodeURIComponent(accountId))
          .then((d) => {
            if (cancelled) return
            const list = d.achievements || []
            setAchTotal(list.length)
            setAchUnlocked(list.filter((x) => x.highestTier).length)
          })
          .catch(() => {
            if (!cancelled) {
              setAchTotal(0)
              setAchUnlocked(0)
            }
          })
        return () => { cancelled = true }
      }, [accountId, showAchievements])

      const openDay = async (date) => {
        const reqId = ++dayReq.current
        setDay(date)
        setDayItems([])
        setDayLoading(true)
        try {
          const r = await api('/api/activity/day?accountId=' + encodeURIComponent(accountId) + '&date=' + encodeURIComponent(date))
          if (dayReq.current === reqId) setDayItems(r.commits || [])
        } catch (e) {
          if (dayReq.current === reqId) {
            setDayItems([])
            notify(e.message || String(e), 'error')
          }
        } finally {
          if (dayReq.current === reqId) setDayLoading(false)
        }
      }

      const heatmap = useMemo(() => {
        if (!data) return null
        const fromDay = new Date(data.from + 'T00:00:00')
        const toDay = new Date(data.to + 'T00:00:00')
        const mondayOffset = (fromDay.getDay() + 6) % 7
        const gridStart = new Date(fromDay); gridStart.setDate(fromDay.getDate() - mondayOffset)
        const endPad = (7 - ((toDay.getDay() + 6) % 7) - 1 + 7) % 7
        const gridEnd = new Date(toDay); gridEnd.setDate(toDay.getDate() + endPad)
        const totalDays = Math.round((gridEnd - gridStart) / 86400000) + 1
        const weeks = Math.ceil(totalDays / 7)
        const dayByKey = new Map((data.days || []).map((d) => [d.date, d]))
        const step = Math.max(1, Math.ceil((data.stats.maxDayCount || 1) / 4))
        const now = new Date()
        const todayKey = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0')
        const cells = []
        const weekdayCounts = [0, 0, 0, 0, 0, 0, 0]
        for (let i = 0; i < weeks * 7; i++) {
          const d = new Date(gridStart); d.setDate(gridStart.getDate() + i)
          const key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
          const inRange = d >= fromDay && d <= toDay
          const dayInfo = inRange ? dayByKey.get(key) : null
          const count = dayInfo ? (dayInfo.count || 0) : 0
          const level = count <= 0 ? 0 : Math.min(4, Math.ceil(count / step))
          if (inRange && count > 0) weekdayCounts[(d.getDay() + 6) % 7] += count
          cells.push({
            key,
            count,
            inRange,
            level,
            isToday: key === todayKey,
            additions: dayInfo && dayInfo.additions != null ? dayInfo.additions : null,
            deletions: dayInfo && dayInfo.deletions != null ? dayInfo.deletions : null,
            filesChanged: dayInfo && dayInfo.filesChanged != null ? dayInfo.filesChanged : null
          })
        }
        // Sparse month labels like the desktop reference (avoid crowding near the end)
        const monthLabels = []
        let lastLabelWeek = -4
        let prevMonth = -1
        for (let w = 0; w < weeks; w++) {
          const d = new Date(gridStart); d.setDate(gridStart.getDate() + w * 7)
          if (d < fromDay) continue
          if (d.getMonth() === prevMonth) continue
          prevMonth = d.getMonth()
          if (w - lastLabelWeek < 3 || w > weeks - 4) continue
          monthLabels.push({ column: w + 1, text: (d.getMonth() + 1) + '月' })
          lastLabelWeek = w
        }
        let currentStreak = 0
        for (let cur = new Date(Math.min(toDay.getTime(), Date.now())); cur >= fromDay; cur.setDate(cur.getDate() - 1)) {
          const key = cur.getFullYear() + '-' + String(cur.getMonth() + 1).padStart(2, '0') + '-' + String(cur.getDate()).padStart(2, '0')
          if ((dayByKey.get(key) || {}).count > 0) currentStreak++
          else break
        }
        const avg = data.stats.activeDays
          ? Math.round((data.stats.totalCommits / data.stats.activeDays) * 10) / 10
          : 0
        const wdMax = Math.max(1, ...weekdayCounts)
        return { weeks, cells, monthLabels, weekdayCounts, wdMax, currentStreak, avg }
      }, [data])

      const achievementsEntry = accountId && h('button', {
        type: 'button',
        className: 'dsh-cj-achievements-entry',
        title: t('achievementsHint'),
        'aria-label': t('achievements'),
        onClick: () => setShowAchievements(true)
      },
        entryBroken
          ? h('span', { className: 'dsh-cj-achievement-badge-ph', style: { width: 32, height: 32, fontSize: 14 } }, 'A')
          : h('img', {
              className: 'dsh-cj-achievements-entry-img',
              src: achievementBadgeUrl('first-blood'),
              alt: '',
              onError: () => setEntryBroken(true)
            }),
        achUnlocked > 0 && h('span', { className: 'dsh-cj-achievements-entry-count' }, String(achUnlocked))
      )

      const yearSelect = h(SelectField, {
        value: year,
        'aria-label': t('recentYear'),
        options: [{ value: 0, label: t('recentYear') }].concat(
          years.map((y) => ({ value: y, label: y + ' 年' }))
        ),
        onChange: (v) => { setData(null); setYear(Number(v)) }
      })

      const achievementsModal = h(AchievementsModal, {
        open: showAchievements,
        t,
        accountId,
        notify,
        onClose: () => setShowAchievements(false)
      })

      if (!accountId) {
        return h('div', { className: 'dsh-cj-page-scroll' },
          h(PageHead, { desc: t('descActivity') }),
          h('p', { className: 'dsh-cj-muted' }, t('emptyAccount'))
        )
      }
      if (!data) {
        return h('div', { className: 'dsh-cj-page-scroll' },
          h(PageHead, { desc: t('descActivity') }),
          h('div', { className: 'dsh-cj-row dsh-cj-row-end' }, achievementsEntry),
          h('p', { className: 'dsh-cj-muted' }, '…'),
          achievementsModal
        )
      }
      if (!data.stats.totalCommits) {
        return h('div', { className: 'dsh-cj-page-scroll' },
          h(PageHead, { desc: t('descActivity') }),
          h('div', { className: 'dsh-cj-row dsh-cj-row-end' },
            achievementsEntry,
            yearSelect
          ),
          h('p', { className: 'dsh-cj-muted' }, t('noData')),
          h('p', { className: 'dsh-cj-footnote' }, t('activityFootnote')),
          achievementsModal
        )
      }

      const stats = data.stats

      return h('div', { className: 'dsh-cj-page-scroll' },
        // h(PageHead, {
        //   desc: (year ? (year + ' 年提交活跃度') : t('descActivity')) + ' · ' + data.from + ' ~ ' + data.to
        // }),
        h('div', { className: 'dsh-cj-row dsh-cj-row-end' },
          h('span', { className: 'dsh-cj-muted', style: { marginRight: 'auto' } }, t('heatHint')),
          achievementsEntry,
          yearSelect
        ),
        h('div', { className: 'dsh-cj-stats' },
          h('div', { className: 'dsh-cj-stat' },
            h('div', { className: 'l' }, t('totalCommits')),
            h('div', { className: 'v' }, stats.totalCommits),
            h('div', { className: 'n' }, t('noteTotal'))
          ),
          h('div', { className: 'dsh-cj-stat' },
            h('div', { className: 'l' }, t('activeDays')),
            h('div', { className: 'v' }, stats.activeDays, h('small', null, t('unitDay'))),
            h('div', { className: 'n' }, t('noteActiveDays'))
          ),
          h('div', { className: 'dsh-cj-stat' },
            h('div', { className: 'l' }, t('longestStreak')),
            h('div', { className: 'v' }, stats.longestStreak, h('small', null, t('unitDay'))),
            h('div', { className: 'n' }, t('noteStreak'))
          ),
          h('div', { className: 'dsh-cj-stat' },
            h('div', { className: 'l' }, t('maxDay')),
            h('div', { className: 'v' }, stats.maxDayCount, h('small', null, t('unitCommit'))),
            h('div', { className: 'n' }, stats.maxDayDate || t('notePeak'))
          ),
          h('div', { className: 'dsh-cj-stat' },
            h('div', { className: 'l' }, t('diffTotal')),
            h('div', { className: 'v v-diff' },
              stats.commitsWithStats
                ? renderDiffStats({
                    additions: stats.totalAdditions || 0,
                    deletions: stats.totalDeletions || 0
                  }, { files: false, compact: true })
                : h('span', { className: 'dsh-cj-muted' }, '—')
            ),
            h('div', { className: 'n' },
              stats.commitsWithStats
                ? fillMsg(t('noteDiff'), { n: stats.commitsWithStats })
                : t('noteDiffEmpty')
            )
          )
        ),
        heatmap && h('div', { className: 'dsh-cj-heat' },
          h('div', { className: 'dsh-cj-heat-body' },
            h('div', { className: 'dsh-cj-weekdays', 'aria-hidden': true },
              weekLabels.map((x) => h('span', { key: x }, x))
            ),
            h('div', { className: 'dsh-cj-heat-main' },
              h('div', {
                className: 'dsh-cj-months',
                'aria-hidden': true,
                style: { gridTemplateColumns: 'repeat(' + heatmap.weeks + ', calc(var(--dsh-cj-cell) + var(--dsh-cj-gap)))' }
              },
                heatmap.monthLabels.map((m) =>
                  h('span', {
                    key: m.column + '-' + m.text,
                    className: 'dsh-cj-month',
                    style: { gridColumn: m.column }
                  }, m.text)
                )
              ),
              h('div', {
                className: 'dsh-cj-grid',
                role: 'group',
                'aria-label': data.from + ' ~ ' + data.to
              },
                heatmap.cells.map((c) => {
                  const clickable = c.inRange && c.count > 0
                  let tip = c.inRange ? (c.key + ' · ' + c.count + ' ' + t('unitCommit')) : c.key
                  if (clickable && (c.additions != null || c.deletions != null)) {
                    tip += ' · +' + (c.additions || 0) + ' −' + (c.deletions || 0)
                    if (c.filesChanged != null) tip += ' · ' + c.filesChanged + ' files'
                  }
                  return h('button', {
                    key: c.key,
                    type: 'button',
                    className: [
                      'dsh-cj-cell',
                      c.inRange ? 'lv' + c.level : 'is-blank',
                      clickable ? 'has-commits' : '',
                      c.isToday ? 'is-today' : '',
                      day === c.key ? 'is-today' : ''
                    ].filter(Boolean).join(' '),
                    title: clickable ? tip + '（点击查看）' : tip,
                    disabled: !clickable,
                    onClick: () => openDay(c.key)
                  })
                })
              )
            )
          ),
          h('div', { className: 'dsh-cj-heat-foot' },
            h('span', null, fillMsg(t('heatSummary'), {
              w: heatmap.weeks,
              a: stats.activeDays,
              c: stats.totalCommits
            })),
            h('span', { className: 'dsh-cj-heat-legend' },
              h('span', null, t('less')),
              [0, 1, 2, 3, 4].map((lv) =>
                h('span', { key: lv, className: 'swatch' + (lv ? ' lv' + lv : '') })
              ),
              h('span', null, t('more'))
            )
          )
        ),
        heatmap && h('div', { className: 'dsh-cj-insights' },
          h('div', { className: 'dsh-cj-insight' },
            h('h4', null, t('weekdayDist')),
            heatmap.weekdayCounts.map((n, i) =>
              h('div', { className: 'dsh-cj-wd', key: weekLabels[i] },
                h('span', null, weekLabels[i]),
                h('div', { className: 'dsh-cj-wd-bar' },
                  h('i', { style: { width: Math.round((n / heatmap.wdMax) * 100) + '%' } })
                ),
                h('span', null, n)
              )
            )
          ),
          h('div', { className: 'dsh-cj-insight' },
            h('h4', null, t('activity')),
            h('div', { className: 'dsh-cj-meta-list' },
              h('div', null, h('span', null, t('currentStreak')), h('strong', null, heatmap.currentStreak)),
              h('div', null, h('span', null, t('avgPerDay')), h('strong', null, heatmap.avg)),
              h('div', null,
                h('span', null, t('peakOn')),
                h('strong', null, data.stats.maxDayDate || '—')
              ),
              h('div', null,
                h('span', null, t('maxDay')),
                h('strong', null, data.stats.maxDayCount)
              ),
              h('div', null,
                h('span', null, t('diffTotal')),
                h('strong', null,
                  stats.commitsWithStats
                    ? renderDiffStats({
                        additions: stats.totalAdditions || 0,
                        deletions: stats.totalDeletions || 0
                      }, { files: false, compact: true })
                    : '—'
                )
              )
            )
          )
        ),
        h('p', { className: 'dsh-cj-footnote' }, t('activityFootnote')),
        day && h('aside', {
          className: 'dsh-cj-drawer',
          role: 'complementary',
          'aria-label': day
        },
          h('div', { className: 'dsh-cj-drawer-head' },
            h('div', { className: 'dsh-cj-drawer-title' },
              h('strong', null, formatDayTitle(day)),
              h('span', null,
                day + ' · ' + (dayLoading ? t('dayLoading') : fillMsg(t('dayCommits'), { n: dayItems.length }))
              )
            ),
            h(Btn, {
              icon: IconClose ? h(IconClose) : null,
              onClick: () => setDay(null)
            }, IconClose ? null : '×')
          ),
          h('div', { className: 'dsh-cj-drawer-body' },
            dayLoading
              ? h('p', { className: 'dsh-cj-muted' }, '…')
              : (dayItems.length
                ? dayItems.map((c, i) =>
                    h('div', {
                      className: 'dsh-cj-commit',
                      key: c.id || i
                    },
                      h('div', { className: 'dsh-cj-commit-head' },
                        h('span', null, (c.time || '').slice(11, 16) || '—'),
                        h('span', { className: 'dsh-cj-commit-repo', title: c.repo }, shortRepoLabel(c.repo)),
                        h('span', {
                          className: 'dsh-cj-muted',
                          title: (c.branches && c.branches.length)
                            ? c.branches.join(', ')
                            : t('branchUnknownHint')
                        }, (c.branches && c.branches.length) ? c.branches.join(', ') : t('branchUnknown'))
                      ),
                      h('div', { className: 'dsh-cj-commit-title' }, c.title),
                      h('div', { className: 'dsh-cj-commit-meta' },
                        h('span', { className: 'dsh-cj-commit-sha' }, c.sha),
                        renderDiffStats(c, { compact: true }),
                        h('span', { className: 'dsh-cj-commit-author', title: c.authorName || '' }, c.authorName || ''),
                        c.id
                          ? h(Btn, {
                              className: 'dsh-cj-btn-icon',
                              icon: h(DiffGlyph),
                              title: t('diff'),
                              'aria-label': t('diff'),
                              onClick: () => onOpenDiff && onOpenDiff(c.id)
                            })
                          : null,
                        c.webUrl
                          ? h(Btn, {
                              className: 'dsh-cj-btn-icon',
                              icon: IconLink ? h(IconLink) : null,
                              title: t('openRepo'),
                              'aria-label': t('openRepo'),
                              onClick: () => {
                                try { window.open(c.webUrl, '_blank', 'noopener,noreferrer') } catch { /* ignore */ }
                              }
                            }, IconLink ? null : t('openRepo'))
                          : null
                      )
                    )
                  )
                : h('p', { className: 'dsh-cj-muted' }, t('dayEmpty')))
          )
        ),
        achievementsModal
      )
    }

    function LogsPage({ t, accountId, busy, setBusy, notify }) {
      const [items, setItems] = useState([])
      const [total, setTotal] = useState(0)
      const [page, setPage] = useState(1)
      const [pageSize, setPageSize] = useState(10)

      const load = useCallback(async (nextPage, nextSize) => {
        if (!accountId) return
        const size = nextSize || pageSize
        const p = nextPage || page
        const q = new URLSearchParams({
          accountId,
          limit: String(size),
          offset: String((p - 1) * size)
        })
        const data = await api('/api/logs?' + q.toString())
        setItems(data.items || [])
        setTotal(data.total || 0)
        setPage(p)
        if (nextSize) setPageSize(size)
      }, [accountId, page, pageSize])

      useEffect(() => {
        if (!accountId) return
        load(1).catch((e) => notify(e.message || String(e), 'error'))
      }, [accountId]) // eslint-disable-line

      if (!accountId) {
        return h('div', { className: 'dsh-cj-page-fill' },
          h(PageHead, { desc: t('descLogs') }),
          h('p', { className: 'dsh-cj-muted' }, t('emptyAccount'))
        )
      }

      return h('div', { className: 'dsh-cj-page-fill' },
        h(PageHead, { desc: t('descLogs') }),
        h('div', { className: 'dsh-cj-row' },
          h(Btn, {
            disabled: busy,
            icon: IconRefresh ? h(IconRefresh) : null,
            onClick: () => {
              setBusy(true)
              load(1)
                .then(() => notify(t('refreshOk'), 'success'))
                .catch((e) => notify(e.message || String(e), 'error'))
                .finally(() => setBusy(false))
            }
          }, t('refresh')),
          h(Btn, {
            danger: true, disabled: busy,
            icon: IconTrash ? h(IconTrash) : null,
            onClick: async () => {
              if (!confirm(t('confirmClearLogs'))) return
              setBusy(true)
              try {
                await api('/api/logs?accountId=' + encodeURIComponent(accountId), { method: 'DELETE' })
                await load(1)
                notify(t('clearOk'), 'success')
              } catch (e) { notify(e.message || String(e), 'error') }
              finally { setBusy(false) }
            }
          }, t('clearLogs'))
        ),
        h(TableScroll, {
          head: h('thead', null, h('tr', null,
            h('th', null, t('level')), h('th', null, t('time')), h('th', null, t('message'))
          )),
          children: h('tbody', null, items.map((l) =>
            h('tr', { key: l.id },
              h('td', null, logLevelTag(t, l.level)),
              h('td', null, formatLocalDateTime(l.at, true)),
              h('td', null, l.message)
            )
          ))
        }),
        h(TablePager, {
          t,
          total,
          page,
          pageSize,
          busy,
          onPageChange: (p) => {
            setBusy(true)
            load(p).catch((e) => notify(e.message || String(e), 'error')).finally(() => setBusy(false))
          },
          onPageSizeChange: (size) => {
            setBusy(true)
            load(1, size).catch((e) => notify(e.message || String(e), 'error')).finally(() => setBusy(false))
          }
        })
      )
    }

    /**
     * 细线信息图标
     */
    function InfoGlyph() {
      return h('svg', {
        viewBox: '0 0 16 16',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1,
        'aria-hidden': true
      },
        h('circle', { cx: 8, cy: 8, r: 5.25 }),
        h('path', { d: 'M8 7.2v3.2', strokeLinecap: 'round' }),
        h('circle', { cx: 8, cy: 5.4, r: 0.55, fill: 'currentColor', stroke: 'none' })
      )
    }

    /**
     * 轻量 Tooltip 兜底：右侧优先，portal 到 body，避免被 Modal 裁切/盖住
     */
    function FallbackTooltip({ content, children }) {
      const anchorRef = useRef(null)
      const tipRef = useRef(null)
      const [open, setOpen] = useState(false)
      const [tipStyle, setTipStyle] = useState(null)

      useLayoutEffect(() => {
        if (!open) {
          setTipStyle(null)
          return undefined
        }
        const place = () => {
          const anchor = anchorRef.current
          const tip = tipRef.current
          if (!anchor || !tip) return
          const a = anchor.getBoundingClientRect()
          const tw = tip.offsetWidth
          const th = tip.offsetHeight
          const pad = 8
          let left = a.right + 6
          if (left + tw > window.innerWidth - pad) left = a.left - tw - 6
          left = Math.max(pad, Math.min(left, window.innerWidth - tw - pad))
          let top = a.top + (a.height - th) / 2
          top = Math.max(pad, Math.min(top, window.innerHeight - th - pad))
          setTipStyle({
            left: Math.round(left) + 'px',
            top: Math.round(top) + 'px'
          })
        }
        place()
        window.addEventListener('resize', place)
        window.addEventListener('scroll', place, true)
        return () => {
          window.removeEventListener('resize', place)
          window.removeEventListener('scroll', place, true)
        }
      }, [open, content])

      const tipNode = open
        ? h('div', {
            ref: tipRef,
            className: 'dsh-cj-tooltip',
            role: 'tooltip',
            style: tipStyle || { left: 0, top: 0, visibility: 'hidden' }
          }, content)
        : null

      const tipPortal = tipNode && ReactDOM && ReactDOM.createPortal
        ? ReactDOM.createPortal(tipNode, document.body)
        : tipNode

      return h('span', {
        ref: anchorRef,
        className: 'dsh-cj-tooltip-anchor',
        style: { display: 'inline-flex', lineHeight: 0 },
        onMouseEnter: () => setOpen(true),
        onMouseLeave: () => setOpen(false),
        onFocusCapture: () => setOpen(true),
        onBlurCapture: () => setOpen(false)
      }, children, tipPortal)
    }

    /**
     * 字段旁信息图标 + Tooltip（优先官方 Tooltip，否则轻量兜底）
     */
    function FieldHintIcon({ hint }) {
      if (!hint) return null

      const trigger = h('button', {
        type: 'button',
        className: 'dsh-cj-hint-btn',
        'aria-label': hint,
        tabIndex: 0
      }, h(InfoGlyph))

      // 官方 API：label / side / portal / maxWidth（见 dshmarket CardTip）
      if (UiTooltip) {
        return h(UiTooltip, {
          label: hint,
          side: 'right',
          portal: true,
          maxWidth: 280
        }, trigger)
      }

      return h(FallbackTooltip, { content: hint }, trigger)
    }

    /**
     * 带信息图标的表单标签行
     */
    function FieldLabel({ children, hint }) {
      return h('label', { className: 'dsh-cj-label dsh-cj-label-row' },
        h('span', null, children),
        h(FieldHintIcon, { hint })
      )
    }

    /**
     * 设置弹窗：与「新建账号」同一套 Modal 壳
     */
    function SettingsModal({ open, t, busy, setBusy, notify, onClose }) {
      const [form, setForm] = useState({
        syncIntervalMinutes: 30,
        syncLookbackDays: 90,
        exportsPath: '',
        reportAuthorAliases: ''
      })

      useEffect(() => {
        if (!open) return undefined
        let cancelled = false
        api('/api/settings').then((s) => {
          if (cancelled) return
          if (s && s.apiBase) setApiBase(s.apiBase)
          else if (s && s.listenPort) setApiBase('http://127.0.0.1:' + s.listenPort)
          setForm({
            syncIntervalMinutes: s.syncIntervalMinutes,
            syncLookbackDays: s.syncLookbackDays,
            exportsPath: s.exportsPath || '',
            reportAuthorAliases: (s.reportAuthorAliases || []).join(', ')
          })
        }).catch((e) => {
          if (!cancelled) notify(e.message || String(e), 'error')
        })
        return () => { cancelled = true }
      }, [open, notify])

      const onSave = async () => {
        setBusy(true)
        try {
          const body = {
            syncIntervalMinutes: form.syncIntervalMinutes,
            syncLookbackDays: form.syncLookbackDays,
            exportsPath: form.exportsPath,
            reportAuthorAliases: String(form.reportAuthorAliases || '')
              .split(/[,，]/)
              .map((s) => s.trim())
              .filter(Boolean)
          }
          await api('/api/settings', { method: 'PUT', body: JSON.stringify(body) })
          notify(t('saveOk'), 'success')
          onClose()
        } catch (e) { notify(e.message || String(e), 'error') }
        finally { setBusy(false) }
      }

      const onOpenExports = async () => {
        setBusy(true)
        try {
          await api('/api/exports/open', {
            method: 'POST',
            body: JSON.stringify({ path: String(form.exportsPath || '').trim() || undefined })
          })
        } catch (e) { notify(e.message || String(e), 'error') }
        finally { setBusy(false) }
      }

      const body = h('div', { className: 'dsh-cj-settings-form' },
        h('div', { className: 'dsh-cj-field' },
          h(FieldLabel, { hint: t('syncIntervalHint') }, t('syncInterval')),
          h(FieldInput, {
            type: 'number', min: 5,
            value: form.syncIntervalMinutes,
            onChange: (e) => setForm({ ...form, syncIntervalMinutes: Number(e.target.value) }),
            'data-modal-autofocus': true
          })
        ),
        h('div', { className: 'dsh-cj-field' },
          h(FieldLabel, { hint: t('lookbackHint') }, t('lookback')),
          h(FieldInput, {
            type: 'number', min: 1,
            value: form.syncLookbackDays,
            onChange: (e) => setForm({ ...form, syncLookbackDays: Number(e.target.value) })
          })
        ),
        h('div', { className: 'dsh-cj-field' },
          h(FieldLabel, { hint: t('exportsPathHint') }, t('exportsPath')),
          h('div', { className: 'dsh-cj-field-with-action' },
            h(FieldInput, {
              value: form.exportsPath,
              placeholder: '~/.dsh/commit-journal/exports',
              onChange: (e) => setForm({ ...form, exportsPath: e.target.value })
            }),
            h(Btn, {
              className: 'dsh-cj-btn-icon',
              disabled: busy,
              title: t('openExportsFolder'),
              'aria-label': t('openExportsFolder'),
              icon: h(FolderOpenGlyph),
              onClick: onOpenExports
            })
          )
        ),
        h('div', { className: 'dsh-cj-field' },
          h(FieldLabel, { hint: t('authorAliasesHint') }, t('authorAliases')),
          h(FieldInput, {
            value: form.reportAuthorAliases,
            placeholder: t('authorAliasesPh'),
            onChange: (e) => setForm({ ...form, reportAuthorAliases: e.target.value })
          })
        )
      )

      const footer = h('div', { className: 'dsh-cj-modal-footer-actions' },
        h(Btn, { onClick: onClose }, t('cancel')),
        h(Btn, { primary: true, disabled: busy, onClick: onSave }, t('save'))
      )

      if (UiModal) {
        return h(UiModal, {
          open: !!open,
          onClose,
          title: t('settings'),
          closeLabel: t('cancel'),
          footer,
          backdropBlur: true
        }, body)
      }

      if (!open) return null
      return h('div', { className: 'dsh-cj-modal-mask', onClick: onClose },
        h('div', { className: 'dsh-cj-modal', onClick: (e) => e.stopPropagation() },
          h('h3', null, t('settings')),
          body,
          footer
        )
      )
    }

    function detectScheme() {
      const el = document.documentElement
      const attr = (el.getAttribute('data-theme') || el.getAttribute('data-color-scheme') || el.className || '').toLowerCase()
      if (attr.includes('dark')) return 'dark'
      if (attr.includes('light')) return 'light'
      const bg = getComputedStyle(el).getPropertyValue('--dsw-alias-bg-base').trim()
      const hex = bg.match(/#([0-9a-f]{6})/i)
      if (hex) {
        const n = parseInt(hex[1], 16)
        const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255
        return (r * 299 + g * 587 + b * 114) / 1000 < 128 ? 'dark' : 'light'
      }
      const rgb = bg.match(/rgba?\((\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i)
      if (rgb) {
        const r = Number(rgb[1]), g = Number(rgb[2]), b = Number(rgb[3])
        return (r * 299 + g * 587 + b * 114) / 1000 < 128 ? 'dark' : 'light'
      }
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
    }

    function splitDiffTokens(text) {
      const parts = String(text == null ? '' : text).split(
        /([A-Za-z0-9_]+|[\u4e00-\u9fff]+|\s+|[^\sA-Za-z0-9_\u4e00-\u9fff]+)/
      )
      const out = []
      for (let i = 0; i < parts.length; i++) if (parts[i]) out.push(parts[i])
      return out
    }

    function mergeWordSpans(tokens, hits) {
      const out = []
      for (let i = 0; i < tokens.length; i++) {
        const hit = hits[i]
        const last = out[out.length - 1]
        if (last && last.hit === hit) last.text += tokens[i]
        else out.push({ text: tokens[i], hit })
      }
      return out
    }

    // 行内差异：短行做分词 LCS，过长整行高亮
    function wordSpans(left, right) {
      const a = splitDiffTokens(left)
      const b = splitDiffTokens(right)
      if (!a.length && !b.length) return { left: [], right: [] }
      if (a.length > 160 || b.length > 160) {
        return {
          left: [{ text: String(left), hit: true }],
          right: [{ text: String(right), hit: true }]
        }
      }
      const n = a.length
      const m = b.length
      const dir = new Array(n + 1)
      for (let i = 0; i <= n; i++) dir[i] = new Uint8Array(m + 1)
      const prev = new Uint16Array(m + 1)
      const cur = new Uint16Array(m + 1)
      for (let i = 1; i <= n; i++) {
        const ai = a[i - 1]
        for (let j = 1; j <= m; j++) {
          if (ai === b[j - 1]) {
            cur[j] = prev[j - 1] + 1
            dir[i][j] = 0
          } else if (prev[j] >= cur[j - 1]) {
            cur[j] = prev[j]
            dir[i][j] = 1
          } else {
            cur[j] = cur[j - 1]
            dir[i][j] = 2
          }
        }
        prev.set(cur)
      }
      const markA = new Array(n).fill(true)
      const markB = new Array(m).fill(true)
      let i = n
      let j = m
      while (i > 0 && j > 0) {
        if (dir[i][j] === 0) {
          markA[i - 1] = false
          markB[j - 1] = false
          i--
          j--
        } else if (dir[i][j] === 1) i--
        else j--
      }
      return { left: mergeWordSpans(a, markA), right: mergeWordSpans(b, markB) }
    }

    function splitHunkRows(hunk, withWords) {
      const rows = []
      const lines = (hunk && hunk.lines) || []
      let i = 0
      let pairs = 0
      while (i < lines.length) {
        const line = lines[i]
        if (line.type === 'context') {
          rows.push({ left: line, right: line, spans: null })
          i++
          continue
        }
        const dels = []
        const adds = []
        while (i < lines.length && lines[i].type === 'del') dels.push(lines[i++])
        while (i < lines.length && lines[i].type === 'add') adds.push(lines[i++])
        const count = Math.max(dels.length, adds.length)
        for (let k = 0; k < count; k++) {
          const left = dels[k] || null
          const right = adds[k] || null
          const spans = withWords && pairs < 40 && left && right && left.text !== right.text
            ? (pairs++, wordSpans(left.text, right.text))
            : null
          rows.push({ left, right, spans })
        }
      }
      return rows
    }

    function renderWordSpans(spans, plain) {
      if (!spans) return plain
      return spans.map((part, i) =>
        part.hit ? h('span', { key: i, className: 'dsh-cj-word' }, part.text) : part.text
      )
    }

    function renderUnifiedLine(line, spans, key) {
      const sign = line.type === 'add' ? '+' : line.type === 'del' ? '-' : ' '
      return h('div', { key, className: 'dsh-cj-dline', 'data-type': line.type },
        h('span', { className: 'dsh-cj-dno' }, line.oldNo || ''),
        h('span', { className: 'dsh-cj-dno' }, line.newNo || ''),
        h('span', { className: 'dsh-cj-dcode' },
          h('span', { className: 'dsh-cj-dsign' }, sign),
          renderWordSpans(spans, line.text)
        )
      )
    }

    function renderSplitCell(line, spans, side) {
      if (!line) {
        return h('div', { className: 'dsh-cj-dsplit-cell', 'data-type': 'empty' },
          h('span', { className: 'dsh-cj-dno' }, ''),
          h('span', { className: 'dsh-cj-dcode' }, '')
        )
      }
      const no = line.type === 'add'
        ? line.newNo
        : line.type === 'del'
          ? line.oldNo
          : (side === 'right' ? line.newNo : line.oldNo)
      return h('div', { className: 'dsh-cj-dsplit-cell', 'data-type': line.type },
        h('span', { className: 'dsh-cj-dno' }, no || ''),
        h('span', { className: 'dsh-cj-dcode' }, renderWordSpans(spans, line.text))
      )
    }

    // 把变更文件收成目录树。只有一个子目录且自身没有文件时，合并成 a/b 一行
    function buildDiffFileTree(files) {
      const root = { name: '', path: '', dirs: new Map(), files: [] }
      for (let i = 0; i < files.length; i++) {
        const file = files[i]
        const parts = String(file.path || '').split('/').filter(Boolean)
        const name = parts.length ? parts[parts.length - 1] : String(file.path || '')
        if (parts.length) parts.pop()
        let node = root
        let acc = ''
        for (let p = 0; p < parts.length; p++) {
          acc = acc ? acc + '/' + parts[p] : parts[p]
          let child = node.dirs.get(parts[p])
          if (!child) {
            child = { name: parts[p], path: acc, dirs: new Map(), files: [] }
            node.dirs.set(parts[p], child)
          }
          node = child
        }
        node.files.push({ file, index: i, name })
      }
      compactDiffDirs(root)
      return root
    }

    function compactDiffDirs(node) {
      const next = new Map()
      for (const child of node.dirs.values()) {
        let cur = child
        while (cur.dirs.size === 1 && cur.files.length === 0) {
          const only = cur.dirs.values().next().value
          cur = {
            name: cur.name + '/' + only.name,
            path: only.path,
            dirs: only.dirs,
            files: only.files
          }
        }
        compactDiffDirs(cur)
        next.set(cur.path, cur)
      }
      node.dirs = next
    }

    function sortedDiffDirs(node) {
      return Array.from(node.dirs.values()).sort((a, b) => a.name.localeCompare(b.name))
    }

    function sortedDiffFiles(node) {
      return node.files.slice().sort((a, b) => a.name.localeCompare(b.name))
    }

    // 深度优先，目录和文件都按名字排，和左侧树的视觉顺序一致
    function flattenDiffTree(node, out) {
      const list = out || []
      const dirs = sortedDiffDirs(node)
      for (let i = 0; i < dirs.length; i++) flattenDiffTree(dirs[i], list)
      const leaves = sortedDiffFiles(node)
      for (let i = 0; i < leaves.length; i++) list.push(leaves[i])
      return list
    }

    function diffFileLabel(file) {
      if (file && file.status === 'renamed' && file.oldPath) return file.oldPath + ' → ' + file.path
      return (file && file.path) || ''
    }

    function diffStatusLetter(status) {
      if (status === 'added') return 'A'
      if (status === 'deleted') return 'D'
      if (status === 'renamed') return 'R'
      return 'M'
    }

    function diffStatsOf(commit, files) {
      if (commit && (commit.additions != null || commit.deletions != null)) return commit
      if (!files || !files.length) return null
      let additions = 0
      let deletions = 0
      for (let i = 0; i < files.length; i++) {
        additions += files[i].additions || 0
        deletions += files[i].deletions || 0
      }
      return { additions, deletions, filesChanged: files.length }
    }

    function DiffModeToggle({ t, value, onChange }) {
      const options = [
        { value: 'split', label: t('diffSplit') },
        { value: 'inline', label: t('diffInline') }
      ]
      if (UiSeg) {
        return h(UiSeg, {
          id: 'dsh-cj-diff-mode',
          label: t('diff'),
          value,
          options,
          onChange
        })
      }
      return h('div', { className: 'dsh-cj-seg', role: 'tablist' },
        options.map((o) =>
          h('button', {
            key: o.value,
            type: 'button',
            'data-active': value === o.value ? '1' : '0',
            onClick: () => { if (value !== o.value) onChange(o.value) }
          }, o.label)
        )
      )
    }

    /**
     * 单次提交的文件列表与并排/内联 diff
     */
    function DiffView({ t, accountId, commitId, onClose }) {
      const [data, setData] = useState(null)
      const [error, setError] = useState('')
      const [loading, setLoading] = useState(true)
      const [mode, setMode] = useState('split')
      const [filter, setFilter] = useState('')
      const [selected, setSelected] = useState(0)
      const [hunkAt, setHunkAt] = useState(0)
      const [collapsed, setCollapsed] = useState({})
      const paneRef = useRef(null)
      const scrollTo = useRef(null)

      useEffect(() => {
        let cancelled = false
        setLoading(true)
        setError('')
        setData(null)
        setFilter('')
        setSelected(0)
        setHunkAt(0)
        setCollapsed({})
        const q = new URLSearchParams({ accountId: accountId || '', id: commitId })
        api('/api/commits/diff?' + q.toString())
          .then((payload) => { if (!cancelled) setData(payload) })
          .catch((e) => { if (!cancelled) setError(e.message || String(e)) })
          .finally(() => { if (!cancelled) setLoading(false) })
        return () => { cancelled = true }
      }, [accountId, commitId])

      const files = (data && data.files) || []
      const needle = filter.trim().toLowerCase()
      const fileMatches = (file, q) =>
        !q ||
        String(file.path || '').toLowerCase().includes(q) ||
        String(file.oldPath || '').toLowerCase().includes(q)
      const shown = needle ? files.filter((file) => fileMatches(file, needle)) : files
      const index = shown.length ? Math.min(selected, shown.length - 1) : 0
      const file = shown[index] || null
      const diffTree = buildDiffFileTree(shown)
      const visualFiles = flattenDiffTree(diffTree)
      const visualAt = visualFiles.findIndex((item) => item.index === index)
      const visualPos = visualAt < 0 ? 0 : visualAt
      // 只在跳转时展开。用户手动折叠当前目录要保留
      function openDirsFor(path) {
        if (!path) return
        setCollapsed((prev) => {
          const keys = Object.keys(prev)
          let changed = false
          const next = { ...prev }
          for (let i = 0; i < keys.length; i++) {
            const key = keys[i]
            if (next[key] && (path === key || path.startsWith(key + '/'))) {
              next[key] = false
              changed = true
            }
          }
          return changed ? next : prev
        })
      }

      function applyFileFilter(next) {
        const q = String(next || '').trim().toLowerCase()
        const current = shown[index]
        setFilter(next)
        if (!current || !fileMatches(current, q)) {
          const nextShown = q ? files.filter((item) => fileMatches(item, q)) : files
          const first = flattenDiffTree(buildDiffFileTree(nextShown))[0]
          const at = first ? first.index : 0
          openDirsFor(first && first.file && first.file.path)
          scrollTo.current = { file: at, hunk: 0 }
          setSelected(at)
          setHunkAt(0)
          return
        }
        openDirsFor(current.path)
        const nextShown = q ? files.filter((item) => fileMatches(item, q)) : files
        const at = nextShown.indexOf(current)
        if (at >= 0 && at !== selected) {
          scrollTo.current = { file: at, hunk: hunkAt }
          setSelected(at)
        }
      }
      const hunkRows = useMemo(() => {
        if (!file || !file.hunks) return []
        return file.hunks.map((hunk, hi) => splitHunkRows(hunk, hi === hunkAt))
      }, [file, hunkAt])
      const commit = data && data.commit
      const stats = diffStatsOf(commit, files)
      const title = (commit && commit.title) || (loading ? t('diffLoading') : t('diffFailed'))
      const metaBits = commit
        ? [
            commit.repoName,
            commit.branches && commit.branches.length ? commit.branches.join(', ') : null,
            commit.shortId,
            commit.authorName,
            formatLocalDateTime(commit.committedAt, false)
          ].filter(Boolean)
        : []
      const hunkCount = (file && file.hunks && file.hunks.length) || 0
      const atStart = !visualFiles.length || (visualPos <= 0 && hunkAt <= 0)
      const atEnd = !visualFiles.length || (visualPos >= visualFiles.length - 1 && hunkAt >= Math.max(hunkCount - 1, 0))

      // 按目录树上的顺序跳，不按接口返回的平铺顺序
      const stepChange = (delta) => {
        if (!visualFiles.length) return
        let pos = visualPos
        let fileIndex = index
        let hunkIndex = hunkAt
        const countOf = (i) => {
          const hunks = shown[i] && shown[i].hunks
          return hunks && hunks.length ? hunks.length : 0
        }
        if (delta > 0) {
          const count = countOf(fileIndex)
          if (count && hunkIndex < count - 1) hunkIndex += 1
          else if (pos < visualFiles.length - 1) {
            pos += 1
            fileIndex = visualFiles[pos].index
            hunkIndex = 0
          } else return
        } else if (hunkIndex > 0) hunkIndex -= 1
        else if (pos > 0) {
          pos -= 1
          fileIndex = visualFiles[pos].index
          const count = countOf(fileIndex)
          hunkIndex = count ? count - 1 : 0
        } else return
        if (fileIndex !== index) openDirsFor(shown[fileIndex] && shown[fileIndex].path)
        scrollTo.current = { file: fileIndex, hunk: hunkIndex }
        setSelected(fileIndex)
        setHunkAt(hunkIndex)
      }

      useLayoutEffect(() => {
        const target = scrollTo.current
        if (!target || target.file !== index || target.hunk !== hunkAt) return
        scrollTo.current = null
        const root = paneRef.current
        if (!root) return
        const el = root.querySelector('[data-hunk="' + target.hunk + '"]')
        // 先回到顶部再量位置，避免上一文件残留的 scrollTop 让第一次测量落空
        root.scrollTop = 0
        if (el) {
          const rootRect = root.getBoundingClientRect()
          const elRect = el.getBoundingClientRect()
          root.scrollTop = Math.max(0, elRect.top - rootRect.top)
        }
        const main = root.closest && root.closest('.dsh-cj-diffmain')
        const list = main && main.querySelector('.dsh-cj-difffiles-list')
        const item = list && list.querySelector('.dsh-cj-difffile[data-active="1"]')
        if (list && item) {
          const listRect = list.getBoundingClientRect()
          const itemRect = item.getBoundingClientRect()
          if (itemRect.top < listRect.top) list.scrollTop -= listRect.top - itemRect.top
          else if (itemRect.bottom > listRect.bottom) list.scrollTop += itemRect.bottom - listRect.bottom
        }
      }, [index, hunkAt, mode])

      function renderDiffTree(node, depth) {
        const rows = []
        const dirs = sortedDiffDirs(node)
        for (let d = 0; d < dirs.length; d++) {
          const dir = dirs[d]
          const open = Boolean(needle) || !collapsed[dir.path]
          rows.push(h('button', {
            key: 'dir:' + dir.path,
            type: 'button',
            className: 'dsh-cj-diffdir',
            style: { paddingLeft: (10 + depth * 16) + 'px' },
            'aria-expanded': open ? 'true' : 'false',
            onClick: () => {
              if (needle) return
              setCollapsed((prev) => ({ ...prev, [dir.path]: !prev[dir.path] }))
            }
          },
            h('span', { className: 'dsh-cj-diffdir-mark', 'aria-hidden': 'true' }, open ? '▾' : '▸'),
            h('span', { className: 'dsh-cj-difffile-path' }, dir.name)
          ))
          if (open) {
            const nested = renderDiffTree(dir, depth + 1)
            for (let n = 0; n < nested.length; n++) rows.push(nested[n])
          }
        }
        const leaves = sortedDiffFiles(node)
        for (let f = 0; f < leaves.length; f++) {
          const item = leaves[f]
          rows.push(h('button', {
            key: 'file:' + item.index + ':' + (item.file.path || ''),
            type: 'button',
            className: 'dsh-cj-difffile',
            style: { paddingLeft: (34 + depth * 16) + 'px' },
            'data-active': item.index === index ? '1' : '0',
            title: diffFileLabel(item.file),
            onClick: () => {
              scrollTo.current = { file: item.index, hunk: 0 }
              setSelected(item.index)
              setHunkAt(0)
            }
          },
            h('span', { className: 'dsh-cj-diffstatus', 'data-status': item.file.status }, diffStatusLetter(item.file.status)),
            h('span', { className: 'dsh-cj-difffile-path' }, item.name),
            (item.file.additions || item.file.deletions)
              ? renderDiffStats(item.file, { compact: true, files: false })
              : null
          ))
        }
        return rows
      }

      let body = null
      if (loading) body = h('p', { className: 'dsh-cj-muted' }, t('diffLoading'))
      else if (error) {
        const stale = String(error).trim().toLowerCase() === 'not found'
        body = h('p', { className: 'dsh-cj-error' }, stale ? t('diffStale') : error)
      } else if (!files.length) body = h('p', { className: 'dsh-cj-muted' }, t('diffEmpty'))
      else {
        let pane = null
        if (!file) pane = h('p', { className: 'dsh-cj-muted dsh-cj-diff-empty' }, t('diffNoFile'))
        else if (file.binary) pane = h('p', { className: 'dsh-cj-muted dsh-cj-diff-empty' }, t('diffBinary'))
        else if (file.tooLarge) pane = h('p', { className: 'dsh-cj-muted dsh-cj-diff-empty' }, t('diffTooLarge'))
        else if (!file.hunks || !file.hunks.length) {
          pane = h('p', { className: 'dsh-cj-muted dsh-cj-diff-empty' }, t('diffNoHunks'))
        } else if (mode === 'split') {
          pane = hunkRows.map((rows, hi) =>
            h('div', { key: hi, 'data-hunk': String(hi) },
              hi > 0 ? h('div', { className: 'dsh-cj-hunk-gap' }, '…') : null,
              rows.map((row, ri) =>
                h('div', { key: ri, className: 'dsh-cj-dsplit' },
                  renderSplitCell(row.left, row.spans && row.spans.left, 'left'),
                  renderSplitCell(row.right, row.spans && row.spans.right, 'right')
                )
              )
            )
          )
        } else {
          pane = hunkRows.map((rows, hi) => {
            const lines = []
            if (hi > 0) lines.push(h('div', { key: 'gap', className: 'dsh-cj-hunk-gap' }, '…'))
            for (let ri = 0; ri < rows.length; ri++) {
              const row = rows[ri]
              if (row.left && row.left === row.right) {
                lines.push(renderUnifiedLine(row.left, null, 'c' + ri))
                continue
              }
              if (row.left) lines.push(renderUnifiedLine(row.left, row.spans && row.spans.left, 'l' + ri))
              if (row.right) lines.push(renderUnifiedLine(row.right, row.spans && row.spans.right, 'r' + ri))
            }
            return h('div', { key: hi, 'data-hunk': String(hi) }, lines)
          })
        }
        body = h('div', { className: 'dsh-cj-diffmain' },
          h('div', { className: 'dsh-cj-diff-narrow' },
            h(SelectField, {
              value: String(index),
              'aria-label': t('diffFiles'),
              style: { width: '100%' },
              options: visualFiles.map((item) => ({ value: String(item.index), label: diffFileLabel(item.file) })),
              onChange: (value) => {
                const next = Number(value)
                const nextFile = shown[next]
                openDirsFor(nextFile && nextFile.path)
                scrollTo.current = { file: next, hunk: 0 }
                setSelected(next)
                setHunkAt(0)
              }
            })
          ),
          h('aside', { className: 'dsh-cj-difffiles' },
            h('div', { className: 'dsh-cj-difffilter' },
              h(FieldInput, {
                value: filter,
                placeholder: t('diffFilter'),
                'aria-label': t('diffFilter'),
                onChange: (e) => applyFileFilter(e.target.value)
              }),
              filter
                ? h('button', {
                    type: 'button',
                    className: 'dsh-cj-difffilter-clear',
                    title: t('diffFilterClear'),
                    'aria-label': t('diffFilterClear'),
                    onClick: () => applyFileFilter('')
                  }, IconClose ? h(IconClose) : '×')
                : null
            ),
            h('div', { className: 'dsh-cj-difffiles-list' },
              shown.length
                ? renderDiffTree(diffTree, 0)
                : h('p', { className: 'dsh-cj-muted', style: { padding: '8px 10px' } }, t('diffNoFile'))
            )
          ),
          h('div', { className: 'dsh-cj-diffpane' },
            file
              ? h('div', { className: 'dsh-cj-diffpane-head', title: diffFileLabel(file) }, diffFileLabel(file))
              : null,
            h('div', { className: 'dsh-cj-diffpane-body', ref: paneRef }, pane)
          )
        )
      }

      return h('div', { className: 'dsh-cj-diffview' },
        h('div', { className: 'dsh-cj-diffview-bar' },
          h(Btn, {
            className: 'dsh-cj-btn-icon',
            icon: IconChevronLeft ? h(IconChevronLeft) : null,
            title: t('diffBack'),
            'aria-label': t('diffBack'),
            onClick: onClose
          }, IconChevronLeft ? null : t('diffBack')),
          h('div', { className: 'dsh-cj-diffview-title' },
            h('strong', { title }, title),
            h('span', null,
              metaBits.join(' · '),
              stats ? h('span', null, metaBits.length ? ' · ' : '', renderDiffStats(stats, { compact: true })) : null
            )
          ),
          h(DiffModeToggle, { t, value: mode, onChange: setMode }),
          h(Btn, {
            disabled: atStart,
            title: t('diffPrevHint'),
            icon: IconChevronLeft ? h(IconChevronLeft) : null,
            onClick: () => stepChange(-1)
          }, t('diffPrev')),
          h(Btn, {
            disabled: atEnd,
            title: t('diffNextHint'),
            iconEnd: true,
            icon: IconChevronRight ? h(IconChevronRight) : null,
            onClick: () => stepChange(1)
          }, t('diffNext'))
        ),
        data && data.truncated ? h('p', { className: 'dsh-cj-diff-note' }, t('diffTruncated')) : null,
        body
      )
    }

    function App({ t }) {
      const [tab, setTab] = useState('accounts')
      const [accounts, setAccounts] = useState([])
      const [activeId, setActiveId] = useState(null)
      const [busy, setBusy] = useState(false)
      const [scheme, setScheme] = useState('light')
      const [toast, setToast] = useState(null)
      const [settingsOpen, setSettingsOpen] = useState(false)
      const [diffId, setDiffId] = useState(null)
      const toastSeq = React.useRef(0)
      const closeSettings = useCallback(() => setSettingsOpen(false), [])

      const notify = useCallback((text, tone) => {
        toastSeq.current += 1
        setToast({
          id: toastSeq.current,
          text: String(text || ''),
          tone: tone === 'success' ? 'success' : 'error',
          holdMs: tone === 'success' ? 3000 : 6000
        })
      }, [])

      const clearToast = useCallback(() => setToast(null), [])

      const refreshAccounts = useCallback(async () => {
        const data = await api('/api/accounts')
        setAccounts(data.accounts || [])
        setActiveId(data.activeAccountId || null)
      }, [])

      // 启动时本地 API 可能尚未 listen：短重试；按 health.listenPort / 本地缓存解析基址
      useEffect(() => {
        let cancelled = false
        const run = async () => {
          const delays = [0, 400, 1000, 2000, 4000]
          let lastErr = null
          for (const ms of delays) {
            if (cancelled) return
            if (ms) await new Promise((r) => setTimeout(r, ms))
            try {
              await probeApiBase()
              if (cancelled) return
              await refreshAccounts()
              return
            } catch (e) {
              lastErr = e
            }
          }
          if (!cancelled && lastErr) {
            notify(
              (lastErr && lastErr.message) || String(lastErr) || '无法连接本地提交日志服务',
              'error'
            )
          }
        }
        run()
        return () => { cancelled = true }
      }, [refreshAccounts, notify])

      useEffect(() => { setDiffId(null) }, [tab, activeId])

      useEffect(() => {
        const sync = () => setScheme(detectScheme())
        sync()
        const mo = new MutationObserver(sync)
        mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-color-scheme', 'class'] })
        const mq = window.matchMedia('(prefers-color-scheme: dark)')
        if (mq.addEventListener) mq.addEventListener('change', sync)
        else if (mq.addListener) mq.addListener(sync)
        return () => {
          mo.disconnect()
          if (mq.removeEventListener) mq.removeEventListener('change', sync)
          else if (mq.removeListener) mq.removeListener(sync)
        }
      }, [])

      // 无官方 Toast 时的兜底：固定顶栏 + 定时关闭
      useEffect(() => {
        if (!toast || UiToast) return undefined
        const timer = setTimeout(clearToast, toast.holdMs || 4000)
        return () => clearTimeout(timer)
      }, [toast, clearToast])

      const activeAccount = accounts.find((a) => a.id === activeId) || null
      const activeMode = activeAccount && activeAccount.mode === 'local' ? 'local' : 'remote'

      const toastNode = toast
        ? (UiToast
          ? h(UiToast, {
              key: toast.id,
              text: toast.text,
              tone: toast.tone === 'success' ? 'success' : undefined,
              holdMs: toast.holdMs,
              onDone: clearToast
            })
          : (ReactDOM && ReactDOM.createPortal
            ? ReactDOM.createPortal(
                h('div', {
                  key: toast.id,
                  className: 'dsh-cj-toast-fallback',
                  'data-tone': toast.tone,
                  role: 'status'
                }, toast.text),
                document.body
              )
            : h('div', {
                key: toast.id,
                className: 'dsh-cj-toast-fallback',
                'data-tone': toast.tone,
                role: 'status'
              }, toast.text)))
        : null

      return h('div', { className: 'dsh-cj-root', 'data-scheme': scheme },
        h('style', null, CSS),
        toastNode,
        h('div', { className: 'dsh-cj-tabs', role: 'tablist' },
          TABS.map((item) =>
            h('button', {
              key: item.id,
              type: 'button',
              role: 'tab',
              className: 'dsh-cj-tab',
              'data-active': tab === item.id ? '1' : '0',
              'aria-selected': tab === item.id,
              onClick: () => {
                setSettingsOpen(false)
                setTab(item.id)
              }
            }, t(item.id))
          ),
          h('div', { className: 'dsh-cj-tabs-trail' },
            h('button', {
              type: 'button',
              className: 'dsh-cj-tab dsh-cj-tab-icon',
              'data-active': settingsOpen ? '1' : '0',
              title: t('settings'),
              'aria-label': t('settings'),
              'aria-haspopup': 'dialog',
              'aria-expanded': settingsOpen,
              onClick: () => setSettingsOpen(true)
            }, h(SettingsGlyph))
          )
        ),
        h(SettingsModal, {
          open: settingsOpen,
          t, busy, setBusy, notify,
          onClose: closeSettings
        }),
        h('div', { className: 'dsh-cj-body' },
          tab === 'accounts' && h(AccountsPage, {
            t, accounts, activeId, busy, setBusy, notify,
            onChanged: refreshAccounts
          }),
          tab === 'repos' && h(ReposPage, {
            t,
            accountId: activeId,
            accountMode: activeMode,
            accountDefaultBranch: (activeAccount && activeAccount.defaultBranch) || 'master',
            busy,
            setBusy,
            notify
          }),
          tab === 'commits' && h(CommitsPage, {
            t, accountId: activeId, busy, setBusy, notify,
            onOpenDiff: setDiffId
          }),
          tab === 'activity' && h(ActivityPage, {
            t, accountId: activeId, notify,
            onOpenDiff: setDiffId
          }),
          tab === 'logs' && h(LogsPage, { t, accountId: activeId, busy, setBusy, notify }),
          diffId && h(DiffView, {
            t,
            accountId: activeId,
            commitId: diffId,
            onClose: () => setDiffId(null)
          })
        )
      )
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, DICTIONARIES), 'commit-journal: dictionaries')
        const translate = ctx.locale.bind(NS)
        // Tab labels come from TABS zh/en via locale keys if present; fallback zh in render
        const t = (key) => {
          try { return translate(key) } catch { return DICTIONARIES.zh[key] || key }
        }

        ctx.slots.inject('sidebar.panellist', () =>
          ctx.slots.register(
            {
              name: 'sidebar.panellist',
              id: PANEL_ID,
              order: 25,
              label: () => translate('panelLabel'),
              locale: NS
            },
            PanelIcon
          )
        )

        ctx.slots.inject('main', () =>
          ctx.slots.register(
            { name: 'main', key: PANEL_ID, locale: NS },
            function CommitJournalMain() {
              return h(App, { t })
            }
          )
        )
      }
    }
  }
})

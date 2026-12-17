# awesome-dsh-plugin 条目核对

仓库：https://github.com/awesome-dsh-plugin/awesome-dsh-plugin  
当前文件：`data/plugins/yu-bobo__dsh-commit-journal.yml`

## 期望字段

```yaml
url: https://github.com/yu-bobo/dsh-commit-journal
name: yu-bobo/dsh-commit-journal
category: git
description:
  en: Sync commits from Codeup, GitLab, GitHub, or local git roots; Agent writes day/week/month work reports with heatmap, diffs, and achievements.
  zh: 从 Codeup / GitLab / GitHub 或本机 git 同步提交，Agent 一键写日/周/月报；含热力图、diff 与成就。
tarball: https://github.com/yu-bobo/dsh-commit-journal/releases/latest/download/dsh-commit-journal.tgz
```

## 发版后检查

1. `.\scripts\release.ps1 -PublishNpm`（或本地 `npm publish`）后，npm 上版本与 `package.json` 一致  
2. 打 `vX.Y.Z` tag 并 push，或 `.\scripts\release.ps1 -CreateGithubRelease`，确认 Release 附件名为 **`dsh-commit-journal.tgz`**  
3. 若一句话卖点有变，向上游 awesome 提 PR 更新 `description`  
4. 在 dsh-market / Discover 搜「日报」「周报」「commit」「heatmap」应能命中本包

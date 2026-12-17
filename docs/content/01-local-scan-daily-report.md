# 本机多目录扫描：3 步出昨天日报

适合：仓库都 clone 在本机几个根目录下，不想配 PAT，只想快速写日报。

## 安装

```sh
dsh plugin --profile web add dsh-commit-journal
```

重启 DSH → 侧栏「提交日志」。

## 步骤

1. **账号** → 新建 → 模式选「本地扫描」，根目录每行一个绝对路径（例如 `F:\work\projects`）  
2. **仓库** → 重新扫描 → 勾选要关注的仓与分支 →「同步关注（本地）」  
3. 对 Agent 说：

```text
先 list_accounts，用当前账号 sync_commits，再给我昨天的工作日报（get_period_report kind=day）。按提交正文里的功能点与影响范围改写，不要只列 commit 标题。
```

## 为什么比手翻 log 快

- 多根目录一次索引，按 sha 去重  
- 报告默认排除 merge，可按仓库 / 工单分组  
- 面板能点开单次提交看 diff，材料不够时再钻细节

插件： [dsh-commit-journal](https://www.npmjs.com/package/dsh-commit-journal)

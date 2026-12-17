# 增长与指标（DSH 百万下载）

口径：DSH 榜单 = **npm 官方 + npmmirror** 累计/周下载。安装请始终推广：

```sh
dsh plugin --profile web add dsh-commit-journal
```

GitHub / tarball 安装不计入 npm 周榜。

## 每周看板（人工）

| 指标 | 哪里看 | 备注 |
|------|--------|------|
| npm week / month | https://www.npmjs.com/package/dsh-commit-journal | 官方侧 |
| 镜像合计周榜 | https://www.dsh.so/rankings/ 或 https://cdn.dsh.so/data/npm-downloads.json | 进前 100 才有条目 |
| GitHub stars / issues | 本仓库 | 装不上、出不了报告优先修 |
| 内容触达 | 掘金 / 即刻 / 群转发 | 见 [content/](content/) |

真实激活信号（无遥测时靠反馈）：用户是否完成「首次同步」与「首次 `get_period_report`」。

## 品类词（检索占位）

中文：日报、周报、月报、云效、Codeup、提交日志、热力图  
英文：daily-report、standup、work-report、git-heatmap、contribution  

写进 `package.json` keywords、README、awesome 描述、Agent tool 说明，保持同一命题：**用真实提交写日周月报**。

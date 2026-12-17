# 没 clone 全仓库？跨仓提交材料照样齐

适合：GitLab 自建 / GitHub 组织下仓库很多，本地只 clone 了部分，却要按仓写周报或对一下「这周改了啥」。

## 安装

```sh
dsh plugin --profile web add dsh-commit-journal
```

## 做法

1. 远程账号选 **GitLab** 或 **GitHub**，填 PAT（GitLab：`read_api` + `read_repository`；GitHub 私有仓 classic `repo` 或 fine-grained Contents: Read）  
2. 可选填 Group / Org 缩小范围  
3. 关注真正相关的仓与分支，增量同步即可——**不必**为了写报告把仓库都 clone 下来  
4. 需要看某次改动时，在提交列表点开 **按需 diff**（不落本地库）

## 提示词

```text
查本周各仓库提交，get_period_report kind=week，groupBy=repo；有工单号的用 groupBy=ticket。输出保留具体改动点与影响范围。
```

## 和「只靠 GitHub Insights」的差别

Insights 看活跃趋势；本插件面向 **汇报材料**：过滤 merge、作者别名、多账号合并、Agent 改写日周月报。

插件： [dsh-commit-journal](https://www.npmjs.com/package/dsh-commit-journal)

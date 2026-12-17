# 云效 Codeup：用真实提交写周报

适合：团队在阿里云云效 / Codeup，每周要交周报，仓库多、不一定都 clone。

## 安装

```sh
dsh plugin --profile web add dsh-commit-journal
```

## 配置

1. 账号 → 新建 → **远程拉取** → **Codeup**  
2. 中心版填 organizationId + PAT（代码仓库 / 提交只读；建议代码组、分支只读）  
3. 仓库刷新 → 关注相关仓与分支 →「同步关注」  
4. 设置里可填「作者别名」，多邮箱合成自己的周报

## 对 Agent

```text
list_accounts 后 sync_commits，再 get_period_report kind=week。按仓库分组，保留功能点与影响范围；出勤对照保留。
```

多账号（公司 Codeup + 个人 GitHub）可先 `list_accounts`，再传 `accountIds` 合成一份。

## 卖点

- 未 clone 也能拉提交材料  
- 周报带法定工作日出勤对照（中国节假日）  
- 活跃热力图可复制 Markdown 发到团队群

插件： [dsh-commit-journal](https://www.npmjs.com/package/dsh-commit-journal)

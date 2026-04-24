# 稳定性基线

本项目以“稳定性优先”交付，以下基线在任何功能开发前必须满足。

## 技术与目录基线

- 数据库：`Prisma + SQLite`（`DATABASE_URL=file:./dev.db`）。
- 存储目录：
  - 私有：`data/private`
  - 公有：`data/public`
- 状态机：
  - 资产状态：`pending/published/rejected`
  - 用户角色：`user/admin`

## 可回滚策略

- 迁移前必须执行数据库备份：
  - `bash scripts/db-backup.sh dev.db backups`
- 回滚时使用最近备份恢复：
  - `bash scripts/db-restore.sh backups/<file>.db dev.db`

## 质量门禁

- 必须通过：
  - 核心路径验收（上传、审核、公开可见、下载计数、权限隔离）
  - `pending/rejected` 不得出现在公开列表
  - 非管理员调用审核接口必须返回 `403`
- 必须具备：
  - 上传文件类型和大小限制
  - 路径穿越保护
  - 关键失败路径日志（上传、审核、下载）

# 数据迁移与回滚流程

## 常规迁移

1. 备份数据库：
   - `bash scripts/db-backup.sh dev.db backups`
2. 生成并执行迁移：
   - `npm run prisma:migrate -- --name <migration_name>`
3. 验证核心查询：
   - 上传列表查询
   - 审核查询
   - 公共列表查询

## 回滚步骤

1. 停止应用进程。
2. 选择最近可用备份。
3. 恢复数据库：
   - `bash scripts/db-restore.sh backups/<file>.db dev.db`
4. 重启应用并执行 smoke 测试。

## 变更约束

- 涉及状态机、权限字段、路径映射的迁移必须先备份再执行。
- 不允许在未备份时直接修改生产数据库。

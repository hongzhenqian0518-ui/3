# AssetShare

公司内部素材共享平台（0->1 实现版）。

## 快速开始

1. 安装 Node.js 18+
2. 安装依赖：
   - `npm install`
3. 准备环境变量：
   - `cp .env.example .env`
4. 生成 Prisma Client 和迁移：
   - `npm run prisma:generate`
   - `npm run prisma:migrate -- --name init`
5. 启动开发：
   - `npm run dev`

## 稳定性脚本

- 数据库备份：`npm run db:backup`
- 数据库恢复：`npm run db:restore -- backups/<file>.db dev.db`
- 重置并注入种子数据：`npm run db:reset-seed`
- 基础 smoke 检查：`npm run smoke`

稳定性基线说明见：`docs/stability-baseline.md`。
迁移与回滚流程见：`docs/migration-rollout.md`。
发布门禁见：`docs/release-gate.md`。

## 文档回看检查点

每个阶段开发后，按下面顺序回看文档，避免需求漂移：

1. 业务规则：`prds/prds.md`
2. 技术实现：`prds/development.md`
3. UI 规范：`prds/ui.md`

更细分的回看清单见：`docs/doc-checkpoints.md`。

## 验收清单

见 `docs/acceptance-checklist.md`。
# lingger
# 3

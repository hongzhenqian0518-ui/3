# 文档回看检查点

## Phase 0 - 初始化
- 回看 `prds/prds.md`：技术栈要求与本地存储约束。
- 回看 `prds/development.md`：不造轮子依赖和 Node 版本要求。
- 回看 `prds/ui.md`：组件清单（Navigation/Input/Card/Dialog/Form）。

## Phase 1 - 数据模型与鉴权
- 回看 `prds/development.md`：`Asset/User/Favorite` 模型字段。
- 回看 `prds/prds.md`：管理员角色入口语义。

## Phase 2 - 上传
- 回看 `prds/prds.md`：`.ai` 必须附预览图，上传后 pending。
- 回看 `prds/development.md`：缩略图生成与文件目录规范。
- 回看 `prds/ui.md`：上传表单校验与反馈。

## Phase 3 - 公共浏览
- 回看 `prds/prds.md`：公共接口仅 `published` 可见。
- 回看 `prds/ui.md`：筛选条和 4 列卡片网格。

## Phase 4 - 详情与下载
- 回看 `prds/prds.md`：详情元数据 + SVG/AI/PNG 下载按钮。
- 回看 `prds/ui.md`：Dialog 结构和信息布局。

## Phase 5 - 个人主页
- 回看 `prds/prds.md`：我的上传/我的收藏双 Tab。
- 回看 `prds/ui.md`：状态 Badge 颜色与视觉语义。

## Phase 6 - 审核
- 回看 `prds/prds.md`：管理员审核入口。
- 回看 `prds/development.md`：private -> public 文件迁移。
- 回看 `prds/ui.md`：通过/拒绝操作按钮。

## Phase 7 - 验收
- 回看 `prds/prds.md`：核心业务规则是否全部覆盖。
- 回看 `prds/development.md`：部署前置条件与运行环境要求。

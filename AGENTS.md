# MindGap 协作规则

- 代码按 `web-project/src/shell/`、`timeline/`、`courseware/`、`notes-code-ai/` 和 `harmony-project/` 分工。先读模块的 README 和同类实现。跨模块改动在 PR 中写明原因并请相应负责人审核。
- Web 沿用 Vue 3、TypeScript 严格模式和 Pinia。组件使用 `<script setup lang="ts">`，Vue 和 TS 文件首行用中文说明职责，变量、函数和文件名用英文。用相对路径导入，复用公共组件和 CSS 变量。
- 数据保存在本机当前用户名下。用 Pinia 持久化和现有 IndexedDB 课件存储，保持空白新用户流程。持久化字段变化时同步快照校验、迁移和鸿蒙模型。
- 提交前在 `web-project/` 运行 `npm run check`。界面修改另跑 `node tests/desk.browser.mjs`，记录 375、768、1280 三档宽度和深浅主题的检查结果。阅读器改动另跑课件浏览器流程，双端共享逻辑改动另跑鸿蒙对照。
- 每个任务走对应的 Issue 和 PR。标题使用 `类型(范围): 中文说明`，PR 写明关联任务、验证和 AI 使用情况。

详细要求见 [代码规范](docs/规范/代码规范.md)、[设计规范](docs/规范/设计规范.md) 和 [GitHub 协作流程](docs/GitHub协作流程.md)。

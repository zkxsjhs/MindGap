<!-- 由 web-project/scripts/sync-ai-rules.mjs 根据 AGENTS.md 生成，供 GitHub Copilot 读取。请修改 AGENTS.md 后重新生成，不要直接改这里。 -->

# 知台 StudyDock · AI 协作规则

这是写给所有 AI 编程工具（以及使用它们的组员）的项目规则，是小组唯一的规则来源。Claude Code 通过 CLAUDE.md 引入本文件；Copilot、Trae、通义灵码、Gemini 读取的副本由脚本从本文件生成，不要单独修改副本。更细的规定在 docs/规范/设计规范.md 和 docs/规范/代码规范.md。

## 1. 项目是什么

- 双端大学生学习台。Web 端在 web-project/（Vue 3 + TypeScript + Vite + Pinia + Vue Router），鸿蒙端在 harmony-project/（ArkTS）。
- 功能范围固定为七项：番茄钟、内接 AI、课程表与导出、代码库、课件阅读器、笔记、鸿蒙服务卡片。不新增功能、页面或依赖，除非组长在 issue 里同意。
- 数据只存在用户本机：小数据经 Pinia store 的 persist 插件存 localStorage，课件文件存 IndexedDB。没有后端和账号。初始数据为空，课程、课件、笔记、代码都由用户创建，不要加入预设演示数据。
- AI 使用 OpenAI 兼容接口，Key 由用户在设置页填写，只存浏览器；浏览器跨域受限时走本机转发 web-project/server/aiProxy.mjs。

## 2. 开工前

1. 确认这次任务属于哪个子项目：Web 代码按负责人分成 web-project/src/ 下的四个文件夹（shell、timeline、courseware、notes-code-ai），鸿蒙端是 harmony-project/。每个文件夹里的 README.md 写明负责人、范围和对外接口，任务细节见 分工任务书/ 里本人的 PDF 和 docs/分工计划.md。
2. 只改本人模块文件夹里的文件。可以导入别的模块导出的函数和组件，但不要修改它们；要动别人的文件或“公共文件”（见第 7 节）时，在 PR 描述里写明原因，由对应负责人或组长审核。
3. 动手前先读要改的文件和它旁边的同类实现，按现有写法来。不要引入新的依赖、UI 库、CSS 框架或状态管理方案。
4. 需求不清楚就先问人，不要猜着补功能。一次只做一件事，不顺手重命名、重排或格式化无关文件。

## 3. 硬性规则（标“检查”的由 CI 自动拦截）

Web 组件与代码

- 组件一律 `<script setup lang="ts">`，每个 .vue / .ts 文件第一行用一句中文注释说明职责。（检查）
- TypeScript 严格模式，禁止 any（检查），禁止 @ts-ignore；确需绕过时用 @ts-expect-error 并写原因。
- 业务计算写成本模块 core/ 下的纯函数，并在本模块 tests/ 里配 vitest 单测；组件只负责展示和交互。
- 状态放在本模块 stores/ 的 Pinia store 里；页面和组件不直接读写 localStorage。（检查）
- 网络请求只出现在 notes-code-ai/ai/ 和阅读内核 courseware/reader-core/。（检查）
- v-html 只能渲染 renderMarkdown() 或 highlight() 的结果。（检查）
- 改了会被保存的数据结构：同时改 shell/types/models.ts、shell/plugins/snapshot.ts 的样本，必要时在 shell/plugins/migrate.ts 写迁移并升级 SNAPSHOT_VERSION；再把 models.ts 原样复制到鸿蒙 Models.ets。
- 单个组件超过 400 行要拆成子组件或组合式函数，超过 900 行 CI 报错。

界面与样式

- 颜色只用 shell/styles/tokens.css 里的变量（检查）。需要新颜色时先在 tokens.css 同时补浅色和深色两套值。
- 字体用 var(--font-ui) / var(--font-num) / var(--font-code)（检查）；圆角用 var(--r-*)，阴影用 var(--shadow-*)。
- 先复用 shell/components/base/ 的组件（BaseModal、PopMenu、TagInput、ListPager、StudyIcon）、shell/services 里的 toast / toastUndo / confirmDialog、notes-code-ai/services 里的 openAi，以及 base.css 的类（.btn .card .chip .seg .field .tag .badge .empty .page-head 等）。不要另写一套按钮、弹窗、提示条或图标。
- 荧光黄 --marker 只用来标记“现在”：当前节课、当前页、正在计时。
- 每个页面在 375、768、1280 三种宽度下不能横向溢出，深色主题下文字清晰可读。
- 每个列表都有空状态；表单有校验和就近的错误提示；删除要能撤销（toastUndo）或先确认（confirmDialog）。
- 只有图标的按钮必须有 aria-label；键盘能操作所有功能，焦点可见。
- 界面文案用简体中文：按钮以动词开头并说清结果（“保存修改”“添加课程”），不用“提交”“确定”这类空话；不用全大写、不在按钮文字后加箭头、不用 emoji 装饰；错误提示说明原因和下一步。

鸿蒙端

- ArkTS 严格类型。Models.ets 必须与 web 的 models.ts 字段一致；ets/core/ 与 Web 各模块 core/ 里的同名函数同源（课表、计时、查询、导出等），改一端要同步另一端，并更新 shared/test-cases.json 后运行对照脚本。
- 不提交 local.properties、签名文件（.p12 .cer .p7b）、oh_modules、build 目录。

安全

- 不把 API Key、签名、手机号、本机绝对路径写进代码、测试、文档或提交（检查）。不用 VITE_ 变量存放密钥（检查）。
- 不要绕过 aiProxy.mjs 的同源和目标地址校验。

## 4. 提交前必须通过

在 web-project 目录运行 `npm run check`；用 Windows 便携包的同学双击根目录的 4-提交前检查.cmd。它依次检查格式、ESLint、类型、单元测试、项目规范和 AI 规则副本。

- 改了界面：再运行 `node tests/desk.browser.mjs <开发地址>`，并在 PR 里附 375 和 1280 宽度、浅色和深色的截图。
- 改了阅读器：运行 `node tests/workspace.browser.mjs <开发地址>`。
- 改了鸿蒙共享逻辑：运行 `node scripts/harmony-core-check.mjs`。
- 不要删除、跳过或放宽已有测试来让检查通过。确实需要改测试时，在 PR 里说明原因。

## 5. 提交与 PR

- 分支：`feat/<模块文件夹>-<姓名拼音>`，例如 feat/courseware-zhangsan；鸿蒙端用 harmony。
- 提交信息和 PR 标题：`类型(范围): 中文说明`。类型用 feat、fix、refactor、style、test、docs、chore；范围用 shell、schedule、home、focus、library、reader、notes、snippets、ai、settings、harmony、docs、ci。PR 用 Squash 合并，标题就是 main 上的提交信息。（检查）
- 每个任务对应一个 GitHub issue，标题以编号开头（如“R-01 拆分阅读页和课件库”）。一个 PR 只做一件事，按 PR 模板填写：关联任务（Closes #编号）、改了什么、怎么验证、AI 使用（工具、AI 生成的部分、人工修改的部分）。（检查）
- AI 使用情况只写在 PR 描述里，每周的开发周报会自动汇总；不要为了记录去改 AI-USAGE.md。
- 进展、问题和与别人约定的接口写在对应 issue 或 PR 的评论里，让开发过程留在 GitHub 上。完整流程见 docs/GitHub协作流程.md。

## 6. AI 工作方式

- 回答、注释、提交说明用中文；变量、函数、文件名用英文。
- 不生成假数据、假接口或空函数占位。做不完的部分如实写在 PR 里，不要伪装成已完成。
- 写完先自查：运行检查命令，从头读一遍自己的 diff，确认没有改到别人负责的目录。
- 不确定某个规则怎么用时，照着仓库里已有的同类代码写，并在回复里说明。

## 7. 目录速查

| 文件夹 | 负责人 | 内容 |
| --- | --- | --- |
| web-project/src/shell | 成员 1（组长） | 外壳与公共部分：App、路由、样式与设计令牌、基础组件、全局搜索、设置页、持久化插件、类型、提示与备份 |
| web-project/src/timeline | 成员 2 | 课程表、今日首页、番茄钟专注，以及课表、计时、统计的纯函数 |
| web-project/src/courseware | 成员 3 | 课件库、阅读页、阅读内核 reader-core（Web 与鸿蒙共用） |
| web-project/src/notes-code-ai | 成员 4 | 笔记、代码库、AI 助手与服务商、Markdown 与代码高亮 |
| harmony-project | 成员 5 | 鸿蒙 ArkTS 源码与服务卡片 |
| web-project/server | 成员 4 | 本机 AI 转发 |
| web-project/tests | 成员 1 | 跨模块的浏览器流程测试 |
| shared | 成员 1、5 | 双端数据契约、测试用例、AI 提示词（成员 4）、示例课件 |

每个模块文件夹内部结构相同：views/ 页面、components/ 组件、core/ 纯函数、stores/ 状态、services/ 浏览器能力、composables/ 组合式函数、tests/ 单元测试。

公共文件（改动需组长审核）：web-project/src/main.ts、shell/types/models.ts、shell/styles/、shell/components/base/、shell/router/、shell/plugins/、shared/mock/seed.json、package.json、.github/、AGENTS.md 及 docs/规范/。

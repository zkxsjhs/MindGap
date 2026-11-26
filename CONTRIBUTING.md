# 小组协作

五个人分别负责一个子项目（见 [docs/分工计划.md](docs/分工计划.md)），每人用自己的 AI 工具开发。为了让结果看起来像一个人写的，所有人和所有 AI 都遵守同一份规则 [AGENTS.md](AGENTS.md)，细则见 [设计规范](docs/规范/设计规范.md) 和 [代码规范](docs/规范/代码规范.md)。规则能自动检查的部分由 CI 把关。

## 一次改动的流程

1. 在 GitHub Issues 找到自己的任务（组长运行“初始化任务”工作流后已建好，标题以编号开头，例如“R-01 拆分阅读页和课件库”），分配给自己。新任务用“任务”模板创建。
2. 拉取最新的 main，建分支 `feat/<模块文件夹>-<姓名拼音>`，例如 `feat/courseware-lisi`（鸿蒙端用 `harmony`）。
3. 让 AI 动手前，确认它读到了规则（见下一节）。提示词里写清编号、要改的文件和验收标准。
4. 小步提交。提交信息写成 `类型(范围): 中文说明`，例如 `refactor(reader): 拆出阅读工具栏组件`。
5. 提交前在 web-project 运行 `npm run check`，或双击根目录的 `4-提交前检查.cmd`，全部通过才推送。
6. 推送后发 PR：标题写成和提交信息相同的格式，“关联任务”写 `Closes #编号`，“AI 使用”写清工具和人工修改的部分。“PR 规范”检查会核对这几项，CODEOWNERS 会自动请对应目录的负责人审阅。
7. 至少一位其他组员审阅通过、CI 全部通过后，用 Squash merge 合并。
8. 合并后 issue 自动关闭。每周一的开发周报会汇总这一周的 PR 和使用的 AI 工具，周会上在周报下面评论。完整说明见 [GitHub 协作流程](docs/GitHub协作流程.md)。

## 各 AI 工具从哪里读规则

规则只在 AGENTS.md 里改。改完在 web-project 运行 `npm run sync:ai-rules`，把生成的副本一起提交；CI 会检查副本是否过期。

| 工具 | 读取的文件 | 需要做的事 |
| --- | --- | --- |
| Claude Code | CLAUDE.md（第一行引入 AGENTS.md） | 无 |
| OpenAI Codex | AGENTS.md | 无 |
| Cursor | AGENTS.md | 无 |
| GitHub Copilot | .github/copilot-instructions.md | 无 |
| Trae | .trae/rules/project_rules.md | 无 |
| 通义灵码 | .lingma/rules/studydock.md | 在灵码的规则设置里把它设为“始终生效” |
| Gemini CLI | GEMINI.md | 无 |
| 只能对话的工具（网页版 Kimi、DeepSeek、豆包等） | 不会自动读取 | 每次新对话先粘贴 AGENTS.md 全文，再粘贴要改的文件；生成的代码同样要通过检查 |

第一次使用时可以问 AI：“按这个仓库的 AGENTS.md，成员 X 可以修改哪些目录？提交前要运行什么？”能答对说明规则已生效。

## 公共文件与冲突

- 公共文件（类型、全局样式、基础组件、路由、persist 插件、package.json、.github、规则文档）由组长负责。其他人要改时先开 issue 说明，PR 请组长审阅。
- 每天开工前先 `git pull --rebase origin main`，减少冲突。
- 解决冲突时保留双方的改动，解决后重新运行 `npm run check`。
- 不新增 npm 依赖。便携包里的离线依赖要整体重打，确实需要时由全组讨论。

## 贡献记录

Git 作者使用本人真实配置。小组在分工表中记录每个人参与的设计、实现、验证和讲解，以及实际工作占比，并给出对应的提交或 PR。AI 生成的内容计入 AI-USAGE.md，答辩时每个人要能讲清自己负责的代码。签名文件、个人 SDK 路径、API Key 只保留在本机。

# notes-code-ai · 笔记、代码库与 AI 助手

**负责人：成员 4**　任务书：`分工任务书/成员4-笔记代码库与AI.pdf`

笔记、代码片段，以及全站共用的 AI 助手。

| 文件夹                     | 内容                                                                 |
| -------------------------- | -------------------------------------------------------------------- |
| views/                     | NotesView 笔记、SnippetsView 代码库                                  |
| components/notes/          | 笔记编辑器、Markdown 预览、插入引用                                  |
| components/snippets/       | 代码编辑框、代码块、片段详情、片段表单                               |
| components/ai/             | AI 抽屉、写入前确认、设置页里的 AI 连接表单                          |
| ai/                        | 服务商预设、OpenAI 兼容请求、体验模式、提示词装配                    |
| core/                      | 笔记引用与 Markdown 渲染、纯文本摘要、AI 材料整理、从回答中提取 JSON |
| services/                  | aiBus（openAi 入口）、highlight 代码高亮、markdown 渲染              |
| composables/useTextEdit.ts | 文本框编辑助手（加粗、列表续写、缩进）                               |
| stores/                    | notes 笔记、snippets 代码片段、ai 对话记录                           |
| tests/                     | AI 请求与安全校验、编辑器和引用渲染的单元测试                        |

相关文件不在本文件夹：`web-project/server/aiProxy.mjs`（本机 AI 转发）、`shared/prompts/`（14 个 AI 任务的提示词）。

**别的模块会用到的**：`services/aiBus` 的 `openAi(任务, 类型, 材料, 自动发送)`（阅读页、课程表导入都在用），`stores/notes`、`stores/snippets`。改 `openAi` 的参数前先在群里说。

只运行本模块的测试：在 web-project 执行 `npx vitest run src/notes-code-ai`。

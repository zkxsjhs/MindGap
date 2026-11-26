# 知台 StudyDock

面向大学生的本地学习书桌：课程表、番茄钟专注、课件阅读、笔记、代码库和自己连接的 AI 放在同一个页面里，鸿蒙端另有桌面服务卡片。

**当前状态**　Web 端可以运行、测试和构建。鸿蒙端已有共享阅读器、原生阅读页和与 Web 同源的业务逻辑，**还没有实际编译过**，需要成员 5 合入小组的 Stage 工程后在 DevEco 和模拟器里验证。

## 五个部分

代码按负责人分成五个文件夹，每个文件夹里的 `README.md` 列出具体文件和对外接口。每个人的优化任务写在 `分工任务书/` 里对应的 PDF 中。

| 部分 | 负责人 | 文件夹 | 任务书 |
| --- | --- | --- | --- |
| 外壳与公共部分 | 成员 1（组长） | `web-project/src/shell/` | `分工任务书/成员1-组长-外壳与公共部分.pdf` |
| 课程表、今日与专注 | 成员 2 | `web-project/src/timeline/` | `分工任务书/成员2-课程表今日与专注.pdf` |
| 课件库与阅读器 | 成员 3 | `web-project/src/courseware/` | `分工任务书/成员3-课件库与阅读器.pdf` |
| 笔记、代码库与 AI | 成员 4 | `web-project/src/notes-code-ai/` | `分工任务书/成员4-笔记代码库与AI.pdf` |
| 鸿蒙端与服务卡片 | 成员 5 | `harmony-project/` | `分工任务书/成员5-鸿蒙端与服务卡片.pdf` |

四个 Web 文件夹仍是同一个 Vue 项目，一起运行、一起构建。模块之间的依赖和公共文件的审核规则见 [AGENTS.md](AGENTS.md) 第 7 节，完整分工和时间安排见[分工计划](docs/分工计划.md)。

## 运行

**Windows 便携包**：双击 `1-启动知台.cmd`，浏览器打开 http://127.0.0.1:4188/ 。改代码用 `2-开发模式.cmd`（http://127.0.0.1:5188/ ，保存即刷新），改完用 `3-重新构建.cmd` 更新成品，提交前用 `4-提交前检查.cmd`。便携包自带 Node.js 24.18.0 和全部依赖，不需要联网安装。

**已安装 Node.js 22.12+（22 系列）或 24+ 时**：

```sh
cd web-project
npm ci
npm run dev
```

首次打开是一张空白书桌：没有预设课程，首页的「开始使用知台」会带你依次设置开学日期和作息、添加课程、导入课件、连接 AI。课件、笔记、代码和 API Key 只保存在当前浏览器。

## 连接 AI

在「设置 → AI 连接」选择服务商（DeepSeek、通义千问、智谱、Kimi、硅基流动、OpenAI、本机 Ollama 或任何 OpenAI 兼容服务），粘贴自己的 API Key，点「测试并保存」。浏览器直连被跨域拦截时，便携启动器和开发服务器自带的本机转发（[aiProxy.mjs](web-project/server/aiProxy.mjs)）会自动接手，Key 不落盘、不打印。没有 Key 也可以开启「体验模式」，用本机生成的示例回答试用全部 AI 功能。仓库里没有任何密钥，也不要把自己的 Key 写进代码或提交。

## 页面与功能

| 页面或入口 | 所属部分 | 可执行的学习任务 |
| --- | --- | --- |
| 今日 | 成员 2 | 新手引导、今天的课程时间轴（当前节高亮、距下课剩余时间）、番茄钟、继续阅读、最近笔记 |
| 专注 | 成员 2 | 大号计时环、任务名与课程关联、25+5 / 45+10 等预设、全屏和空格键控制，记录筛选、撤销删除、7/30 天图表与课程分布 |
| 课程表 | 成员 2 | 开学日期与作息模板、点空格子直接加课、多时段与单双周、冲突提示、课程详情、文本或 AI 导入，导出 ICS、CSV、横版图片或手机壁纸 |
| 课件库和阅读页 | 成员 3 | 拖拽批量导入 PDF/PPTX、封面缩略图、按课程筛选、阅读进度；阅读页翻页、缩放、全文搜索、缩略图栏、全屏、本页笔记侧栏和 AI 菜单 |
| 笔记 | 成员 4 | 双栏布局、自动保存、Markdown 工具栏、待办清单、编辑 / 分栏 / 预览，插入课件页或代码引用，置顶、标签、导出 .md、AI 总结 / 提纲 / 自测题 / 润色 |
| 代码库 | 成员 4 | 带行号和实时高亮的代码输入框、自动识别语言、从文件导入，收藏、复制笔记引用、下载源文件，AI 讲解 / 注释 / 找问题 / 复杂度分析 |
| AI 助手与连接表单 | 成员 4 | 右侧抽屉对话，材料可逐项取消，回答支持 Markdown 和代码高亮，可停止、重试、重新生成；写入类结果先预览再确认 |
| 设置、全局搜索、备份 | 成员 1 | 学习偏好、浅色 / 深色主题、备份与恢复；Ctrl+K 搜索并跳转；删除均可撤销；手机端底部标签栏 |
| 鸿蒙桌面卡片 | 成员 5 | 计划显示下一节课和今日专注，点击进入应用；原工程接入和桌面实测待完成 |

## 目录

```
StudyDock/
├── 1-启动知台.cmd … 4-提交前检查.cmd   Windows 便携入口
├── 先读我.txt                          便携包使用说明
├── 分工任务书/                         五位成员各自的优化任务 PDF
├── AGENTS.md                           所有 AI 工具共用的项目规则（CLAUDE.md、GEMINI.md 等是入口或副本）
├── CONTRIBUTING.md、AI-USAGE.md        协作流程与各 AI 工具读取规则的位置、AI 使用说明
├── .github/                            CI、PR 规范检查、任务初始化、每周开发周报、PR 与 issue 模板
├── docs/
│   ├── 分工计划.md                     五人分工、可优化点编号、时间安排
│   ├── GitHub协作流程.md               用 issue、PR、周报和版本记录开发过程
│   ├── RUN.md                          标准 Node/npm 的开发、测试、部署步骤
│   ├── 阅读器与鸿蒙接入.md             阅读内核原理、ArkWeb 调用接口、DevEco 接入步骤
│   └── 规范/                           设计规范、代码规范
├── web-project/
│   ├── src/shell、timeline、courseware、notes-code-ai   四个 Web 部分
│   ├── server/                         本机 AI 转发
│   ├── tests/                          跨模块的浏览器流程测试
│   ├── scripts/                        规范检查、AI 规则同步、阅读器构建、鸿蒙对照脚本
│   ├── reader-assets/                  独立阅读器的页面模板
│   └── dist/、dist-reader/             已构建的网站和独立阅读器
├── harmony-project/                    鸿蒙 ArkTS 源码、Hypium 用例、rawfile 离线资源
├── shared/                             双端数据契约、测试样本、AI 提示词、示例课件
└── portable/                           便携 Node.js、离线依赖、启动与工作台脚本
```

## 协作与开发记录

开发过程记录在 GitHub 上：每个任务是一个 issue（组长运行“初始化任务”工作流后按任务书自动建好），每次改动是一个 PR，并通过 `Closes #编号` 关联任务。每周一自动生成开发周报，按模块汇总合并的 PR、用到的 AI 工具和里程碑进度。步骤见 [GitHub 协作流程](docs/GitHub协作流程.md)。

五个人用不同的 AI 工具，都遵守同一份规则 [AGENTS.md](AGENTS.md)：Claude Code、Codex、Cursor、Copilot、Trae、通义灵码、Gemini 会自动读取它或它的副本（见 [CONTRIBUTING.md](CONTRIBUTING.md)），细则见[设计规范](docs/规范/设计规范.md)和[代码规范](docs/规范/代码规范.md)。能自动检查的规则由 CI 和“PR 规范”检查把关，不通过不能合并。

## 检查、构建与部署

在 `web-project/` 执行 `npm run check`（便携包双击 `4-提交前检查.cmd`）：依次检查格式、ESLint、类型、单元测试、项目规范和 AI 规则副本，GitHub Actions 会做同样的检查。只测自己的部分可以用 `npx vitest run src/<文件夹名>`。

`npm run build` 生成 `dist/`，整个目录放到任意静态站点即可，hash 路由支持子目录。独立阅读器用 `npm run build:reader` 构建、`npm run sync:harmony` 同步到鸿蒙 rawfile。详细步骤见 [RUN.md](docs/RUN.md)，鸿蒙接入见 [harmony-project/README.md](harmony-project/README.md) 和[阅读器与鸿蒙接入](docs/阅读器与鸿蒙接入.md)。

## 已知问题

- 扫描版 PDF 的图片文字需要 OCR，当前只能提取课件里已有的文字。PPTX 的复杂图表、动画和媒体用占位显示。
- 部署到纯静态站点（例如 GitHub Pages）时没有本机转发，只能使用允许浏览器跨域访问的模型服务或本机 Ollama。
- 清除站点存储会删掉用户资料；换浏览器、端口或设备会进入不同的本地空间。
- 鸿蒙原生页面、PDF worker、服务卡片、签名与 x86 模拟器都还需要 DevEco 实测。

## 小组与许可

组号【】，组长【】，阶段验收日【】，最终截止 2027-01-04。成员姓名和 GitHub 用户名填在[分工计划](docs/分工计划.md)的表格里。需求文档、开发日志、课程验收清单和答辩材料放在单独的课程文档包里。

项目原创代码、图标与示例课件使用 [MIT 许可证](LICENSE)。第三方依赖保留各自的许可证：Web 依赖的许可原文随依赖安装在 `web-project/node_modules/<包名>/`，独立阅读器的声明在 `harmony-project/entry/src/main/resources/rawfile/reader/reader-resources/THIRD_PARTY_NOTICES.txt`，便携 Node.js 的许可证在 `portable/NODE-LICENSE.txt`。

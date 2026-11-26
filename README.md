# 知台 StudyDock

面向大学生的本地学习书桌。课后打开一份课件，在同一页开始专注、提问和写笔记。期末从笔记回到原页，也能跟随引用找到当时的代码。

![知台桌面首页](web-project/screenshots/home-1280.png)

**当前交付**　Web 学习流程可运行，静态部署文件由 Vite 生成。鸿蒙侧已准备共享阅读器、原生阅读页和可移植业务逻辑，**未经实际编译**。小组已创建的 Stage 原工程和 FocusCard 需要合入后，由组员用 DevEco 和模拟器验收。远程仓库、正式线上地址和阶段验收结论待组员填写。

## 本地运行

环境为 Node.js 22.12+（22 系列）或 24+、npm 和现代浏览器。开发机实测 Node 24.18.0、npm 11.21.2。Windows PowerShell 遇到 npm 脚本执行策略限制时可用 npm.cmd。

```sh
cd web-project
npm install
npm run dev
```

打开终端打印的地址。首次打开是一张空白书桌：没有预设课程，首页的「开始使用知台」会带你依次设置开学日期和作息、添加课程、导入课件、连接 AI。课件、笔记、代码和 API Key 只保存在当前浏览器。

AI 由用户自己连接：在「设置 → AI 连接」选择服务商（DeepSeek、通义千问、智谱、Kimi、硅基流动、OpenAI、本机 Ollama 或任何 OpenAI 兼容服务），粘贴自己的 API Key，点「测试并保存」。浏览器直连被跨域拦截时，便携启动器和开发服务器自带的本机转发会自动接手。没有 Key 也可以开启「体验模式」，用本机生成的示例回答试用全部 AI 功能。

## 页面与功能

| 页面或入口 | 可执行的学习任务 |
| --- | --- |
| 今日 | 新手引导、今天的课程时间轴（当前节高亮、距下课剩余时间）、番茄钟、继续阅读、最近笔记 |
| 专注 | 大号计时环、任务名与课程关联、25+5 / 45+10 等预设、全屏和空格键控制，记录筛选、撤销删除、7/30 天图表与课程分布 |
| 课程表 | 开学日期与作息模板、点空格子直接加课、多时段与单双周、冲突提示、课程详情（关联课件 / 笔记 / 代码 / 专注时长）、文本或 AI 导入，导出 ICS、CSV、横版图片或手机壁纸 |
| 课件库和阅读页 | 拖拽批量导入 PDF/PPTX、封面缩略图、按课程筛选、阅读进度；阅读页翻页、缩放、全文搜索、缩略图栏、全屏、本页笔记侧栏和 AI 菜单 |
| 笔记 | 左列表右编辑的双栏布局，边写边自动保存；Markdown 工具栏、待办清单、编辑 / 分栏 / 预览，插入课件页或代码引用，置顶、标签、导出 .md、AI 总结 / 提纲 / 自测题 / 润色 |
| 代码库 | 带行号和实时高亮的代码输入框（Tab 缩进、自动识别语言、从文件导入），收藏、复制计数、复制笔记引用、下载源文件，查看哪些笔记引用了它，AI 讲解 / 注释 / 找问题 / 复杂度分析 |
| AI 助手与设置 | 右侧抽屉对话，材料可逐项取消，回答支持 Markdown 和代码高亮，可停止、重试、重新生成；写入类结果先预览再确认。设置页管理 AI 连接、学习偏好、浅色 / 深色主题、备份与恢复 |
| 全局 | Ctrl+K 搜索并跳转到任意课程、课件、笔记、代码；删除均可撤销；手机端底部标签栏 |
| 鸿蒙桌面卡片 | 计划呈现下一节课和今日专注，点击进入应用。原工程、卡片注册和桌面实测待小组接入 |

## 技术栈与数据来源

Web 使用 Vue 3、Vue Router、Pinia、TypeScript、Vite、ESLint flat config 和 Prettier。业务规则放在 core，读写放在 store 或 service。IndexedDB 保存导入文件，带版本的 localStorage 保存小数据。PDF 和 PPTX 的阅读器内核由 TypeScript 编写；Web 组件直接调用，ArkWeb 加载同源 IIFE。鸿蒙使用 ArkTS、ArkUI Stage 和状态管理 V1。

应用的初始数据（[seed.json](shared/mock/seed.json)）是空的：课程、课件、笔记和代码都由用户自己创建。课件库里可以一键加入两份原创示例课件试用阅读器。单元测试使用单独的[测试校历](shared/test-calendar.json)。从旧版本升级时，旧版自动写入的演示课程和资料会被移除，用户自己添加的内容保持不变。详见[数据契约](shared/data-contract.md)。项目没有账号、云同步或自建后端；唯一的本机服务是转发 AI 请求的 [aiProxy.mjs](web-project/server/aiProxy.mjs)。

## 构建与部署

在 `web-project/` 执行：

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run preview
```

预览地址由终端打印。部署时将整个 `dist/` 放到静态站点。相对资源路径与 hash 路由支持子目录。首次联网访问，等待 Service Worker 完成资源缓存后，断网也能刷新并阅读样例。GitHub Actions 在 push / PR 检查代码；推送 main 时按工作流发布到启用了 Actions 的 GitHub Pages。线上地址【】，GitHub【】，Gitee 镜像【】。

独立阅读器使用 `npm run build:reader` 和 `npm run sync:harmony`，同步目标是原生工程允许的 rawfile 目录。实际集成、签名、模拟器验证按[鸿蒙接入说明](harmony-project/README.md)执行。

## 代码入口与验收资料

- [运行与构建手册](docs/RUN.md)和 [Web 子项目](web-project/README.md)
- [需求、原型与竞品](docs/01-需求与原型.md)、[计划与决策记录](docs/plan.md)
- [初学者代码导读](docs/CODE_GUIDE.md)、[交互与答辩练习](docs/guide/书桌交互.md)、[阅读器与桥接](docs/guide/阅读器.md)
- [课程要求逐项映射](docs/课程验收清单.md)、[小组现场验收记录](docs/阶段验收.md)、[开发日志](docs/devlog.md)
- [分工与报告填写](docs/贡献与报告.md)、[AI 工具使用说明](AI-USAGE.md)、[第三方来源和许可](docs/参考与许可.md)
- [手机首页截图](web-project/screenshots/home-375.png)、[平板首页截图](web-project/screenshots/home-768.png)、[课件页与笔记截图](web-project/screenshots/reader-note.png)

## 已知问题与人工验收

- 扫描 PDF 的图片文字需要 OCR；当前阅读器提取课件已有文字。PPTX 的复杂图表、动画和媒体使用类型占位，基础文字、图片、形状与表格按解析结果绘制。
- 部署到纯静态站点（例如 GitHub Pages）时没有本机转发，只能使用允许浏览器跨域访问的模型服务，或本机 Ollama。便携启动器、`npm run dev` 和 `npm run preview` 都带转发。
- 原生页面、文件拦截、PDF worker、卡片、签名与 x86 模拟器仍需 DevEco 实测；浏览器和 Node 对照结果不能作为鸿蒙通过记录。
- 清除站点存储会移除用户资料。换浏览器、端口和设备会进入不同的本地空间。
- 全新电脑冷启动、真实日历实际导入、仓库推送、小组现场反馈、演示视频和署名报告 PDF 由组员在相应阶段完成。

## 协作规范

五人分工和每人负责的目录见 [分工计划](docs/分工计划.md)。每人可以使用不同的 AI 工具，但都遵守同一份规则 [AGENTS.md](AGENTS.md)（Claude Code、Codex、Cursor、Copilot、Trae、通义灵码、Gemini 都会自动读取，见 [CONTRIBUTING.md](CONTRIBUTING.md)）。界面和代码细则见 [设计规范](docs/规范/设计规范.md)、[代码规范](docs/规范/代码规范.md)。提交前在 web-project 运行 `npm run check`（便携包双击 `4-提交前检查.cmd`），CI 会做同样的检查：格式、ESLint、类型、单元测试、项目规范和 AI 规则副本是否同步。

## 小组分工与许可

组号【】，组长【】，阶段验收日【】，最终截止 2027-01-04。成员姓名 / 学号 / 认领模块【】，子项目划分见[分工计划](docs/分工计划.md)。每人的实际改动、验证、工作占比和证据由本人及组长核对。报告第八、九章由成员亲笔填写。AI 辅助范围见使用说明。项目原创代码、图标与课件使用 [MIT 许可证](LICENSE)，上游组件保留各自许可。

# 开发日志

## 阶段 0 完成报告 · 2026-11-23

1. **完成内容**　从空工作区建立本地 main 仓库、许可、忽略规则和协作约定，保存组员发来的需求正文。G-01 项目基线就绪。
2. **变更文件**　`PROMPT.md`、`LICENSE`、`.gitignore`、`.gitattributes`、`CONTRIBUTING.md`、`docs/plan.md`、本日志。
3. **验证**　在仓库根运行 `git rev-parse --show-toplevel`，应指向 studydock。运行 `git check-ignore web-project/.env.local demo.p12 harmony-project/local.properties`，应得到三条匹配。当前命令行实测 Node 24.18.0、npm 11.21.2、Git 2.54.0。尚无小组机器的 DevEco、SDK 或真机实测数据。
4. **导读**　`.gitignore` 指定个人密钥和构建产物的排除规则。这样能降低误提交风险。它作用于两端和后续 CI。 `PROMPT.md` 保存原始任务。这样能核对任一功能的来源。执行中的取舍在 plan.md 查阅。 `CONTRIBUTING.md` 定义分支和提交习惯。这样可追溯组员的实际改动。最终分工表需引用这些证据。
5. **答辩自测**　为什么忽略 .env.local？它可能包含个人环境设置。为什么保留锁文件？保证 CI 和小组成员安装同一依赖树。谁能确认贡献占比？实际成员在审阅提交、演示和自述后确认。
6. **已知问题与默认值**　工作区最初为空，已有 Stage/FocusCard 工程尚未交付；【】按约留给组员补充。阶段编号缺项的处理见 plan.md。
7. **提交与后续**　`chore(repo): 建立知台项目基线与协作约定`。接着进行需求与原型阶段。

## 需求与原型阶段完成报告 · 2026-11-23

1. **完成内容**　为书桌、课表、专注、阅读、笔记、代码、AI 和鸿蒙卡片定义用户路径与验收场景。
2. **变更文件**　`docs/01-需求与原型.md`、`docs/阶段验收.md`、本日志。
3. **验证**　从流程图沿 H → L → R → N → R 走查，末步应回到同一文件和页；核对五类竞品的官网，记录可确认的主要用途。
4. **导读**　首页将当前活动放在最上方。学生可直接接着学习。它连接课程和计时状态。阅读页保存锚点。文件名可变而 id 稳定。笔记页使用同一编号返回。卡片读取快照。这样桌面无需运行实时倒计时。点击通过 Ability 参数启动专注。
5. **答辩自测**　为何共享内核？保证两端同页文字一致。锚点为何使用 id？文件改名也能定位。为何确认后写入？学生可先纠正 AI 对材料的误读。
6. **已知问题**　卡片交互和 ArkWeb 文件读取要在实际 Stage 工程实测，当前原型只规定验收行为。
7. **提交与后续**　`docs(design): 记录需求流程与阶段验收场景`，进入 Web 核心开发。

## Web 核心开发阶段完成报告 · 2026-11-23

1. **完成内容**　G 组首页与设置，F 专注、S 课表及四种导出、R 阅读、N 笔记、C 代码、A 学习助手均接入本机存储。读页、计时、草稿确认、笔记锚点往返可连续演示。默认安装即含六门课和两份原创课件。
2. **变更文件**　`shared/{mock,prompts,test-cases.json,data-contract.md}`，Web 的 `src/{views,components,stores,core,reader-core,ai,plugins,services}`，Vite/TS/ESLint 配置、锁文件、CI、测试及 screenshots。按提交查看精确清单可运行 `git show --stat 5eb69f3`、`git show --stat 6c57339`、`git show --stat 5125a39` 和 `git show --stat 461f61f`。
3. **验证**　在 web-project 按顺序执行 lint、typecheck、test、build 均成功。9 个测试文件共 83 项单测通过。两个临时 Chrome 上下文脚本分别覆盖 12 个页面/宽度组合，合计 8 个视图 × 3 档宽度。实际验证了课表四种导出、无 Key 的 AI 草稿、取消与错误的逻辑测试、代码与笔记编辑、两标签计时结算、IndexedDB 导入和重载、删除文件后保留笔记。生产版在 `/classroom/studydock/` 子目录断网刷新后可读 PDF/PPTX，浏览器验收流程 console error 与 pageerror 为零。上述浏览器脚本为 `node tests/desk.browser.mjs` 和 `node tests/workspace.browser.mjs`，后者先运行生产构建。

   从本地提交 `461f61f` 干净克隆到另一个目录，在无 node_modules 的副本执行 `npm install --prefer-offline`、`npm run build`、`npm run build:reader` 成功；`npm run sync:harmony` 对 189 项资源更新 0 项，副本 Git 状态干净。这是同机从零安装复核，全新电脑仍由小组另行记录。

4. **代码导读**
   - `timerReducer` 根据事件和时间戳返回新状态与学习记录。时间由调用方传入，切换标签后仍可按结束时刻计算。首页、阅读页和专注页通过同一 store 驱动它。
   - `ReaderController.show` 负责渲染指定页并取出同页文字。渲染序号保证旧异步结果不会覆盖刚翻到的新页。它将页码和文字交给 Vue 或 ArkWeb 回调。
   - `queryList` 先匹配关键词与筛选，再排序分页。统一边界规则保证删除最后一项后仍能返回有效页。笔记、代码、专注记录和课件复用此函数。
   - `execute` 按任务选择流式文本、整份课件分块总结或结构化草稿。生成与写入分开，超长原文的未发送部分仍保留。ConfirmPreview 交由用户修改后调用相应 store。
5. **答辩自测**　刷新怎样恢复计时？用 endAt 减真实当前时间。静态站点刷新深链接为什么可用？文件与页码放在 hash 后，服务器只接收入口路径。怎样证明点击生成没有直接改笔记？浏览器用例在预览时检索不到新笔记，确认后检索到并能回跳。
6. **已知问题和决策**　真实 Key 仍待组员输入。复杂 PPTX 元素和扫描页文字的边界见阅读器导读。npm 11 安装 362 个包时提示 eslint 9、传递依赖 glob 10 与 whatwg-encoding 已弃用，并提示 esbuild 安装脚本尚无单独的 allowScripts 规则；锁定组合在两次安装、类型检查和构建中成功。正式评分前还需在组员新电脑与目标日历导入实测。
7. **提交与后续**　`feat(web): 打通书桌学习流程、离线存储与响应式界面`（461f61f）。阅读器与 AI 分别在单独提交中。进入 H0 原生接入验证。

## H0 交付报告 · 2026-11-24 等待 DevEco 实测

1. **已交付**　R-01、R-02、R-03 的共享内核与原生阅读页候选接入。模型和可移植函数已准备；鸿蒙 P0/P1 整体尚未完成。
2. **变更文件**　`harmony-project/entry/src/main/ets/{model,core,service,navpages}`、`resources/rawfile/`、`entry/src/test/`、同步与跨端对照脚本、鸿蒙 README。原工程级配置、Index、EntryAbility 和 FocusCard 等待小组提供。
3. **验证**　`node scripts/harmony-core-check.mjs` 重放 47 项 Node 对照断言成功，Hypium 本机未执行。`npm run build:reader` 成功。`node scripts/reader-smoke.mjs` 在 Chrome 中确认 PDF 四页、PPTX 三页、第二页正文与桥接回调，以及无嵌入字体 PDF 的中文映射。设备验收步骤见鸿蒙 README。
4. **代码导读**　`FileService` 管理沙箱课件和文件选择。这样大文件无需用 Base64 经桥发送。ReaderPage 按文件 id 请求内容。 `ReaderBridge` 接收就绪、翻页、文本与错误。它限制网页可调用的原生方法。状态变更交回 ArkUI。 `ReaderPage` 承载 ArkWeb 和页面导航。两端使用同一套脚本，有利于复用断言。设备上需核实拦截、worker 与 preferences 恢复。
5. **答辩自测**　为何用虚拟地址？网页按文件 id 获取应用许可的字节。为何先验证 worker？ArkWeb 对本地 worker 的支持取决于设备内核。谁能确认 HAP 运行？组员在目标 SDK 构建并实际启动后记录结果。
6. **人工关口**　**以下鸿蒙代码未经实际编译。** 需要组员提供原 Stage 工程及现有 FocusCard，并执行 Build → Build Hap(s)、模拟器运行。优先检查 ArkTS SDK 类型、DocumentViewPicker、WebResourceResponse 的 FD / Resource 重载、跨源访问和 worker。卡片注册、更新和点击、原生完整业务流程、签名尚待后续；此处没有完成课堂阶段验收。
7. **提交与后续**　`feat(harmony): 准备 H0 原生阅读页与同源纯逻辑用例`（243274b）。收到原工程后核对集成路径，由组员提供原始构建结果；H0 通过后继续原生 P0。

## V2 优化 · 2026-11-25 空白书桌、自主连接 AI、各模块重做

1. **完成内容**
   - 数据：取消全部预设课程和资料，`shared/mock/seed.json` 改为空白初始数据；课程、课件、笔记、代码都由用户自己创建。旧版快照升级时按 id 移除旧演示记录，用户自己的内容保留（`plugins/migrate.ts`，快照版本 2）。单元测试改用 `shared/test-calendar.json`。
   - AI：设置页重做为「选服务商 → 填 Key → 测试并保存」，预设 8 个服务商并分别记住各自配置，可获取模型列表；连接方式自动在直连和本机转发间切换，转发由 `server/aiProxy.mjs` 提供，开发、预览和便携启动器共用，不再需要 `AI_PROXY_TARGET`。Mock 改为手动开启的「体验模式」。AI 面板改为右侧抽屉，支持 Markdown、代码高亮、停止、重试、重新生成和历史对话。
   - 界面：新的设计令牌（松墨绿 + 纸面底色，荧光黄只标记“现在”），浅色 / 深色主题，Ctrl+K 全局搜索，删除可撤销，统一的确认框和提示，手机端底部标签栏。
   - 模块：首页新手引导与今日时间轴；课程表点空格加课、多时段、作息模板、课程详情；专注页大计时环和预设；课件库拖拽导入与封面；阅读页全屏、搜索、本页笔记侧栏；笔记和代码库改为双栏，笔记自动保存并支持待办、引用插入，代码输入框带行号、实时高亮、Tab 缩进和语言识别。
2. **验证**　容器内 `vue-tsc --noEmit`、`eslint src tests server scripts` 无错误；`vitest run` 11 个测试文件 107 项全部通过；`node scripts/harmony-core-check.mjs` 47 项对照通过，Models.ets 已与 models.ts 同步。两个浏览器流程脚本按新界面重写，并在开发服务器上跑通：`node tests/desk.browser.mjs <地址>` 从空白书桌开始设置学期、加课、导入 7 行课表、四种导出、代码与笔记互相引用、AI 体验模式写回预览、删除撤销、跨标签计时，以及 7 个页面 × 3 档宽度无横向溢出；`node tests/workspace.browser.mjs <地址>` 覆盖示例课件、页旁 AI 草稿与回跳、导入自己的课件、删除课件后笔记保留，浏览器 console error 为零。随后在 Windows 上运行 `3-重新构建.cmd`，vue-tsc 与 vite build 均成功；把生成的 dist 交给 `portable/serve.mjs` 提供，两个脚本对生产版再跑一遍全部通过，`--offline` 断网后 PDF、PPTX 仍可阅读。375、768、1280 三档宽度和深色主题截图人工检查。本机转发用 Node 脚本验证了探测、模型列表、流式对话、跨站请求拒绝（403）、非法目标（400）和不可达主机（502）。`vite build` 需要在 Windows 上运行 `3-重新构建.cmd`。
3. **待组员验证**　用自己的真实 Key 测试至少一个服务商；鸿蒙端只同步了模型声明和空白初始数据，仍需 DevEco 实测。

## V2.1 · 2026-11-25 五人分工与 AI 协作规范

1. **完成内容**　按五人拆成五个子项目（工程底座与设计系统；课程表、今日、专注；课件库与阅读器；笔记、代码库与 AI；鸿蒙端与服务卡片），每人负责的目录、待优化编号和时间安排写进 docs/分工计划.md。新增所有 AI 工具共用的 AGENTS.md，CLAUDE.md 引入它，Copilot、Trae、通义灵码、Gemini 的规则副本由 scripts/sync-ai-rules.mjs 生成。细则写在 docs/规范/设计规范.md 和 代码规范.md。新增 scripts/check-conventions.mjs，把能机器判断的规则（文件说明注释、写死颜色、字体变量、localStorage、网络请求位置、v-html、文件长度、密钥与本机路径）落到检查上。
2. **统一基线**　分工前先做了一次全量 Prettier 格式化（68 个文件），并把组件里写死的颜色移进 tokens.css，顺带修正了两处深色主题下对比度不足的问题：危险实心按钮上的白字、浅色主题下提示条里的成功图标。这样各人的第一个 PR 不会混进大量格式改动。
3. **验证**　`npm run check`（新增，串起格式、ESLint、类型、107 项单测、规范检查、规则副本检查）通过；规范检查 0 个错误、26 条提醒（9 个超长组件和 !important），提醒对应分工计划里的 S-01、S-03。`node tests/desk.browser.mjs` 在开发服务器上通过。CI 改为运行 `npm run check`，并新增浏览器流程测试任务，待推送到 GitHub 后确认。

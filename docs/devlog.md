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

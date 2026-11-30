# 在另一台电脑运行 MindGap

从完整仓库开始。Web 会读取与它同级的 `shared/`，单独复制 `web-project/` 会缺少初始数据和测试样本。

## 首次启动 Web

当前工程的 Node 版本范围为 22.12 以上的 22.x，或 24.0 及以上。开发机已测 Node 24.18.0、npm 11.21.2。使用项目 `.nvmrc` 的版本可减少环境差异。打开终端，进入含 `web-project/` 的仓库目录，执行以下命令。

```sh
node --version
npm --version
cd web-project
npm install
npm run dev
```

第一次安装依赖需要网络。按终端输出的 Local 地址打开应用，默认通常是 `http://localhost:5173/`。该终端保持运行，按 Ctrl+C 可停止。Windows 上若 PowerShell 限制运行 npm.ps1，可用 `npm.cmd install` 和 `npm.cmd run dev`。项目内的锁文件固定验收依赖，CI 使用 `npm ci`。

首次进入先填一个名字，建立自己的书桌，然后是空白书桌，没有任何预设课程和课件。首页的「开始使用 MindGap」列出四步：在课程表设置开学日期和作息、添加第一门课（也可以点课表里的空格子直接添加）、导入课件、连接 AI。想先熟悉阅读器，可以导入 `web-project/tests/fixtures/` 里的两份测试课件。

同一个浏览器可以建多个用户，各自的数据分开保存，右上角头像菜单切换。只有一个没设密码的用户时，打开页面会直接进入；有多个用户或设了密码时，每个新标签页先选人。

## 自查和生产预览

继续在 `web-project/` 下执行。开发服务和生产预览需在独立终端运行，也可先停止开发服务。

```sh
npm run check     # 格式、ESLint、类型、单元测试，提交前必跑
npm run build
npm run preview
```

最后一步会打印预览地址，通常是 `http://localhost:4173/`。新建一个用户，在课件库导入 `web-project/tests/fixtures/structures.pdf`，打开后翻到第 2 页。在页旁写一条笔记后去笔记区，点击“回到课件”，再刷新浏览器，应回到同一份课件同一页。将浏览器宽度分别改为 375、768、1280 像素，检查导航、弹窗和翻页。想查看核心函数运行了哪些边界用例，可执行 `npm run test:coverage`。

若页首显示保存失败，先记下提示并在当前页复制重要正文。数据按浏览器来源保存，从开发端口切到预览端口会使用独立数据。每个用户的课件写入各自的 IndexedDB 数据库（`mindgap-files-<用户编号>`），元数据和小型列表写入 localStorage 中带用户编号的键（`mindgap:u:<用户编号>:<仓库名>`），详见[数据契约](../shared/data-contract.md#本机用户与存储位置)。

生产版用 service worker 缓存页面以便离线阅读。打开页面时总是先向本机服务要最新的首页，拿不到才用缓存；换了新版本后第一次打开，新缓存就绪时页面会自动刷新一次。若仍遇到按钮点不动，按 Ctrl+F5 强制刷新即可。初始数据写在 [seed.json](../shared/mock/seed.json)（各列表均为空），可另开临时浏览器配置测试首次启动。设置页的「数据与备份」可以把全部数据（可选含课件和 Key）导出成一个 JSON 文件，换浏览器或换电脑时再恢复。

## 连接 AI

AI 默认未连接。在「设置 → AI 连接」中：

1. 选择服务商。预设了 DeepSeek、通义千问、智谱 GLM、Kimi、硅基流动、OpenAI 和本机模型（Ollama），其他兼容 OpenAI 接口的服务选「其他服务」并填写服务地址。
2. 粘贴自己的 API Key，选择或输入模型名称；「获取模型列表」会向服务查询可用模型。
3. 点「测试并保存」。测试只发一条极短的请求，成功后状态变为「已连接」。

连接方式默认为「自动」：先尝试浏览器直连，被跨域（CORS）拦截时改走本机转发 `/__mindgap/ai/*`。转发由 [server/aiProxy.mjs](../web-project/server/aiProxy.mjs) 提供，`npm run dev`、`npm run preview` 和便携启动器都已挂载，不需要任何环境变量。转发只接受同源、带 `X-MindGap` 请求头的请求，目标地址只能是 HTTPS 或本机 HTTP；Key 只经过本机内存，不写日志、不落盘。不要把 Key 写进代码、`.env` 或 `VITE_` 变量，`VITE_` 变量会被打包进前端。

授权过的页文字、笔记或代码会随请求发送给所选服务，发送前可以在 AI 抽屉里逐项取消。没有 Key 时可以打开「体验模式」，由本机生成示例回答，适合课堂演示；「模拟出错」开关用来演示错误提示。

## 部署 Web

在干净检出的仓库上已复验 npm 安装、Web 构建、独立阅读器构建与同步，复验只依赖仓库文件和已锁定的 npm 包。在新电脑上按以上步骤执行即可。生产版的离线缓存需要首次联网完成；可用临时浏览器配置执行 `node tests/workspace.browser.mjs` 复验子路径、真实文件导入、断网重载和页锚点。课表、笔记、代码与计时使用 `node tests/desk.browser.mjs` 复验。两者默认使用已安装的 Chrome，设置 BROWSER_CHANNEL 为 msedge 可换 Edge。

`npm run build` 产出 `web-project/dist/`。将其完整内容部署到静态站点目录即可。资源用相对路径加载，hash 路由将页面位置放在 `#` 后，刷新页面仍会向服务器请求同一入口文档。GitHub Pages、Gitee Pages 等任何静态站点都可以。

## 在 DevEco 中验证鸿蒙工程

当前需要小组提供已有的 Stage 工程及 FocusCard。放置完成后应看到 `harmony-project/entry/src/main/module.json5` 和原有工程级配置。保留组员本机 SDK、签名和构建设置。

1. 组员先用 DevEco 打开 `harmony-project/`，记录 Studio、SDK API、芯片和模拟器镜像信息。在改造前执行 **Build → Build Hap(s)**，保存原始构建结果。
2. 从 `web-project/` 运行 `npm run build:reader` 和 `npm run sync:harmony`。同步目标是 entry 的 `resources/rawfile/reader/`，包含查看器 HTML、JavaScript 内核、PDF worker。资源目录还收录离线 PDF 字符映射、标准字体和来源说明。仓库已带一份构建产物，阅读器源码发生变更时可再次同步。最后在原工程内验证 ArkWeb 加载与回调。
3. 接入完成后，组员在 **File → Project Structure → Signing Configs** 选择个人自动签名，执行 **Build → Build Hap(s)**，在目标模拟器运行。签名配置留在本机。
4. 用两份样本检查翻页、当前页文字和四项桥接回调，再检查专注、页面返回和桌面卡片。记录第一条错误原文、文件及行号、SDK API 和重现操作，发回后才判定该版本能否运行。

x86 模拟器和真机上的表现需要实机验证。

## 鸿蒙共享函数的本地对照

在 `web-project/` 执行 `node scripts/harmony-core-check.mjs`。它先比对两端模型以及从 JSON 生成的测试向量，再用 TypeScript 检查纯计算文件、在 Node 上重放断言。现在已有 `harmony-project/entry/src/main/ets/model`、`core` 和 `entry/src/test` 的代码。未经实际编译。该命令的结果仅覆盖可移植的计算逻辑。

小组将原有工程与这些新增文件合并时，请保留原模板的测试入口。在该入口已有的测试套件调用处增加一次 `sharedCoreTest()`，对应导入为 `import sharedCoreTest from './SharedCore.test'`。在项目所用的 DevEco 本地单元测试配置运行，核对用例数量、成功状态和错误原文。测试框架的依赖版本以组员原工程为准。若 SDK 报错，优先记录 ArkTS 对 Intl 排序参数、泛型回调、JSON 解析断言的检查结果，以及 Hypium 的导入路径。

修改根目录 `shared/test-cases.json` 或测试校历 `shared/test-calendar.json` 后，在 Web 目录执行 `node scripts/harmony-fixtures.mjs --write` 更新强类型测试输入，再运行对照。生成的文件只保存固定业务样本与预期值，不包含本机个人数据。[Hypium 官方说明](https://gitee.com/openharmony/testfwk_arkxtest/blob/master/README_en.md)

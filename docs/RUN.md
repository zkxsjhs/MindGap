# 在另一台电脑运行知台

从完整仓库开始。Web 会读取与它同级的 `shared/`，单独复制 `web-project/` 会缺少示例文件和固定数据。

## 首次启动 Web

当前工程的 Node 版本范围为 22.12 以上的 22.x，或 24.0 及以上。开发机已测 Node 24.18.0、npm 11.21.2。组员本机实测信息【】。使用项目 `.nvmrc` 的版本可减少环境差异。打开终端，进入含 `web-project/` 的仓库目录，执行以下命令。

```sh
node --version
npm --version
cd web-project
npm install
npm run dev
```

第一次安装依赖需要网络。按终端输出的 Local 地址打开应用，默认通常是 `http://localhost:5173/`。该终端保持运行，按 Ctrl+C 可停止。Windows 上若 PowerShell 限制运行 npm.ps1，可用 `npm.cmd install` 和 `npm.cmd run dev`。项目内的锁文件固定验收依赖，CI 使用 `npm ci`。

首次进入时会读取演示学期，选课表“第 1 周”可以核对周一上午的“数据结构”。种子里的 34 次专注分布在 2026-10-25 到 2026-11-23。若设备当前日期处于学期之外，“下一节课”应为空，仍可选择周次查看演示安排。

## 自查和生产预览

继续在 `web-project/` 下执行。开发服务和生产预览需在独立终端运行，也可先停止开发服务。

```sh
npm run lint
npm run typecheck
npm run test
npm run build
npm run preview
```

最后一步会打印预览地址，通常是 `http://localhost:4173/`。打开课件库、选示例 PDF、翻到第 2 页。在页旁写一条笔记后去笔记区，点击“回到课件”，再刷新浏览器，应回到同一份课件同一页。将浏览器宽度分别改为 375、768、1280 像素，检查导航、弹窗和翻页。想查看核心函数运行了哪些边界用例，可执行 `npm run test:coverage`。

若页首显示保存失败，先记下提示并在当前页复制重要正文。数据按浏览器来源保存，从开发端口切到预览端口会使用独立数据。用户课件写入 IndexedDB，元数据和小型列表写入 localStorage。演示数据写在 [seed.json](../shared/mock/seed.json)，可另开临时浏览器配置测试首次启动。

## AI 演示与开发代理

默认使用 Mock，完成课件讲解和草稿预览不需要网络服务。用真实服务验收时，组员自行在设置页选择服务商、填写模型名和自己的 Key，再选择直连模式。授权过的页文字、笔记或代码会随请求发送给该服务。请在确认上下文后提交问题。

本地开发如果遇到 CORS，可按项目的 `.env.example` 在 `web-project/.env.local` 设置 `AI_PROXY_TARGET` 为服务商的兼容接口根地址，重启开发服务并选择开发代理。这个环境文件仅指定转发目标。Key 由设置页保存在当前浏览器，前缀为 `VITE_` 的变量会被嵌入前端构建。静态部署使用直连或 Mock。真实服务连通性留给持有 Key 的组员复核。

## 部署 Web

从本地 `461f61f` 干净检出后，已在同一开发机复验 npm 安装、Web 构建、独立阅读器构建与同步。复验只依赖仓库文件和已锁定的 npm 包。组员在新电脑上仍应按以上步骤执行并记录。生产版的离线缓存需要首次联网完成；可用临时浏览器配置执行 `node tests/workspace.browser.mjs` 复验子路径、真实文件导入、断网重载和页锚点。课表、笔记、代码与计时使用 `node tests/desk.browser.mjs` 复验。两者默认使用已安装的 Chrome，设置 BROWSER_CHANNEL 为 msedge 可换 Edge。

`npm run build` 产出 `web-project/dist/`。将其完整内容部署到静态站点目录即可。资源用相对路径加载，hash 路由将页面位置放在 `#` 后，刷新页面仍会向服务器请求同一入口文档。GitHub Pages 的线上地址【】待组长实际推送、启用仓库的 Pages / GitHub Actions 并复核后填写。Gitee 镜像【】。先通过团队阶段验收，再整理最终提交材料。

## 在 DevEco 中验证鸿蒙工程

当前需要小组提供已有的 Stage 工程及 FocusCard。放置完成后应看到 `harmony-project/entry/src/main/module.json5` 和原有工程级配置。保留组员本机 SDK、签名和构建设置。

1. 组员先用 DevEco 打开 `harmony-project/`，记录 Studio、SDK API、芯片和模拟器镜像信息。在改造前执行 **Build → Build Hap(s)**，保存原始构建结果。
2. 从 `web-project/` 运行 `npm run build:reader` 和 `npm run sync:harmony`。同步目标是 entry 的 `resources/rawfile/reader/`，包含查看器 HTML、JavaScript 内核、PDF worker。资源目录还收录离线 PDF 字符映射、标准字体和来源说明。仓库已带一份构建产物，阅读器源码发生变更时可再次同步。最后在原工程内验证 ArkWeb 加载与回调。
3. 接入完成后，组员在 **File → Project Structure → Signing Configs** 选择个人自动签名，执行 **Build → Build Hap(s)**，在目标模拟器运行。签名配置留在本机。
4. 用两份样本检查翻页、当前页文字和四项桥接回调，再检查专注、页面返回和桌面卡片。记录第一条错误原文、文件及行号、SDK API 和重现操作，发回后才判定该版本能否运行。完整检查见[课程验收清单](课程验收清单.md)。

每台新电脑的安装构建、x86 模拟器、真机以及小组现场演示均需实机证据。当前记录见[开发日志](devlog.md)。

## 鸿蒙共享函数的本地对照

在 `web-project/` 执行 `node scripts/harmony-core-check.mjs`。它先比对两端模型以及从 JSON 生成的测试向量，再用 TypeScript 检查纯计算文件、在 Node 上重放断言。现在已有 `harmony-project/entry/src/main/ets/model`、`core` 和 `entry/src/test` 的代码。未经实际编译。该命令的结果仅覆盖可移植的计算逻辑。

小组将原有工程与这些新增文件合并时，请保留原模板的测试入口。在该入口已有的测试套件调用处增加一次 `sharedCoreTest()`，对应导入为 `import sharedCoreTest from './SharedCore.test'`。在项目所用的 DevEco 本地单元测试配置运行，核对用例数量、成功状态和错误原文。测试框架的依赖版本以组员原工程为准。若 SDK 报错，优先记录 ArkTS 对 Intl 排序参数、泛型回调、JSON 解析断言的检查结果，以及 Hypium 的导入路径。

修改根目录 `shared/test-cases.json` 或演示校历后，在 Web 目录执行 `node scripts/harmony-fixtures.mjs --write` 更新强类型测试输入，再运行对照。生成的文件只保存固定业务样本与预期值，不包含本机个人数据。[Hypium 官方说明](https://gitee.com/openharmony/testfwk_arkxtest/blob/master/README_en.md)

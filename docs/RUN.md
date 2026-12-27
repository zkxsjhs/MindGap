# 在另一台电脑运行 MindGap

运行 Web 端请保留完整仓库。Web 会读取与它同级的 `shared/`，单独复制 `web-project/` 会缺少初始数据和测试样本。只运行鸿蒙端时，可直接[在 DevEco 中打开鸿蒙工程](#在-deveco-中打开鸿蒙工程)。

## 首次启动 Web

当前工程的 Node 版本范围为 22.12 以上的 22.x，或 24.0 及以上。开发机已测 Node 24.18.0、npm 11.21.2。使用项目 `.nvmrc` 的版本可减少环境差异。打开终端，进入含 `web-project/` 的仓库目录，执行以下命令。

```sh
node --version
npm --version
cd web-project
npm ci
npm run dev
```

第一次安装依赖需要网络。按终端输出的 Local 地址打开应用，默认通常是 `http://localhost:5173/`。该终端保持运行，按 Ctrl+C 可停止。Windows 上若 PowerShell 限制运行 npm.ps1，可用 `npm.cmd ci` 和 `npm.cmd run dev`。

首次进入先填一个名字，建立自己的书桌，然后是空白书桌，没有任何预设课程和课件。首页的「开始使用 MindGap」列出四步：在课程表设置开学日期和作息、添加第一门课（也可以点课表里的空格子直接添加）、导入课件、连接 AI。想先熟悉阅读器，可以导入 `web-project/tests/fixtures/` 里的两份测试课件。

同一个浏览器可以建多个用户，各自的数据分开保存，右上角头像菜单切换。只有一个没设密码的用户时，打开页面会直接进入；有多个用户或设了密码时，每个新标签页先选人。

## 自查和生产预览

继续在 `web-project/` 下执行。开发服务和生产预览需在独立终端运行，也可先停止开发服务。

```sh
npm run check     # 格式、ESLint、类型、单元测试，提交前必跑
npm run build
npm run preview
```

最后一步会打印预览地址，通常是 `http://localhost:4173/`。新建一个用户，在课件库导入 `web-project/tests/fixtures/structures.pdf`，打开后翻到第 2 页。在页旁写一条笔记后去笔记区，点笔记里的文件名和页码，再刷新浏览器，应回到同一份课件同一页。将浏览器宽度分别改为 375、768、1280 像素，检查导航、弹窗和翻页。想查看核心函数运行了哪些边界用例，可执行 `npm run test:coverage`。

若页首显示保存失败，先记下提示并在当前页复制重要正文。数据按浏览器来源保存，从开发端口切到预览端口会使用独立数据。每个用户的课件写入各自的 IndexedDB 数据库（`mindgap-files-<用户编号>`），元数据和小型列表写入 localStorage 中带用户编号的键（`mindgap:u:<用户编号>:<仓库名>`），详见[数据契约](../shared/data-contract.md#本机用户与存储位置)。

生产版用 service worker 缓存页面以便离线阅读。打开页面时总是先向本机服务要最新的首页，拿不到才用缓存；换了新版本后第一次打开，新缓存就绪时页面会自动刷新一次。若仍遇到按钮点不动，按 Ctrl+F5 强制刷新即可。初始数据写在 [seed.json](../shared/mock/seed.json)（各列表均为空），可另开临时浏览器配置测试首次启动。设置页的「数据与备份」可以把全部数据（可选含课件和 Key）导出成一个 JSON 文件，换浏览器或换电脑时再恢复。

## 连接 AI

AI 默认未连接。在「设置 → AI 连接」中：

1. 选择服务商。预设了 DeepSeek、通义千问、智谱 GLM、Kimi、硅基流动、OpenAI 和本机模型（Ollama），其他兼容 OpenAI 接口的服务选「其他服务」并填写服务地址。
2. 粘贴自己的 API Key，选择或输入模型名称；「获取模型列表」会向服务查询可用模型。
3. 点「测试并保存」。测试只发一条极短的请求，成功后状态变为「已连接」。

连接方式默认为「自动」：先尝试浏览器直连，被跨域（CORS）拦截时改走本机转发 `/__mindgap/ai/*`。转发由 [server/aiProxy.mjs](../web-project/server/aiProxy.mjs) 提供，`npm run dev`、`npm run preview` 和便携启动器都已挂载，不需要任何环境变量。转发只接受同源、带 `X-MindGap` 请求头的请求，目标地址只能是 HTTPS 或本机 HTTP；Key 只经过本机内存，不写日志、不落盘。不要把 Key 写进代码、`.env` 或 `VITE_` 变量，`VITE_` 变量会被打包进前端。

授权过的页文字、笔记或代码会随请求发送给所选服务，发送前可以在 AI 抽屉里逐项取消。没有 Key 时可以打开「体验模式」，由本机生成示例回答，适合课堂演示；「模拟出错」开关用来演示错误提示。

## 换浏览器或电脑

回到原来的网址，打开「设置 → 数据与备份」。勾选「一起打包课件原件」再导出。如果页面列出了没能打包的课件，请另外保存原件。AI 密钥默认留在原设备，勾选后会以明文写进 JSON 文件。

在新设备上建好用户，选择备份文件。确认框会显示要写入的书桌、备份时间、课件总数和原件数。恢复会替换同类数据。如果这张书桌已经有自己的笔记，先导出一份，或新建一个用户试着恢复。

## 浏览器测试和部署

在 `web-project/` 运行以下命令。脚本自己启动服务，使用独立的浏览器环境。默认用 Chrome，装了 Edge 的 Windows 电脑可以先在 PowerShell 里运行 `$env:BROWSER_CHANNEL='msedge'`。

```sh
node tests/desk.browser.mjs
npm run build
node tests/workspace.browser.mjs
```

书桌测试会跑一遍课表、笔记、代码、计时和用户切换，还会用一份 PDF 检查备份。搜索和清空确认框的深浅色截图在 `.playwright/shell/`。课件测试会从子目录打开生产版，检查文件导入、笔记定位和断网重载。

部署时把 `dist/` 里的文件完整复制到静态站点。首次打开需要联网加载和缓存资源。静态站点没有本机 AI 转发，连接模型时要确认服务端允许浏览器直接访问。

## 在 DevEco 中打开鸿蒙工程

1. 用 DevEco Studio 26.0.1 打开 [harmony-project](../harmony-project/)，选择包含 `build-profile.json5` 的工程根目录。确认安装 HarmonyOS 6.1.1（API 24）SDK，等待工程同步。离线书桌已打包，无需运行 npm。
2. 在 Device Manager 中启动本地手机模拟器，回到工具栏选中该设备，运行 `entry`。使用模拟器无需 USB 连接手机。
3. 真机安装或出现「未完成签名配置」时，在 **File → Project Structure → Signing Configs** 配置个人签名并重新运行。签名材料仅保存在本机。

模拟器已验证 PDF、PPTX 翻页及含原件的备份导出。复测时可将 [structures.pdf](../web-project/tests/fixtures/structures.pdf) 和 [networks.pptx](../web-project/tests/fixtures/networks.pptx) 复制到模拟器，在「课件」中导入。翻到第二页，记一条页旁笔记，再从笔记回到原页。在「设置 → 数据与备份」勾选「一起打包课件原件」，导出 JSON。

## 修改鸿蒙界面后

在 `harmony-project/ui/` 修改源码，首次构建或依赖变更后先安装依赖。

```sh
npm ci
npm run build
```

构建会重建 `entry/src/main/resources/rawfile/desk/`，随后在 DevEco 重新运行 `entry`。请勿直接编辑生成的资源。

需要跨端验证时，先在 `web-project/` 和 `harmony-project/ui/` 各执行一次 `npm ci`。在 `web-project/` 运行 `npm run sync:harmony` 可重建鸿蒙界面并执行检查。只检查现有产物时运行 `node scripts/harmony-core-check.mjs`，直接读取共享用例，核对学习字段、交互及离线资源。原生系统接口使用测试替身，设备复测见[阅读器接入说明](阅读器与鸿蒙接入.md)。

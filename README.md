# MindGap

MindGap 是我们小组做的学习书桌。上课时，可以在课件旁边记笔记。复习时，点一下笔记里的文件名和页码，课件就翻回了当时那一页。

同一张书桌上还可以排课、计时、整理代码。两端界面都用 Vue 3、TypeScript 和 Pinia。鸿蒙端用 ArkUI 和 ArkWeb 加载随包提供的离线界面，通过 ArkTS 接入系统文件选择器与桌面卡片。学习数据各自保存在本机。

## 从 GitHub 下载后怎么跑

**鸿蒙端**可直接用 DevEco Studio 打开 [harmony-project](harmony-project/)，详见[鸿蒙端运行步骤](#鸿蒙端)。

**Web 端**先装 Node.js 24，或 22.12 及以上的 22.x。保留完整仓库，`web-project` 会用到旁边的 `shared` 目录。在仓库根目录打开终端，执行下面三行。

```sh
cd web-project
npm ci
npm run dev
```

按终端里显示的地址打开网页。第一次安装依赖需要联网。Windows 如果提示无法运行 `npm.ps1`，把上面的 `npm` 换成 `npm.cmd`。

**拿到 Windows 便携包的同学**，解压整个文件夹后双击 `1-启动MindGap.cmd`。GitHub 的「Download ZIP」只含源码，没带便携版 Node 和编译好的网页。两种启动方式见[先读我](先读我.txt)。

## 第一次打开，试试这条笔记

1. 填个名字进入书桌。新用户的课表和课件库都是空的。
2. 在课件库导入 [structures.pdf](web-project/tests/fixtures/structures.pdf)，翻到第 2 页，给这页记一条笔记，比如「数组下标从哪里开始？」。
3. 离开阅读页，按 `Ctrl + K`（Mac 用 `⌘ + K`）搜「下标」。打开刚才的笔记，点「structures.pdf · 第 2 页」，看看能不能回到刚才的位置。

想试幻灯片，可以导入 [networks.pptx](web-project/tests/fixtures/networks.pptx)。复杂图表、动画和媒体暂时不能完整还原。扫描版 PDF 如果只有图片，搜索也找不到图里的字。

## 换电脑前先备份

浏览器、网址或端口变了，原来的书桌可能就看不到了。先回到原地址，在「设置 → 数据与备份」导出 JSON，带上课件原件。到新电脑恢复时，核对书桌名字和原件数量，同类数据会被替换。

同一浏览器可以建多个用户。密码只用来防止误进，浏览器里的资料没有加密。备份默认不带 AI 密钥，勾选密钥后请别把文件发到群里。

Web 端可选用 AI。「设置 → AI 连接」里可以打开体验模式，示例回答在本机生成。连接真实服务后，选中的笔记、代码或课件文字会发给服务商，发送前可以逐项取消。详见[连接说明](docs/RUN.md#连接-ai)。

## 鸿蒙端

鸿蒙端 v3.0.0 已包含离线资源，无需安装 npm 或启动 Web 服务。用 DevEco Studio 26.0.1 打开 [harmony-project](harmony-project/)，等待工程同步，选择本地手机模拟器，运行 `entry`。工程目标版本为 HarmonyOS 6.1.1（API 24），最低兼容 API 12。

底栏可切换今日、课表、专注、课件、笔记和代码。点顶栏放大镜搜索，点设置图标进入「数据与备份」。模拟器已验证 PDF 和 PPTX 翻页、含课件原件的备份导出。真机签名和界面重建见[运行说明](docs/RUN.md#在-deveco-中打开鸿蒙工程)。

## 找代码和跑测试

| 要看的功能 | 从这里开始 |
| --- | --- |
| 导航、用户、全局搜索、设置与备份 | [shell](web-project/src/shell/README.md) |
| 今日、课程表、专注计时 | [timeline](web-project/src/timeline/README.md) |
| 课件导入、阅读、页码定位 | [courseware](web-project/src/courseware/README.md) |
| 笔记、代码库、AI 助手 | [notes-code-ai](web-project/src/notes-code-ai/README.md) |
| 两端共用的字段和测试样本 | [数据约定](shared/data-contract.md) · [测试样本](shared/test-cases.json) |

在 `web-project` 里运行 `npm run check` 检查代码和单元测试，`npm run build` 生成 `dist/`。浏览器测试、部署和鸿蒙资源重建见[运行说明](docs/RUN.md)。组员提交前看[协作流程](docs/GitHub协作流程.md)。

## 许可

原创代码与图标使用 [MIT 许可证](LICENSE)。第三方依赖的许可证随各自的包提供，另见[鸿蒙端第三方组件声明](harmony-project/entry/src/main/resources/rawfile/desk/reader-resources/THIRD_PARTY_NOTICES.txt)和[便携版 Node 许可](portable/NODE-LICENSE.txt)。

# 知台鸿蒙端 · H0 接入

**负责人：成员 5**　任务书：`分工任务书/成员5-鸿蒙端与服务卡片.pdf`

| 文件夹 | 内容 |
| --- | --- |
| entry/src/main/ets/model/Models.ets | 数据类型，必须与 web-project/src/shell/types/models.ts 一致 |
| entry/src/main/ets/core/ | 与 Web 同源的课表、计时、查询、导出等纯函数 |
| entry/src/main/ets/navpages/ReaderPage.ets | 原生阅读页（ArkWeb 加载共享阅读内核） |
| entry/src/main/ets/service/ | 课件文件服务、阅读器桥接 |
| entry/src/main/resources/rawfile/ | 离线阅读器、示例课件、空白初始数据 |
| entry/src/test/ | Hypium 测试用例（由 web-project/scripts/harmony-fixtures.mjs 生成测试数据） |

**以下代码未经实际编译。** 这里提交了可以合入小组原工程的 ArkTS 业务模型与纯函数、Hypium 用例、原生阅读页候选实现、两份原创课件及离线阅读器。组员创建的工程级配置、EntryAbility、路由根和 FocusCard 模板尚未收到。这个目录当前不能独立执行 Build Hap(s)。

## 保留模板，合并允许范围内的文件

1. 提供已建好的原 Stage 工程目录，保留小组的原始副本。如果分享压缩包，移除签名文件、local.properties、个人构建缓存和个人签名设置。与仓库内相同路径的文件先对照内容，避免覆盖组员改动。
2. 组员在 DevEco 打开原工程，先执行 **Build → Build Hap(s)** 并运行现有 FocusCard，记录 Studio、SDK API、处理器和模拟器镜像。不要为了配合此源码手改 SDK 版本。
3. 按[阅读器与鸿蒙接入](../docs/阅读器与鸿蒙接入.md)把 ReaderPage 接入原 Navigation，传入一份样例的 id 进入阅读页。shared 中的模型、试例和提示词是双端契约。rawfile 已含浏览器构建产物，小组复核阅读器时可直接使用。
4. 各成员在 **File → Project Structure → Signing Configs** 配置个人自动签名。切勿把个人信息提交到仓库。签名、构建和模拟器操作由小组完成。
5. 再次执行 **Build → Build Hap(s)**，在目标 x86 模拟器尝试 PDF/PPTX 的第 2 页、上下页、文字回调、导入与应用重启。记录首个错误的完整原文、SDK 版本、文件和行号；截图放入 screenshots/。若 H0 通过，再接入其余页面、卡片与提醒。

## 优先核对的 API

SDK 版本会影响 ArkWeb 拦截返回值、WebResourceResponse 的文件描述符、DocumentViewPicker 的上下文和沙箱权限、NavDestination 取参方式与 Hypium 入口注册。PDF worker 和本地资源也需要在设备内核实测。Stage / 卡片相关资料见[华为 Stage 入门](https://developer.huawei.com/consumer/cn/doc/harmonyos-guides-V2/start-with-ets-stage-0000001477980905-V2/)和[华为服务卡片模板](https://developer.huawei.com/consumer/cn/doc/doccenter-deveco-studio/ide-service-widget/)。

独立逻辑复核、构建命令与课程验收操作见[运行手册](../docs/RUN.md)。

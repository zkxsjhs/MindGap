# MindGap 鸿蒙端

这是可独立构建的 Stage 工程，包含 EntryAbility、Navigation 根和 FocusCard。兼容 API 12，编译和目标为 HarmonyOS 6.1.1 / API 24。

原生栏目包括今日、课程表、专注、课件、笔记、代码和设置，设置内可进入 AI 助手。初始数据沿用空白 seed.json。

| 目录 | 内容 |
| --- | --- |
| entry/src/main/ets/pages | 七个原生栏目和 AI 助手 |
| entry/src/main/ets/navpages/ReaderPage.ets | ArkWeb 阅读器和按页笔记入口 |
| entry/src/main/ets/components | 公共展示组件、按钮与输入框主题样式、确认弹窗 |
| entry/src/main/ets/model/Routes.ets | 阅读页与笔记页的导航参数 |
| entry/src/main/ets/model、core | 双端模型、共享算法和原生校验汇总 |
| entry/src/main/ets/service | 原子持久化、文件、AI 请求和卡片数据 |
| entry/src/main/ets/widget | 卡片扩展、桌面布局 |
| entry/src/main/resources | 离线阅读内核、空白数据、深浅主题令牌 |
| entry/src/test、ohosTest | 68 项共享及原生纯逻辑用例、Hypium 设备测试入口 |

构建与验收细节见 [VALIDATION.md](VALIDATION.md)。两个目标均已通过命令行实际编译打包。当前产物未签名，尚未完成模拟器、桌面卡片、设备端 Hypium 或真实 AI 服务验收。

## 构建

使用 DevEco Studio 打开本目录，安装 API 24 SDK 后同步 ohpm 依赖。工程的真实绝对路径需要满足 Hvigor 的英文字符限制。个人签名通过 DevEco 的 Signing Configs 设置，仅保存在本机。

也可以使用配套命令行工具。在已设置 DEVECO_SDK_HOME、JAVA_HOME 和工具 PATH 的终端执行下列命令。Windows 的缓存和临时目录可通过 USERPROFILE、HVIGOR_USER_HOME、OHPM_HOME、npm_config_cache、TEMP、TMP 指向个人选定的 F 盘目录。

```powershell
ohpm install
hvigorw --mode module -p module=entry@default -p product=default assembleHap --no-daemon
hvigorw --mode module -p module=entry@ohosTest -p product=default assembleHap --no-daemon
node scripts/verify-resources.mjs
node scripts/check-services.mjs
```

在 Web 工程目录复核共享模型和纯逻辑。

```powershell
node scripts/harmony-fixtures.mjs --check
node scripts/harmony-core-check.mjs
npm run check
```

## 数据和交互

业务快照位于应用私有 filesDir/study.json，在读写边界校验字段和引用格式，通过临时文件写入、完整字节数检查、fsync 和重命名提交。损坏文件保留原样，读取失败可以重试。AI 配置和 Key 单独保存于私有 preferences，不进入业务快照。AI 配置损坏时仍可打开其他学习数据，并在设置中重新保存连接。课件由系统选择器授权后复制进沙箱，原文档保持原状。删除操作均先确认，删除课件或课程保留笔记和学习记录。

课程支持多上课时段、单双周、冲突检查和自定义节次。专注采用现有 Timer 状态机，以 endAt 计算剩余时间，暂停保存剩余毫秒。后台恢复只结算实际到期的阶段，不补记无人参与的一串番茄。

笔记保存 Markdown 原文，支持标签、置顶、搜索和课件页回跳。笔记、代码和课程在清空编辑或切换编辑对象前确认未保存的修改。代码支持编辑、搜索、收藏与复制。AI 使用原生 HTTP 调用 OpenAI 兼容服务，支持模型列表测试、取消、错误重试和历史查看。回答经确认才能另存为笔记。原生版采用一次性 JSON 回答，尚无 Web 版的流式显示和 Markdown 渲染预览。

AI 地址与 Web 保持一致，不自动追加版本路径，保留 /v1、/v4 等服务商地址，本机模型可不填 Key。编辑连接保留已有服务商配置、回答风格和引导偏好。

卡片使用同一份课表与计时数据，以绝对截止时间抵消快照传输和宿主重建的延迟。点击卡片清理旧页面栈并进入专注页。卡片写入与推送串行执行，读取数据不访问 AI 私有凭据。刷新时机和桌面系统限制见 [数据契约](../shared/data-contract.md)。浅色及深色令牌取值对齐 Web，界面颜色和字号统一引用资源。

在 Web 目录运行 harmony-core-check.mjs 会同时执行 68 项纯逻辑对照和 23 项服务及确认交互边界回归。后者执行真实原生源码，使用文件、preferences、网络、卡片和弹窗 API 替身，不访问真实网络或用户数据。它不能替代设备测试。

## 维护入口

- 页面保留布局、表单状态和业务操作；按钮、单行与多行输入框的公共样式在 `components/StudyStyles.ets` 修改。
- 删除、放弃编辑、结束专注和另存 AI 回答的确认交互使用 `components/StudyDialogs.ets`，业务操作放在确认回调中。
- 页面间只共享 `model/Routes.ets` 中的导航参数，避免为导入参数类型而相互引用页面。
- 业务计算、持久化和平台操作继续分别放在 `core/` 与 `service/`；共享模型、原有双端核心和初始数据保持一致。

## 测试记录

本次新增工程与卡片没有原工程可以继承。工程配置是新建的，未提交签名、设备证书、个人 SDK 路径、依赖目录和构建目录。设备运行检查仍待完成，不能以 Node 检查或测试包构建成功替代设备验收。

# 第五部分验证记录

验证日期为 2026-12-16。本记录对应 feat/harmony-liuyuansong，基于 main 的 8eb009b。

| 项目 | 结果 |
| --- | --- |
| H-01 Stage 工程及 Navigation | 已补建，实际 ArkTS 编译和应用 HAP 打包成功 |
| H-02 七个原生页面及 AI 连接 | 已实现并通过编译，设备界面及真实 AI 服务待验收 |
| H-03 FocusCard | 扩展与动态卡片已实现并打包，桌面添加和点击待验收 |
| H-04 主题资源 | 深浅色及字号已集中管理，令牌检查通过，设备截图待补 |
| Hypium 测试包 | 68 项用例已注册，ohosTest HAP 编译成功，尚未在设备执行 |
| Node 共享逻辑对照 | 68 项通过，包含原有 47 项 |
| 原生服务边界回归 | 17 项通过，平台 API 使用替身，覆盖异常恢复和并发顺序 |
| Web npm run check | 16 个测试文件、127 项测试通过，规范检查有 35 条既有提醒 |
| Web 生产构建 | 通过 |
| Web desk.browser.mjs | 重试后通过，三档断点及新建用户流程通过 |
| Web workspace.browser.mjs | PDF/PPTX、页锚点、编辑、持久化、离线及用户隔离流程通过 |

## 工具

使用 Windows x64 Command Line Tools 6.1.1.280，Hvigor 6.24.2，ohpm 6.1.2.268，随包 Node 18.20.1，HarmonyOS SDK 6.1.1.125 / API 24。打包使用 Temurin 17.0.21.1 JRE。工程兼容 SDK 为 5.0.0(12)，目标与编译 SDK 为 6.1.1(24)。

命令行工具取自 [SDL 持续集成使用的 HarmonyOS 工具镜像](https://github.com/libsdl-org/SDL/blob/main/.github/actions/setup-harmonyos-toolchain/action.yml)，按 ZIP 原始文件的 CRC 验证提取。Node 可执行文件签名有效，JRE SHA-256 与 Adoptium 发布元数据一致。SDK 仅恢复本项目 ArkTS 打包所需部分，没有恢复 C++ 工具集、完整预览器或模拟器镜像。

本次全部下载、缓存、临时数据和输出保存在 F 盘。Hvigor 拒绝中文路径及目录联接，因此实际打包使用 F 盘的英文构建副本。工具包与个人 SDK 路径不进入版本控制。

## 已发现并处理

- SDK 资源编译器缺少 libcjson、Skia 等依赖库，已从同一工具包补取并加入构建进程 PATH。
- ArkTS 要求 map 返回对象显式声明类型，已补充 PeriodTime、CourseSession 和 SelectOption。
- 原生组件的 id、key 属性与框架方法重名，已改为 editingId、apiKey。
- FocusCard 已绑定自己的 LocalStorage，动态卡片读取 formBindingData。
- 主进程获取卡片 ID 前清理 preferences 内存缓存，避免看不到扩展进程添加的卡片。
- 首次 Web 桌面测试 Chrome 启动失败，单独重跑后完整通过。

编译器仍有系统 API 可能抛出异常的提示。文件、网络和窗口入口设有错误处理。未配置签名的提示符合当前未签名产物预期。

## 尚待设备验证

当前 hdc list targets 返回 Empty，未发现 DevEco Studio、运行中的模拟器或已连接设备。以下项目没有实际截图或运行结果，PR 保持草稿。

1. 配置个人签名，在 x86 模拟器或真机启动，检查七个空状态和深浅主题。
2. 通过课件页的系统选择器导入仓库测试 PDF 和 PPTX，各翻至第 2 页并检查文字，记录笔记后回跳。
3. 重启应用核对课程、笔记、代码、阅读位置和专注恢复。
4. 添加 2×4 FocusCard，验证空状态、下一课、开始、暂停、继续和结束后的刷新，以及冷启动和热启动点击。
5. 在 DevEco 中运行 entry 的 ohosTest，保存真实 Hypium 输出与截图。
6. 在设置中输入个人 Key 和可用模型，验证连接测试、回答、取消、失败重试和另存笔记。此次没有用户真实 Key，未发送真实付费模型请求。

本记录不把 Web 浏览器结果当作鸿蒙界面结果。SDK 构建成功也不能代替 ArkWeb、系统选择器及桌面宿主的运行验证。

## 公共 PR 规范工作流

GitHub 自 2026-12-02 起默认阻止受影响公共仓库中的 pull_request_target 工作流。本分支补充将 PR 规范工作流改为 pull_request。检查仍从基准分支 SHA 检出脚本，persist-credentials 为 false，保留标题、关联任务、AI 使用和模块标签检查，没有修改仓库的事件安全策略。

Web 和端到端检查在推送、PR 两组事件均已通过。新版规范检查已在远端通过，本轮更新后继续复核最新提交。由于 main 仍保留旧工作流，旧 pull_request_target 事件的启动失败记录在合并前仍可能出现。本分支和草稿 PR 保持未合并。

策略说明见[GitHub 官方公告](https://blog.github.com/changelog/2026-12-02-github-actions-will-block-pull-request-target-by-default-in-affected-public-repo/)。

## 本轮完善与复查

- 卡片点击改为清空 Navigation 页面栈，避免已有阅读或 AI 页面遮住专注页。
- 返回主界面时更新课件列表，旧的慢请求不会覆盖较新的读取结果。
- 专注表单恢复已保存时长，设置和开始事件在同一次快照提交中保存。
- AI 地址按 Web 的 endpoint 规则保留版本路径，去掉误填的 /chat/completions 后缀，本机模型允许无 Key。
- 保存 AI 配置保留已有服务商与学习偏好，等待写入期间新增的笔记不会被旧快照覆盖。
- AI、课件元数据和卡片操作串行执行。失败后恢复内存中的旧凭据或阅读位置，队列仍可继续。
- AI 取消和页面离开都解除忙碌状态，迟到响应被忽略，另存笔记使用回答对应的问题。
- 快照深层字段、重复 ID、页锚点、节次顺序及服务返回数据均增加校验。业务快照清除主 Key 和全部 profile Key。
- 卡片增加 endAt，按真实截止时间恢复倒计时。宿主可见时到期发送 message 请求更新，读取快照不会自动开始新的后台轮次。
- AI 配置损坏不阻塞其余学习数据，卡片不读取 AI 私有 preferences。
- 笔记、代码和课程编辑的清空及切换增加放弃修改确认。
- 新增 12 项 Hypium/Node 纯逻辑用例，保留原有 47 项共享向量。修正已有原生端点用例中自动补 /v1 的预期，使其与 Web 地址规则一致。
- 新增 17 项 Node 服务边界回归，并接入既有 harmony-core-check.mjs，远端 CI 会运行这些检查。

平台替身验证范围限于本项目服务逻辑，未模拟 ArkUI 的真实布局、设备文件选择器或桌面宿主。设备待验收项维持未完成。

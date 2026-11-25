# 初学者代码导读

先启动应用，在课表添加一门临时课程，然后沿着这次操作读代码。以下源码路径均相对于 `web-project/`。看到 `ref` 可以先理解为“这个值能让界面随它变化”，`computed` 是“根据其他值算出的结果”。

## 读懂第一次保存

1. 打开 [CourseForm.vue](../web-project/src/components/schedule/CourseForm.vue)。模板里的 `v-model="name"` 把输入框连到组件自己的草稿。用户输入时 Pinia 中已保存的课程仍保持原样。
2. 查看 [course.ts](../web-project/src/core/validate/course.ts) 的 `toSession`。它检查星期、开始节、结束节和周次。输入 `1-15单` 会交给 `parseWeeks`，最后返回 `[1,3,5,7,9,11,13,15]`。试着令结束节早于开始节，页面会在表单旁给出具体错误。
3. 回到组件的 `save`。它重新检查结果，有效时用 `emit('save', candidate())` 把完整课程交给父页面。[ScheduleView.vue](../web-project/src/views/ScheduleView.vue) 收到事件，调用 store 的 `saveCourse`，关闭弹窗并显示反馈。
4. 阅读 [schedule.ts](../web-project/src/stores/schedule.ts)。有相同 id 时替换旧课程，找不到时向课程数组追加。课表组件订阅这个数组，Vue 会更新屏幕。
5. 阅读 [persist.ts](../web-project/src/plugins/persist.ts)。它为每个 store 建立 `studydock:<store id>` 的 localStorage 项，保存数据和版本。下次启动时插件会从快照恢复。识别到损坏快照时保留恢复副本并给出反馈。刷新后到同一周查看刚新增的课程，即可验证整条链路。

## 去哪里找代码

| 想了解的部分 | 入口 | 关注的输入、输出 |
| --- | --- | --- |
| 用户点击到了哪页 | src/router/index.ts、src/views/ | 路径、路径参数、查询参数和页面标题 |
| 多个页面共享哪份数据 | src/stores/、src/types/models.ts | store id、数据结构、action 参数 |
| 初始数据从哪里来 | src/services/seed.ts、仓库 shared/mock/seed.json | 类型为 StudySeed 的空白初始数据，各 store 首次使用时复制各自字段。旧版快照经 src/plugins/migrate.ts 升级 |
| 日期、列表、计时为何这样算 | src/core/、tests/ 与仓库 shared/test-cases.json | 原始实体与确定性输入、期望结果 |
| 课件内容在哪里 | src/services/fileStore.ts、src/stores/files.ts | Blob 或样本地址、文件元数据、上次页码 |
| 相同课件如何在两端使用 | src/reader-core/、src/components/reader/、reader-assets/ | 统一页码、文字、缩略图和回调 |
| AI 如何收到页面材料 | src/core/ai-context.ts、src/ai/、src/services/aiBus.ts、src/components/ai/ | 页面调用 openAi(任务, 类型, 材料) 打开右侧抽屉；用户勾选的内容、请求、响应和保存预览 |
| AI 请求发到哪里 | src/ai/openaiCompatible.ts、src/ai/providers.ts、server/aiProxy.mjs | 服务商预设、直连或本机转发、测试连接与获取模型列表 |
| 界面的颜色和间距 | src/styles/tokens.css、base.css、shell.css | 浅色 / 深色两套变量；页面只引用变量 |
| 笔记怎样自动保存 | src/components/notes/NoteEditor.vue、src/composables/useTextEdit.ts | 停笔 0.8 秒、离开页面或 Ctrl+S 时写入；工具栏和回车续写列表 |

`App.vue` 组织外层布局，路由视图承载各模块。组件用 props 接收数据，用 emit 暴露意图。store 维护跨页面状态。一门课程、一次专注或一条笔记有独立 id，编辑标题不影响引用。

## 走读五个核心流程

### 翻页后为什么还能回到那一页

在课件阅读器中，界面传入 `source`、`type` 和 `page`。`ReaderController.open` 按格式选择 PdfEngine 或 PptxEngine。`show` 先渲染页，再向外报告页码和提取的文字。[阅读器控制器](../web-project/src/reader-core/controller.ts)

PDF 的清晰度由显示尺寸和设备像素比共同决定，缓存最多保留 8 个已绘制页面。PPTX 先解析幻灯片对象，再将其坐标和字号按页面缩放。表格、图片、文字与基本图形分别绘制。切换文档或离开页面需要释放旧对象，避免前一份课件继续占用内存。[PDF 引擎](../web-project/src/reader-core/pdfEngine.ts) · [PPTX 引擎](../web-project/src/reader-core/pptxEngine.ts)

笔记的 `anchor.fileId` 和 `anchor.page` 一起定位一页。笔记区将两者组成 `#/reader/demo-pdf?page=2`，其中文件 id 是路由参数，页码是查询参数。`references.ts` 另负责解析正文里的片段或幻灯片引用。渲染前后分别禁用原始 HTML、净化生成内容。[笔记列表](../web-project/src/views/NotesView.vue) · [引用插件](../web-project/src/core/markdown/references.ts)

### 番茄为什么刷新后还能继续

点击开始时，组件把事件交给 `useTimerStore().dispatch`。`timerReducer` 计算新的状态和可选的学习记录。store 更新两者并触发持久化。首页、专注页和阅读页因此读取同一只钟。[计时控件](../web-project/src/components/focus/TimerControls.vue) · [计时 store](../web-project/src/stores/timer.ts)

假设 14:00 开始 25 分钟，endAt 对应 14:25。14:05 暂停时保留 20 分钟，14:12 恢复后截止时间为 14:32。完成记录中的实际秒数为 1500，暂停的七分钟不计入。读测试时将状态经 JSON 序列化再恢复，就能模拟刷新。[计时状态机](../web-project/src/core/timer.ts) · [计时测试](../web-project/tests/timer.spec.ts)

### 周次和导出如何共用一份课表

`getWeekIndex` 用上课日期与学期首日的校历天数差计算周次。`getCoursesOn` 同时匹配星期和周次，最后依节次时间排序。`detectConflicts` 检查星期相同、节次区间重叠、周次数组相交三个条件。[排课规则](../web-project/src/core/schedule.ts)

`buildIcs` 将每个时段的每个周次展开为一次事件。例如一门单周课只生成它实际开课的那些周。日历导出既考虑中文 UTF-8 字节数，也处理逗号、分号和换行。图片使用独立导出布局。[导出函数](../web-project/src/core/export.ts) · [导出界面](../web-project/src/components/schedule/ScheduleExport.vue)

### 列表为什么搜索后从第一页开始

`queryList(items, options)` 对每条记录依次执行字段筛选、全部关键词匹配，随后排序并取当前页这一段。它返回 list、total、page、pageCount，保留输入数组原来的顺序。视图用 `computed` 从当前 store 和筛选条件获得结果，用 `watch` 在用户修改条件时回到第 1 页。[列表查询](../web-project/src/core/query.ts) · [代码库](../web-project/src/views/SnippetsView.vue)

### AI 草稿在什么时候写入

`buildContext` 将可发送的材料分成独立项目，超长页文字、笔记或代码会被截断并标记。提示词集中在 prompts.ts。`getProvider` 按设置选择 Mock 或兼容服务。业务调用依赖同一个接口，取消请求的信号随请求传递。[上下文](../web-project/src/core/ai-context.ts) · [提供者接口](../web-project/src/ai/provider.ts)

写入类任务先返回结果，`ConfirmPreview.vue` 提供可编辑的预览。用户确认后才更新目标笔记、代码或课表。组员演示时可以先取消一次并核对列表，再重新生成、确认保存和刷新核对。[确认预览](../web-project/src/components/ai/ConfirmPreview.vue)

## 现场抽查可以这样练

| 教师操作 | 找到代码并解释 | 怎样知道改对了 |
| --- | --- | --- |
| 改标题 | 修改对应视图模板的 h1。浏览器标签页由路由 meta.title 决定 | 打开对应页面，检查页面标题或浏览器标签 |
| 增加列表项 | 在课程表单填一门新课，沿 saveCourse 跟踪到 courses 数组 | 选中对应周次、刷新并核对课程 |
| 修改校验规则 | 如要把笔记标题上限调短，同时核对 NoteEditor 的输入限制和保存时检查 | 测试上限内、刚好到上限和超限三种输入 |
| 说明组件数据来源 | FocusStage 和顶栏计时标签都通过 useTimerView 读取计时 store。初始默认值来自 seed，历史状态由 persist 恢复 | 在专注页开始，在顶栏和首页看到同一剩余时间 |
| 解释一个错误 | 用 `8-1周` 触发周次错误，走到 parseWeeks 的有序边界判断。改为 `1-8周` | 表单恢复可提交，且相应周次出现在课表中 |

## 鸿蒙部分如何接着读

现阶段先读 [standalone.ts](../web-project/src/reader-core/standalone.ts) 与 [viewer.html](../web-project/reader-assets/viewer.html)。它们把同一阅读器暴露为 StudyReader。ArkWeb 可通过四个回调接收就绪、翻页、当前页文字和错误。下载位置、页面返回、preferences、服务卡片以小组实际 Stage 工程接入结果为准。

组员接入后按“EntryAbility 接收启动参数 → Index 的 Navigation / Tabs → 页面发起 action → Service 写 preferences → AppStorage 刷新 UI → WidgetService 更新卡片”的路线逐项对照源码。答辩时结合真实文件和模拟器，说明组件收到的参数、驱动列表重画的状态，以及应用重启时恢复数据的位置。当前仓库尚未获得原始 DevEco 工程，无法把这条路线记作鸿蒙实测结果。

### 可以先读的 ArkTS 代码

模型声明已经放在 [Models.ets](../harmony-project/entry/src/main/ets/model/Models.ets)，全套字段和 Web 契约逐字核对。[Timer.ets](../harmony-project/entry/src/main/ets/core/Timer.ets) 用显式拷贝创建新状态，暂停时保存剩余毫秒。[Schedule.ets](../harmony-project/entry/src/main/ets/core/Schedule.ets) 和 Web 使用相同的北京时间校历，日历和 CSV 共享节次取时逻辑。

ArkTS 对动态属性访问有约束。[Query.ets](../harmony-project/entry/src/main/ets/core/Query.ets) 让页面用带类型的函数读取可搜索字段、筛选条件和排序值。它和 Web 仍应用相同的关键词、分页与排序规则。[AiContext.ets](../harmony-project/entry/src/main/ets/core/AiContext.ets) 按页读取课件，检查取消信号并逐层合并摘要。[Validators.ets](../harmony-project/entry/src/main/ets/core/Validators.ets) 从混有说明文字的模型回复抽取 JSON，再由调用方逐字段验证。

[SharedCore.test.ets](../harmony-project/entry/src/test/SharedCore.test.ets) 是给 DevEco/Hypium 的测试套件。每条输入来自同源 JSON，由脚本生成有类型的测试常量。主机对照命令已验证这些函数在 Node 环境中的业务结果。以下代码未经实际编译，最终以真实 SDK 的编译和 Hypium 原生运行输出为准。具体步骤见[运行手册](RUN.md)。[ArkTS 迁移规范](https://developer.huawei.com/consumer/cn/doc/HarmonyOS-Guides/typescript-to-arkts-migration-guide/)

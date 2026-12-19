# 共享数据契约

[mock/seed.json](mock/seed.json) 是两端的初始数据，结构完整但各列表为空：没有预设课程、课件、笔记、代码和对话，AI 未连接。学期开始日期留空，Web 首次打开时临时填入本周一，用户在课程表确认后才算设置完成。所有内容由用户自己创建。

## 文件和实体

| 根字段 | 类型 | 用途 |
| --- | --- | --- |
| semester | SemesterConfig | 校历开始日期、总周数和节次时间 |
| courses | Course[] | 课程的名称、教师、地点与多个上课时段 |
| timerSettings、timerState | TimerSettings、TimerState | 下一轮配置和可恢复的当前状态 |
| sessions | FocusSession[] | 过去 30 天内实际学习的记录，提前结束的记录注明 abandoned |
| files | StudyFile[] | 课件元数据和上次页码，二进制独立存储 |
| notes | Note[] | Markdown 正文、标签、可选课件页锚点 |
| snippets | Snippet[] | 源码、语言、标签、收藏及使用次数 |
| conversations、aiSettings | Conversation[]、AiSettings | 本地会话、服务配置与学习偏好。aiSettings.profiles 为每个服务商分别记住的地址、模型和 Key，verifiedAt 是最近一次测试连接成功的时间（0 表示未验证） |

Web 的详细字段声明见 [models.ts](../web-project/src/shell/types/models.ts)。日期只写 `YYYY-MM-DD`，课表时间只写 `HH:mm`。学期以七个连续校历日为一周，启用新学期时推荐选择周一。所有 `createdAt`、`updatedAt`、`endAt` 等时间点都用 Unix 毫秒时间戳。课程在上海时间上课，即使浏览器使用其他时区也按同一校历计算。

id 是稳定字符串。重命名课件、笔记或代码片段时保留 id。`courseId` 可省略，表示未分类。`sessions[].dayOfWeek` 以 1 表示周一，以 7 表示周日。节次和页码也从 1 开始。`weeks` 为升序、去重、落在学期范围内的整数数组。规则解析接受 1 至 53 周，课程表单还应按当前学期的 totalWeeks 校验。双端只通过 id 建立关联。

## 测试校历与测试课件

单元测试需要固定的课程数据，放在 [test-calendar.json](test-calendar.json)：校历从 2026 年 9 月 7 日开始，共 18 周，六门课包括单双周时段。[test-cases.json](test-cases.json) 里的课程 id 指向这份校历。它只用于测试，不会出现在应用里。Web 的浏览器流程测试和阅读器冒烟测试另用 `web-project/tests/fixtures/` 下的两份原创课件（structures.pdf、networks.pptx），应用本身不附带任何课件。

## 引用与锚点

笔记里的 `[[snippet:<id>]]` 渲染成跳到代码详情（`#/snippets/<id>`）的标签，`[[slide:<fileId>#<页码>]]` 跳到课件那一页。`anchor: { "fileId": "...", "page": 2 }` 把整条笔记钉到课件第二页。删除目标后正文保留，显示层提示引用已失效，页锚点显示“课件已删除”。行首的 `- [ ]`、`- [x]` 渲染为待办勾选框。

## 本机用户与存储位置

Web 端支持同一浏览器里的多个本机用户，每人的数据互不可见。

| 位置 | 内容 |
| --- | --- |
| localStorage `mindgap:users` | 用户名单 `{ version: 1, data: { users, lastUserId } }`。每个用户有 id、名字、头像颜色、创建和最近使用时间；设了密码时另有 `lock: { salt, hash, iterations }`（PBKDF2-SHA256 摘要，不存明文） |
| sessionStorage `mindgap:session` | 当前标签页正在使用的用户 id；空字符串表示刚点了「切换用户」 |
| localStorage `mindgap:u:<用户 id>:<仓库名>` | 该用户各仓库的快照，格式见下一节；笔记编辑模式等界面偏好也存在这个前缀下 |
| IndexedDB `mindgap-files-<用户 id>` | 该用户导入的课件文件和缩略图 |

产品改名前保存的数据用的是旧名字开头的键（如 `<旧名>:notes`、`<旧名>:u:<用户 id>:notes`）和 `<旧名>-files…` 课件数据库。每次打开页面时 [legacyNames.ts](../web-project/src/shell/services/legacyNames.ts) 先按内容（键名后半段是上表的仓库名，值是 `{ version, data }` 快照）认出旧名字，把这些键和课件数据库搬到 `mindgap` 名下，新名字下已有的键不覆盖，然后再按下面的规则进入。

打开页面时：本标签页已选过用户就直接进入；只有一个没设密码的用户时也直接进入；其余情况先显示选择用户的页面。第一次新建用户时，如果浏览器里已有旧版留下的、不带用户前缀的数据（`mindgap:<仓库名>` 和 `mindgap-files`），会整体归到这个用户名下。删除用户会删掉他名下的全部键和课件数据库。备份文件只包含当前用户的数据，可以恢复到任意用户名下。

## 版本与升级

localStorage 中每个仓库（键名见上一节）保存为 `{ "version": 2, "data": {...} }`，当前格式版本号为 2（`SNAPSHOT_VERSION`）。读取版本号更低的快照时先经过 [migrate.ts](../web-project/src/shell/plugins/migrate.ts)，再按默认值补齐缺少的字段，随后立即以当前版本写回。版本 1 是 MindGap 最早的演示版写下的快照，那时首次打开会自动写入一套演示课程和资料；迁移时只移除这些演示记录（id 列在 [legacyDemo.ts](../web-project/src/shell/services/legacyDemo.ts)），用户自己的数据原样保留，指向已移除课程的关联改为未关联，AI 设置改回未连接。以后改了会被保存的数据结构，就在 migrate.ts 里写转换并把版本号加一。

设置页导出的备份文件格式为 `{ "app": "mindgap", "version": 2, "exportedAt", "stores": {...}, "files"?: [...] }`，恢复时同样经过迁移和字段校验，全部通过后才一起写入。

## 计时与恢复

| phase | 说明 |
| --- | --- |
| idle | 等待开始专注 |
| focusing | 按 endAt 计算专注剩余时间 |
| paused | pausedPhase 保存原阶段，remainingMs 保存暂停时余量 |
| shortBreak、longBreak | endAt 大于零表示计时中，等于零表示等待开始休息 |

计时器从事件接收当前时间。打开应用先发一次 tick，若上一轮已到期，按实际截止时间记账。后台多个小时不会产生一串无人参与的新番茄。提前结束只计实际专注秒数，忽略暂停时间，少于 60 秒省略记录。新状态中的可选字段 `plannedMinutes` 冻结本轮时长，兼容没有该字段的旧状态时读取设置值。到期的专注进入休息，提前结束的专注回到空闲。发出 reset 会清零本轮累计次数。

## 导出与验证

日历的每个具体上课日对应一个 VEVENT。课程、时段序号（从 0 开始）和周次组成稳定 UID。时间标为 Asia/Shanghai，DTSTAMP 为 UTC。输出用 CRLF，每行最多 75 个 UTF-8 字节。换行处保留完整字符，续行空格计入长度。详见 [RFC 5545 第 3.1 节](https://www.rfc-editor.org/rfc/rfc5545#section-3.1)。

[共享测试向量](test-cases.json) 用确定的输入和预期值记录校历、导出、列表和计时边界。fixture 中的引用和 AI JSON 分组供对应模块校验。对照 [Web 测试](../web-project/tests/) 可读出每组测试的调用方法。

## 两端对照

ArkTS 对应声明在 [Models.ets](../harmony-project/entry/src/main/ets/model/Models.ets)。`node scripts/harmony-fixtures.mjs` 从 Web 工程目录执行，校验模型声明以及生成的 Hypium 向量都与当前仓库数据一致。`node scripts/harmony-core-check.mjs` 在 Node 上执行纯计算断言。SDK 编译与实际运行需要在 DevEco 中验证。

## 鸿蒙 FocusCard

`entry/src/main/ets/core/NativeStudy.ets` 中的 FocusCardData 是鸿蒙动态卡片的传输结构。它是原生宿主的视图数据，没有更改 Models.ets 或 Web 的 WidgetSnapshot。两端仍使用相同课程、TimerState 和 FocusSession 模型。

| 字段 | 类型 | 含义 |
| --- | --- | --- |
| title | string | 专注任务名，附暂停或休息状态，空闲时为开始提示 |
| timerText | string | 暂停、等待休息或空闲时的显示文本 |
| remainingMs | number | 从 Timer 核心状态得到的剩余毫秒，最低为零 |
| endAt | number | 当前实际运行阶段的毫秒截止时间，暂停、等待或未落盘的到期阶段为零 |
| running | boolean | 是否存在尚未到期的活动阶段 |
| nextName | string | Schedule.nextCourse 返回的课程名，空值显示暂无下一节课 |
| nextTime | string | 北京时间日期与开始、结束时间 |
| nextLocation | string | 下一节课地点，可为空 |
| todayMinutes | number | 北京时间当日结束的学习记录实际秒数之和，向下取整为分钟 |
| empty | boolean | 无活动阶段且无下一节课 |
| updatedAt | number | 快照生成时的毫秒时间戳 |

页面与卡片均由 core/Schedule 的 nextCourse 查找下一节课。剩余时间先经 core/Timer 的 tick 和原状态字段生成。卡片不写入学习记录，应用恢复时由 Store 结算并持久化，避免两个进程重复记账。

卡片 ID 保存在 mindgap_forms 私有 preferences。扩展添加、移除卡片时更新 ID。卡片 ID 变更与推送在各自进程中串行执行，单次失败不会阻塞后续操作。主界面每次推送前重读缓存后的持久化 ID，使用 formProvider.updateForm 更新已注册卡片。新建卡片和系统 onUpdateForm 均直接读取同一份应用沙箱快照。

以下时机主动刷新。

- 应用初始化、前台页面显示。
- 开始、暂停、继续、结束，以及应用内发现计时到期。
- 保存或删除课程、修改学期。
- 其他已成功保存的学习数据变更。

动态 2×4 卡片用 TextTimer 在宿主内显示倒计时，新快照按 endAt 和当前时间抵消传输与宿主重建延迟，暂停时显示固定余量。宿主可见且 onTimer 回调发现到期时，通过 message 动作请求扩展重新读取快照。锁屏或后台可能不触发该回调，仍依赖系统调度或应用前台刷新。updateDuration 设为 1，由系统按服务卡片预算调度，通常最短约 30 分钟。没有申请后台每秒执行权限。应用关闭且宿主不执行计时回调期间的到期阶段，以及下一节课变化，需等待系统刷新或重新打开应用，桌面实际更新节奏仍需设备验证。卡片以 router 动作打开 EntryAbility 并传入 route=focus，同时支持冷启动和 onNewWant 热启动。

刷新周期依据见[华为卡片更新文档](https://developer.huawei.com/consumer/en/doc/HarmonyOS-Guides/form-refresh-and-data-interaction/)。

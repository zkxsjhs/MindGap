# 共享数据契约

固定演示快照以 2026 年 11 月 23 日为观察日。校历从 2026 年 9 月 7 日开始，共 18 周。复制同一份 JSON 到两端即可重现同一组课程、笔记和统计。界面的“今天”仍取设备当前时间。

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
| conversations、aiSettings | Conversation[]、AiSettings | 本地会话、服务配置与学习偏好 |

Web 的详细字段声明见 [models.ts](../web-project/src/types/models.ts)。日期只写 `YYYY-MM-DD`，课表时间只写 `HH:mm`。学期以七个连续校历日为一周，启用新学期时推荐选择周一。所有 `createdAt`、`updatedAt`、`endAt` 等时间点都用 Unix 毫秒时间戳。课程在上海时间上课，即使浏览器使用其他时区也按同一校历计算。

id 是稳定字符串。重命名课件、笔记或代码片段时保留 id。`courseId` 可省略，表示未分类。`sessions[].dayOfWeek` 以 1 表示周一，以 7 表示周日。节次和页码也从 1 开始。`weeks` 为升序、去重、落在学期范围内的整数数组。规则解析接受 1 至 53 周，课程表单还应按当前学期的 totalWeeks 校验。双端只通过 id 建立关联。

## 演示数据

六门课包括单双周时段。12 条笔记中 4 条有页锚点，另有 2 条引用代码。15 个代码片段包括 C++、Python、JavaScript、Java。原创课程材料在 [mock/files](mock/files/) 下。演示 PDF 的 id 是 `demo-pdf`，PPTX 是 `demo-pptx`。上传的课件使用新 id，用户可上传重名文件。

例如笔记里的 `[[snippet:binary-search]]` 可跳转到二分查找片段。`anchor: { "fileId": "demo-pdf", "page": 2 }` 把笔记钉到课件第二页。删除目标保留正文。显示层负责提示引用已失效，删除课件后页锚点显示“课件已删除”。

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

ArkTS 对应声明在 [Models.ets](../harmony-project/entry/src/main/ets/model/Models.ets)。`node scripts/harmony-fixtures.mjs` 从 Web 工程目录执行，校验模型声明以及生成的 Hypium 向量都与当前仓库数据一致。`node scripts/harmony-core-check.mjs` 在 Node 上执行纯计算断言。SDK 编译与实际运行记录留在 DevEco 的 H0 验收中。

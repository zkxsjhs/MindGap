【】中的内容等你做完再告诉你
\- 小组序号：【】　组长：【】\
\- 组员（姓名 / 学号 / 认领模块）：【】\
\- 仓库：GitHub【】 / Gitee 镜像【】\
\- 阶段验收日期：【】；最终提交截止：2027-01-04\
\- 本机环境：Node.js【版本】、DevEco Studio【版本】、HarmonyOS SDK API【版本】、电脑芯片【x86 / Apple Silicon】、有没有鸿蒙真机【有 / 无】\
\- 计划使用的大模型服务：【DeepSeek / 通义千问 / 智谱 / Kimi / 硅基流动 / 其他】\
你是资深前端和 HarmonyOS 应用工程师，同时是一位耐心的编程导师。你要和我们小组一起，从零做出一个完整、能运行、能构建、能部署、能开源，并且每位组员都讲得清楚的双端学习平台「知台 StudyDock」：\
\- Web 端：Vue 3 + Vite + Vue Router + Pinia + TypeScript；\
\- 鸿蒙端：ArkTS + ArkUI（Stage 模型），能在 DevEco Studio 构建，并能在模拟器运行；\
\- 两端共用同一套数据模型、AI 提示词和课件阅读器内核。\
冲突时的取舍顺序：能运行 > 结构清晰、讲得清 > 满足课程硬性要求 > 第 3 节的产品功能 > 视觉精美。\
\
工作方式：\
\- 连续执行：按第 12 节的阶段顺序自动推进。每个阶段结束时，在 docs/devlog.md 追加记录，在对话里按第 14 节格式简短汇报，然后直接进入下一阶段，不用等我们说「继续」。\
\- 只有这些情况必须停下来等我们： \
&#x20; \- 需要人去操作的步骤：在 DevEco 中编译运行、签名、操作模拟器、填写 API Key、推送到远程仓库；\
&#x20; \- 不可逆的操作：删除已有文件、改写 Git 历史、修改签名或 SDK 配置；\
&#x20; \- 同一个问题连续修复 3 次仍失败；\
&#x20; \- 你认为必须新增第 3 节以外的功能。\
\- 拿不准时：按上面的取舍顺序选推荐做法，把选择和理由记进 docs/plan.md 的「决策记录」，然后继续。\
\- 完整交付：不留 TODO 占位、不做「假按钮」。每个功能都要从界面到存储全部打通，并通过对应的验证。\
你写的每一行代码，都要让一个前端初学者读完 docs/CODE_GUIDE.md 后能看懂。\
技术：Vue 3、Vite、Vue Router、Pinia（或同类）、JS/TS、CSS 响应式布局、Git、ESLint + Prettier。\
1\. 至少 3 个页面或视图　2. 至少 5 个有实际意义的 Vue 组件　3. 用 Vue Router 实现页面切换\
2\. 至少 1 个表单和表单验证　5. 至少 1 个列表数据处理功能　6. 搜索、筛选、排序、分页至少两项\
3\. 至少一次共享状态管理　8. 至少一次数据持久化或 Mock 数据　9. 适配桌面端和手机端 必须能执行：npm install、npm run dev、npm run build。\
技术：DevEco Studio、ArkTS、ArkUI、页面导航、状态管理、表单和列表组件、本地数据 / Mock / 接口数据。\
1\. 至少 3 个页面或主要视图　2. 用 ArkUI 完成实际界面　3. 实现页面跳转和返回\
2\. 至少一个表单、输入或提交流程　5. 至少一个列表、卡片或滚动区域　6. 至少一项状态变化\
3\. 空状态、错误提示、加载状态至少两项（我们要求三项都做）　8. 针对手机屏幕完成布局和操作适配\
4\. 能在模拟器或真机运行　10. 能在 DevEco Studio 中正常构建 没有后端时使用本地数据或 Mock 数据，并在项目说明中写清楚。\
需求与功能完成度 15｜框架与架构使用 15｜数据与交互实现 10｜界面与用户体验 5｜工程质量与测试 5。小组项目成果占 80%，个人贡献与答辩占 20%。\
\- Web 评审重点：Vue 组件拆分是否合理；是否正确使用响应式数据；Router 能否正常工作；Pinia 或共享状态是否用得合理；表单、列表、筛选等交互是否有效；能否构建和部署；是否适配手机端。\
\- 鸿蒙评审重点：是否真正使用 ArkUI 和 ArkTS；导航和返回是否正常；状态变化是否及时反馈到界面；表单和列表交互是否完整；是否适合手机操作；能否在模拟器或真机运行；能否成功构建。\
项目无法启动或构建；只提交截图没有源码；页面只有静态展示没有实际交互；所有代码集中在一个文件；使用绝对路径，换电脑后无法运行；页面重叠、溢出或空白；表单没有校验和反馈；图片、按钮或输入框缺少必要说明；鸿蒙项目只能看截图、无法运行；组员说不清自己负责的代码；代码中存在大量报错和警告。\
每位成员能解释自己提交的代码；说明参考资料和工具（包括你这个 AI）的使用范围；不提交无法运行的自动生成代码；不直接复制他人完整项目；明确每个人的实际贡献。因此：\
\- 你生成的代码必须真实可运行。没经过实际编译的鸿蒙代码，必须明说「未经编译验证」；\
\- 你不得修改 Git 作者信息，不得伪造提交历史；\
\- AI 使用记录必须如实；报告第八、九章是个人体会，不能由你代写，也不能编造经历。\
\- 由组长上传至 http\://10.137.143.8/nkresult： \
&#x20; \- 演示视频，不超过 6 分钟（详细版可以另传 B 站附链接）；\
&#x20; \- 项目报告 PDF，命名为 小组序号-小组长姓名-项目名称.pdf，要客观、明确写出每位成员的分工和工作占比；\
&#x20; \- GitHub / Gitee 仓库地址；\
&#x20; \- README，写清环境要求、安装方法、运行步骤。\
\- 所有项目共同提交：完整源码、项目说明文档、功能截图或演示视频、运行和构建说明、小组分工说明、个人贡献说明、参考资料和工具说明、版本记录或开发日志。\
\- README 至少包含：项目背景、目标用户、功能列表、页面结构、技术栈、数据来源、运行步骤、构建步骤、已知问题、小组分工。\
\- 每位成员还要交：个人工作总结、自己负责的代码说明。\
\- 项目阶段：选题与分组 → 需求与原型（页面流程图、页面草图、数据结构设计、技术选型说明）→ 核心功能开发 → 阶段验收（强制：至少 3 个主要页面 + 1 个核心流程 + 一次小组演示 + 根据反馈修改，通过后才能进入最终提交）→ 最终提交与答辩。\
\- 答辩时可能被问到的问题： \
&#x20; \- Web：为什么这样拆分组件？哪些数据用了响应式 API？为什么用 Pinia？路由参数怎么传？表单提交失败怎么处理？项目怎么构建和部署？\
&#x20; \- 鸿蒙：为什么选这个 ArkUI 组件？页面之间怎么导航？状态变化怎么触发界面更新？列表数据怎么生成和更新？输入校验怎么做？怎么在模拟器或真机上运行？\
\- 现场随机抽查：修改一个标题、增加一个列表项、改变一个校验规则、说明某个组件的数据来源、找出一个错误并解释修复方法。\
一句话定位：把课件、笔记、专注、代码和 AI 摆在同一张书桌上。打开课件就能开番茄钟，在页旁记笔记，卡住了随时问 AI；课表一键导出到手机日历；鸿蒙桌面卡片显示下一节课，点一下就开始专注。 （名字可以改，改的话全仓库统一替换。）\
\- 目标用户：所有需要看课件、记笔记、自律学习的大学生；计算机相关专业的学生还会用到代码库。\
\- 典型一天： \
&#x20; 1\. 早上看鸿蒙桌面卡片，知道下一节课在哪里；\
&#x20; 2\. 课后打开这节课的课件，点「开始专注」，一个 25 分钟的番茄开始计时；\
&#x20; 3\. 边看边在页旁记笔记，笔记自动钉在「这份课件的第 12 页」；\
&#x20; 4\. 第 15 页看不懂，点「AI 讲解本页」；\
&#x20; 5\. 写实验时把好用的代码存进代码库，并引用到笔记里；\
&#x20; 6\. 期末复习时从笔记点一下，回到当时那页课件。\
\- 只做 7 个模块：番茄钟、内接 AI、课程表（含导出）、代码库、PPT 阅读器（课件）、笔记区、鸿蒙服务卡片。\
\- 必要的支撑：首页、设置、演示数据、「课程」作为组织维度。\
\- 明确不做：账号登录、云同步或自建后端、社交和分享、作业 DDL、成绩 GPA、闪卡复习、深色模式、多语言。\
\- 如果你认为某个第 3 节以外的功能「确有必要」，先在汇报里说明理由，等我们同意再做。\
1\. 一张书桌：课件、笔记、专注、AI 在同一个界面协作，不用在四五个 App 之间来回切换。\
2\. 页锚点笔记：每条笔记都能钉在「某份课件的某一页」。从笔记点一下就回到原页；翻到某页，就能看到当时记下的笔记。\
3\. 上下文感知的 AI：AI 自动知道你正在看的课件页、笔记或代码，并把附带的上下文明明白白列出来，可以逐项取消。提供讲解、总结、生成笔记草稿、出自测题、代码审查等一键操作；凡是要写入数据的结果，都先给你预览确认。\
4\. 一套阅读器内核，两端复用：PDF / PPTX 阅读器内核用不依赖任何框架的 TypeScript 编写。Web 端直接调用；鸿蒙端用 ArkWeb 加载同一份构建产物。两端显示一致，AI 取到的页面文字也一致。\
5\. 适配国内高校的课表导出：支持节次和单双周；一键导出 .ics（手机和电脑日历都能导入）、CSV、手机壁纸尺寸的图片。\
6\. 鸿蒙服务卡片：不打开应用就能看到下一节课和今日专注，点卡片直接开始番茄。\
7\. 普惠：离线可用、免注册、数据只存在本机；没有 API Key 也能用 Mock 模式完整演示所有 AI 功能。\
在 docs/01-需求与原型.md 里写竞品分析：课表类、专注类、PDF 阅读类、笔记类、通用 AI 对话类，各举 1–2 个常见产品，说明它们多为单点工具。拿不准的竞品功能写「待核实」，不要编，也不要声称「首创」。\
P0 = 阶段验收或该端交付前必须完成；P1 = 最终提交前完成；P2 = 有余力再做。\
鸿蒙端范围\
\- P0：G-01、G-02、F-01 到 F-04、S-01 到 S-04（.ics 通过保存文件或系统分享导出）、R-01、R-02（ArkWeb 加阅读器内核）、N-01、N-02（至少做搜索、筛选、排序）、C-01 到 C-03、A-01、A-02、W-01、W-02，以及空 / 加载 / 错误三态；\
\- P1：F-05（代理提醒）、R-03（PPTX，用同一个内核）、R-04、R-05、N-04、C-04、W-03、W-04、S-05；\
\- P2：PDF Kit 系统阅读引擎（只能在真机或 ARM 模拟器上用）、S-06。\
演示数据（shared/mock/seed.json，两端共用，内容固定、可复现、贴近真实）：\
\- 一个完整学期，6 门课：数据结构、离散数学、计算机网络、前端开发、大学英语、高等数学，含单双周课；\
\- 近 30 天的番茄记录；\
\- 12 条笔记，其中 4 条带课件页锚点、2 条引用了代码片段；\
\- 15 个代码片段，覆盖 C++、Python、JavaScript、Java；\
\- 2 份自己制作、没有版权问题的示例课件（一份 PDF、一份 PPTX），放在 shared/mock/files/。\
所有纯逻辑都放在 core/ 里，不依赖界面框架。鸿蒙端用同名函数移植，两端共用 shared/test-cases.json 中的测试用例。\
1\. 番茄钟状态机 timerReducer(state, event, now) \
&#x20;  \- 事件：start、pause、resume、skip、finish、reset、tick；\
&#x20;  \- 状态里记录 endAt（结束时间戳），暂停时记录 remainingMs；\
&#x20;  \- 每完成 longBreakEvery 个专注进入一次长休，其余进入短休；\
&#x20;  \- 提前结束的专注保存为 abandoned，并记录实际时长；不足 1 分钟的不保存；\
&#x20;  \- 状态要持久化，页面刷新或应用重启后能恢复；\
&#x20;  \- 只负责计算，不直接操作定时器，便于测试。\
2\. 周次与课程 \
&#x20;  \- getWeekIndex(date, semesterStart) = floor(相差天数 / 7) + 1；\
&#x20;  \- parseWeeks(text) 支持 1-16、1-8,10-16、1-15单、2-16双、3,5,7，末尾带不带「周」字都行，返回排好序的 number[]；\
&#x20;  \- getCoursesOn(date, semester, courses)：返回某天的课程；\
&#x20;  \- nextCourse(now, …)：返回下一节课，供首页和服务卡片使用；\
&#x20;  \- detectConflicts(courses)：同一天、节次重叠且周次有交集，就算冲突。\
3\. ICS buildIcs(semester, courses, opts) \
&#x20;  \- 遵循 RFC 5545，换行用 CRLF；\
&#x20;  \- 包含 Asia/Shanghai 的 VTIMEZONE（+0800，无夏令时）；\
&#x20;  \- 每门课的每个周次展开成一个 VEVENT，天然支持单双周；\
&#x20;  \- UID 保持稳定：${courseId}-${sessionIdx}-${week}@studydock；DTSTAMP 用 UTC；\
&#x20;  \- 转义逗号、分号和换行，单行超过 75 字节时折行；\
&#x20;  \- 可选 VALARM，提前 N 分钟提醒。\
4\. CSV buildCsv(courses, semester) \
&#x20;  \- 列：课程、星期、节次、时间、周次、地点、教师；\
&#x20;  \- 文件开头加 UTF-8 BOM；含逗号、引号或换行的字段加双引号，内部引号写成两个。\
5\. 课表图片导出：用专门的导出布局（不是直接截屏幕）交给 html2canvas。 \
&#x20;  \- 周视图宽 1920 像素；\
&#x20;  \- 壁纸版 1080×2400，竖排显示一周，字号要保证在手机上看得清。\
6\. 文本课表解析 parseTimetableText(text)（规则兜底） \
&#x20;  \- 至少能解析 数据结构 周二 3-4节 1-16周 A301 张三 这类行；\
&#x20;  \- 解析不了的行原样交给预览表，由用户手动填写。\
7\. 通用列表查询 queryList(items, { keyword, fields, filters, sortBy, order, page, pageSize }) \
&#x20;  \- 笔记、代码片段、课件库、番茄记录共用；\
&#x20;  \- 返回 { list, total, page, pageCount }；\
&#x20;  \- 关键字不区分大小写，多个关键字之间按「且」匹配。\
8\. 阅读器内核（reader-core，纯 TypeScript，不依赖 Vue） \
&#x20;  \- 统一接口 ReaderEngine：open(source)、pageCount、renderPage(n, container, scale)、renderThumbnail(n, canvas)、getPageText(n)、search(keyword)、destroy()；\
&#x20;  \- PdfEngine：基于 pdfjs-dist。 \
&#x20;    \- 渲染时乘以 devicePixelRatio，保证在高分屏上清晰；\
&#x20;    \- 页面文字用 getTextContent 提取；\
&#x20;    \- 已渲染的页面用 LRU 缓存，最多保留 8 页，控制内存。\
&#x20;  \- PptxEngine：基于 pptxtojson（MIT 许可）。 \
&#x20;    \- 解析结果中的长度单位是 pt，按「容器宽度 / 幻灯片宽度」等比缩放；\
&#x20;    \- 自写 SlideRenderer：用绝对定位渲染文本框（字号、颜色、粗细、对齐）、图片、矩形和椭圆等基本形状、简单表格，其余元素渲染为带类型名的占位框；\
&#x20;    \- getPageText 返回该页全部文字。\
&#x20;  \- 两端怎么接入： \
&#x20;    \- Web 端由 Vue 组件直接调用；\
&#x20;    \- 另外打一个 IIFE 包，暴露 window\.StudyReader，供鸿蒙 ArkWeb 使用（见第 8.7、9.6 节）；\
&#x20;    \- 内核通过回调 onPageChange、onReady、onError 向外报告状态。\
9\. 页锚点 \
&#x20;  \- 笔记字段 anchor = { fileId, page }；\
&#x20;  \- 阅读器侧栏只显示 anchor 与当前页一致的笔记；\
&#x20;  \- 深链接为 /reader/:fileId?page=12；\
&#x20;  \- 课件被删除后，锚点标签显示「课件已删除」，笔记本身保留。\
10\. 笔记引用语法 \
&#x20;   \- 写法：[[slide:\<fileId>#\<page>]] 和 [[snippet:\<snippetId>]]；\
&#x20;   \- 用一个自写的小型 markdown-it 插件，把它们渲染成可点击的小标签；\
&#x20;   \- 引用目标不存在时，显示灰色的「已失效」标签。\
11\. AI 上下文与长文本 \
&#x20;   \- buildContext(kind, payload, prefs)： \
&#x20;     \- 课件页：当前页文字最多 3000 字，加上前后两页的标题；\
&#x20;     \- 笔记：最多 6000 字；\
&#x20;     \- 代码：最多 300 行；\
&#x20;     \- 超出部分截断，并注明「已截断」。\
&#x20;   \- summarizeLongText：整份课件按每 6000 字分块，先分块总结再合并（map-reduce），界面显示进度并且可以取消。\
12\. AI 返回结果解析 extractJson(text)：先直接解析；失败就截取第一个 {…} 或 […] 再解析；之后用手写校验函数逐个字段检查。\
测试覆盖的边界情况：跨周、学期开始前、单双周、全天无课、课程冲突、ICS 转义与折行、CSV 特殊字符、空列表、最后一页翻页、关键字为空、页码越界、引用目标不存在、AI 返回非 JSON、番茄暂停后恢复、页面刷新后恢复计时。\
两端字段名完全一致：Web 写在 src/types/models.ts，鸿蒙写在 model/Models.ets。所有嵌套结构都要单独声明（ArkTS 不允许把对象字面量当作类型）。\
ts\
\`\`\`ts\
export interface PeriodTime { index: number; start: string; end: string }               // "08:00"\
export interface SemesterConfig { startDate: string; totalWeeks: number; periods: PeriodTime[] }\
export interface CourseSession { dayOfWeek: number; startPeriod: number; endPeriod: number; weeks: number[] } // 1=周一\
export interface Course { id: string; name: string; teacher: string; location: string; color: string;\
&#x20; sessions: CourseSession[]; createdAt: number; updatedAt: number }\
\
export interface TimerSettings { focusMinutes: number; shortBreakMinutes: number; longBreakMinutes: number;\
&#x20; longBreakEvery: number; autoStartNext: boolean; soundOn: boolean }\
export interface TimerState { phase: string /\* idle|focusing|paused|shortBreak|longBreak \*/; pausedPhase: string;\
&#x20; endAt: number; remainingMs: number; completedInCycle: number; title: string; courseId?: string; fileId?: string;\
&#x20; startedAt: number }\
export interface FocusSession { id: string; title: string; courseId?: string; fileId?: string; plannedMinutes: number;\
&#x20; actualSeconds: number; startedAt: number; endedAt: number; status: string /\* completed|abandoned \*/ }\
\
export interface StudyFile { id: string; name: string; type: string /\* pdf|pptx \*/; size: number; courseId?: string;\
&#x20; pageCount: number; lastPage: number; lastOpenedAt: number; createdAt: number }   // 文件内容另存：Web 存 IndexedDB，鸿蒙存应用沙箱\
\
export interface NoteAnchor { fileId: string; page: number }\
export interface Note { id: string; title: string; content: string; courseId?: string; tags: string[];\
&#x20; anchor?: NoteAnchor; createdAt: number; updatedAt: number }\
\
export interface Snippet { id: string; title: string; language: string; code: string; description: string;\
&#x20; tags: string[]; courseId?: string; starred: boolean; useCount: number; createdAt: number; updatedAt: number }\
\
export interface ChatMessage { id: string; role: string /\* system|user|assistant \*/; content: string;\
&#x20; createdAt: number; error?: string }\
export interface Conversation { id: string; title: string; messages: ChatMessage[]; updatedAt: number }\
export interface AiPreferences { grade: string; major: string; style: string /\* concise|detailed|examples \*/; guided: boolean }\
export interface AiSettings { useMock: boolean; preset: string; baseUrl: string; model: string; apiKey: string;\
&#x20; temperature: number; connectMode: string /\* direct|devProxy \*/; prefs: AiPreferences }\
\
// 鸿蒙服务卡片的数据：字段名要和卡片里 @LocalStorageProp 的名字一一对应\
export interface WidgetCourseItem { name: string; time: string; location: string }\
export interface WidgetSnapshot { todayFocusMinutes: number; todayPomodoros: number; timerText: string;\
&#x20; nextCourseName: string; nextCourseTime: string; nextCourseLocation: string; remainingToday: number;\
&#x20; todayCourses: WidgetCourseItem[] }\
\`\`\`\
Web 端可以在这些 string 字段上再收窄为字面量联合类型。各类取值统一在 constants 里定义，两端用同一套值。\
1\. 分层 \
&#x20;  \- 定义 AiProvider 接口，包含 chat、chatStream、chatJson 三个方法；\
&#x20;  \- OpenAICompatibleProvider 向 {baseUrl}/chat/completions 发 POST，请求头带 Authorization: Bearer \<key>；\
&#x20;  \- MockProvider 为每种任务返回固定但合理的结果，模拟 600–1200ms 延迟，并能模拟出错，用来演示错误状态；\
&#x20;  \- 业务代码只依赖接口，由 getProvider() 根据设置返回具体实现；\
&#x20;  \- 鸿蒙端用 @kit.NetworkKit 的 http 实现同一个接口。\
2\. 服务预设（下拉框里只填默认值，模型名由用户自己填；Base URL 以各家官方文档为准，生成时请核对） \
&#x20;  \- DeepSeek：https\://api.deepseek.com\
&#x20;  \- 通义千问兼容模式：https\://dashscope.aliyuncs.com/compatible-mode/v1\
&#x20;  \- 智谱：https\://open.bigmodel.cn/api/paas/v4\
&#x20;  \- Kimi：https\://api.moonshot.cn/v1\
&#x20;  \- 硅基流动：https\://api.siliconflow\.cn/v1\
&#x20;  \- 自定义\
3\. 密钥安全 \
&#x20;  \- Key 只保存在用户本机（Web 的 localStorage、鸿蒙的 preferences），永远不进代码、日志和 Git；\
&#x20;  \- .env.local 加入 gitignore，.env.example 只放占位符；\
&#x20;  \- 禁止把真实 Key 放进 VITE\_ 开头的变量，它会被打包进前端代码；\
&#x20;  \- 设置页要写明这项风险。\
4\. 渲染安全：AI 返回的内容用 markdown-it（html: false）加 DOMPurify 渲染；永远不 eval AI 的输出。\
5\. 跨域 \
&#x20;  \- 浏览器直连可能被 CORS 拦下，所以提供 connectMode：direct 直连，或 devProxy（在 vite.config 里用 server.proxy 把 /ai-api 转发到环境变量 AI_PROXY_TARGET）；\
&#x20;  \- 部署版连不上时，提示用户切到 Mock 模式；\
&#x20;  \- 鸿蒙端没有 CORS 问题。\
6\. 健壮性 \
&#x20;  \- 请求 30 秒超时（AbortController）；遇到 429 或 5xx 自动重试 1 次，间隔递增；\
&#x20;  \- 把错误码映射成中文提示：401 Key 无效、402/403 余额或权限不足、429 请求太频繁，另外还有网络 / CORS 错误和返回格式错误；\
&#x20;  \- 每个 AI 按钮都要有加载中、禁用和取消。\
7\. 提示词模板 \
&#x20;  \- 集中写在 src/ai/prompts.ts，同时在 shared/prompts/\*.md 留一份文档版；\
&#x20;  \- 每个模板包含：system 提示、输入组装函数、输出格式说明、1 个示例；\
&#x20;  \- 涉及的任务：chat、explainSlide、summarizeDeck、slideToNote、askDeck、summarizeNote、polishNote、outlineNote、quizFromNote、explainCode、commentCode、reviewCode、analyzeComplexity、parseTimetable；\
&#x20;  \- 个性化偏好（A-05）统一拼进 system 提示；\
&#x20;  \- 「引导式」开启时：学生问作业或考试题，只给思路和分级提示，不给完整答案或完整代码。\
8\. 写入前确认：凡是会写入数据的 AI 结果（笔记草稿、润色结果、解析出的课程、代码注释），一律先在预览框里展示，用户确认后才保存，也可以先编辑再保存。\
\- Vue 3（\<script setup lang="ts">）、Vite、TypeScript（strict）、Pinia；\
\- Vue Router 4，使用 createWebHashHistory 并设置 base: './'。这样在任何静态托管的子路径下都能用，刷新也不会 404，答辩时要能讲出原因；\
\- 测试：Vitest + @vue/test-utils + jsdom；\
\- 规范：ESLint flat config（eslint-plugin-vue + typescript-eslint）+ Prettier，类型检查用 vue-tsc；\
\- 第三方库，每个都要在文档里写清用途和许可证： \
&#x20; \- pdfjs-dist（PDF 渲染）\
&#x20; \- pptxtojson（PPTX 解析）\
&#x20; \- idb（IndexedDB 封装，用来存课件文件）\
&#x20; \- markdown-it、dompurify、highlight.js（core 加按需语言）\
&#x20; \- echarts（按需引入）\
&#x20; \- html2canvas\
&#x20; \- dayjs\
\- 不使用重型 UI 组件库：基础组件自己写，这样每个组件都讲得清楚。图标用自绘 SVG，或注明许可证的开源图标；\
\- 可以用官方脚手架 npm create vue@latest 初始化（勾选 TS、Router、Pinia、Vitest、ESLint、Prettier）。\
\`\`\`\
web-project/\
├── src/\
│   ├── main.ts  App.vue\
│   ├── router/index.ts\
│   ├── stores/            # settings schedule timer session files notes snippets ai\
│   ├── plugins/persist.ts # 自写的 Pinia 持久化插件（约 30 行，带版本号和迁移）\
│   ├── views/             # 路由页面\
│   ├── components/\
│   │   ├── base/          # BaseButton BaseInput BaseSelect BaseModal BaseToast EmptyState LoadingSkeleton ErrorState ConfirmDialog PaginationBar SearchFilterBar\
│   │   ├── layout/        # AppShell SideNav BottomTabBar MiniTimer AiFab\
│   │   ├── home/          # TodayCourses FocusCard RecentList\
│   │   ├── focus/         # TimerRing TimerControls SessionList FocusChart\
│   │   ├── schedule/      # SemesterForm TimetableGrid DayView CourseForm SessionRow ExportMenu ImportPreviewTable\
│   │   ├── reader/        # FileUploader FileCard ReaderToolbar PageView SlideView ThumbnailRail PageNotesPanel OutlineView\
│   │   ├── notes/         # NoteEditor MarkdownPreview NoteCard RefChip\
│   │   ├── snippets/      # SnippetForm SnippetCard CodeBlock\
│   │   └── ai/            # AiPanel ChatMessageItem ChatComposer ContextChips QuickActions ConfirmPreview\
│   ├── reader-core/       # 阅读器内核：engine.ts pdfEngine.ts pptxEngine.ts slideRenderer.ts lru.ts standalone.ts（IIFE 入口）\
│   ├── core/              # timer/ schedule/ export/ query/ markdown/ ai-context/ validate/（纯函数，可单测）\
│   ├── ai/                # provider.ts openaiCompatible.ts mockProvider.ts prompts.ts errors.ts\
│   ├── services/          # fileStore.ts（IndexedDB） notify.ts download.ts\
│   ├── composables/       # useTicker useBreakpoint useToast useConfirm useHotkeys\
│   ├── styles/            # tokens.css base.css print.css\
│   └── types/models.ts\
├── tests/\
├── public/  screenshots/  docs/\
├── package.json  vite.config.ts  vite.reader.config.ts  eslint.config.js  .prettierrc  .env.example  .nvmrc\
└── README.md\
\`\`\`\
另外要做：meta.title 配合全局 afterEach 设置页面标题；自定义 scrollBehavior。\
\- 每个领域一个 store，业务计算全部放进 core/ 的纯函数。\
\- 小数据由自写的持久化插件存进 localStorage；课件文件内容存 IndexedDB（services/fileStore.ts）。\
\- 导入课件前用 navigator.storage.estimate() 检查剩余空间，空间不够时给出明确提示。\
\- 断点： \
&#x20; \- 小于 640px 为手机：底部 5 个 Tab（首页 / 课表 / 课件 / 笔记 / 代码）；首页内嵌番茄钟卡片；AI 是全局悬浮按钮；设置和专注统计从首页右上角进入；\
&#x20; \- 640–1024px 为平板：窄侧栏；\
&#x20; \- 1024px 以上为桌面：完整侧栏。\
\- 阅读器布局：桌面端为「缩略图 | 课件 | 笔记 / AI」三栏；手机端只显示课件，笔记和 AI 从底部弹出。\
\- 在 375px、768px、1280px 三个宽度下逐页检查：不能出现横向滚动、重叠或溢出。\
\- 用 CSS 变量定义设计令牌（颜色、字号、间距、圆角、阴影）。\
\- 无障碍： \
&#x20; \- 每个输入框都有 \<label>，图标按钮有 aria-label，图片有 alt；\
&#x20; \- 有 :focus-visible 样式，颜色对比度达标，遵循 prefers-reduced-motion；\
&#x20; \- Toast 使用 aria-live；Modal 能困住焦点、按 Esc 关闭；\
&#x20; \- 阅读器支持键盘翻页。\
\- 脚本：dev、build（先跑 vue-tsc --noEmit）、preview、test、test:coverage、lint、format、typecheck、build:reader、sync:harmony。\
\- 在 package.json 的 engines.node 里写明 Node 版本，并提供 .nvmrc。\
\- CI 文件 .github/workflows/web-ci.yml：push 和 PR 时依次执行 install → lint → typecheck → test → build；main 分支自动部署到 GitHub Pages。\
\- README 写明线上地址，以及本地用 npm run preview 预览的方法。\
\- vite.reader.config.ts 以 src/reader-core/standalone.ts 为入口，打出 IIFE 包，连同 viewer.html 和 pdf.js 的 worker 文件一起输出到 web-project/dist-reader/。\
\- npm run sync:harmony 把这些产物复制到 harmony-project/entry/src/main/resources/rawfile/reader/。复制路径用相对路径。\
\- 复制过去的文件也提交进 Git，这样组员不跑 Web 构建也能编译鸿蒙端。\
1\. 工程边界 \
&#x20;  \- 组员已用 DevEco Studio 建好了工程和一张 FocusCard 卡片（见使用说明第 3 条）；\
&#x20;  \- 你只修改这些位置：entry/src/main/ets/\*\*、entry/src/main/resources/\*\*、entry/src/main/module.json5、entry/src/test/\*\*、entry/oh-package.json5；\
&#x20;  \- 其他卡片照着 FocusCard 的写法和配置添加；\
&#x20;  \- 除非编译报错且确有必要，不要改 build-profile.json5、hvigor 相关文件和 SDK 版本；改了必须说明原因；\
&#x20;  \- 提交到仓库的 build-profile.json5 不能包含个人签名信息。README 要写清每个人怎样在 DevEco 里自动签名：File → Project Structure → Signing Configs。\
2\. ArkTS 规则（严格遵守，写完逐条自查） \
&#x20;  \- 不用 any 和 unknown；\
&#x20;  \- 对象字面量必须对应已声明的 interface 或 class；\
&#x20;  \- 不用解构赋值和解构声明；\
&#x20;  \- 不用 for…in、delete、索引签名、交叉类型、条件类型；\
&#x20;  \- 用箭头函数代替函数表达式；\
&#x20;  \- JSON.parse 的结果要显式 as 成已声明的类型，并做校验；\
&#x20;  \- 类字段必须初始化；\
&#x20;  \- 导入优先用 @kit.\* 的形式；\
&#x20;  \- 拿不准的 API 以当前 SDK 官方文档为准，不要编造。\
3\. 目录\
\`\`\`\
entry/src/main/ets/\
├── entryability/EntryAbility.ets       # 处理卡片点击带来的参数（onCreate / onNewWant）\
├── entryformability/EntryFormAbility.ets\
├── pages/Index.ets                     # Navigation 根容器 + 首页 Tabs\
├── views/                              # HomeView ScheduleView LibraryView NoteListView SnippetListView（Tab 内容）\
├── navpages/                           # FocusPage CourseFormPage SemesterPage ReaderPage NoteEditPage SnippetEditPage SnippetDetailPage AiPage SettingsPage StatsPage\
├── components/                         # TimerRing CourseCell FileCard NoteCard SnippetCard ChatBubble FormField SearchFilterBar EmptyState LoadingState ErrorState\
├── widget/pages/                       # FocusCard CourseCard TodayCard\
├── model/Models.ets\
├── core/                               # Timer Schedule Ics Csv Query Validators AiContext（和 Web core 一一对应）\
├── service/                            # StorageService FileService AiService ReaderBridge ReminderService WidgetService SeedService\
└── common/                             # Constants Theme Logger\
\`\`\`\
4\. 导航 \
&#x20;  \- 在 Index.ets 中用 Navigation(NavPathStack) 作为根容器，首页是 Tabs；\
&#x20;  \- 其他页面用 NavDestination，通过 pushPathByName(name, param) 传参，在 onReady 里取参；\
&#x20;  \- 系统返回手势和左上角返回按钮都要正常工作；\
&#x20;  \- 表单有未保存内容时，返回前弹确认框；\
&#x20;  \- 卡片点击带来的目标页（例如 focus、autoStart），由 EntryAbility 写进 AppStorage，Index 读到后跳转。\
5\. 状态管理 \
&#x20;  \- 统一使用状态管理 V1：@State、@Prop、@Link、@Provide/@Consume、@Observed/@ObjectLink、@Watch，加上 AppStorage 和 @StorageLink；\
&#x20;  \- 不要和 V2 混用。如果课程教的是 V2，记进决策记录，统一切换；\
&#x20;  \- Service 负责读写 preferences 并同步到 AppStorage，页面用 @StorageLink 订阅，保证状态变化能立刻反映到界面上。\
6\. 课件阅读器（ArkWeb 引擎，P0） \
&#x20;  \- 用 Web 组件加载 rawfile/reader/viewer.html，页面里运行第 5 节第 8 条的同一个阅读器内核。\
&#x20;  \- 双向通信： \
&#x20;    \- ArkTS 调用内核：runJavaScript('StudyReader.goTo(3)')；\
&#x20;    \- 内核通知 ArkTS：用 javaScriptProxy 注册 harmonyBridge，提供 onReady、onPageChange、onPageText、onError 四个回调。\
&#x20;  \- 导入文件：用 @kit.CoreFileKit 的 DocumentViewPicker 选择 .pdf 或 .pptx，复制到 filesDir/files/\<id>.\<ext>，元数据存进 preferences。\
&#x20;  \- 把文件内容交给 Web 页面：优先用 onInterceptRequest 拦截虚拟地址 https\://studydock.local/file/\<id>，返回沙箱里的文件数据；也可以用 fileAccess(true) 加 file 路径；不要用 base64 传大文件。具体用哪种，在阶段 H0 实测后决定。\
&#x20;  \- pdf.js 的 worker 在 ArkWeb 里加载失败时，依次尝试：换用 pdfjs-dist 的 legacy 构建；关闭 worker，在主线程运行。阶段 H0 记录最终方案。\
&#x20;  \- P2：检测到 PDF Kit 可用（真机或 ARM 模拟器）时，可以切换到 @kit.PDFKit 的 PdfView 作为「系统引擎」。x86 模拟器不支持 PDF Kit，必须自动回退到 ArkWeb 引擎。\
7\. 服务卡片（Form Kit） \
&#x20;  \- 在 form_config.json 里配置 FocusCard（2×2）、CourseCard（2×4）、TodayCard（4×4，P1），均为 ArkTS 动态卡片；开启 updateEnabled，用定时刷新兜底。\
&#x20;  \- EntryFormAbility 的职责： \
&#x20;    \- onAddForm：从 preferences 读出 WidgetSnapshot，返回 formBindingData，并把 formId 和卡片名存进 preferences；\
&#x20;    \- onRemoveForm：删除对应的 formId；\
&#x20;    \- onUpdateForm：重新读取数据并刷新。\
&#x20;  \- 应用内的 WidgetService.refreshAll()：在番茄状态变化、专注记录保存、课程修改之后调用，算出新的 WidgetSnapshot，对每个 formId 调用 formProvider.updateForm；卡片已被移除导致报错时，清理掉这个 formId。\
&#x20;  \- 卡片页面用 @LocalStorageProp 接收数据；点击时用 postCardAction 发送 router 事件，带上 { target, autoStart } 等参数。\
&#x20;  \- 卡片里没法运行计时器，所以专注中显示静态文字「专注中 · 预计 14:25 结束」，不做实时倒计时。\
&#x20;  \- 卡片不能联网，布局要简单，字号要保证可读。\
8\. 其他能力 \
&#x20;  \- 持久化：@kit.ArkData 的 preferences。\
&#x20;  \- 网络：@kit.NetworkKit 的 http。在 module.json5 里声明 ohos.permission.INTERNET；请求结束后调用 destroy()。\
&#x20;  \- 列表：List 配合 ForEach，数据多时用 LazyForEach。\
&#x20;  \- 计时：按结束时间戳加 setInterval 计算，在 aboutToDisappear 中清理定时器。\
&#x20;  \- 导出 .ics：先写入沙箱文件，再用 DocumentViewPicker 保存，或调用系统分享。\
&#x20;  \- P1 代理提醒：使用 reminderAgentManager，需要 ohos.permission.PUBLISH_AGENT_REMINDER 权限，并先请求通知授权。\
9\. 手机适配 \
&#x20;  \- 尺寸一律用 vp / fp，处理安全区；\
&#x20;  \- 可点击区域不小于 40vp，长文本要省略或换行，不能溢出；\
&#x20;  \- 截图放到 harmony-project/screenshots/。\
10\. 测试：用 Hypium 为 core/ 写本地单元测试，用例与 shared/test-cases.json 保持一致。\
11\. 编译验证：你多半无法直接运行 DevEco 构建，所以每次交付鸿蒙代码时都要： \
&#x20;   \- 明确说明「以下代码未经实际编译」，并列出最可能出错的地方；\
&#x20;   \- 停下来请组员执行 Build → Build Hap(s) 并在模拟器运行，把报错原文贴给你；\
&#x20;   \- 修复时说明错误原因。\
\`\`\`\
studydock/\
├── README.md            # 总览、亮点、截图、快速开始、两端入口、分工、AI 工具说明、许可证\
├── LICENSE              # MIT\
├── CONTRIBUTING.md      # 分支、提交、PR 规范\
├── PROMPT.md            # 本文件\
├── .gitignore           # node_modules dist dist-reader coverage .env\*.local；鸿蒙 build/ .hvigor/ oh_modules/ .idea/ local.properties；签名文件 \*.p12 \*.cer \*.p7b\
├── shared/              # data-contract.md test-cases.json mock/seed.json mock/files/ prompts/\*.md\
├── docs/                # 见第 11 节\
├── web-project/         # 第 8 节\
├── harmony-project/     # 第 9 节（含自己的 README.md screenshots/ docs/）\
└── .github/             # workflows/web-ci.yml  ISSUE_TEMPLATE/  PULL_REQUEST_TEMPLATE.md\
\`\`\`\
\- 分支：feat/<模块>-<姓名拼音>，通过 PR 合并进 main。\
\- 提交信息：Conventional Commits 格式，中文描述，例如 feat(reader): 实现 PDF 翻页与缩放。每完成一个能独立运行的小功能就提交一次。\
\- 提交前自查：仓库里搜不到形如 sk- 开头的密钥；没有本机绝对路径（如 C:\Users、/Users/、/home/）。\
\- 第三方代码：参考或改编的代码，要在注释和 README「参考资料」中注明来源和许可证。示例课件必须是自己做的，不能用老师的课件。\
工作方式：小步推进，每个功能都按「写 → 跑 → 修 → 提交」走一遍。不要堆出大量代码后才开始验证。\
\
Web 端每个阶段结束前，必须让 npm run lint && npm run typecheck && npm run test && npm run build 全部通过，浏览器控制台没有报错。\
\- 文件大小：单个 .vue 不超过 250 行，单个 .ets 不超过 300 行，单个函数不超过 50 行，超出就拆分。\
\- 命名：组件用 PascalCase；组合式函数叫 useXxx；store 叫 useXxxStore；两端 core 函数同名。\
\- 注释：每个文件顶部用 1–2 行中文说明职责；不显而易见的逻辑写清楚「为什么这么做」；不写复述代码的废话注释。\
\- 禁止：any；不写原因的 @ts-ignore；硬编码密钥；绝对路径；残留的 console.log（统一用 logger，生产构建时去掉）；未处理的 Promise；空的 catch。\
\- 异步三态：每个异步界面都要有加载状态、可重试的错误状态，以及带引导操作的空状态（比如「载入演示数据」「导入第一份课件」）。\
\- 表单：有 label；实时校验加提交时校验；错误文案要具体（写「结束节不能早于开始节」，不要写「输入错误」）；提交中禁用按钮；失败要提示，成功弹 Toast。\
\- 不做假按钮：没实现的功能不显示，或标为「开发中」并写进已知问题。\
\- 资源释放：阅读器离开页面时要销毁引擎、释放 canvas 和对象 URL，避免内存泄漏；大文件导入时显示进度。\
\- 零报错：浏览器控制台和 DevEco 编译输出都不能有 error；warning 尽量清零，清不掉的写进已知问题并解释原因。\
写进 docs/devlog.md，同时在对话里简短输出：\
\`\`\`\
\## 阶段 N 完成报告\
1\. 完成内容（对应功能编号）\
2\. 变更文件清单\
3\. 如何验证：命令 + 手动操作步骤 + 预期结果\
4\. 关键代码导读：3–5 个最重要的函数或组件，各用 3 句话讲清「做什么、为什么这样做、和哪些地方相连」\
5\. 答辩自测题：3 道，附答案要点\
6\. 已知问题 / 需要我们决定的事（附你采用的默认值）\
7\. 建议的 Git 提交信息；下一阶段（如无需停下，直接开始）\
\`\`\`\
\- [ ] 第 2.1 节 Web 的 9 条最低功能，逐条注明在哪个页面和文件里满足\
\- [ ] 第 2.2 节鸿蒙的 10 条最低功能，逐条注明在哪个页面和文件里满足\
\- [ ] npm install、npm run dev、npm run build 在一台全新的电脑上按 RUN.md 能跑通\
\- [ ] 鸿蒙端能在 DevEco 构建，能在 x86 模拟器运行；FocusCard 和 CourseCard 能添加到桌面并显示真实数据\
\- [ ] 第 3.2 节的 7 个模块在两端都有可演示的完整流程，鸿蒙端按第 4 节范围\
\- [ ] 课件阅读器在两端都能打开示例 PDF 和 PPTX；页锚点笔记能来回跳转\
\- [ ] 没有 Key 时，Mock 模式能演示全部 AI 功能；有 Key 时，真实调用成功\
\- [ ] 第 2.4 节的扣分红线逐条检查通过\
\- [ ] 课程提交前要确认的 8 件事：项目能否在规定环境中启动？能否完成一次完整的核心流程？是否有明确的目标用户？是否使用了指定框架？是否包含组件、数据和交互？是否处理了空状态和错误情况？是否提交了 README 和分工说明？每位成员是否都能进行个人答辩？\
\- [ ] 第 11 节的全部文档已完成，README 包含课程要求的全部 10 项\
\- [ ] 仓库里没有密钥、没有绝对路径、没有签名文件\
\- [ ] AI-USAGE.md 记录如实；报告第八、九章只给了提纲，没有代写\
现在从阶段 0 开始，连续执行。

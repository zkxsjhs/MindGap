# timeline · 课程表、今日、专注

**负责人：成员 2**　任务书：`分工任务书/成员2-课程表今日与专注.pdf`

和“时间”有关的三个页面：今日首页、课程表、番茄钟专注。

| 文件夹               | 内容                                                                                         |
| -------------------- | -------------------------------------------------------------------------------------------- |
| views/               | HomeView 今日、ScheduleView 课程表、FocusView 专注                                           |
| components/schedule/ | 课表网格、课程表单、学期设置、文字导入、导出、课程详情                                       |
| components/home/     | 首页的番茄钟卡片                                                                             |
| components/focus/    | 计时环、专注舞台、统计图表、计时设置                                                         |
| core/                | 课表与周次、作息节次、课程配色、日历与表格导出、计时状态机、专注统计、相对时间、课程表单校验 |
| stores/              | schedule 课表、timer 计时与专注记录                                                          |
| composables/         | useNow 当前时间、useTimerView 计时显示                                                       |
| plugins/timerSync.ts | 多个标签页共用同一个番茄钟                                                                   |
| services/notify.ts   | 计时结束的提示音与系统通知                                                                   |
| tests/               | 课表、导出、计时、统计和表单的单元测试                                                       |

**别的模块会用到的**：`stores/schedule`（课程名和颜色）、`stores/timer`、`core/time` 的 `relativeTime`、`composables/useNow`。改它们的参数或返回值前先告诉使用方。

只运行本模块的测试：在 web-project 执行 `npx vitest run src/timeline`。

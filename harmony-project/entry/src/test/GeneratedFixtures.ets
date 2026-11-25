// 此文件由 harmony-fixtures.mjs 从 shared/test-cases.json 和 shared/test-calendar.json 生成。
import { Course, SemesterConfig } from '../main/ets/model/Models'
import { ParseCase, WeekCase, DayCase, NextCase, ConflictCase, ExportCase, ImportCase, ListCase, TimerCase, JsonCase, ReferenceCase } from './FixtureTypes'

export const semester: SemesterConfig = {startDate: "2026-09-07",totalWeeks: 18,periods: [{index: 1,start: "08:00",end: "08:45"},{index: 2,start: "08:55",end: "09:40"},{index: 3,start: "10:00",end: "10:45"},{index: 4,start: "10:55",end: "11:40"},{index: 5,start: "13:30",end: "14:15"},{index: 6,start: "14:25",end: "15:10"},{index: 7,start: "15:30",end: "16:15"},{index: 8,start: "16:25",end: "17:10"},{index: 9,start: "18:30",end: "19:15"},{index: 10,start: "19:25",end: "20:10"}]}
export const courses: Course[] = [
  {id: "cs-ds",name: "数据结构",teacher: "林舟",location: "明理楼 A301",color: "#4d7061",sessions: [{dayOfWeek: 1,startPeriod: 1,endPeriod: 2,weeks: [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18]},{dayOfWeek: 3,startPeriod: 5,endPeriod: 6,weeks: [1,3,5,7,9,11,13,15,17]}],createdAt: 1788739200000,updatedAt: 1788739200000},
  {id: "math-discrete",name: "离散数学",teacher: "顾言",location: "思源楼 B204",color: "#725e86",sessions: [{dayOfWeek: 2,startPeriod: 3,endPeriod: 4,weeks: [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18]},{dayOfWeek: 4,startPeriod: 1,endPeriod: 2,weeks: [2,4,6,8,10,12,14,16,18]}],createdAt: 1788739200000,updatedAt: 1788739200000},
  {id: "cs-net",name: "计算机网络",teacher: "陈一",location: "信息楼 C205",color: "#376d8b",sessions: [{dayOfWeek: 1,startPeriod: 5,endPeriod: 6,weeks: [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18]},{dayOfWeek: 4,startPeriod: 3,endPeriod: 4,weeks: [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18]}],createdAt: 1788739200000,updatedAt: 1788739200000},
  {id: "cs-web",name: "前端开发",teacher: "许宁",location: "实验楼 302",color: "#9a6340",sessions: [{dayOfWeek: 3,startPeriod: 3,endPeriod: 4,weeks: [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18]},{dayOfWeek: 5,startPeriod: 5,endPeriod: 6,weeks: [2,4,6,8,10,12,14,16,18]}],createdAt: 1788739200000,updatedAt: 1788739200000},
  {id: "en",name: "大学英语",teacher: "周可",location: "人文楼 201",color: "#a55e69",sessions: [{dayOfWeek: 2,startPeriod: 5,endPeriod: 6,weeks: [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18]},{dayOfWeek: 5,startPeriod: 1,endPeriod: 2,weeks: [1,3,5,7,9,11,13,15,17]}],createdAt: 1788739200000,updatedAt: 1788739200000},
  {id: "math",name: "高等数学",teacher: "徐南",location: "思源楼 B302",color: "#6a7551",sessions: [{dayOfWeek: 1,startPeriod: 3,endPeriod: 4,weeks: [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18]},{dayOfWeek: 4,startPeriod: 5,endPeriod: 6,weeks: [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18]}],createdAt: 1788739200000,updatedAt: 1788739200000}
]

export const weekInputs: ParseCase[] = [
  {text: "1-3",expected: [1,2,3]},
  {text: "1-8,10-16",expected: [1,2,3,4,5,6,7,8,10,11,12,13,14,15,16]},
  {text: "1-15单周",expected: [1,3,5,7,9,11,13,15]},
  {text: "2-16双",expected: [2,4,6,8,10,12,14,16]},
  {text: "7,3,5,3周",expected: [3,5,7]}
]

export const weekDates: WeekCase[] = [
  {date: "2026-09-06",expected: 0},
  {date: "2026-08-30",expected: -1},
  {date: "2026-09-07",expected: 1},
  {date: "2026-09-13",expected: 1},
  {date: "2026-09-14",expected: 2},
  {date: "2026-09-13T16:01:00Z",expected: 2}
]

export const dayCourses: DayCase[] = [
  {date: "2026-09-06",ids: []},
  {date: "2026-09-07",ids: ["cs-ds","math","cs-net"]},
  {date: "2026-09-09",ids: ["cs-web","cs-ds"]},
  {date: "2026-09-16",ids: ["cs-web"]},
  {date: "2026-09-12",ids: []},
  {date: "2027-01-11",ids: []}
]

export const nextCourses: NextCase[] = [
  {now: "2026-09-06T20:00:00+08:00",id: "cs-ds",date: "2026-09-07"},
  {now: "2026-09-07T15:11:00+08:00",id: "math-discrete",date: "2026-09-08"},
  {now: "2027-01-13T00:00:00+08:00",id: null,date: null}
]

export const collisions: ConflictCase[] = [
  {leftWeeks: [1,3],rightWeeks: [2],day: 1,startPeriod: 2,endPeriod: 3,weeks: []},
  {leftWeeks: [1,3],rightWeeks: [2,3],day: 1,startPeriod: 2,endPeriod: 3,weeks: [3]},
  {leftWeeks: [3],rightWeeks: [3],day: 2,startPeriod: 2,endPeriod: 3,weeks: []}
]

export const importRows: ImportCase[] = [
  {raw: "数据结构 周二 3-4节 1-16周 A301 张三",name: "数据结构",dayOfWeek: 2,valid: true},
  {raw: "  手写原稿 第三节？  ",name: "",dayOfWeek: 0,valid: false},
  {raw: "前端开发 周一 4-2节 1-8周 A301 张三",name: "前端开发",dayOfWeek: 1,valid: false}
]

export const listQueries: ListCase[] = [
  {keyword: "  ALGo  数组  ",page: 1,ids: ["a"],total: 1,pageCount: 1},
  {keyword: "",page: 99,ids: ["c"],total: 3,pageCount: 2},
  {keyword: "没有匹配",page: 30,ids: [],total: 0,pageCount: 0},
  {keyword: " ",page: -4,ids: ["a","b"],total: 3,pageCount: 2}
]

export const timers: TimerCase[] = [
  {name: "暂停后重启再恢复，仅计算专注时间",events: [{type: "start",offset: 0},{type: "pause",offset: 70000},{type: "resume",offset: 300000},{type: "finish",offset: 330000}],phase: "idle",seconds: 100,status: "abandoned"},
  {name: "刷新后按截止时间补结算",events: [{type: "start",offset: 0},{type: "tick",offset: 1600000}],phase: "shortBreak",seconds: 1500,status: "completed"},
  {name: "不足一分钟的提前结束",events: [{type: "start",offset: 0},{type: "skip",offset: 59000}],phase: "idle",seconds: 0,status: ""},
  {name: "已暂停的专注提前结束",events: [{type: "start",offset: 0},{type: "pause",offset: 65000},{type: "reset",offset: 600000}],phase: "idle",seconds: 65,status: "abandoned"}
]

export const jsonInputs: JsonCase[] = [
  {input: "这不是 JSON",valid: false},
  {input: "结果如下：{\"notes\":[\"先画图\"]}。",valid: true},
  {input: "[{\"name\":\"数据结构\"}]",valid: true}
]

export const references: ReferenceCase[] = [
  {type: "snippet",id: "missing-code",exists: false,expected: "已失效"},
  {type: "slide",id: "deleted-file",page: 2,exists: false,expected: "已失效"}
]

export const invalidWeeks: string[] = ["","8-1","1--3","0,1","2-2单"]
export const exportSample: ExportCase = {courseName: "网络,实验;讨论\\课\n实践",location: "A\"301\",南楼",longTitle: "从时延和吞吐量理解网络数据传输从时延和吞吐量理解网络数据传输从时延和吞吐量理解网络数据传输从时延和吞吐量理解网络数据传输🌱",weeks: [1,3],count: 2,alarmMinutes: 10,firstStart: "20260907T080000",secondStart: "20260921T080000",now: "2026-08-31T00:00:00.000Z"}

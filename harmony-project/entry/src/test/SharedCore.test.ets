// 在原 Stage 工程的本地测试入口调用 sharedCoreTest，运行真实 Hypium 用例。
import { cardData, remainingTime, clockText, focusMinutes, validateSemester, validateCourse, sessionWeeks, findNotes, findSnippets, aiEndpoint, parsePeriodsText, parseSessionsText } from '../main/ets/core/NativeStudy'
import { describe, it, expect } from '@ohos/hypium'
import { Course, CourseSession, SemesterConfig, StudySeed, Note, Snippet } from '../main/ets/model/Models'
import { detectConflicts, getWeekIndex, getCoursesOn, nextCourse, parseWeeks, parseTimetableText } from '../main/ets/core/Schedule'
import { buildIcs, foldIcsLine, IcsOptions } from '../main/ets/core/Ics'
import { buildCsv } from '../main/ets/core/Csv'
import { idleTimer, timerReducer, TimerEvent, defaultTimerSettings } from '../main/ets/core/Timer'
import { queryList, QueryOptions } from '../main/ets/core/Query'
import { buildContext, AiPayload } from '../main/ets/core/AiContext'
import { extractJson, referenceLabel } from '../main/ets/core/Validators'
import { semester, courses, weekInputs, invalidWeeks, weekDates, dayCourses, nextCourses, collisions,
  exportSample, timers, listQueries, importRows, jsonInputs, references } from './GeneratedFixtures'

function demoCourse(id: string, day: number, start: number, end: number, weeks: number[]): Course {
  const row: CourseSession = { dayOfWeek: day, startPeriod: start, endPeriod: end, weeks: weeks }
  return {id: id, name: id, teacher: '张三', location: 'A301', color: '#457555',
    sessions: [row], createdAt: 0, updatedAt: 0}
}

function scheduleTests(): void {
  weekInputs.forEach((row, i) => it('weeks_' + i, 0, () => {
    expect(parseWeeks(row.text).join(',')).assertEqual(row.expected.join(','))
  }))
  invalidWeeks.forEach((raw, i) => it('invalid_weeks_' + i, 0, () => {
    let rejected = false
    try { parseWeeks(raw) } catch { rejected = true }
    expect(rejected).assertTrue()
  }))
  weekDates.forEach((row, i) => it('week_index_' + i, 0, () => {
    expect(getWeekIndex(row.date, semester.startDate)).assertEqual(row.expected)
  }))
  dayCourses.forEach((row, i) => it('classes_' + i, 0, () => {
    const ids = getCoursesOn(row.date, semester, courses).map<string>(item => item.course.id)
    expect(ids.join(',')).assertEqual(row.ids.join(','))
  }))
  nextCourses.forEach((row, i) => it('next_course_' + i, 0, () => {
    const next = nextCourse(row.now, semester, courses)
    expect(next?.course.id ?? '').assertEqual(row.id ?? '')
    expect(next?.date ?? '').assertEqual(row.date ?? '')
  }))
  collisions.forEach((row, i) => it('conflict_' + i, 0, () => {
    const left = demoCourse('a', 1, 1, 2, row.leftWeeks)
    const right = demoCourse('b', row.day, row.startPeriod, row.endPeriod, row.rightWeeks)
    const pairs = detectConflicts([left, right])
    expect(pairs.length ? pairs[0].weeks.join(',') : '').assertEqual(row.weeks.join(','))
  }))
  importRows.forEach((row, i) => it('import_timetable_' + i, 0, () => {
    const parsed = parseTimetableText(row.raw)[0]
    expect(parsed.raw).assertEqual(row.raw)
    expect(parsed.name).assertEqual(row.name)
    expect(parsed.dayOfWeek).assertEqual(row.dayOfWeek)
    expect(parsed.error.length === 0).assertEqual(row.valid)
  }))
}

function exportTests(): void {
  const course = demoCourse('cs-ds', 1, 1, 2, exportSample.weeks)
  course.name = exportSample.courseName
  course.location = exportSample.location
  const opts: IcsOptions = { now: new Date(exportSample.now), alarmMinutes: exportSample.alarmMinutes }
  it('ics_escaping_dates_alarm', 0, () => {
    const ics = buildIcs(semester, [course], opts)
    expect(ics.split('BEGIN:VEVENT').length - 1).assertEqual(exportSample.count)
    expect(ics.includes('DTSTART;TZID=Asia/Shanghai:' + exportSample.firstStart)).assertTrue()
    expect(ics.includes('DTSTART;TZID=Asia/Shanghai:' + exportSample.secondStart)).assertTrue()
    expect(ics.includes('SUMMARY:网络\\,实验\\;讨论\\\\课\\n实践')).assertTrue()
    expect(ics.includes('DTSTAMP:20260831T000000Z')).assertTrue()
    expect(ics.includes('TRIGGER:-PT10M')).assertTrue()
    expect(ics.includes('UID:cs-ds-0-3@mindgap')).assertTrue()
    const long = 'SUMMARY:' + exportSample.longTitle
    const lines = foldIcsLine(long).split('\r\n')
    expect(lines.length > 1).assertTrue()
    expect(lines.join('\r\n').split('\r\n ').join('')).assertEqual(long)
  })
  it('csv_quoting_bom', 0, () => {
    const csv = buildCsv([course], semester)
    expect(csv.charCodeAt(0)).assertEqual(65279)
    expect(csv.includes('"A""301"",南楼"')).assertTrue()
    expect(csv.includes('"1,3"')).assertTrue()
  })
}

interface ListRow { id: string; title: string; tags: string[] }
function listTests(): void {
  const items: ListRow[] = [
    {id:'a', title:'Algo', tags:['数组','线性表']},
    {id:'b', title:'数组', tags:['练习']}, {id:'c', title:'Algo', tags:['练习']}
  ]
  listQueries.forEach((row, i) => it('page_' + i, 0, () => {
    const query: QueryOptions<ListRow> = {keyword:row.keyword, page:row.page, pageSize:2,
      fields:(item: ListRow): string[] => [item.title, item.tags.join(' ')]}
    const actual = queryList<ListRow>(items, query)
    expect(actual.list.map<string>(item => item.id).join(',')).assertEqual(row.ids.join(','))
    expect(actual.total).assertEqual(row.total)
    expect(actual.pageCount).assertEqual(row.pageCount)
  }))
}

function timerTests(): void {
  timers.forEach((row, i) => it('timer_' + i, 0, () => {
    let state = idleTimer()
    let seconds = 0
    let status = ''
    for (const step of row.events) {
      const event: TimerEvent = {type: step.type}
      const result = timerReducer(state, event, 10000000000 + step.offset)
      state = result.state
      if (result.record !== null) {
        seconds = result.record.actualSeconds
        status = result.record.status
      }
    }
    expect(state.phase).assertEqual(row.phase)
    expect(seconds).assertEqual(row.seconds)
    expect(status).assertEqual(row.status)
  }))
}

function materialTests(): void {
  jsonInputs.forEach((row, i) => it('ai_json_' + i, 0, () => {
    let valid = true
    try { extractJson(row.input) } catch { valid = false }
    expect(valid).assertEqual(row.valid)
  }))
  references.forEach((row, i) => it('reference_' + i, 0, () => {
    expect(referenceLabel(row.type, row.id, row.page ?? 1, [], [])).assertEqual(row.expected)
  }))
  it('truncate_slide_text', 0, () => {
    const payload: AiPayload = {text: '学'.repeat(3001), page: 1, neighbors: ['次页']}
    const items = buildContext('slide', payload)
    expect(items.length).assertEqual(2)
    expect(items[0].text.endsWith('【已截断】')).assertTrue()
  })
}

export default function sharedCoreTest(): void {
  describe('MindGapSharedCore', () => {
    scheduleTests()
    exportTests()
    listTests()
    timerTests()
    materialTests()
    nativeTests()
  })
}

function nativeSeed(): StudySeed {
  return {
    semester: { startDate: '', totalWeeks: 18, periods: [] }, courses: [],
    timerSettings: defaultTimerSettings, timerState: idleTimer(), sessions: [], files: [], notes: [], snippets: [], conversations: [],
    aiSettings: { useMock: false, preset: '', baseUrl: '', model: '', apiKey: '', temperature: 0.7, connectMode: 'direct',
      verifiedAt: 0, profiles: [], prefs: { grade: '', major: '', style: 'concise', guided: true } }
  }
}

function nativeTests(): void {
  it('native_empty_card', 0, () => {
    const card = cardData(nativeSeed(), 0)
    expect(card.empty).assertTrue()
    expect(card.timerText).assertEqual('开始专注')
    expect(card.nextName).assertEqual('暂无下一节课')
  })
  it('native_card_next_course_and_semester_end', 0, () => {
    const seed = nativeSeed()
    seed.semester = { startDate: '2026-09-01', totalWeeks: 1, periods: parsePeriodsText('1,08:00,08:45') }
    const course = demoCourse('课程', 2, 1, 1, [1])
    course.location = 'A301'
    seed.courses = [course]
    const before = cardData(seed, Date.parse('2026-09-01T07:59:00+08:00'))
    expect(before.nextName).assertEqual('课程')
    expect(before.nextLocation).assertEqual('A301')
    expect(before.nextTime).assertEqual('2026-09-01 08:00–08:45')
    expect(cardData(seed, Date.parse('2026-09-08T07:59:00+08:00')).empty).assertTrue()
  })
  it('native_countdown_pause_and_expiry', 0, () => {
    const seed = nativeSeed()
    seed.timerState = timerReducer(seed.timerState, { type: 'start', title: '阅读' }, 1000).state
    expect(cardData(seed, 61000).remainingMs).assertEqual(1440000)
    expect(cardData(seed, 61000).running).assertTrue()
    seed.timerState = timerReducer(seed.timerState, { type: 'pause' }, 61000).state
    expect(remainingTime(seed.timerState, 999000)).assertEqual(1440000)
    expect(cardData(seed, 999000).running).assertEqual(false)
    seed.timerState = timerReducer(seed.timerState, { type: 'resume' }, 1000000).state
    expect(cardData(seed, 2440000).timerText).assertEqual('05:00')
  })
  it('native_clock_rounding', 0, () => {
    expect(clockText(1001)).assertEqual('00:02')
    expect(clockText(-1)).assertEqual('00:00')
    expect(clockText(3600000)).assertEqual('60:00')
  })
  it('native_today_uses_beijing_day', 0, () => {
    const seed = nativeSeed()
    seed.sessions = [
      { id: 'a', title: '', plannedMinutes: 25, actualSeconds: 61, startedAt: 0,
        endedAt: Date.parse('2026-12-16T00:01:00+08:00'), status: 'abandoned' },
      { id: 'b', title: '', plannedMinutes: 25, actualSeconds: 60, startedAt: 0,
        endedAt: Date.parse('2026-12-15T23:59:00+08:00'), status: 'completed' }
    ]
    expect(focusMinutes(seed, Date.parse('2026-12-16T12:00:00+08:00'))).assertEqual(1)
  })
  it('native_term_and_multi_session_validation', 0, () => {
    const term: SemesterConfig = { startDate: '2026-09-01', totalWeeks: 18, periods: parsePeriodsText('1,08:00,08:45\n2,08:55,09:40') }
    validateSemester(term)
    const course = demoCourse('native', 1, 1, 2, [1, 3])
    course.sessions = parseSessionsText('1;1;2;1-3单\n3;1;2;2,4', 18)
    validateCourse(course, term, [])
    expect(course.sessions.length).assertEqual(2)
    expect(course.sessions[0].weeks.join(',')).assertEqual('1,3')
  })
  it('native_reject_invalid_term_course_and_weeks', 0, () => {
    let failures = 0
    try { validateSemester({ startDate: '2026-02-30', totalWeeks: 18, periods: [] }) } catch { failures++ }
    try { sessionWeeks('1-19', 18) } catch { failures++ }
    try { parseSessionsText('1,1,2,1-18', 18) } catch { failures++ }
    const term: SemesterConfig = { startDate: '2026-09-01', totalWeeks: 18, periods: parsePeriodsText('1,08:00,08:45') }
    const course = demoCourse('one', 1, 1, 1, [1])
    try { validateCourse(demoCourse('two', 1, 1, 1, [1]), term, [course]) } catch { failures++ }
    expect(failures).assertEqual(4)
  })
  it('native_search_and_pinned_order', 0, () => {
    const first: Note = { id: 'a', title: 'TypeScript', content: '', tags: [], pinned: false, createdAt: 0, updatedAt: 2 }
    const second: Note = { id: 'b', title: 'typescript', content: '', tags: [], pinned: true, createdAt: 0, updatedAt: 1 }
    expect(findNotes([first, second], 'TYPESCRIPT')[0].id).assertEqual('b')
    const snippet: Snippet = { id: 'c', title: '计时器', code: 'setTimeout()', language: 'typescript', description: '',
      tags: ['学习'], starred: false, useCount: 0, createdAt: 0, updatedAt: 0 }
    expect(findSnippets([snippet], '学习').length).assertEqual(1)
    expect(findSnippets([snippet], 'python').length).assertEqual(0)
  })
  it('native_ai_endpoint_normalization_and_rejection', 0, () => {
    expect(aiEndpoint('https://api.example.com/v1/', '/models')).assertEqual('https://api.example.com/v1/models')
    expect(aiEndpoint('http://127.0.0.1:1234', '/models')).assertEqual('http://127.0.0.1:1234/v1/models')
    let failures = 0
    for (const url of ['http://api.example.com', 'https://user:secret@api.example.com', 'https://api.example.com?key=secret']) {
      try { aiEndpoint(url, '/models') } catch { failures++ }
    }
    expect(failures).assertEqual(3)
  })
}

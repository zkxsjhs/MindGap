// 在原 Stage 工程的本地测试入口调用 sharedCoreTest，运行真实 Hypium 用例。
import { cardData, remainingTime, countdownMs, requiresAiKey, clockText, focusMinutes, validateSemester, validateCourse, sessionWeeks, findNotes, findSnippets, aiEndpoint, parsePeriodsText, parseSessionsText } from '../main/ets/core/NativeStudy'
import { validateSeed, parseSeed, serializeSeed, parseAiSettings, validateStudyFile, validateTimerSettings } from '../main/ets/core/NativeSnapshot'
import { settingsForDraft, AiConnectionDraft, parseAiReply, parseModelList } from '../main/ets/core/NativeAi'
import { describe, it, expect } from '@ohos/hypium'
import { Course, CourseSession, SemesterConfig, StudySeed, Note, Snippet, TimerSettings } from '../main/ets/model/Models'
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
    expect(aiEndpoint('http://127.0.0.1:1234', '/models')).assertEqual('http://127.0.0.1:1234/models')
    let failures = 0
    for (const url of ['http://api.example.com', 'https://user:secret@api.example.com', 'https://api.example.com?key=secret']) {
      try { aiEndpoint(url, '/models') } catch { failures++ }
    }
    expect(failures).assertEqual(3)
  })
  it('native_preserve_api_versions_and_full_endpoint_input', 0, () => {
    expect(aiEndpoint('https://open.bigmodel.cn/api/paas/v4', '/models'))
      .assertEqual('https://open.bigmodel.cn/api/paas/v4/models')
    expect(aiEndpoint('https://api.deepseek.com/chat/completions/', '/models'))
      .assertEqual('https://api.deepseek.com/models')
    expect(requiresAiKey('http://localhost:11434/v1')).assertEqual(false)
    expect(requiresAiKey('https://api.example.com')).assertTrue()
    let rejected = false
    try { aiEndpoint('https://api.example.com:99999', '/models') } catch { rejected = true }
    expect(rejected).assertTrue()
  })
  it('native_snapshot_redacts_all_keys_without_mutating_source', 0, () => {
    const seed = nativeSeed()
    seed.aiSettings.apiKey = 'private-main'
    seed.aiSettings.profiles = [{ preset: 'test', baseUrl: 'https://api.example.com', model: 'test',
      apiKey: 'private-profile' }]
    const text = serializeSeed(seed)
    expect(text.includes('private-main')).assertEqual(false)
    expect(text.includes('private-profile')).assertEqual(false)
    expect(seed.aiSettings.apiKey).assertEqual('private-main')
    const restored = parseSeed(text)
    expect(restored.aiSettings.profiles[0].model).assertEqual('test')
    expect(restored.aiSettings.profiles[0].apiKey).assertEqual('')
  })
  it('native_snapshot_rejects_broken_nested_data', 0, () => {
    const text = serializeSeed(nativeSeed())
    const cases: string[] = [
      text.replace('"timerState":{', '"timerState":null,"ignored":{'),
      text.replace('"notes":[]', '"notes":[null]'),
      text.replace('"courses":[]', '"courses":[{"id":"broken"}]'),
      text.replace('"tags":[]', '"tags":null').replace('"snippets":[]', '"snippets":[{}]'),
      text.replace('"phase":"idle"', '"phase":"invalid"'),
      text.replace('"endAt":0', '"endAt":1'),
      text.replace('"temperature":0.7', '"temperature":null'),
      text.replace('"totalWeeks":18', '"totalWeeks":0')
    ]
    let count = 0
    cases.forEach(raw => { try { parseSeed(raw) } catch { count++ } })
    expect(count).assertEqual(cases.length)
  })
  it('native_snapshot_rejects_duplicate_ids_and_invalid_anchor', 0, () => {
    const seed = nativeSeed()
    const note: Note = { id: 'same', title: '', content: '', tags: [], createdAt: 0, updatedAt: 0 }
    seed.notes = [note, note]
    let count = 0
    try { validateSeed(seed) } catch { count++ }
    seed.notes = [note]
    note.anchor = { fileId: 'file', page: 0 }
    try { validateSeed(seed) } catch { count++ }
    expect(count).assertEqual(2)
  })
  it('native_snapshot_rejects_invalid_json_without_echoing_input', 0, () => {
    let message = ''
    try { parseSeed('private-input-not-json') } catch (error) { message = (error as Error).message }
    expect(message.length > 0).assertTrue()
    expect(message.includes('private-input')).assertEqual(false)
    try { parseAiSettings('private-key-not-json') } catch (error) { message = (error as Error).message }
    expect(message.includes('private-key')).assertEqual(false)
  })
  it('native_settings_preserve_profiles_and_learning_preferences', 0, () => {
    const seed = nativeSeed()
    seed.aiSettings.baseUrl = 'https://api.example.com/v1'
    seed.aiSettings.model = 'one'
    seed.aiSettings.apiKey = 'original'
    seed.aiSettings.verifiedAt = 12
    seed.aiSettings.prefs.style = 'detailed'
    seed.aiSettings.prefs.guided = false
    seed.aiSettings.profiles = [{ preset: 'saved', baseUrl: 'https://api.example.com/v4',
      model: 'saved', apiKey: 'saved-private' }]
    const draft: AiConnectionDraft = { baseUrl: seed.aiSettings.baseUrl, model: 'one', apiKey: 'original',
      grade: '大学', major: '计算机' }
    const next = settingsForDraft(seed.aiSettings, draft)
    expect(next.prefs.style).assertEqual('detailed')
    expect(next.prefs.guided).assertEqual(false)
    expect(next.profiles[0].apiKey).assertEqual('saved-private')
    expect(next.verifiedAt).assertEqual(12)
    draft.model = 'two'
    expect(settingsForDraft(seed.aiSettings, draft).verifiedAt).assertEqual(0)
    expect(seed.aiSettings.model).assertEqual('one')
    expect(parseAiSettings(JSON.stringify(next)).prefs.major).assertEqual('计算机')
  })
  it('native_model_list_and_reply_are_validated', 0, () => {
    expect(parseModelList('{"data":[null,{"id":"model"},{"id":"model"},{}]}').join(',')).assertEqual('model')
    expect(parseAiReply('{"choices":[{"message":{"content":"回答"}}]}')).assertEqual('回答')
    let count = 0
    for (const raw of ['<html>bad</html>', '{}', '{"data":[]}']) {
      try { parseModelList(raw) } catch { count++ }
    }
    for (const raw of ['<html>bad</html>', '{}', '{"choices":[null]}', '{"choices":[{"message":{"content":42}}]}']) {
      try { parseAiReply(raw) } catch { count++ }
    }
    expect(count).assertEqual(7)
  })
  it('native_search_matches_multiple_words_across_fields', 0, () => {
    const note: Note = { id: 'a', title: 'TypeScript', content: '课程', tags: ['学习'], createdAt: 0, updatedAt: 0 }
    expect(findNotes([note], 'typescript  学习').length).assertEqual(1)
    expect(findNotes([note], 'typescript missing').length).assertEqual(0)
    const snippet: Snippet = { id: 'b', title: '计时器', code: 'setTimeout()', language: 'typescript',
      description: '', tags: ['学习'], starred: true, useCount: 0, createdAt: 0, updatedAt: 0 }
    expect(findSnippets([snippet], 'typescript 学习').length).assertEqual(1)
  })
  it('native_card_counts_delivery_delay_and_preserves_paused_time', 0, () => {
    expect(countdownMs(61000, 60000, 11000)).assertEqual(50000)
    expect(countdownMs(0, 60000, 11000)).assertEqual(60000)
    expect(countdownMs(61000, 60000, 62000)).assertEqual(0)
  })
  it('native_card_does_not_start_a_background_cycle_from_a_read', 0, () => {
    const seed = nativeSeed()
    seed.timerSettings = { focusMinutes: 25, shortBreakMinutes: 5, longBreakMinutes: 15,
      longBreakEvery: 4, autoStartNext: true, soundOn: false }
    seed.timerState = timerReducer(seed.timerState, { type: 'start' }, 1000, seed.timerSettings).state
    const card = cardData(seed, 1501000)
    expect(card.running).assertEqual(false)
    expect(card.endAt).assertEqual(0)
    expect(seed.timerState.phase).assertEqual('focusing')
    expect(seed.sessions.length).assertEqual(0)
  })
  it('native_validation_rejects_unordered_periods_and_out_of_range_file_page', 0, () => {
    let count = 0
    try { validateSemester({ startDate: '2026-09-01', totalWeeks: 18,
      periods: parsePeriodsText('2,08:00,08:45\n1,08:55,09:40') }) } catch { count++ }
    try { validateStudyFile({ id: 'file', name: 'test.pdf', type: 'pdf', size: 12,
      pageCount: 2, lastPage: 3, lastOpenedAt: 0, createdAt: 0 }) } catch { count++ }
    const settings: TimerSettings = { focusMinutes: 0, shortBreakMinutes: 5, longBreakMinutes: 15,
      longBreakEvery: 4, autoStartNext: false, soundOn: false }
    try { validateTimerSettings(settings) } catch { count++ }
    expect(count).assertEqual(3)
  })

  it('native_snapshot_keeps_existing_overlapping_courses_readable', 0, () => {
    const seed = nativeSeed()
    seed.semester = { startDate: '2026-09-01', totalWeeks: 18, periods: parsePeriodsText('1,08:00,08:45') }
    seed.courses = [demoCourse('one', 1, 1, 1, [1]), demoCourse('two', 1, 1, 1, [1])]
    expect(parseSeed(serializeSeed(seed)).courses.length).assertEqual(2)
  })

}

// 从唯一的 JSON 源生成 ArkTS 强类型用例；默认逐字节核对，用 --write 刷新。
import { readFile, writeFile } from 'node:fs/promises'

const root = new URL('../../', import.meta.url)
const target = new URL('harmony-project/entry/src/test/GeneratedFixtures.ets', root)
const read = async (file) => (await readFile(new URL(file, root), 'utf8')).replaceAll('\r\n', '\n')
const cases = JSON.parse(await read('shared/test-cases.json'))
const calendar = JSON.parse(await read('shared/test-calendar.json'))

function literal(value) {
  return JSON.stringify(value).replace(/"([a-zA-Z]+)":/g, '$1: ')
}
function rows(name, type, data) {
  return (
    'export const ' + name + ': ' + type + '[] = [\n  ' + data.map(literal).join(',\n  ') + '\n]\n'
  )
}
const events = cases.timer.map((row) => ({
  ...row,
  events: row.events.map(([type, offset]) => ({ type, offset })),
}))
const groups = [
  ['weekInputs', 'ParseCase', cases.parseWeeks],
  ['weekDates', 'WeekCase', cases.getWeekIndex],
  ['dayCourses', 'DayCase', cases.getCoursesOn],
  ['nextCourses', 'NextCase', cases.nextCourse],
  ['collisions', 'ConflictCase', cases.detectConflicts],
  ['importRows', 'ImportCase', cases.timetableText],
  ['listQueries', 'ListCase', cases.queryList],
  ['timers', 'TimerCase', events],
  ['jsonInputs', 'JsonCase', cases.extractJson],
  ['references', 'ReferenceCase', cases.references],
]
const output = [
  '// 此文件由 harmony-fixtures.mjs 从 shared/test-cases.json 和 shared/test-calendar.json 生成。',
  "import { Course, SemesterConfig } from '../main/ets/model/Models'",
  "import { ParseCase, WeekCase, DayCase, NextCase, ConflictCase, ExportCase, ImportCase, ListCase, TimerCase, JsonCase, ReferenceCase } from './FixtureTypes'",
  '',
  'export const semester: SemesterConfig = ' + literal(calendar.semester),
  rows('courses', 'Course', calendar.courses),
  ...groups.map(([name, type, items]) => rows(name, type, items)),
  'export const invalidWeeks: string[] = ' + literal(cases.invalidWeeks),
  'export const exportSample: ExportCase = ' + literal(cases.exports),
  '',
].join('\n')

if (process.argv.includes('--write')) await writeFile(target, output)
const fixture = (await readFile(target, 'utf8')).replaceAll('\r\n', '\n')
if (fixture.trimEnd() !== output.trimEnd())
  throw new Error('ArkTS 向量已过期，运行 node scripts/harmony-fixtures.mjs --write')
const web = await read('web-project/src/shell/types/models.ts')
const ark = await read('harmony-project/entry/src/main/ets/model/Models.ets')
if (web.trimEnd() !== ark.trimEnd())
  throw new Error('Models.ets 和 models.ts 的数据字段声明发生差异')
process.stdout.write('ArkTS 业务契约和生成的共用测试向量一致。\n')

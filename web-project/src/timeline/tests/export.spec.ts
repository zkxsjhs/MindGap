// 日历内容以字节检查折行，上课时刻固定为上海时间；CSV 核对引号与 BOM。
import { expect, it } from 'vitest'
import cases from '../../../../shared/test-cases.json'
import seed from '../../../../shared/test-calendar.json'
import { buildCsv, buildIcs } from '../core/export'

const sample = cases.exports
const course = {
  ...seed.courses[0],
  name: sample.courseName,
  location: sample.location,
  sessions: [{ dayOfWeek: 1, startPeriod: 1, endPeriod: 2, weeks: sample.weeks }],
}
const calendar = buildIcs(seed.semester, [course], {
  now: new Date(sample.now),
  alarmMinutes: sample.alarmMinutes,
})

it('逐周生成事件、稳定 UID、UTC DTSTAMP 与提醒', () => {
  expect(calendar.match(/BEGIN:VEVENT/g)).toHaveLength(sample.count)
  expect(calendar).toContain('BEGIN:VTIMEZONE\r\nTZID:Asia/Shanghai')
  expect(calendar).toContain('DTSTART;TZID=Asia/Shanghai:' + sample.firstStart)
  expect(calendar).toContain('DTSTART;TZID=Asia/Shanghai:' + sample.secondStart)
  for (const week of sample.weeks) expect(calendar).toContain('UID:cs-ds-0-' + week + '@studydock')
  expect(calendar).toContain('DTSTAMP:20260831T000000Z')
  expect(calendar).toContain('TRIGGER:-PT10M')
  expect(calendar).toContain('SUMMARY:网络\\,实验\\;讨论\\\\课\\n实践')
  expect(calendar).toMatch(/END:VCALENDAR\r\n$/)
})

it('每物理行不超过 75 字节，移除折行可还原标题', () => {
  const contents = buildIcs(seed.semester, [{ ...course, name: sample.longTitle }])
  const lines = contents.split('\r\n')
  expect(lines.every((line) => new TextEncoder().encode(line).length <= 75)).toBe(true)
  expect(contents.replaceAll('\r\n ', '')).toContain('SUMMARY:' + sample.longTitle)
  expect(contents.replaceAll('\r\n', '')).not.toMatch(/[\r\n]/)
})

it('CSV 为特殊字段添加引号并保留多行内容', () => {
  const csv = buildCsv([course], seed.semester)
  expect(csv.charCodeAt(0)).toBe(0xfeff)
  expect(csv).toContain('"网络,实验;讨论\\课\n实践"')
  expect(csv).toContain('"A""301"",南楼"')
  expect(csv).toContain('"1,3"')
})

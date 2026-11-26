// 两端使用 shared 中同一份初始数据：没有任何预置课程和资料，一切由用户自己创建。
// 学期开始日期为空表示尚未设置，Web 端先用本周一占位，等用户确认。
import data from '../../../../shared/mock/seed.json'
import { addDays, dateKey, weekday } from '../../timeline/core/scheduleDates'
import type { SemesterConfig, StudySeed } from '../types/models'

export const seed: StudySeed = data

export function thisMonday(now: Date | number = Date.now()): string {
  const today = dateKey(now)
  return addDays(today, 1 - weekday(today))
}

export function defaultSemester(now: Date | number = Date.now()): SemesterConfig {
  const semester = structuredClone(seed.semester)
  if (!semester.startDate) semester.startDate = thisMonday(now)
  return semester
}

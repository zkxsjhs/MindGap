// 固定测试向量的结构，GeneratedFixtures 中每项均以这些接口声明。
export interface ParseCase { text: string; expected: number[] }
export interface WeekCase { date: string; expected: number }
export interface DayCase { date: string; ids: string[] }
export interface NextCase { now: string; id: string | null; date: string | null }
export interface ConflictCase {
  leftWeeks: number[]; rightWeeks: number[]; day: number; startPeriod: number; endPeriod: number; weeks: number[]
}
export interface ExportCase {
  courseName: string; location: string; longTitle: string; weeks: number[]; count: number
  alarmMinutes: number; firstStart: string; secondStart: string; now: string
}
export interface ImportCase { raw: string; name: string; dayOfWeek: number; valid: boolean }
export interface ListCase { keyword: string; page: number; ids: string[]; total: number; pageCount: number }
export interface EventCase { type: string; offset: number }
export interface TimerCase { name: string; events: EventCase[]; phase: string; seconds: number; status: string }
export interface JsonCase { input: string; valid: boolean }
export interface ReferenceCase { type: string; id: string; page?: number; exists: boolean; expected: string }

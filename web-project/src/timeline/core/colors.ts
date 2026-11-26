// 课程颜色：10 种在浅色和深色背景上都清楚的颜色。新课程自动挑一个还没用过的。
export const coursePalette = [
  '#2f7d62',
  '#3b6ea8',
  '#8a5cb8',
  '#c0563b',
  '#b9821a',
  '#2e8c9a',
  '#b44c7a',
  '#5b7a2e',
  '#6b6f80',
  '#a0522d',
]

export function nextCourseColor(used: string[]): string {
  const taken = new Set(used.map((c) => c.toLowerCase()))
  return (
    coursePalette.find((c) => !taken.has(c)) ?? coursePalette[used.length % coursePalette.length]
  )
}

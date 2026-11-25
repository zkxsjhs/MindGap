// 旧版本首次打开时自动写入的演示记录 id。升级后据此从本机数据中移除，用户自己创建的内容不受影响。
export const legacyDemoIds: ReadonlySet<string> = new Set([
  'cs-ds', 'math-discrete', 'cs-net', 'cs-web', 'en', 'math',
  'demo-focus-1-1', 'demo-focus-1-2', 'demo-focus-2-1', 'demo-focus-3-1', 'demo-focus-4-1', 'demo-focus-5-1',
  'demo-focus-5-2', 'demo-focus-7-1', 'demo-focus-8-1', 'demo-focus-9-1', 'demo-focus-9-2', 'demo-focus-10-1',
  'demo-focus-11-1', 'demo-focus-12-1', 'demo-focus-13-1', 'demo-focus-13-2', 'demo-focus-15-1', 'demo-focus-16-1',
  'demo-focus-17-1', 'demo-focus-17-2', 'demo-focus-18-1', 'demo-focus-19-1', 'demo-focus-20-1', 'demo-focus-21-1',
  'demo-focus-21-2', 'demo-focus-23-1', 'demo-focus-24-1', 'demo-focus-25-1', 'demo-focus-25-2', 'demo-focus-26-1',
  'demo-focus-27-1', 'demo-focus-28-1', 'demo-focus-29-1', 'demo-focus-29-2', 'demo-pdf', 'demo-pptx',
  'note-1', 'note-2', 'note-3', 'note-4', 'note-5', 'note-6',
  'note-7', 'note-8', 'note-9', 'note-10', 'note-11', 'note-12',
  'binary-search', 'bfs', 'debounce', 'freq', 'unique', 'merge',
  'query', 'network', 'gcd', 'trap', 'group', 'stack',
  'mean', 'sets', 'fmt',
])

// 旧版演示学期的起始日期。迁移时据此提醒用户重新确认学期信息。
export const legacySemesterStart = '2026-09-07'

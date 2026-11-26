// 两端以这些字段交换数据，日期字符串表示校历日期，时间戳使用毫秒。
export interface PeriodTime {
  index: number
  start: string
  end: string
}

export interface SemesterConfig {
  startDate: string
  totalWeeks: number
  periods: PeriodTime[]
}

export interface CourseSession {
  dayOfWeek: number
  startPeriod: number
  endPeriod: number
  weeks: number[]
}

export interface Course {
  id: string
  name: string
  teacher: string
  location: string
  color: string
  sessions: CourseSession[]
  createdAt: number
  updatedAt: number
}

export interface TimerSettings {
  focusMinutes: number
  shortBreakMinutes: number
  longBreakMinutes: number
  longBreakEvery: number
  autoStartNext: boolean
  soundOn: boolean
}

export interface TimerState {
  phase: string
  pausedPhase: string
  endAt: number
  remainingMs: number
  completedInCycle: number
  title: string
  courseId?: string
  fileId?: string
  startedAt: number
  plannedMinutes?: number
}

export interface FocusSession {
  id: string
  title: string
  courseId?: string
  fileId?: string
  plannedMinutes: number
  actualSeconds: number
  startedAt: number
  endedAt: number
  status: string
}

export interface StudyFile {
  id: string
  name: string
  type: string
  size: number
  courseId?: string
  pageCount: number
  lastPage: number
  lastOpenedAt: number
  createdAt: number
}

export interface NoteAnchor {
  fileId: string
  page: number
}

export interface Note {
  id: string
  title: string
  content: string
  courseId?: string
  tags: string[]
  anchor?: NoteAnchor
  pinned?: boolean
  createdAt: number
  updatedAt: number
}

export interface Snippet {
  id: string
  title: string
  language: string
  code: string
  description: string
  tags: string[]
  courseId?: string
  starred: boolean
  useCount: number
  createdAt: number
  updatedAt: number
}

export interface ChatMessage {
  id: string
  role: string
  content: string
  createdAt: number
  error?: string
}

export interface Conversation {
  id: string
  title: string
  messages: ChatMessage[]
  updatedAt: number
}

export interface AiPreferences {
  grade: string
  major: string
  style: string
  guided: boolean
}

// 每个服务商单独保存地址、模型和密钥，切换服务商时不会互相覆盖。
export interface AiProfile {
  preset: string
  baseUrl: string
  model: string
  apiKey: string
}

export interface AiSettings {
  useMock: boolean
  preset: string
  baseUrl: string
  model: string
  apiKey: string
  temperature: number
  // auto：本机代理可用时经代理转发，否则直连；direct：浏览器直连；local：只走本机代理
  connectMode: string
  // 最近一次测试连接成功的时间，0 表示尚未验证
  verifiedAt: number
  profiles: AiProfile[]
  prefs: AiPreferences
}

export interface WidgetCourseItem {
  name: string
  time: string
  location: string
}

export interface WidgetSnapshot {
  todayFocusMinutes: number
  todayPomodoros: number
  timerText: string
  nextCourseName: string
  nextCourseTime: string
  nextCourseLocation: string
  remainingToday: number
  todayCourses: WidgetCourseItem[]
}

export interface StudySeed {
  semester: SemesterConfig
  courses: Course[]
  timerSettings: TimerSettings
  timerState: TimerState
  sessions: FocusSession[]
  files: StudyFile[]
  notes: Note[]
  snippets: Snippet[]
  conversations: Conversation[]
  aiSettings: AiSettings
}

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

export interface AiSettings {
  useMock: boolean
  preset: string
  baseUrl: string
  model: string
  apiKey: string
  temperature: number
  connectMode: string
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

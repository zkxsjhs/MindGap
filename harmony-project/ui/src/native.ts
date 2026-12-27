// 协调本机书桌与鸿蒙系统栏、文件保存、剪贴板、桌面卡片和返回手势。
import { watch } from 'vue'
import { useScheduleStore } from './timeline/stores/schedule'
import { useTimerStore } from './timeline/stores/timer'
import { nextCourse } from './timeline/core/schedule'
import { dateKey } from './timeline/core/scheduleDates'
import { currentUser } from './shell/services/users'
import { router } from './shell/router'

interface SystemBridge {
  ready(): void
  theme?(dark: boolean): void
  widget(json: string): void
  copy(id: number, text: string): void
  save(id: number, name: string, size: number): void
  append(id: number, data: string): void
  cancel(id: number): void
  leave(): void
}

declare global {
  interface Window {
    MindGapHost?: SystemBridge
    deskReply?: (id: number, state: string) => void
    deskBack?: () => void
    deskFocus?: () => void
    deskResume?: () => void
  }
}

export function connectDesk(signedIn: boolean) {
  const host = window.MindGapHost
  if (!host) return
  const syncTheme = () => host.theme?.(document.documentElement.dataset.theme === 'dark')
  new MutationObserver(syncTheme).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  })
  syncTheme()
  window.deskBack = () => {
    const modal = [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1)
    if (modal) {
      if (modal.dispatchEvent(new Event('cancel', { cancelable: true }))) modal.close()
      return
    }
    const close = document.querySelector<HTMLElement>('.palette [aria-label="关闭搜索"]')
    if (close) {
      close.click()
      return
    }
    const menu = document.querySelector<HTMLElement>(
      '[aria-expanded="true"][aria-controls], [aria-expanded="true"][aria-haspopup="menu"]',
    )
    if (menu) {
      menu.click()
      return
    }
    if (signedIn && router.currentRoute.value.path !== '/') {
      if (history.state?.back) router.back()
      else void router.replace('/')
      return
    }
    host.leave()
  }
  window.deskFocus = () => {
    if (signedIn) void router.push('/focus')
    else sessionStorage.setItem('desk-open-focus', '1')
  }
  if (!signedIn) {
    host.widget('{}')
    host.ready()
    return
  }
  const timer = useTimerStore()
  const schedule = useScheduleStore()
  let previous = ''
  function refresh() {
    const s = timer.timerState
    const locked = !!currentUser.value?.lock
    const now = Date.now()
    const next =
      !locked && schedule.semester.startDate && schedule.courses.length
        ? nextCourse(now, schedule.semester, schedule.courses)
        : null
    const active = s.phase !== 'idle'
    const label = locked ? '专注任务' : s.title || '学习专注'
    const value = JSON.stringify({
      title: !active
        ? '准备好开始了吗'
        : label + (s.phase === 'paused' ? ' · 已暂停' : s.phase === 'focusing' ? '' : ' · 休息'),
      remainingMs: s.endAt ? 0 : s.remainingMs,
      endAt: timer.running ? s.endAt : 0,
      nextName: next?.course.name || (locked ? '打开书桌查看课程' : '暂无下一节课'),
      nextTime: next
        ? (next.date === dateKey(now) ? '今天' : next.date.slice(5)) + ' ' + next.startTime
        : '',
      nextLocation: next?.course.location || '',
      nextAt: next ? Date.parse(next.date + 'T' + next.startTime + ':00+08:00') : 0,
    })
    if (value !== previous) {
      host?.widget(value)
      previous = value
    }
  }
  timer.$subscribe(refresh, { detached: true })
  schedule.$subscribe(refresh, { detached: true })
  watch(currentUser, refresh)
  window.deskResume = () => {
    void timer.dispatch({ type: 'tick' }).then(refresh)
  }
  window.setInterval(refresh, 60_000)
  refresh()
  void router.isReady().then(() => {
    if (sessionStorage.getItem('desk-open-focus')) {
      sessionStorage.removeItem('desk-open-focus')
      window.deskFocus?.()
    }
    host.ready()
  })
}

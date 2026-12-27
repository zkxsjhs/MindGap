// 浏览器只允许在用户操作后解锁音频或申请通知权限，提示失败仍可正常计时。
import { toast } from '../../shell/services/toast'
let context: AudioContext | undefined

export async function prepareChime() {
  if (typeof AudioContext === 'undefined') return
  try {
    context ??= new AudioContext()
    if (context.state === 'suspended') await context.resume()
  } catch {
    toast('当前设备暂未允许声音提醒')
  }
}

export async function requestNotifications(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof Notification === 'undefined') return 'unsupported'
  try {
    return await Notification.requestPermission()
  } catch {
    return 'denied'
  }
}

export function notifyTimer(title: string, sound: boolean) {
  if (sound && context?.state === 'running') {
    const note = context.createOscillator()
    const gain = context.createGain()
    const start = context.currentTime
    gain.gain.setValueAtTime(0.06, start)
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35)
    note.frequency.value = 660
    note.connect(gain).connect(context.destination)
    note.start(start)
    note.stop(start + 0.36)
    note.onended = () => {
      note.disconnect()
      gain.disconnect()
    }
  }
  toast(title, { tone: 'success' })
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return
  try {
    new Notification('MindGap', { body: title, tag: 'mindgap-timer' })
  } catch {
    // 部分设备仅支持应用内提醒。
  }
}

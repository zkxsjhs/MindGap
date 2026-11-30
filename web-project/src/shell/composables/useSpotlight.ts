// 台灯光：光标在桌面上移动时，把位置写进 CSS 变量。桌面背景（.desk）读自己身上的 --mx / --my，
// 卡片（.card、.spot）读自己身上的 --sx / --sy，用来画跟随光标的柔光。变量只写在用到它的元素上，
// 避免整页重新计算样式。触屏和“减少动态效果”下不启用。
import { onBeforeUnmount, onMounted } from 'vue'

const TARGET = '.card, .spot'

export function useSpotlight() {
  let frame = 0
  let last: PointerEvent | null = null
  let desk: HTMLElement | null = null

  function paint() {
    frame = 0
    const event = last
    if (!event) return
    desk ??= document.querySelector<HTMLElement>('.desk')
    desk?.style.setProperty('--mx', event.clientX + 'px')
    desk?.style.setProperty('--my', event.clientY + 'px')
    const target =
      event.target instanceof Element ? event.target.closest<HTMLElement>(TARGET) : null
    if (!target) return
    const box = target.getBoundingClientRect()
    target.style.setProperty('--sx', event.clientX - box.left + 'px')
    target.style.setProperty('--sy', event.clientY - box.top + 'px')
  }
  function onMove(event: PointerEvent) {
    if (event.pointerType !== 'mouse') return
    last = event
    if (!frame) frame = requestAnimationFrame(paint)
  }

  onMounted(() => {
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const fine = window.matchMedia?.('(pointer: fine)').matches ?? true
    if (calm || !fine) return
    window.addEventListener('pointermove', onMove, { passive: true })
  })
  onBeforeUnmount(() => {
    window.removeEventListener('pointermove', onMove)
    if (frame) cancelAnimationFrame(frame)
  })
}

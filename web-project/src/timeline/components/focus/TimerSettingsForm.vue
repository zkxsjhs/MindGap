<!-- 调整下一轮的时长。计时中锁定配置，当前轮次的计划时长因此保持一致。 -->
<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useTimerStore } from '../../stores/timer'
import { toast } from '../../../shell/services/toast'
import StudyIcon from '../../../shell/components/base/StudyIcon.vue'
import { prepareChime, requestNotifications } from '../../services/notify'
const store = useTimerStore()
const draft = reactive({ ...store.settings })
const touched = ref(false)
// 用常用时长按钮修改设置后，表单同步显示新值
watch(
  () => ({ ...store.settings }),
  (value) => {
    Object.assign(draft, value)
    touched.value = false
  },
)
const dirty = computed(() =>
  (Object.keys(draft) as (keyof typeof draft)[]).some((key) => draft[key] !== store.settings[key]),
)
const locked = computed(() => store.timerState.phase !== 'idle')
const permission = ref(
  typeof Notification === 'undefined' ? 'unsupported' : Notification.permission,
)
async function request() {
  permission.value = await requestNotifications()
  toast(
    permission.value === 'granted' ? '专注到点后会显示桌面通知' : '可在浏览器的站点设置中允许通知',
  )
}
const error = computed(() => {
  const minutes = [draft.focusMinutes, draft.shortBreakMinutes, draft.longBreakMinutes]
  if (minutes.some((value) => !Number.isInteger(value) || value < 1 || value > 180))
    return '每段时长须为 1 到 180 的整数分钟'
  if (
    !Number.isInteger(draft.longBreakEvery) ||
    draft.longBreakEvery < 1 ||
    draft.longBreakEvery > 12
  )
    return '长休间隔须为 1 到 12 个番茄'
  return ''
})
async function save() {
  touched.value = true
  if (locked.value || error.value) return
  await store.saveSettings(draft)
  if (locked.value) {
    toast('另一标签页已开始专注，请在结束后修改设置')
    return
  }
  if (draft.soundOn) void prepareChime()
  toast('计时设置已保存', { tone: 'success' })
}
</script>
<template>
  <section class="card">
    <div class="card-head">
      <h2>
        <span class="tile" data-tone="settings"><StudyIcon name="settings" :size="16" /></span>
        计时设置
      </h2>
      <span v-if="locked" class="badge">本轮结束后可修改</span>
    </div>
    <form @submit.prevent="save" @input="touched = true">
      <fieldset :disabled="locked">
        <legend class="sr-only">时长和休息</legend>
        <div class="nums">
          <label class="field">
            <span>专注</span>
            <span class="unit">
              <input v-model.number="draft.focusMinutes" type="number" min="1" max="180" />
              分钟
            </span>
          </label>
          <label class="field">
            <span>短休息</span>
            <span class="unit">
              <input v-model.number="draft.shortBreakMinutes" type="number" min="1" max="180" />
              分钟
            </span>
          </label>
          <label class="field">
            <span>长休息</span>
            <span class="unit">
              <input v-model.number="draft.longBreakMinutes" type="number" min="1" max="180" />
              分钟
            </span>
          </label>
          <label class="field">
            <span>长休息间隔</span>
            <span class="unit">
              每
              <input v-model.number="draft.longBreakEvery" type="number" min="1" max="12" />
              个
            </span>
          </label>
        </div>
        <label class="check">
          <input v-model="draft.autoStartNext" type="checkbox" />
          一段结束后自动开始下一段
        </label>
        <label class="check">
          <input v-model="draft.soundOn" type="checkbox" />
          结束时播放提示音
        </label>
        <p v-if="touched && error" role="alert">{{ error }}</p>
        <div class="toolbar">
          <button class="btn primary sm" :disabled="!!error || !dirty">保存设置</button>
        </div>
      </fieldset>
    </form>
    <div class="notify">
      <span class="small muted">
        {{
          permission === 'unsupported'
            ? '这个浏览器不支持桌面通知。'
            : permission === 'granted'
              ? '桌面通知已开启：时间到了即使切到别的窗口也会提醒。'
              : permission === 'denied'
                ? '桌面通知被关闭了，可在浏览器的网站设置中重新开启。'
                : '开启桌面通知后，切到别的窗口也能收到提醒。'
        }}
      </span>
      <button v-if="permission === 'default'" class="btn sm" @click="request">开启通知</button>
    </div>
  </section>
</template>
<style scoped>
fieldset {
  border: 0;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.75rem;
}
.nums {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.6rem 0.9rem;
}
.unit {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.85rem;
  color: var(--muted);
}
.unit input {
  width: 4.6rem !important;
  min-height: 36px !important;
  font-family: var(--font-num);
}
.notify {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin-top: 1rem;
  padding-top: 0.85rem;
  border-top: 1px solid var(--line);
}
</style>

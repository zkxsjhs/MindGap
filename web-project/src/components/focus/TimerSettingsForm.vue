<!-- 调整下一轮的时长。计时中锁定配置，当前轮次的计划时长因此保持一致。 -->
<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useTimerStore } from '../../stores/timer'
import { toast } from '../../services/toast'
import { prepareChime, requestNotifications } from '../../services/notify'
const store = useTimerStore()
const draft = reactive({ ...store.settings })
const touched = ref(false)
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
  toast('番茄设置已保存')
}
</script>
<template>
  <details class="panel">
    <summary>番茄设置</summary>
    <form @submit.prevent="save" @input="touched = true">
      <fieldset :disabled="locked">
        <legend>{{ locked ? '当前轮次结束后可修改' : '时长和休息' }}</legend>
        <label>
          专注（分钟）
          <input v-model.number="draft.focusMinutes" type="number" min="1" max="180" />
        </label>
        <label>
          短休（分钟）
          <input v-model.number="draft.shortBreakMinutes" type="number" min="1" max="180" />
        </label>
        <label>
          长休（分钟）
          <input v-model.number="draft.longBreakMinutes" type="number" min="1" max="180" />
        </label>
        <label>
          每几轮长休
          <input v-model.number="draft.longBreakEvery" type="number" min="1" max="12" />
        </label>
        <label>
          <input v-model="draft.autoStartNext" type="checkbox" />
          自动开始下一阶段
        </label>
        <label>
          <input v-model="draft.soundOn" type="checkbox" />
          结束时播放提示音
        </label>
        <p v-if="touched && error" role="alert">{{ error }}</p>
        <button class="btn" :disabled="!!error">保存设置</button>
      </fieldset>
    </form>
    <button v-if="permission === 'default'" class="btn" @click="request">允许桌面通知</button>
    <p v-else class="muted">
      {{
        permission === 'unsupported'
          ? '此浏览器不支持桌面通知'
          : permission === 'granted'
            ? '桌面通知已开启，可在浏览器站点设置中关闭'
            : '桌面通知已关闭，可在浏览器站点设置中开启'
      }}
    </p>
  </details>
</template>
<style scoped>
summary {
  cursor: pointer;
  font-weight: 600;
}
fieldset {
  margin: 0.8rem 0 0;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 10rem), 1fr));
  gap: 1rem;
}
label {
  display: grid;
  gap: 0.3rem;
}
label:has(input[type='checkbox']) {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}
</style>

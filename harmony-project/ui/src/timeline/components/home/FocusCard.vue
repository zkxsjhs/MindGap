<!-- 首页番茄卡：直接开始或暂停，显示今天的专注时长和连续天数。详细设置和记录在专注页。 -->
<script setup lang="ts">
import { computed } from 'vue'
import { useTimerView } from '../../composables/useTimerView'
import { summarize, formatMinutes } from '../../core/stats'
import { dateKey } from '../../core/scheduleDates'
import { toast } from '../../../shell/services/toast'
import TimerRing from '../focus/TimerRing.vue'
import StudyIcon from '../../../shell/components/base/StudyIcon.vue'

const { timer, state, running, isBreak, progress, clock, label, now } = useTimerView(500)
const today = computed(() => dateKey(now.value))
const stats = computed(() => summarize(timer.sessions, Date.parse(today.value)))
const tone = computed(() =>
  state.value.phase === 'idle'
    ? 'idle'
    : state.value.phase === 'paused'
      ? 'paused'
      : isBreak.value
        ? 'break'
        : 'focus',
)
const action = computed(() =>
  running.value
    ? '暂停'
    : state.value.phase === 'paused'
      ? '继续'
      : state.value.phase === 'idle'
        ? '开始专注'
        : '开始休息',
)
async function main() {
  const type = state.value.phase === 'paused' ? 'resume' : running.value ? 'pause' : 'start'
  const starting = state.value.phase === 'idle'
  await timer.dispatch({ type, title: state.value.title || '自主学习' })
  if (starting && timer.timerState.phase === 'focusing')
    toast('专注开始，' + timer.settings.focusMinutes + ' 分钟后提醒你休息')
}
</script>
<template>
  <section class="card focus-card tape right" data-tone="focus">
    <div class="card-head">
      <h2>
        <span class="tile solid"><StudyIcon name="focus" :size="17" /></span>
        番茄专注
      </h2>
      <RouterLink to="/focus">专注页</RouterLink>
    </div>
    <div class="body">
      <TimerRing :progress="progress" :size="132" :width="8" :tone="tone">
        <strong class="num clock" :class="{ hours: clock.length > 5 }">{{ clock }}</strong>
        <small>{{ label }}</small>
      </TimerRing>
      <div class="side">
        <p v-if="state.phase !== 'idle'" class="task ellipsis">{{ state.title }}</p>
        <button class="btn" :class="running ? '' : 'primary'" @click="main">
          <StudyIcon :name="running ? 'pause' : 'play'" :size="15" />
          {{ action }}
        </button>
        <dl class="stats">
          <div data-tone="focus">
            <dt>今天</dt>
            <dd class="num">{{ formatMinutes(stats.todayMinutes) }}</dd>
          </div>
          <div data-tone="today">
            <dt>完成番茄</dt>
            <dd class="num">{{ stats.todayCount }} 个</dd>
          </div>
          <div data-tone="snippets">
            <dt>连续专注</dt>
            <dd class="num">{{ stats.streakDays }} 天</dd>
          </div>
        </dl>
      </div>
    </div>
  </section>
</template>
<style scoped>
.body {
  display: flex;
  align-items: center;
  gap: 1.25rem;
}
.clock {
  font-size: 1.85rem;
  line-height: 1;
  font-weight: 600;
}
.clock.hours {
  font-size: 1.23rem;
}
.ring small {
  color: var(--muted);
  font-size: 0.76rem;
}
.side {
  display: grid;
  gap: 0.7rem;
  flex: 1;
  min-width: 0;
  justify-items: start;
}
.task {
  max-width: 100%;
  font-weight: 600;
  color: var(--ink-2);
}
.stats {
  display: grid;
  gap: 0.25rem;
  margin: 0;
  width: 100%;
}
.stats div {
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
  font-size: 0.84rem;
}
.stats dt {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  color: var(--muted);
}
.stats dt::before {
  content: '';
  width: 6px;
  height: 6px;
  border-radius: 2px;
  background: var(--tone);
  transform: rotate(45deg);
}
.stats dd {
  margin: 0;
  font-weight: 650;
  color: color-mix(in srgb, var(--tone) 70%, var(--ink));
}
@media (max-width: 640px) {
  .body {
    gap: clamp(0.75rem, 5vw, 1.4rem);
    justify-content: space-around;
  }
  .side > .btn {
    width: 100%;
    padding-inline: 0.45rem;
  }
  .stats div {
    font-size: 0.8rem;
    gap: 0.2rem;
  }
  .stats dd {
    text-align: right;
  }
}
@media (max-width: 360px) {
  .body .ring {
    max-width: 43%;
  }
  .clock {
    font-size: 1.5rem;
  }
  .clock.hours {
    font-size: 1.02rem;
  }
}
</style>

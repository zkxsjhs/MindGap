<!-- 书桌设置：用户管理、外观、备份与键盘操作。 -->
<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useSettingsStore } from '../stores/settings'
import { themeNames } from '../services/theme'
import DataManager from '../components/DataManager.vue'
import UserSettings from '../components/user/UserSettings.vue'
import StudyIcon from '../components/base/StudyIcon.vue'

const route = useRoute()
const settings = useSettingsStore()
const sections = [
  { id: 'user', icon: 'user', label: '用户', tone: 'today' },
  { id: 'look', icon: 'palette', label: '外观', tone: 'library' },
  { id: 'data', icon: 'database', label: '数据与备份', tone: 'snippets' },
  { id: 'keys', icon: 'bolt', label: '快捷键', tone: 'focus' },
]
const current = ref('user')
function jump(id: string) {
  if (!sections.some((s) => s.id === id)) return
  current.value = id
  document.getElementById('section-' + id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
watch(
  () => route.query.section,
  (value) => {
    if (typeof value === 'string') void nextTick(() => jump(value))
  },
)
onMounted(() => {
  if (typeof route.query.section === 'string')
    void nextTick(() => jump(String(route.query.section)))
})
</script>
<template>
  <main class="page settings">
    <header class="page-head">
      <div>
        <h1>设置</h1>
        <p class="sub">MindGap 3.0.0 · 管理用户、外观与学习资料</p>
      </div>
    </header>
    <div class="layout">
      <nav class="side" aria-label="设置分区">
        <button
          v-for="s in sections"
          :key="s.id"
          :aria-current="current === s.id ? 'true' : undefined"
          :data-tone="s.tone"
          @click="jump(s.id)"
        >
          <span class="tile"><StudyIcon :name="s.icon" :size="16" /></span>
          {{ s.label }}
        </button>
      </nav>
      <div class="sections">
        <section id="section-user" class="card" data-tone="today">
          <div class="card-head">
            <h2>
              <span class="tile"><StudyIcon name="user" :size="16" /></span>
              用户
            </h2>
          </div>
          <UserSettings />
        </section>

        <section id="section-look" class="card" data-tone="library">
          <div class="card-head">
            <h2>
              <span class="tile"><StudyIcon name="palette" :size="16" /></span>
              外观
            </h2>
          </div>
          <div class="seg" role="group" aria-label="外观">
            <button
              v-for="(name, id) in themeNames"
              :key="id"
              :aria-pressed="settings.theme === id"
              @click="settings.theme = id"
            >
              {{ name }}
            </button>
          </div>
          <label class="check guide-option">
            <input
              type="checkbox"
              :checked="!settings.guideDismissed"
              @change="settings.guideDismissed = !settings.guideDismissed"
            />
            入门步骤未完成时，在「今日」显示引导
          </label>
        </section>

        <section id="section-data" class="card" data-tone="snippets">
          <div class="card-head">
            <div>
              <h2>
                <span class="tile"><StudyIcon name="database" :size="16" /></span>
                数据与备份
              </h2>
              <p class="small muted">更换设备或卸载应用前，请先导出备份。</p>
            </div>
          </div>
          <DataManager />
        </section>

        <section id="section-keys" class="card" data-tone="focus">
          <div class="card-head">
            <h2>
              <span class="tile"><StudyIcon name="bolt" :size="16" /></span>
              快捷键
            </h2>
          </div>
          <dl class="keys">
            <div>
              <dt>
                <kbd>Ctrl</kbd>
                <kbd>K</kbd>
              </dt>
              <dd>搜索课程、课件、笔记、代码，或执行操作</dd>
            </div>
            <div>
              <dt><kbd>空格</kbd></dt>
              <dd>专注页：开始 / 暂停计时</dd>
            </div>
            <div>
              <dt>
                <kbd>←</kbd>
                <kbd>→</kbd>
              </dt>
              <dd>阅读课件时翻页</dd>
            </div>
            <div>
              <dt>
                <kbd>Ctrl</kbd>
                <kbd>Enter</kbd>
              </dt>
              <dd>保存页旁笔记</dd>
            </div>
            <div>
              <dt><kbd>Esc</kbd></dt>
              <dd>关闭弹窗或搜索</dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  </main>
</template>
<style scoped>
.layout {
  display: grid;
  grid-template-columns: 200px minmax(0, 1fr);
  gap: 1.5rem;
  align-items: start;
}
.side {
  position: sticky;
  top: calc(var(--topbar-h) + 1rem);
  display: grid;
  gap: 2px;
}
.side button {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.55rem 0.75rem;
  border: 0;
  border-radius: var(--r-md);
  background: transparent;
  color: var(--ink-2);
  font-weight: 550;
  text-align: left;
}
.side button:hover {
  background: var(--surface-3);
}
.side button[aria-current] {
  background: var(--surface);
  color: var(--ink);
  box-shadow:
    var(--sheet-edge),
    0 8px 18px -12px color-mix(in srgb, var(--tone) 60%, transparent);
}
.side .tile {
  width: 28px;
  height: 28px;
  border-radius: 8px;
}
.guide-option {
  display: flex;
  margin-top: 1.2rem;
}
.sections {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1.1rem;
  max-width: 50rem;
}
.sections section {
  scroll-margin-top: calc(var(--topbar-h) + 1rem);
}
.keys {
  display: grid;
  gap: 0.6rem;
  margin: 0;
}
.keys div {
  display: grid;
  grid-template-columns: 9rem 1fr;
  gap: 1rem;
  align-items: center;
}
.keys dd {
  margin: 0;
  color: var(--ink-2);
  font-size: 0.9rem;
}
@media (max-width: 899px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
    gap: 1rem;
  }
  .side {
    position: sticky;
    top: var(--topbar-h);
    z-index: 8;
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    padding: 4px;
    border: 1px solid var(--line);
    border-radius: var(--r-lg);
    background: var(--glass-strong);
    backdrop-filter: blur(16px);
    box-shadow: var(--sheet-edge), var(--shadow-sheet);
  }
  .side button {
    min-width: 0;
    justify-content: center;
    padding: 0.35rem 0.1rem;
    line-height: 1.5;
    flex-direction: column;
    gap: 0.28rem;
    font-size: 0.78rem;
    white-space: nowrap;
  }
  .sections section {
    scroll-margin-top: calc(var(--topbar-h) + 5.75rem);
  }
  .keys div {
    grid-template-columns: 1fr;
    gap: 0.2rem;
  }
}
@media (max-height: 520px) {
  .side {
    position: static;
  }
  .sections section {
    scroll-margin-top: calc(var(--topbar-h) + 0.75rem);
  }
}
</style>

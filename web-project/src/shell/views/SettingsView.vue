<!-- 设置：用户、AI 连接、学习偏好、外观、数据备份。地址带 ?section= 时滚动到对应分区。 -->
<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useSettingsStore } from '../stores/settings'
import { themeNames } from '../services/theme'
import AiConnectForm from '../../notes-code-ai/components/ai/AiConnectForm.vue'
import DataManager from '../components/DataManager.vue'
import UserSettings from '../components/user/UserSettings.vue'
import StudyIcon from '../components/base/StudyIcon.vue'

const route = useRoute()
const settings = useSettingsStore()
const sections = [
  { id: 'user', icon: 'user', label: '用户', tone: 'today' },
  { id: 'ai', icon: 'key', label: 'AI 连接', tone: 'ai' },
  { id: 'prefs', icon: 'wand', label: '学习偏好', tone: 'notes' },
  { id: 'look', icon: 'palette', label: '外观', tone: 'library' },
  { id: 'data', icon: 'database', label: '数据与备份', tone: 'snippets' },
  { id: 'keys', icon: 'bolt', label: '快捷键', tone: 'focus' },
]
const current = ref('user')
const grades = ['大一', '大二', '大三', '大四', '研究生', '其他']
const styles = [
  { id: 'concise', label: '简明扼要' },
  { id: 'detailed', label: '详细展开' },
  { id: 'examples', label: '多举例子' },
]
function jump(id: string) {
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
        <p class="sub">所有内容和密钥都只保存在这台电脑的浏览器中，每个用户分开保存。</p>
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

        <section id="section-ai" class="card" data-tone="ai">
          <div class="card-head">
            <h2>
              <span class="tile"><StudyIcon name="key" :size="16" /></span>
              AI 连接
            </h2>
          </div>
          <AiConnectForm />
        </section>

        <section id="section-prefs" class="card" data-tone="notes">
          <div class="card-head">
            <div>
              <h2>
                <span class="tile"><StudyIcon name="wand" :size="16" /></span>
                学习偏好
              </h2>
              <p class="small muted">AI 会参考这些信息调整讲解方式，修改后立即生效。</p>
            </div>
          </div>
          <div class="stack">
            <div class="grid-2">
              <div class="field">
                <span>年级</span>
                <div class="toolbar">
                  <button
                    v-for="g in grades"
                    :key="g"
                    class="chip"
                    :aria-pressed="settings.ai.prefs.grade === g"
                    @click="settings.ai.prefs.grade = settings.ai.prefs.grade === g ? '' : g"
                  >
                    {{ g }}
                  </button>
                </div>
              </div>
              <label class="field">
                <span>专业</span>
                <input
                  v-model.trim="settings.ai.prefs.major"
                  maxlength="40"
                  placeholder="例如：软件工程"
                />
              </label>
            </div>
            <div class="field">
              <span>讲解风格</span>
              <div class="seg" role="group" aria-label="讲解风格">
                <button
                  v-for="s in styles"
                  :key="s.id"
                  :aria-pressed="settings.ai.prefs.style === s.id"
                  @click="settings.ai.prefs.style = s.id"
                >
                  {{ s.label }}
                </button>
              </div>
            </div>
            <label class="check">
              <input v-model="settings.ai.prefs.guided" type="checkbox" />
              引导式学习：遇到作业或考试题时，AI 先给思路和提示，不直接给出完整答案
            </label>
          </div>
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
        </section>

        <section id="section-data" class="card" data-tone="snippets">
          <div class="card-head">
            <div>
              <h2>
                <span class="tile"><StudyIcon name="database" :size="16" /></span>
                数据与备份
              </h2>
              <p class="small muted">换电脑、重装系统或清理浏览器前，先导出一份备份。</p>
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
              <dt><kbd>Enter</kbd></dt>
              <dd>AI 助手发送问题（Shift + Enter 换行）</dd>
            </div>
            <div>
              <dt><kbd>Esc</kbd></dt>
              <dd>关闭弹窗或 AI 助手</dd>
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
.sections {
  display: grid;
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
@media (max-width: 900px) {
  .layout {
    grid-template-columns: 1fr;
  }
  .side {
    position: static;
    display: flex;
    overflow-x: auto;
    gap: 0.25rem;
  }
  .side button {
    white-space: nowrap;
  }
  .keys div {
    grid-template-columns: 1fr;
    gap: 0.2rem;
  }
}
</style>

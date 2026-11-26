<!-- 代码片段表单：粘贴代码后自动识别语言，也可以直接从本地代码文件导入。Ctrl+Enter 保存。 -->
<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import type { Snippet } from '../../../shell/types/models'
import { useScheduleStore } from '../../../timeline/stores/schedule'
import { useSnippetsStore } from '../../stores/snippets'
import { languages, detectLanguage, languageFromFileName } from '../../services/highlight'
import { toast } from '../../../shell/services/toast'
import CodeEditor from './CodeEditor.vue'
import TagInput from '../../../shell/components/base/TagInput.vue'
import StudyIcon from '../../../shell/components/base/StudyIcon.vue'

const props = defineProps<{ snippet?: Snippet; courseId?: string }>()
const emit = defineEmits<{ save: [snippet: Snippet]; cancel: [] }>()
const schedule = useScheduleStore()
const library = useSnippetsStore()

const title = ref(props.snippet?.title ?? '')
const language = ref(props.snippet?.language ?? '')
const description = ref(props.snippet?.description ?? '')
const code = ref(props.snippet?.code ?? '')
const courseId = ref(props.snippet?.courseId ?? props.courseId ?? '')
const tags = ref<string[]>([...(props.snippet?.tags ?? [])])
const tried = ref(false)
const guessed = ref('')
const languageTouched = ref(!!props.snippet)
const titleInput = ref<HTMLInputElement>()
const picker = ref<HTMLInputElement>()

const tagPool = computed(() => [...new Set(library.snippets.flatMap((s) => s.tags))])
const errors = computed(() => ({
  title: title.value.trim() ? '' : '给片段起个名字，方便以后搜索',
  code: code.value.trim() ? '' : '代码不能为空',
}))
const valid = computed(() => !errors.value.title && !errors.value.code)
const lineCount = computed(() => (code.value ? code.value.split('\n').length : 0))
// 历史数据里可能有不在列表中的语言名，也放进下拉框
const languageOptions = computed(() => {
  const names = languages.map((l) => l.name)
  return language.value && !names.includes(language.value) ? [language.value, ...names] : names
})

// 用户没手动选语言时，根据代码内容自动猜
let detectTimer: ReturnType<typeof setTimeout> | undefined
watch(code, (value) => {
  clearTimeout(detectTimer)
  detectTimer = setTimeout(() => {
    const guess = detectLanguage(value)
    guessed.value = guess
    if (guess && !languageTouched.value) language.value = guess
  }, 350)
})

async function importFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  if (file.size > 512 * 1024) {
    toast('文件超过 512 KB。代码库适合存放片段，可以只复制需要的部分。', { tone: 'warning' })
    return
  }
  code.value = (await file.text()).replace(/\r\n/g, '\n')
  if (!title.value.trim()) title.value = file.name
  const lang = languageFromFileName(file.name)
  if (lang) {
    language.value = lang
    languageTouched.value = true
  }
}

function save() {
  tried.value = true
  if (!valid.value) {
    if (errors.value.title) titleInput.value?.focus()
    return
  }
  const now = Date.now()
  emit('save', {
    id: props.snippet?.id ?? crypto.randomUUID(),
    title: title.value.trim(),
    language: language.value || '其他',
    description: description.value.trim(),
    code: code.value.replace(/\s+$/, ''),
    courseId: courseId.value || undefined,
    tags: tags.value,
    starred: props.snippet?.starred ?? false,
    useCount: props.snippet?.useCount ?? 0,
    createdAt: props.snippet?.createdAt ?? now,
    updatedAt: now,
  })
}
onMounted(() => titleInput.value?.focus())
</script>

<template>
  <form class="snippet-form" novalidate @submit.prevent="save">
    <header class="form-head">
      <h2>{{ snippet ? '编辑代码片段' : '存一段代码' }}</h2>
      <span class="spacer" />
      <input
        ref="picker"
        type="file"
        hidden
        accept=".c,.h,.cpp,.cc,.hpp,.py,.java,.js,.mjs,.ts,.go,.rs,.cs,.kt,.sql,.html,.vue,.css,.sh,.json,.txt"
        @change="importFile"
      />
      <button type="button" class="btn ghost sm" @click="picker?.click()">
        <StudyIcon name="upload" :size="15" />
        从文件导入
      </button>
    </header>

    <div class="grid">
      <label class="field">
        <span>标题</span>
        <input
          ref="titleInput"
          v-model="title"
          maxlength="120"
          placeholder="例如：二分查找（左闭右开）"
          :aria-invalid="tried && !!errors.title"
        />
        <small v-if="tried && errors.title" class="error-text">{{ errors.title }}</small>
      </label>
      <label class="field">
        <span>语言</span>
        <select v-model="language" @change="languageTouched = true">
          <option value="">自动识别</option>
          <option v-for="name in languageOptions" :key="name" :value="name">{{ name }}</option>
        </select>
        <small v-if="guessed && language !== guessed" class="hint">
          看起来像 {{ guessed }}，
          <button type="button" class="link-btn" @click="language = guessed">改成它</button>
        </small>
      </label>
      <label class="field">
        <span>关联课程</span>
        <select v-model="courseId">
          <option value="">不关联课程</option>
          <option v-for="c in schedule.courses" :key="c.id" :value="c.id">{{ c.name }}</option>
        </select>
      </label>
      <div class="field">
        <span class="field-label">标签</span>
        <TagInput
          v-model="tags"
          class="tag-box"
          :suggestions="tagPool"
          placeholder="例如：排序、模板、实验三"
        />
      </div>
    </div>

    <div class="field code-field">
      <span class="field-label">
        代码
        <small class="muted">
          {{ lineCount ? lineCount + ' 行' : '' }} · Tab 缩进，Ctrl+Enter 保存
        </small>
      </span>
      <CodeEditor
        v-model="code"
        :language="language"
        :invalid="tried && !!errors.code"
        @submit="save"
      />
      <small v-if="tried && errors.code" class="error-text">{{ errors.code }}</small>
    </div>

    <label class="field">
      <span>
        说明
        <small class="muted">（可选，支持 Markdown）</small>
      </span>
      <textarea
        v-model="description"
        rows="3"
        placeholder="这段代码解决什么问题、要注意哪些边界情况"
      ></textarea>
    </label>

    <footer class="form-foot">
      <button type="button" class="btn ghost" @click="emit('cancel')">取消</button>
      <button class="btn primary">
        <StudyIcon name="check" :size="15" />
        {{ snippet ? '保存修改' : '存入代码库' }}
      </button>
    </footer>
  </form>
</template>

<style scoped>
.snippet-form {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  padding: 1rem clamp(0.9rem, 2.5vw, 1.5rem) 1.25rem;
  min-height: 0;
}
.form-head {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
.form-head h2 {
  font-size: 1.2rem;
}
.grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.85rem 1rem;
}
.tag-box {
  border: 1px solid var(--line-strong) !important;
  min-height: 40px;
  background: var(--surface);
}
.code-field :deep(.code-editor) {
  --editor-h: clamp(14rem, 40vh, 30rem);
}
.code-field .field-label {
  display: flex;
  align-items: baseline;
  gap: 0.5rem;
}
.code-field small {
  font-weight: 400;
}
.form-foot {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
  position: sticky;
  bottom: 0;
  padding-top: 0.75rem;
  background: linear-gradient(transparent, var(--surface) 35%);
}
@media (max-width: 640px) {
  .grid {
    grid-template-columns: 1fr;
  }
}
</style>

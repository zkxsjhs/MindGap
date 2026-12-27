<!-- 课件网格：一叠讲义样式的封面卡片，展示名称、所属课程、大小与阅读进度，并提供编辑入口。 -->
<script setup lang="ts">
import FileCover from './FileCover.vue'
import StudyIcon from '../../shell/components/base/StudyIcon.vue'
import { formatSize } from '../core/format'
import type { Course, StudyFile } from '../../shell/types/models'

const props = defineProps<{
  files: StudyFile[]
  courses: Course[]
}>()
const emit = defineEmits<{
  edit: [file: StudyFile]
}>()
function courseOf(id?: string) {
  return props.courses.find((c) => c.id === id)
}
</script>
<template>
  <div class="cards">
    <article v-for="f in files" :key="f.id" class="file">
      <RouterLink
        :to="'/reader/' + f.id + '?page=' + f.lastPage"
        class="open"
        :aria-label="'阅读 ' + f.name"
      >
        <FileCover :file="f" />
      </RouterLink>
      <div class="info">
        <RouterLink :to="'/reader/' + f.id + '?page=' + f.lastPage" class="name">
          {{ f.name }}
        </RouterLink>
        <span class="meta">
          <template v-if="courseOf(f.courseId)">
            <span class="dot" :style="{ background: courseOf(f.courseId)?.color }" />
            {{ courseOf(f.courseId)?.name }}
          </template>
          <template v-else>未关联课程</template>
          <span class="muted">{{ formatSize(f.size) }}</span>
        </span>
        <span class="read">
          <span class="progress">
            <i
              :style="{
                width: f.lastOpenedAt && f.pageCount ? (f.lastPage / f.pageCount) * 100 + '%' : '0',
              }"
            />
          </span>
          <span class="num small">
            {{ f.lastOpenedAt ? f.lastPage + ' / ' + (f.pageCount || '?') : '未读' }}
          </span>
        </span>
      </div>
      <button
        class="btn ghost icon sm more"
        :aria-label="'编辑 ' + f.name"
        @click="emit('edit', f)"
      >
        <StudyIcon name="more" :size="18" :stroke="2.6" />
      </button>
    </article>
  </div>
</template>
<style scoped>
.cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 13.5rem), 1fr));
  gap: 1rem;
}
/* 课件卡片：一叠讲义，悬停时最上面一张微微抬起 */
.file {
  position: relative;
  display: grid;
  border: 1px solid var(--line);
  border-radius: var(--r-lg);
  background: var(--surface);
  overflow: hidden;
  box-shadow:
    var(--sheet-edge),
    var(--shadow-sheet),
    5px 5px 0 -1px var(--surface-2),
    5px 5px 0 0 var(--line);
  transition:
    border-color 0.25s,
    box-shadow 0.35s var(--ease),
    transform 0.35s var(--ease);
}
.file:hover {
  border-color: color-mix(in srgb, var(--pine) 30%, var(--line));
  box-shadow:
    var(--sheet-edge),
    var(--shadow-lift),
    8px 8px 0 -1px var(--surface-2),
    8px 8px 0 0 var(--line);
  transform: translate(-2px, -4px);
}
.file :deep(.cover img) {
  transition: transform 0.5s var(--ease);
}
.file:hover :deep(.cover img) {
  transform: scale(1.025);
}
.open {
  display: block;
}
.info {
  display: grid;
  gap: 0.35rem;
  padding: 0.75rem 0.85rem 0.85rem;
  min-width: 0;
}
.name {
  font-weight: 650;
  color: var(--ink);
  line-height: 1.4;
  overflow-wrap: anywhere;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.meta {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.8rem;
  color: var(--ink-2);
  flex-wrap: wrap;
}
.meta .muted {
  margin-left: auto;
}
.read {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
.read .progress {
  flex: 1;
}
.read .num {
  color: var(--muted);
}
/* “更多”按钮浮在封面上需要不透明背景；选择器要压过 base.css 的 .btn.ghost:hover 悬停规则 */
.more {
  position: absolute;
  top: 0.45rem;
  right: 0.45rem;
  background: var(--surface);
  box-shadow: var(--shadow-1);
  opacity: 0.85;
}
.more.btn.ghost:hover:not(:disabled) {
  background: var(--surface);
}
.file:hover .more,
.more:focus-visible {
  opacity: 1;
}
@media (min-width: 355px) and (max-width: 540px) {
  .cards {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1rem 0.8rem;
  }
  .info {
    padding: 0.55rem;
  }
  .name {
    font-size: 0.85rem;
  }
  .meta {
    font-size: 0.72rem;
    overflow-wrap: anywhere;
  }
  .meta .muted {
    margin-left: 0;
  }
  .read .num {
    font-size: 0.74rem;
  }
  .more {
    top: 0.2rem;
    right: 0.2rem;
  }
}
</style>

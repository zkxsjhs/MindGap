<!-- 新建用户：名字、头像颜色和可选的密码。第一次使用时如果浏览器里已有旧数据，提示会归到这个用户名下。 -->
<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  USER_TONES,
  TONE_NAMES,
  NAME_MAX,
  createUser,
  enterUser,
  hasUnassignedData,
  listUsers,
  passwordSupported,
} from '../../services/users'
import StudyIcon from '../base/StudyIcon.vue'
import UserAvatar from '../base/UserAvatar.vue'

const props = defineProps<{ first: boolean }>()
const emit = defineEmits<{ back: [] }>()

const adopt = hasUnassignedData()
const name = ref('')
const tone = ref<string>(USER_TONES[listUsers().length % USER_TONES.length]!)
const usePassword = ref(false)
const newPassword = ref('')
const repeat = ref('')
const error = ref('')
const creating = ref(false)
const nameInput = ref<HTMLInputElement>()
const preview = computed(() => name.value.trim() || '你')

async function create() {
  if (creating.value) return
  error.value = ''
  if (usePassword.value) {
    if (newPassword.value.length < 4) return void (error.value = '密码至少 4 位')
    if (newPassword.value !== repeat.value) return void (error.value = '两次输入的密码不一样')
  }
  creating.value = true
  try {
    const user = await createUser({
      name: name.value,
      tone: tone.value,
      password: usePassword.value ? newPassword.value : '',
    })
    enterUser(user.id)
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '没能新建用户，请重试'
    creating.value = false
  }
}
onMounted(() => nameInput.value?.focus())
</script>

<template>
  <div>
    <div class="create-head">
      <UserAvatar :name="preview" :tone="tone" :size="64" />
      <div>
        <h1 id="gate-title">{{ props.first ? '欢迎使用 MindGap' : '新建用户' }}</h1>
        <p class="lead">
          {{
            props.first
              ? '先建一个属于你的书桌。课程、笔记和课件只保存在这台电脑的浏览器里。'
              : '新用户从一张空白书桌开始，和其他人的数据分开保存。'
          }}
        </p>
      </div>
    </div>
    <p v-if="adopt" class="adopt">
      <StudyIcon name="info" :size="16" />
      这台电脑上已有之前用 MindGap
      记录的课程、笔记和课件，会归到这个用户名下（最早版本自带的演示资料不会带过来）。
    </p>
    <form class="create-form" @submit.prevent="create">
      <label class="field">
        <span>名字</span>
        <input
          ref="nameInput"
          v-model="name"
          :maxlength="NAME_MAX"
          autocomplete="nickname"
          placeholder="例如：小王"
        />
      </label>
      <fieldset class="field swatches">
        <legend class="field-label">颜色</legend>
        <label v-for="t in USER_TONES" :key="t" class="swatch" :data-tone="t">
          <input v-model="tone" type="radio" name="tone" :value="t" :aria-label="TONE_NAMES[t]" />
          <span />
        </label>
      </fieldset>
      <label v-if="passwordSupported()" class="check">
        <input v-model="usePassword" type="checkbox" />
        设置密码，防止别人误进你的书桌
      </label>
      <template v-if="usePassword">
        <div class="pw-grid">
          <label class="field">
            <span>密码</span>
            <input v-model="newPassword" type="password" autocomplete="new-password" />
          </label>
          <label class="field">
            <span>再输一次</span>
            <input v-model="repeat" type="password" autocomplete="new-password" />
          </label>
        </div>
        <p class="hint">忘记密码无法找回，只能删除这个用户。数据仍保存在本机浏览器里，不会加密。</p>
      </template>
      <p v-if="error" role="alert">{{ error }}</p>
      <div class="actions">
        <button v-if="!props.first" type="button" class="btn ghost" @click="emit('back')">
          返回
        </button>
        <button class="btn primary" :disabled="creating || !name.trim()">
          <StudyIcon name="arrow" :size="16" />
          进入我的书桌
        </button>
      </div>
    </form>
  </div>
</template>

<style scoped>
.create-head {
  display: flex;
  align-items: center;
  gap: 1rem;
}
.adopt {
  display: flex;
  gap: 0.5rem;
  align-items: flex-start;
  margin: 1.2rem 0 0;
  padding: 0.7rem 0.9rem;
  border-radius: var(--r-md);
  background: var(--pine-soft);
  color: var(--pine-ink);
  font-size: 0.9rem;
}
.adopt svg {
  flex-shrink: 0;
  margin-top: 0.15rem;
}
.create-form {
  display: grid;
  gap: 1rem;
  margin-top: 1.5rem;
}
.pw-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr));
  gap: 0.8rem;
}
.actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.6rem;
}
@media (max-width: 520px) {
  .create-head {
    align-items: flex-start;
  }
}
</style>

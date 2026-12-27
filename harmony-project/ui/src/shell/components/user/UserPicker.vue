<!-- 选择用户：每个人是一张贴在桌上的便利贴。设了密码的用户先输入密码；忘记密码只能删除这个用户。 -->
<script setup lang="ts">
import { nextTick, ref } from 'vue'
import {
  checkPassword,
  enterUser,
  lastUserId,
  listUsers,
  removeUserRecord,
  type LocalUser,
} from '../../services/users'
import { removeUserFiles } from '../../../courseware/services/fileStore'
import { relativeTime } from '../../../timeline/core/time'
import StudyIcon from '../base/StudyIcon.vue'
import UserAvatar from '../base/UserAvatar.vue'

const emit = defineEmits<{ create: []; empty: [] }>()

const users = ref<LocalUser[]>(listUsers())
const last = lastUserId()
const chosen = ref<LocalUser>()
const password = ref('')
const unlockError = ref('')
const checking = ref(false)
const forgot = ref(false)
const removing = ref(false)
const passwordInput = ref<HTMLInputElement>()

async function pick(user: LocalUser) {
  if (!user.lock) return enterUser(user.id)
  chosen.value = user
  password.value = ''
  unlockError.value = ''
  forgot.value = false
  removing.value = false
  await nextTick()
  passwordInput.value?.focus()
}
async function unlock() {
  if (!chosen.value || checking.value) return
  checking.value = true
  unlockError.value = ''
  try {
    if (await checkPassword(chosen.value, password.value)) enterUser(chosen.value.id)
    else unlockError.value = '密码不对，再试一次'
  } finally {
    checking.value = false
  }
}
async function removeChosen() {
  const user = chosen.value
  if (!user) return
  if (!removing.value) {
    removing.value = true
    return
  }
  try {
    await removeUserFiles(user.id)
    removeUserRecord(user.id)
  } catch {
    unlockError.value = '未能删除用户，请稍后再试。'
    removing.value = false
    return
  }
  users.value = listUsers()
  chosen.value = undefined
  if (!users.value.length) emit('empty')
}
function lastUsed(user: LocalUser) {
  return user.id === last ? '上次使用' : relativeTime(user.lastActiveAt)
}
</script>

<template>
  <div>
    <h1 id="gate-title">谁在用这张书桌？</h1>
    <p class="lead">选择自己的书桌，继续上次的学习。</p>
    <ul class="profiles">
      <li v-for="(u, i) in users" :key="u.id">
        <button
          class="profile tape"
          :class="{ chosen: chosen?.id === u.id }"
          :data-tone="u.tone"
          :style="{ '--tilt': (i % 2 ? 1.6 : -1.8) + 'deg' }"
          @click="pick(u)"
        >
          <UserAvatar :name="u.name" :tone="u.tone" :size="56" />
          <b class="ellipsis">{{ u.name }}</b>
          <small>
            <StudyIcon v-if="u.lock" name="lock" :size="13" />
            {{ lastUsed(u) }}
          </small>
        </button>
      </li>
      <li>
        <button class="profile add" @click="emit('create')">
          <span class="plus"><StudyIcon name="plus" :size="26" /></span>
          <b>新建用户</b>
          <small>给另一个人用</small>
        </button>
      </li>
    </ul>

    <form v-if="chosen" class="unlock" @submit.prevent="unlock">
      <label class="field">
        <span>「{{ chosen.name }}」的密码</span>
        <span class="unlock-row">
          <input
            ref="passwordInput"
            v-model="password"
            type="password"
            autocomplete="current-password"
            :aria-invalid="!!unlockError"
          />
          <button class="btn primary" :disabled="checking || !password">进入</button>
        </span>
      </label>
      <p v-if="unlockError" role="alert">{{ unlockError }}</p>
      <button type="button" class="link-btn small" @click="forgot = !forgot">忘记密码？</button>
      <div v-if="forgot" class="forgot">
        <p class="hint">密码无法找回。删除用户后，所有课程、笔记、课件和代码都将无法恢复。</p>
        <button type="button" class="btn danger sm" @click="removeChosen">
          {{ removing ? '确认删除「' + chosen.name + '」' : '删除这个用户' }}
        </button>
      </div>
    </form>
  </div>
</template>

<style scoped>
.profiles {
  list-style: none;
  margin: 1.8rem 0 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(9.5rem, 1fr));
  gap: 1.4rem 1rem;
}
.profile {
  --tilt: 0deg;
  width: 100%;
  grid-template-columns: minmax(0, 1fr);
  min-height: 10.5rem;
  display: grid;
  justify-items: center;
  align-content: center;
  gap: 0.45rem;
  padding: 1.2rem 0.8rem 1rem;
  border: 1px solid color-mix(in srgb, var(--tone, var(--line)) 22%, var(--line));
  border-radius: var(--r-lg);
  background:
    linear-gradient(
      175deg,
      color-mix(in srgb, var(--tone-soft, var(--surface-2)) 90%, var(--surface)),
      var(--surface) 85%
    ),
    var(--surface);
  color: var(--ink);
  box-shadow: var(--sheet-edge), var(--shadow-sheet);
  transform: rotate(var(--tilt));
  cursor: pointer;
  transition:
    transform 0.35s var(--ease-spring),
    box-shadow 0.25s var(--ease),
    border-color 0.2s;
}
.profile:hover,
.profile:focus-visible,
.profile.chosen {
  transform: rotate(0deg) translateY(-4px);
  box-shadow: var(--sheet-edge), var(--shadow-lift);
  border-color: color-mix(in srgb, var(--tone, var(--pine)) 45%, var(--line));
}
.profile b {
  max-width: 100%;
  font-size: 1.02rem;
}
.profile small {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  color: var(--muted);
  font-size: 0.8rem;
}
.profile.add {
  border-style: dashed;
  border-color: var(--line-strong);
  background: color-mix(in srgb, var(--surface) 55%, transparent);
  box-shadow: none;
}
.profile.add:hover {
  border-color: var(--pine);
  background: var(--surface);
}
.plus {
  display: grid;
  place-items: center;
  width: 56px;
  height: 56px;
  border-radius: 50%;
  color: var(--pine);
  background: var(--pine-soft);
}
.unlock {
  margin-top: 1.6rem;
  padding-top: 1.2rem;
  border-top: 1px dashed var(--line-strong);
  display: grid;
  gap: 0.5rem;
  justify-items: start;
}
.unlock .field {
  width: min(100%, 24rem);
}
.unlock-row {
  display: flex;
  gap: 0.5rem;
}
.unlock-row input {
  flex: 1;
  min-width: 0;
}
.forgot {
  display: grid;
  gap: 0.5rem;
  justify-items: start;
  max-width: 30rem;
}
@media (max-width: 639px) {
  .profiles {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (prefers-reduced-motion: reduce) {
  .profile {
    transition: none;
  }
}
</style>

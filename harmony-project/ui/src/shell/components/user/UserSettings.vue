<!-- 设置里的「用户」：改名字和颜色、设置或取消密码、切换用户、删除自己和自己的全部数据。 -->
<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  NAME_MAX,
  TONE_NAMES,
  USER_TONES,
  checkPassword,
  currentUser,
  leaveUser,
  listUsers,
  passwordSupported,
  removeUserRecord,
  setPassword,
  updateUser,
} from '../../services/users'
import { removeUserFiles } from '../../../courseware/services/fileStore'
import { confirmDialog } from '../../services/confirm'
import { toast } from '../../services/toast'
import UserAvatar from '../base/UserAvatar.vue'
import StudyIcon from '../base/StudyIcon.vue'

const me = computed(() => currentUser.value)
const others = listUsers().filter((u) => u.id !== me.value?.id)
const name = ref(me.value?.name ?? '')
const tone = ref(me.value?.tone ?? 'today')
const dirty = computed(() => name.value.trim() !== me.value?.name || tone.value !== me.value?.tone)
const error = ref('')

function saveProfile() {
  if (!me.value) return
  try {
    updateUser(me.value.id, { name: name.value, tone: tone.value })
    name.value = me.value.name
    error.value = ''
    toast('已保存', { tone: 'success' })
  } catch (e) {
    error.value = e instanceof Error ? e.message : '没能保存，请重试'
  }
}

const pwMode = ref<'' | 'set' | 'remove'>('')
const current = ref('')
const next = ref('')
const repeat = ref('')
const pwError = ref('')
const busy = ref(false)
function openPassword(mode: 'set' | 'remove') {
  pwMode.value = mode
  current.value = next.value = repeat.value = pwError.value = ''
}
async function submitPassword() {
  const user = me.value
  if (!user || busy.value) return
  pwError.value = ''
  if (pwMode.value === 'set') {
    if (next.value.length < 4) return void (pwError.value = '密码至少 4 位')
    if (next.value !== repeat.value) return void (pwError.value = '两次输入的密码不一样')
  }
  busy.value = true
  try {
    if (user.lock && !(await checkPassword(user, current.value)))
      return void (pwError.value = '当前密码不对')
    const hadLock = !!user.lock
    await setPassword(user.id, pwMode.value === 'set' ? next.value : '')
    toast(pwMode.value === 'remove' ? '已取消密码' : hadLock ? '密码已修改' : '密码已设置', {
      tone: 'success',
    })
    pwMode.value = ''
  } catch (e) {
    pwError.value = e instanceof Error ? e.message : '没能保存密码，请重试'
  } finally {
    busy.value = false
  }
}

async function removeMe() {
  const user = me.value
  if (!user) return
  const ok = await confirmDialog({
    title: '删除用户「' + user.name + '」？',
    message: '这个用户的课程、笔记、课件和代码会全部删除，不能恢复。其他用户不受影响。',
    confirmText: '删除用户',
    danger: true,
  })
  if (!ok) return
  try {
    await removeUserFiles(user.id)
    removeUserRecord(user.id)
    leaveUser()
  } catch {
    toast('未能删除用户，请稍后再试。', { tone: 'error' })
  }
}
</script>

<template>
  <div v-if="me" class="user-settings">
    <div class="me">
      <UserAvatar :name="name || me.name" :tone="tone" :size="56" />
      <div class="me-fields">
        <label class="field">
          <span>名字</span>
          <input v-model="name" :maxlength="NAME_MAX" autocomplete="nickname" />
        </label>
        <fieldset class="field swatches">
          <legend class="field-label">头像颜色</legend>
          <label v-for="t in USER_TONES" :key="t" class="swatch" :data-tone="t">
            <input
              v-model="tone"
              type="radio"
              name="user-tone"
              :value="t"
              :aria-label="TONE_NAMES[t]"
            />
            <span />
          </label>
        </fieldset>
        <p v-if="error" role="alert">{{ error }}</p>
        <div>
          <button class="btn primary sm" :disabled="!dirty || !name.trim()" @click="saveProfile">
            保存
          </button>
        </div>
      </div>
    </div>

    <div class="row">
      <div>
        <b>
          <StudyIcon name="lock" :size="15" />
          密码
        </b>
        <p class="hint">
          {{
            me.lock
              ? '已设置。重新启动应用后，要输入密码才能进入你的书桌。'
              : '可设置密码，避免他人误入你的书桌。'
          }}
        </p>
      </div>
      <div v-if="passwordSupported()" class="toolbar">
        <button class="btn sm" @click="openPassword('set')">
          {{ me.lock ? '修改密码' : '设置密码' }}
        </button>
        <button v-if="me.lock" class="btn ghost sm" @click="openPassword('remove')">
          取消密码
        </button>
      </div>
    </div>
    <form v-if="pwMode" class="pw-form" @submit.prevent="submitPassword">
      <label v-if="me.lock" class="field">
        <span>当前密码</span>
        <input v-model="current" type="password" autocomplete="current-password" />
      </label>
      <template v-if="pwMode === 'set'">
        <label class="field">
          <span>新密码</span>
          <input v-model="next" type="password" autocomplete="new-password" />
        </label>
        <label class="field">
          <span>再输一次</span>
          <input v-model="repeat" type="password" autocomplete="new-password" />
        </label>
      </template>
      <p v-if="pwError" role="alert">{{ pwError }}</p>
      <div class="toolbar">
        <button type="button" class="btn ghost sm" @click="pwMode = ''">取消</button>
        <button class="btn primary sm" :disabled="busy">
          {{ pwMode === 'remove' ? '取消密码' : '保存密码' }}
        </button>
      </div>
      <p class="hint">忘记密码无法找回，只能删除这个用户。数据仍保存在本机，不会加密。</p>
    </form>

    <div class="row">
      <div>
        <b>
          <StudyIcon name="swap" :size="15" />
          其他用户
        </b>
        <p class="hint">
          {{
            others.length
              ? '本机还有：' + others.map((u) => u.name).join('、') + '。每个人的数据分开保存。'
              : '本机只有你一个用户。新建用户后，每个人的数据分开保存。'
          }}
        </p>
      </div>
      <button class="btn sm" @click="leaveUser()">切换用户</button>
    </div>

    <div class="row">
      <div>
        <b>
          <StudyIcon name="trash" :size="15" />
          删除这个用户
        </b>
        <p class="hint">删除你的全部数据，其他用户不受影响。</p>
      </div>
      <button class="btn danger sm" @click="removeMe">删除用户</button>
    </div>
  </div>
</template>

<style scoped>
.user-settings {
  display: grid;
  gap: 0;
}
.me {
  display: flex;
  gap: 1rem;
  align-items: flex-start;
  padding-bottom: 1rem;
}
.me-fields {
  flex: 1;
  display: grid;
  gap: 0.8rem;
  min-width: 0;
}
.me-fields .field:first-child {
  max-width: 20rem;
}
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.9rem 0;
  border-top: 1px dashed var(--line);
}
.row b {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
}
.row .hint {
  margin: 0.2rem 0 0;
}
.pw-form {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
  gap: 0.7rem;
  padding: 0 0 1rem;
}
.pw-form > p,
.pw-form > .toolbar {
  grid-column: 1 / -1;
}
@media (max-width: 639px) {
  .row {
    flex-direction: column;
    align-items: flex-start;
  }
}
@media (max-width: 389px) {
  .me {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
  }
  .me-fields {
    display: contents;
  }
  .me-fields > :not(:first-child) {
    grid-column: 1 / -1;
  }
  fieldset.swatches {
    justify-content: space-between;
    gap: 0.5rem;
    padding-inline: 4px;
  }
}
</style>

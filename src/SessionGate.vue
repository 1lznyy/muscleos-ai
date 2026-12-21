<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ArrowRight, KeyRound, Copy, Play } from '@lucide/vue'
import App from './App.vue'
import type { Group } from '../shared/training'
type Session = { owner: string; guest: boolean }
const session = ref<Session | null>(null)
const busy = ref(true),
  error = ref(''),
  create = ref(false),
  issued = ref(''),
  value = ref(''),
  copied = ref('')
const chosen = ref<Group | null>(null)
const counts: Record<Group, number> = { 胸部: 7, 背部: 11, 肩部: 7, 腿部: 4, 手臂: 3, 核心: 3 }
function preview(event: Event) {
  const g = (event as CustomEvent<Group>).detail
  chosen.value = chosen.value === g ? null : g
}
function toggleForm() {
  create.value = !create.value
  value.value = ''
  error.value = ''
}
function clear() {
  session.value = null
  value.value = ''
  issued.value = ''
  create.value = false
  copied.value = ''
  error.value = ''
  document.title = 'MuscleOS AI · 训练空间'
}
async function restore() {
  try {
    const res = await fetch('/api/auth')
    if (res.ok) session.value = await res.json()
    else if (res.status !== 401) throw Error()
  } catch {
    error.value = '暂时无法连接服务，请检查终端后刷新。'
  } finally {
    busy.value = false
  }
}
onMounted(restore)
async function enter(mode: 'login' | 'register' | 'guest') {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    const res = await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Muscle-Client': '4' },
      body: JSON.stringify({
        mode,
        ...(mode === 'register'
          ? { name: value.value }
          : mode === 'login'
            ? { key: value.value }
            : {}),
      }),
    })
    const data = await res.json()
    if (!res.ok) {
      error.value = data.error
      return
    }
    value.value = ''
    session.value = { owner: data.owner, guest: data.guest }
    issued.value = data.key ?? ''
  } catch {
    error.value = '未连接到训练服务，请稍后重试。'
  } finally {
    busy.value = false
  }
}
async function copy() {
  try {
    await navigator.clipboard.writeText(issued.value)
    copied.value = '已复制'
  } catch {
    copied.value = '请手动复制'
  }
}
async function logout() {
  if (!session.value || busy.value) return
  if (session.value.guest && !window.confirm('退出将清除此访客空间的记录，确认退出？')) return
  busy.value = true
  try {
    const res = await fetch('/api/auth', {
      method: 'DELETE',
      headers: { 'X-Muscle-Client': '4', 'X-Muscle-Owner': session.value.owner },
    })
    if (res.ok || res.status === 401 || res.status === 409) clear()
    else throw Error()
  } catch {
    window.alert('退出失败，请检查连接后重试。')
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <App
    v-if="session && !issued"
    :owner="session.owner"
    :guest="session.guest"
    @expired="clear"
    @logout="logout"
  />
  <div v-else class="gateway">
    <div class="entry">
      <section class="poster">
        <div class="logo"><i></i>MuscleOS <sup>AI</sup></div>
        <div class="preview">
          <muscle-map
            :model.prop="{ counts, selected: chosen }"
            @muscle-select="preview"
          ></muscle-map>
        </div>
        <div class="caption">
          <span><i></i>训练热力图</span
          >{{ chosen ? chosen + ' · ' + counts[chosen] + ' 组' : '点击肌群查看示例组数' }}
        </div>
      </section>
      <section class="gate">
        
        <template v-if="issued">
          <h1>保存你的登录码</h1>
          <p>这是唯一的登录凭证，仅在这里显示一次。请保存到密码管理器，不要分享或截图外传。</p>
          <code>{{ issued }}</code>
          <button class="copy" @click="copy">
            <Copy :size="16" />{{ copied || '复制登录码' }}
          </button>
          <button class="primary enter" @click="issued = ''">
            已保存，进入总览 <ArrowRight :size="17" />
          </button>
        </template>
        <template v-else>
          <h1>{{ create ? '创建个人账号' : '进入训练空间' }}</h1>
          <p>
            {{
              create
                ? '新账号从空白日志开始，创建后会生成专属登录码。'
                : '用登录码继续训练，或用示例记录体验训练分析。'
            }}
          </p>
          <form @submit.prevent="enter(create ? 'register' : 'login')">
            <label v-if="create"
              >昵称<input name="nickname"
                key="name"
                v-model.trim="value"
                required
                maxlength="16"
                placeholder="最多 16 个字符"
                autocomplete="nickname"
            /></label>
            <label v-else
              >个人登录码<input name="loginCode"
                key="secret"
                v-model.trim="value"
                type="password"
                required
                autocomplete="current-password"
                placeholder="粘贴你的 48 位登录码"
            /></label>
            <p role="alert" v-if="error">{{ error }}</p>
            <button class="primary" :disabled="busy">
              <KeyRound :size="17" />{{ create ? '生成登录码' : '登录' }}
            </button>
          </form>
          <button class="toggleMode" :disabled="busy" @click="toggleForm">
            {{ create ? '已有登录码，返回登录' : '没有登录码？创建个人账号' }}
          </button>
          <div class="demo">
            <button class="guest" :disabled="busy" @click="enter('guest')">
              <Play :size="16" />一键体验
            </button>
            <p>独立访客空间 · 有效 2 小时 · 退出清除</p>
          </div>
        </template>
      </section>
    </div>
  </div>
</template>
<style>
.logout {
  color: #bdc4c8;
  font-size: 13px;
  padding: 8px 10px;
  border: 1px solid var(--line);
}
.gateway {
  min-height: 100dvh;
  display: grid;
  place-items: center;
  padding: 26px 14px;
  background: radial-gradient(ellipse at 23% 30%, #1b251e, transparent 60%), #0d0f11;
}
.entry {
  width: min(980px, 100%);
  background: #16191b;
  border: 1px solid #333938;
  border-radius: 28px;
  display: grid;
  grid-template-columns: 1.1fr 1fr;
  overflow: hidden;
  box-shadow: 0 36px 116px #0005;
}
.poster {
  position: relative;
  background:
    radial-gradient(#c5f49220 0.8px, transparent 1px) center/16px 16px,
    radial-gradient(ellipse, #33452a, #141a16 82%);
  padding: 36px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 34px;
}
.poster .logo {
  margin: 0;
}
.preview {
  height: 360px;
}
.caption {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: #aeb7ab;
  font-size: 12px;
  border-top: 1px solid #ffffff21;
  padding-top: 22px;
}
.caption i {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--lime);
}
.gate {
  padding: 48px 12%;
  align-self: center;
  min-width: 0;
}
.gate h1 {
  margin: 10px 0;
}
.gate p {
  text-align: left;
  font-size: 13px;
  margin-top: 10px;
}
.gate button {
  width: 100%;
  height: 45px;
}
.gate input {
  font-size: 14px;
  padding: 14px;
}
.gate .toggleMode {
  font-size: 13px;
  margin: 10px 0;
  color: #c1cac2;
}
.demo {
  border-top: 1px solid var(--line);
  padding-top: 24px;
}
.guest,
.gate .copy {
  border: 1px solid #49514b;
}
.demo p {
  text-align: center;
  font-size: 12px;
}
.gate code {
  display: block;
  overflow-wrap: anywhere;
  user-select: all;
  background: #101213;
  padding: 16px;
  line-height: 1.75;
  margin: 25px 0 12px;
  color: var(--lime);
}
.gate .enter {
  margin-top: 18px;
}
@media (max-width: 740px) {
  .entry {
    grid-template-columns: 100%;
    max-width: 460px;
  }
  .poster {
    padding: 20px 24px;
    gap: 10px;
  }
  .preview {
    height: 145px;
  }
  .poster .caption {
    padding-top: 10px;
  }
  .gate {
    padding: 22px 24px;
  }
  .gate .demo {
    padding-top: 14px;
  }
  .gateway {
    padding: 10px;
  }
}
@media (max-width: 660px) {
  .actions .status {
    display: none;
  }
  .actions {
    gap: 6px;
  }
  .logout {
    font-size: 12px;
    padding: 7px;
  }
}
</style>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { KeyRound, Play, Eye, EyeOff } from '@lucide/vue'
import App from './App.vue'
import type { Group } from '../shared/training'
type Session = { owner: string; guest: boolean }
const session = ref<Session | null>(null)
type Mode = 'password-login'|'password-register'|'bind'|'password-change'
const busy=ref(true), error=ref(''), mode=ref<Mode>('password-login')
const username=ref(''), password=ref(''), nickname=ref(''), legacyCode=ref(''), newPassword=ref(''), reveal=ref(false)
const chosen = ref<Group | null>(null)
const counts: Record<Group, number> = { 胸部: 7, 背部: 11, 肩部: 7, 腿部: 4, 手臂: 3, 核心: 3 }
function preview(event: Event) {
  const g = (event as CustomEvent<Group>).detail
  chosen.value = chosen.value === g ? null : g
}
function switchMode(next:Mode) {
  mode.value=next
  password.value='';newPassword.value='';legacyCode.value='';nickname.value='';reveal.value=false;error.value=''
}
function toggleForm(){switchMode(mode.value==='password-login'?'password-register':'password-login')}
function clear(){
  session.value=null
  username.value=''
  switchMode('password-login')
  document.title='MuscleOS AI · 训练空间'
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
async function enter(action: Mode | 'guest') {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    const res = await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Muscle-Client': '4' },
      body: JSON.stringify(action==='guest'?{mode:action}:{mode:action,username:username.value.trim(),password:password.value,
        ...(action==='password-register'?{name:nickname.value.trim()}:action==='bind'?{key:legacyCode.value.trim()}:action==='password-change'?{newPassword:newPassword.value}:{})}),
    })
    const data = await res.json()
    if (!res.ok) {
      error.value = data.error
      return
    }
    username.value=''
    switchMode('password-login')
    session.value = { owner: data.owner, guest: data.guest }
  } catch {
    error.value = '未连接到训练服务，请稍后重试。'
  } finally {
    busy.value = false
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
    v-if="session"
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
        
        <h1>{{ mode==='password-register'?'创建个人账号':mode==='bind'?'迁移旧账号':mode==='password-change'?'修改密码':'欢迎回来' }}</h1>
        <p>{{ mode==='bind'?'使用原登录码绑定用户名和密码，训练数据与私教记忆保持不变。':mode==='password-register'?'创建账号，跨设备同步训练数据与偏好。':mode==='password-change'?'验证原密码后修改，其他设备需要重新登录。':'进入你的个人训练空间。' }}</p>
        <form @submit.prevent="enter(mode)">
          <label>用户名<input name="username" v-model.trim="username" required minlength="3" maxlength="24" pattern="[A-Za-z0-9_]+" autocomplete="username" placeholder="3–24 位字母、数字或下划线"/></label>
          <label v-if="mode==='password-register'">昵称<input name="nickname" v-model.trim="nickname" required maxlength="16" autocomplete="nickname" placeholder="训练中显示的名字"/></label>
          <label v-if="mode==='bind'">原登录码<input name="loginCode" v-model.trim="legacyCode" type="password" required minlength="48" maxlength="48" autocomplete="off" placeholder="原有 48 位登录码"/></label>
          <label> {{mode==='password-change'?'原密码':'密码'}}
            <span class="password-field"><input name="password" v-model="password" :type="reveal?'text':'password'" required minlength="12" maxlength="128" :autocomplete="mode==='password-register'||mode==='bind'?'new-password':'current-password'" placeholder="至少 12 位字符"/>
            <button type="button" class="reveal-password" :aria-label="reveal?'隐藏密码':'显示密码'" @click="reveal=!reveal"><EyeOff v-if="reveal" :size="17"/><Eye v-else :size="17"/></button></span>
          </label>
          <label v-if="mode==='password-change'">新密码<input name="newPassword" v-model="newPassword" type="password" required minlength="12" maxlength="128" autocomplete="new-password" placeholder="至少 12 位，与原密码不同"/></label>
          <p v-if="mode==='password-register'||mode==='bind'" class="auth-note">请妥善保存密码，当前未接入邮箱找回。迁移后原登录码停用。</p>
          <p role="alert" v-if="error">{{ error }}</p>
          <button class="primary" :disabled="busy"><KeyRound :size="17"/>{{ mode==='password-register'?'创建账号':mode==='bind'?'绑定并登录':mode==='password-change'?'修改并登录':'登录' }}</button>
        </form>
        <button class="toggleMode" :disabled="busy" @click="toggleForm">{{ mode==='password-login'?'没有账号？立即注册':'返回登录' }}</button>
        <div v-if="mode==='password-login'" class="auth-links">
          <button type="button" :disabled="busy" class="bind-mode" @click="switchMode('bind')">旧登录码迁移</button>
          <button type="button" :disabled="busy" class="change-mode" @click="switchMode('password-change')">修改密码</button>
        </div>
        <div class="demo">
          <button class="guest" :disabled="busy" @click="enter('guest')"><Play :size="16"/>一键体验</button>
          <p>独立访客空间 · 有效 2 小时 · 退出清除</p>
        </div>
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
.password-field { position:relative;display:block;width:100%; }
.password-field input { width:100%;padding-right:48px; }
.gate .reveal-password { position:absolute;right:8px;top:50%;transform:translateY(-50%);width:34px;height:34px;display:grid;place-items:center; }
.auth-links { display:flex;gap:10px;margin-bottom:10px; }
.gate .auth-links button { color:var(--lime);font-size:12px;height:32px; }
.gate .auth-note { color:#aeb7ab;font-size:12px; }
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

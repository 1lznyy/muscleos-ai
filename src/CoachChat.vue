<script setup lang="ts">
import { ref, nextTick, onMounted } from 'vue'
import { Sparkles, ArrowUp, TrendingUp, CalendarRange, Dumbbell, ArrowUpRight } from '@lucide/vue'
import { analyzePlateau } from '../shared/plateau'
import { advice } from '../shared/coach'
import { retrieve } from '../shared/rag'
import ReviewSkill from './ReviewSkill.vue'
import type { Training } from '../shared/training'
import type { Cycle } from '../shared/performance'
const props = defineProps<{
  rows: Training[]
  today: string
  goal: number
  cycle: Cycle | null
  memoryOwner?: string
  cloudAvailable?: boolean
  request: (path: string, init: RequestInit) => Promise<Response>
}>()
const emit = defineEmits<{ apply: [plan: Cycle] }>()
type Trace = { name: string; label: string; detail: string }
const messages = ref<{ question: string; text: string; source: string; refs: ReturnType<typeof retrieve>; knowledgeMethod:string; generated:boolean; diagnostic?:string; evidence?: Trace[] }[]>([])
const useCloud = ref(false)
const thread=ref<HTMLElement>()
const plan = ref<Cycle | null>(null)
const busy = ref(false),
  question = ref(''),
  last = ref(''),
  notice = ref('')
const memoryKey = props.memoryOwner ? 'muscleos:coach:v1:' + props.memoryOwner : ''
const saved = ref('')
const status = ref('')
const editor = ref<HTMLDetailsElement>()
const legacy = ref('')
const revision = ref<number|null>(null)
const memoryBusy = ref(false)
const draftNote = ref('')
try {
  if(memoryKey) legacy.value = localStorage.getItem(memoryKey)?.slice(0,240) ?? ''
} catch { status.value = '无法读取浏览器旧记忆' }
function validMemory(value: any): value is {note:string;revision:number;updatedAt:number|null} {
  return value && typeof value.note==='string' && value.note.length<=240 && Number.isSafeInteger(value.revision) && value.revision>=0
}
async function loadMemory() {
  if(!memoryKey || memoryBusy.value)return
  memoryBusy.value=true
  try {
    const res=await props.request('/api/coach/memory',{method:'GET',signal:AbortSignal.timeout(10000)})
    if(!res.ok)throw Error()
    const data=await res.json()
    if(!validMemory(data))throw Error()
    saved.value=draftNote.value=data.note
    revision.value=data.revision
    status.value='已同步'
  } catch { revision.value=null;status.value='同步失败，草稿保留；请重新载入' }
  finally { memoryBusy.value=false }
}
onMounted(()=>{if(memoryKey)void loadMemory()})
function importLegacy() {
  draftNote.value=legacy.value
  status.value='已复制旧记忆，请核对后手动保存到账号'
}
async function saveNote(clear = false) {
  if(memoryBusy.value)return
  const next = clear ? '' : draftNote.value.trim().slice(0,240)
  if(!memoryKey) {
    saved.value=draftNote.value=next
    status.value=next?'已保存临时记忆':'已清空临时记忆'
    return
  }
  if(revision.value===null){status.value='请先重新载入云端记忆';return}
  memoryBusy.value=true
  try {
    const res=await props.request('/api/coach/memory',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({note:next,revision:revision.value}),signal:AbortSignal.timeout(10000)})
    if(res.status===412){revision.value=null;status.value='其他设备已修改，草稿保留；请先复制草稿，再重新载入核对';return}
    if(!res.ok)throw Error()
    const data=await res.json()
    if(!validMemory(data))throw Error()
    saved.value=draftNote.value=data.note
    revision.value=data.revision
    status.value=next?'已同步到账号':'已同步清空'
    try{localStorage.removeItem(memoryKey);legacy.value=''}catch{status.value+='；旧浏览器副本未删除'}
  } catch { revision.value=null;status.value='保存状态未知，草稿保留；请重新载入核对' }
  finally {memoryBusy.value=false}
}
function excerpt(q:string) {
  const note = [draftNote.value,q].filter(Boolean).join(' / ')
  if(editor.value) {
    editor.value.open = true
    editor.value.scrollIntoView?.({block:'nearest'})
  }
  if(note.length > 240) { status.value='超过 240 字，请手动精简后添加'; return }
  draftNote.value = note
  status.value='请核对后保存'
}
type Sample = { q:string; a:string; rating:string; approved:boolean }
const sampleKey=props.memoryOwner ? 'muscleos:feedback:v1:'+props.memoryOwner : ''
const samples=ref<Sample[]>([])
const feedbackStatus=ref('')
const reviewPanel=ref<HTMLDetailsElement>()
try {
  const data=JSON.parse(sampleKey ? localStorage.getItem(sampleKey) || '[]' : '[]')
  if(Array.isArray(data)) samples.value=data.filter(x=>x && typeof x.q==='string' && typeof x.a==='string' && typeof x.rating==='string' && typeof x.approved==='boolean').slice(0,100)
} catch { feedbackStatus.value='无法读取历史反馈' }
function persist(){
  try {
    if(sampleKey) localStorage.setItem(sampleKey,JSON.stringify(samples.value))
    feedbackStatus.value=sampleKey?'已保存到此浏览器':'临时保存，离开本页前请导出'
  } catch {feedbackStatus.value='仅暂存，浏览器写入失败'}
}
function rate(q:string,a:string,rating:string){
  if(reviewPanel.value){
    reviewPanel.value.open=true
    reviewPanel.value.scrollIntoView?.({block:'nearest'})
  }
  if(samples.value.length>=100){feedbackStatus.value='已达 100 条，请先删除旧记录';return}
  if(samples.value.some(x=>x.q===q && x.a===a)){feedbackStatus.value='此问答已保存，请直接修改';return}
  samples.value.unshift({q,a,rating,approved:false})
  persist()
}
function exportSamples(){
  const lines=samples.value.filter(x=>x.approved && x.q.trim() && x.a.trim()).map(x=>JSON.stringify({messages:[{role:'user',content:x.q},{role:'assistant',content:x.a}]}))
  if(!lines.length){feedbackStatus.value='请先检查问答并勾选允许导出';return}
  const url=URL.createObjectURL(new Blob([lines.join('\n')+'\n'],{type:'application/x-ndjson'}))
  const link=document.createElement('a')
  link.href=url
  link.download='muscleos-reviewed.jsonl'
  link.click()
  setTimeout(()=>URL.revokeObjectURL?.(url),1000)
}
async function ask(input: string) {
  const q = input.trim()
  if (!q || busy.value) return
  busy.value = true
  question.value = ''
  notice.value = ''
  const result = advice(q, props.rows, props.today, props.goal, props.cycle, last.value)
  last.value = result.name
  plan.value = result.plan
  let text = result.text,
    source = '本地规则'
  let evidence: Trace[] | undefined
  let refs=retrieve(q)
  let knowledgeMethod='keyword'
  let generated=false
  let diagnostic:string|undefined
  const plateau = /停滞|瓶颈|卡住|平台期/.test(q)
  if (!plan.value && plateau) {
    text = analyzePlateau(props.rows, result.name, props.today).text
    source = '瓶颈分析 · 本地规则'
  } else if(!plan.value && /加重/.test(q)){
    text=result.summary.strength+' 对比最近三个有效训练日的同动作表现，单次未达标不能说明力量停滞。e1RM 不是下一次训练的目标重量。'
    source='训练数据核对 · 本地规则'
  }
  if (!plan.value && ((useCloud.value && props.cloudAvailable) || (!plateau && !/加重/.test(q)))) {
    try {
      const res = await props.request('/api/coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          memory: memoryKey ? undefined : saved.value || undefined,
          cloud: useCloud.value && props.cloudAvailable,
          summary: useCloud.value && props.cloudAvailable ? undefined : result.summary,
          context: messages.value.slice(-2).map((m) => m.question),
        }),
      })
      const data = await res.json()
      if (res.ok && data.answer) {
        if(Array.isArray(data.passages))refs=data.passages
        knowledgeMethod=data.knowledgeMethod==='hybrid'?'hybrid':data.knowledgeMethod==='keyword_fallback'?'keyword_fallback':'keyword'
        generated=true
        text = data.answer
        source = (data.provider || 'Ollama') + ' · ' + String(data.model).replace('@cf/zai-org/', '')
        evidence = Array.isArray(data.evidence) ? data.evidence : undefined
      } else if (data.reason === 'cloud_unavailable') {
        source = '本地规则 · 云端暂不可用'
        if(Array.isArray(data.passages)) refs=data.passages
        knowledgeMethod=data.knowledgeMethod==='hybrid'?'hybrid':data.knowledgeMethod==='keyword_fallback'?'keyword_fallback':'keyword'
        const stages:Record<string,string>={routing:'模型选工具',tools:'工具校验',embedding:'向量检索',answer:'模型生成'}
        const codes:Record<string,string>={timeout:'超时',provider_error:'服务异常',invalid_response:'响应格式错误',invalid_tool:'工具参数错误',keyword_fallback:'关键词回退',ok:'成功'}
        if(Array.isArray(data.diagnostics)) diagnostic=data.diagnostics.slice(0,6).filter((d:any)=>Object.hasOwn(stages,d?.stage)&&Object.hasOwn(codes,d?.code)&&Number.isFinite(d?.elapsedMs)).map((d:any)=>stages[d.stage]+'：'+codes[d.code]+'（'+Math.round(d.elapsedMs/100)/10+' 秒）').join(' · ')
      } else if (!res.ok) {
        source = '本地规则 · 请求失败'
      }
    } catch {
      source = '本地规则 · 连接失败'
    }
  }
  if(!generated && !plan.value && refs.some(r=>r.id.startsWith('R'))) {
    const info=refs.filter(r=>r.id.startsWith('R')).map(r=>'['+r.id+'] '+r.text).join(' ')
    text=info+(/加重|瓶颈|停滞|容量|记录|表现|示例|数据/.test(q)?' '+text:'')
    source='知识库摘录 · 未使用模型回答'
  }
  messages.value = [...messages.value.slice(-5), { question: q, text, source, evidence, refs, knowledgeMethod, generated, diagnostic }]
  busy.value = false
  await nextTick()
  if(thread.value)thread.value.scrollTop=thread.value.scrollHeight
}
async function apply() {
  if (!plan.value || !confirm('将替换当前周期，从今天重新计算。历史训练不会删除。确认应用？'))
    return
  busy.value = true
  try {
    const res = await props.request('/api/cycle', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(plan.value),
    })
    if (!res.ok) throw Error()
    emit('apply', await res.json())
    plan.value = null
    notice.value = '已保存，可在训练周期中修改。'
  } catch {
    notice.value = '保存失败，草案仍保留。'
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <section class="panel assistant">
    <h2>
      <Sparkles :size="20" />训练私教<span>{{
        rows.some((r) => r.demo) ? '含示例数据' : '个人数据'
      }}</span>
    </h2>
    <p>
      对话仅保留最近六轮，离开本页清空。训练计划按模板生成，应用前须确认。请勿输入隐私信息。
    </p>
    <details ref="editor" class="memory">
      <summary>私教记忆 · {{memoryKey && revision===null ? '未同步' : saved ? '已启用' : '未设置'}}</summary>
      <p>{{memoryKey ? '手动保存到账号，换设备登录后自动载入。清空也会同步；同步失败不会自动覆盖。' : '临时记忆，离开私教页后清空。'}}保存的偏好可供模型使用，开启云端推理时会发给云端模型。本地规则不使用记忆。请勿填写敏感信息。</p>
      <textarea aria-label="训练偏好" v-model="draftNote" maxlength="240" rows="3" :disabled="memoryBusy" placeholder="例如，每周四练，优先练肩，喜欢简短回答" @input="status=''"></textarea>
      <div><button v-if="memoryKey && legacy" type="button" class="import-memory" :disabled="memoryBusy || revision===null" @click="importLegacy">复制浏览器旧记忆</button></div>
      <div><button type="button" class="save-memory" @click="saveNote()" :disabled="memoryBusy || (!!memoryKey && revision===null) || !draftNote.trim()">保存记忆</button>
      <button type="button" class="clear-memory" @click="saveNote(true)" :disabled="memoryBusy || (!!memoryKey && revision===null)">清空</button>
      <button v-if="memoryKey" type="button" class="reload-memory" :disabled="memoryBusy" @click="loadMemory()">重新载入</button>
      <span role="status">{{status}} {{draftNote.length}}/240</span></div>
    </details>
    <details class="memory samples" ref="reviewPanel">
      <summary>反馈与样本 · {{ samples.length }}</summary>
      <p>点回答下方按钮保存问答。仅保留在此浏览器，访客离页清空。导出前请删除隐私、核实答案，改写依赖个人数据的问答。不会自动训练或上传样本。</p>
      <span role="status">{{feedbackStatus}}</span>
      <details v-for="(x,i) in samples" :key="i">
        <summary>{{x.rating}} · {{x.q.slice(0,24)}}</summary>
        <select aria-label="反馈类型" v-model="x.rating" @change="x.approved=false;persist()"><option>有帮助</option><option>需修正</option></select>
        <textarea aria-label="样本问题" v-model="x.q" @input="x.approved=false" @change="persist()"></textarea>
        <textarea aria-label="审核后答案" rows="5" v-model="x.a" @input="x.approved=false" @change="persist()"></textarea>
        <label><input type="checkbox" v-model="x.approved" @change="persist()"> 已核对并脱敏，允许导出</label>
        <button type="button" @click="samples.splice(i,1);persist()">删除</button>
      </details>
      <button type="button" @click="exportSamples">导出已审核 JSONL</button>
    </details>
    <ReviewSkill :rows="rows" :today="today" />
    <label v-if="cloudAvailable" class="coach-cloud">
      <input type="checkbox" v-model="useCloud" :disabled="busy" />
      <span class="cloud-copy"><strong>云端 Agent · GLM-4.7-Flash</strong><small>开启后，已保存的偏好、本次问题、近两次提问及工具返回的训练统计（知识检索可能使用 BGE-M3）会发送至 Cloudflare Workers AI。默认关闭；失败时使用本地规则。</small></span>
    </label>
    <div v-if="!messages.length && !busy" class="welcome-coach"><div class="pulse"><i v-for="h in [12,26,44,25,56,34,16,28,10]" :key="h" :style="{height:h+'px'}"></i></div><strong>今天想复盘什么？</strong></div>
    <div class="prompts">
      <button
        v-for="(s,i) in ['总结本周容量', '卧推可以加重吗', '减脂，每周四练，肩部优先', '卧推遇到瓶颈了吗？']"
        :key="s"
        :disabled="busy"
        @click="ask(s)"
      >
        <component :is="[TrendingUp,Dumbbell,CalendarRange,TrendingUp][i]" :size="18"/>{{ s }}<ArrowUpRight :size="16"/>
      </button>
    </div>
    <div class="thread" ref="thread" role="log" aria-label="训练私教对话" aria-live="polite">
    <div v-for="(m, i) in messages" :key="i" class="turn">
      <button type="button" class="excerpt" @click="excerpt(m.question)">摘录到记忆</button><b>{{ m.question }}</b
      ><small>{{ m.source }}</small><small v-if="m.diagnostic" class="agent-diagnostic">{{ m.diagnostic }}</small><div v-if="m.evidence?.length" class="agent-trace" aria-label="工具调用记录">
        <div class="trace-chip" v-for="(item, index) in m.evidence" :key="index"><strong>{{ item.label }}</strong>{{ item.detail }}</div>
      </div><div class="answer">{{ m.text }}</div>
      <details class="memory refs">
        <summary>检索依据 · {{m.refs.length}} 条 · {{m.knowledgeMethod==='hybrid'?'向量 + 关键词':m.knowledgeMethod==='keyword_fallback'?'关键词回退':'关键词'}} · {{m.generated?'模型回答':'本地参考'}}</summary>
        <p v-if="!m.refs.length">未命中资料。可尝试“卧推每组都要力竭吗”。</p>
        <p v-for="r in m.refs" :key="r.id"><strong>[{{r.id}}] {{r.title}}</strong> · 命中「{{r.hit}}」<br>{{r.text}}<br>
          <a v-if="r.source.startsWith('https://')" :href="r.source" target="_blank" rel="noopener noreferrer">PubMed 原文摘要 ↗</a>
          <span v-else>应用规则 · shared/{{r.source}}</span>
        </p>
        <p>命中资料仅供核对，不代表模型逐条引用。</p>
      </details>
      <button v-for="label in ['有帮助','需修正']" :key="label" type="button" class="rate" @click="rate(m.question,m.text,label)">保存 · {{label}}</button>

    </div>
    </div>
    <div v-if="plan" class="draft">
      <details open>
        <summary>14 天草案 · {{ plan.phase }}</summary>
        <div v-for="(tasks, i) in plan.days" :key="i">
          第 {{ i + 1 }} 天　{{
            tasks
              .map((t) => t.exercise + ' ' + t.kg + 'kg × ' + t.reps + ' × ' + t.sets)
              .join(' / ') || '休息'
          }}
        </div>
      </details>
      <button class="primary" :disabled="busy" @click="apply">确认并替换周期</button>
    </div>
    <p class="chat-status" role="status">{{ busy ? '正在分析训练数据…' : notice }}</p>
    <form @submit.prevent="ask(question)">
      <input name="question"
        v-model="question"
        maxlength="400"
        required
        aria-label="提问"
        placeholder="询问训练表现或生成计划…"
        :disabled="busy"
      /><button class="primary" aria-label="发送" :disabled="busy"><ArrowUp :size="18" /></button>
    </form>
  </section>
</template>
<style>
.assistant {
  width: min(100%, 840px);
  margin: 12px auto 0;
}
.samples details {padding:10px 0;border-top:1px solid #ffffff14;overflow-wrap:anywhere}
.samples input[type=checkbox]{width:18px;height:18px;vertical-align:middle}
.refs a,.rate {color:var(--lime)}
.rate {background:transparent;padding:10px;font-size:12px}
.memory {margin:12px 0;padding:14px;background:#181a1f;border-radius:16px;font-size:13px}
.memory summary {cursor:pointer;font-weight:600}
.memory p,.memory span {color:#aaaab4;line-height:1.6;font-size:12px}
.memory textarea {box-sizing:border-box;display:block;width:100%;background:#111215;color:white;border:1px solid #ffffff18;border-radius:10px;padding:10px;font:inherit;margin:10px 0}
.memory div {display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.memory button,.excerpt {background:transparent;color:var(--lime);font-size:12px;padding:8px 0}
.excerpt {float:right;margin-left:8px}
.coach-cloud { display:flex; align-items:flex-start; gap:12px; border:1px solid var(--line); padding:12px; border-radius:12px; margin:12px 0; background:rgba(255,255,255,.025); }
.coach-cloud input { width:20px; height:20px; flex:none; accent-color:var(--lime); }
.assistant .coach-cloud .cloud-copy { display:block; flex:1; min-width:0; text-align:left; }
.assistant .coach-cloud strong, .assistant .coach-cloud small { display:block; margin:0; letter-spacing:normal; text-transform:none; }
.assistant .coach-cloud small { color:#a1a1aa; margin-top:5px; line-height:1.55; font-weight:400; font-size:12px; }
.agent-trace { display:flex; flex-wrap:wrap; gap:6px; margin:9px 0; }
.agent-trace .trace-chip { min-width:0; max-width:100%; white-space:pre-line; display:flex; flex-direction:column; border:1px solid var(--line); background:rgba(255,255,255,.035); border-radius:8px; padding:6px 10px; font-size:12px; color:#a1a1aa; }
.agent-trace .trace-chip strong { color:var(--lime); margin:0; font-size:12px; }
.assistant p {
  text-align: left;
  margin: 10px 0;
}
.assistant h2 svg,
.assistant summary {
  color: var(--lime);
}
.prompts,
.assistant form {
  display: flex;
  gap: 9px;
  align-items: center;
}
.prompts {
  flex-wrap: wrap;
  margin: 17px 0;
}
.prompts button {
  padding: 10px 12px;
  background: #283226;
  color: #d3edb6;
  font-size: 13px;
}
.assistant input,
.assistant form button {
  margin: 0;
}
.turn,
.draft {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  line-height: 1.8;
  padding: 15px 0;
  border-top: 1px solid var(--line);
}
.turn b,
.turn small {
  display: block;
  margin-bottom: 6px;
}
.draft details {
  max-height: 240px;
  overflow: auto;
  margin-bottom: 12px;
  color: #bcc6ce;
  font-size: 13px;
}
.draft summary {
  cursor: pointer;
}
</style>

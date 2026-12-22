<script setup lang="ts">
import { ref, nextTick } from 'vue'
import { Sparkles, ArrowUp, TrendingUp, CalendarRange, Dumbbell, ArrowUpRight } from '@lucide/vue'
import { analyzePlateau } from '../shared/plateau'
import { advice } from '../shared/coach'
import type { Training } from '../shared/training'
import type { Cycle } from '../shared/performance'
const props = defineProps<{
  rows: Training[]
  today: string
  goal: number
  cycle: Cycle | null
  cloudAvailable?: boolean
  request: (path: string, init: RequestInit) => Promise<Response>
}>()
const emit = defineEmits<{ apply: [plan: Cycle] }>()
type Trace = { name: string; label: string; detail: string }
const messages = ref<{ question: string; text: string; source: string; evidence?: Trace[] }[]>([])
const useCloud = ref(false)
const thread=ref<HTMLElement>()
const plan = ref<Cycle | null>(null)
const busy = ref(false),
  question = ref(''),
  last = ref(''),
  notice = ref('')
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
          cloud: useCloud.value && props.cloudAvailable,
          summary: useCloud.value && props.cloudAvailable ? undefined : result.summary,
          context: messages.value.slice(-2).map((m) => m.question),
        }),
      })
      const data = await res.json()
      if (res.ok && data.answer) {
        text = data.answer
        source = (data.provider || 'Ollama') + ' · ' + String(data.model).replace('@cf/zai-org/', '')
        evidence = Array.isArray(data.evidence) ? data.evidence : undefined
      } else if (data.reason === 'cloud_unavailable') {
        source = '本地规则 · 云端暂不可用'
      } else if (!res.ok) {
        source = '本地规则 · 请求失败'
      }
    } catch {
      source = '本地规则 · 连接失败'
    }
  }
  messages.value = [...messages.value.slice(-5), { question: q, text, source, evidence }]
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
    <label v-if="cloudAvailable" class="coach-cloud">
      <input type="checkbox" v-model="useCloud" :disabled="busy" />
      <span class="cloud-copy"><strong>云端 Agent · GLM-4.7-Flash</strong><small>开启后，本次问题、近两次提问及工具返回的训练统计会发送至 Cloudflare Workers AI。默认关闭；失败时使用本地规则。</small></span>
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
      <b>{{ m.question }}</b
      ><small>{{ m.source }}</small
      ><div v-if="m.evidence?.length" class="agent-trace" aria-label="工具调用记录">
        <div class="trace-chip" v-for="(item, index) in m.evidence" :key="index"><strong>{{ item.label }}</strong>{{ item.detail }}</div>
      </div><div class="answer">{{ m.text }}</div>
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

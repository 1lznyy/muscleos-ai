<script setup lang="ts">
import { ref, nextTick } from 'vue'
import { Sparkles, ArrowUp, TrendingUp, CalendarRange, Dumbbell, ArrowUpRight } from '@lucide/vue'
import { advice } from '../shared/coach'
import type { Training } from '../shared/training'
import type { Cycle } from '../shared/performance'
const props = defineProps<{
  rows: Training[]
  today: string
  goal: number
  cycle: Cycle | null
  request: (path: string, init: RequestInit) => Promise<Response>
}>()
const emit = defineEmits<{ apply: [plan: Cycle] }>()
const messages = ref<{ question: string; text: string; source: string }[]>([])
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
  if(!plan.value && /停滞|瓶颈|加重|加重量/.test(q)){
    text=result.summary.strength+' 对比最近三个有效训练日的同动作表现，单次未达标不能说明力量停滞。e1RM 不是下一次训练的目标重量。'
    source='训练数据核对 · 本地规则'
  }else if (!plan.value) {
    try {
      const res = await props.request('/api/coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          summary: result.summary,
          context: messages.value.slice(-2).map((m) => m.question),
        }),
      })
      const data = await res.json()
      if (res.ok && data.answer) {
        text = data.answer
        source = 'Ollama · ' + data.model
      } else if (!res.ok) {
        source = '本地规则 · 请求失败'
      }
    } catch {
      source = '本地规则 · 连接失败'
    }
  }
  messages.value = [...messages.value.slice(-5), { question: q, text, source }]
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
      对话仅留在本页。加重判断用训练规则，计划按模板生成。请勿输入隐私信息。
    </p>
    <div v-if="!messages.length && !busy" class="welcome-coach"><div class="pulse"><i v-for="h in [12,26,44,25,56,34,16,28,10]" :key="h" :style="{height:h+'px'}"></i></div><strong>今天想复盘什么？</strong></div>
    <div class="prompts">
      <button
        v-for="(s,i) in ['总结本周容量', '卧推可以加重吗', '减脂，每周四练，肩部优先']"
        :key="s"
        :disabled="busy"
        @click="ask(s)"
      >
        <component :is="[TrendingUp,Dumbbell,CalendarRange][i]" :size="18"/>{{ s }}<ArrowUpRight :size="16"/>
      </button>
    </div>
    <div class="thread" ref="thread" role="log" aria-label="训练私教对话" aria-live="polite">
    <div v-for="(m, i) in messages" :key="i" class="turn">
      <b>{{ m.question }}</b
      ><small>{{ m.source }}</small
      ><div class="answer">{{ m.text }}</div>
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

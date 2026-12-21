<script setup lang="ts">
import { computed, ref } from 'vue'
import { Trophy, TrendingUp, Trash2 } from '@lucide/vue'
import { exercises, fmt, type Training } from '../shared/training'
import { performance, progression, weightWeeks, type WeighIn } from '../shared/performance'
const props = defineProps<{
  rows: Training[]
  today: string
  weights: WeighIn[]
  request: (path: string, init: RequestInit) => Promise<Response>
}>()
const emit = defineEmits<{ update: [points: WeighIn[]] }>()
const demo = ref(!props.rows.some((r) => !r.demo) && props.rows.some((r) => !!r.demo))
const name = ref<string>('杠铃卧推')
const records = computed(() => props.rows.filter((r) => !!r.demo === demo.value))
const stats = computed(() => performance(records.value, name.value))
const trace = computed(() => {
  const values = stats.value.history.filter((h) => h.estimate !== null).slice(-10)
  const max = Math.max(1, ...values.map((v) => v.estimate!))
  const min = Math.min(...values.map((v) => v.estimate!)) * 0.94
  return values.map((h, i) => ({
    x: values.length === 1 ? 300 : 42 + (516 * i) / (values.length - 1),
    y: 36 + ((max - h.estimate!) / (max - min)) * 114,
    day: h.day,
    value: h.estimate!,
  }))
})
const weeks = computed(() => weightWeeks(props.weights, props.today))
const day = ref(props.today)
const kg = ref<number>()
const status = ref('')
const busy = ref(false)
async function weigh(remove?: string) {
  if (remove && !confirm('删除 ' + remove + ' 的体重记录？')) return
  busy.value = true
  try {
    const res = await props.request(
      remove ? '/api/weight/' + remove : '/api/weight',
      remove
        ? { method: 'DELETE' }
        : {
            method: 'PUT',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ day: day.value, kg: kg.value }),
          },
    )
    if (!res.ok) throw Error()
    const point = await res.json()
    const data = props.weights.filter((w) => w.day !== (remove || point.day))
    if (!remove) data.push(point)
    emit(
      'update',
      data.sort((a, b) => b.day.localeCompare(a.day)),
    )
    status.value = remove ? '已删除' : '已保存，同日记录以最后一次为准。'
  } catch {
    status.value = '操作未完成，请检查日期、数值和连接。'
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <section class="panel strength">
    <div class="flexline">
      <h2><Trophy :size="19" /> 力量纪录</h2>
      <div class="switch" v-if="rows.some((r) => r.demo)">
        <button :aria-pressed="!demo" @click="demo = false">个人</button>
        <button :aria-pressed="demo" @click="demo = true">示例</button>
      </div>
    </div>
    <select name="exercise" v-model="name" aria-label="分析动作">
      <option v-for="[n] in exercises" :key="n">{{ n }}</option>
    </select>
    <div class="prs">
      <div
        v-for="[label, value] in [
          ['最大重量', stats.max],
          ['实测单次', stats.single],
          ['最高 e1RM', stats.best],
        ]"
        :key="label"
      >
        <span>{{ label }}</span
        ><strong>{{ value || '—' }}</strong> kg
      </div>
    </div>
    <h2><TrendingUp :size="17" /> 单次力量趋势 <span>最近 10 个有效训练日</span></h2>
    <svg
      v-if="trace.length"
      viewBox="0 0 600 200"
      class="trace"
      role="img"
      aria-label="单次力量估算，单位千克"
    >
      <defs>
        <linearGradient id="area" x2="0" y2="1">
          <stop stop-color="var(--lime)" stop-opacity=".16" />
          <stop offset="1" stop-color="var(--lime)" stop-opacity="0" />
        </linearGradient>
      </defs>
      <path
        v-for="y in [36, 93, 150]"
        :key="y"
        :d="'M0 ' + y + 'h600'"
        stroke="#39403e"
        stroke-dasharray="5 5"
      />
      <polygon
        v-if="trace.length > 1"
        :points="'42,165 ' + trace.map((v) => v.x + ',' + v.y).join(' ') + ' 558,165'"
        fill="url(#area)"
      />
      <polyline
        :points="trace.map((v) => v.x + ',' + v.y).join(' ')"
        fill="none"
        stroke="var(--lime)"
        stroke-width="3"
      />
      <g v-for="v in trace" :key="v.day">
        <circle :cx="v.x" :cy="v.y" r="5" fill="var(--lime)" />
        <text :x="v.x" :y="v.y - 13">{{ v.value }}</text>
        <text :x="v.x" y="190" fill="#acb2b5">{{ v.day.slice(5) }}</text>
      </g>
    </svg>
    <p v-else>该动作还没有 1–10 次的有效记录。</p>
    <div class="hint">
      <small>4 × 6–8 · 双渐进</small>
      <div>{{ progression(records, name) }}</div>
    </div>
    <p>实测单次只统计 1 次组。2–10 次用 Epley 公式估算，取当天最高值。结果仅用于跟踪趋势。</p>
  </section>
  <section class="panel weight">
    <h2>体重趋势<span>近 7 天与前 7 天</span></h2>
    <div class="prs">
      <div>
        <span>近 7 天均值</span><strong>{{ weeks.now.mean?.toFixed(1) ?? '—' }}</strong> kg
      </div>
      <div>
        <span>前 7 天均值</span><strong>{{ weeks.previous.mean?.toFixed(1) ?? '—' }}</strong> kg
      </div>
      <div>
        <span>变化</span
        ><strong>{{
          weeks.delta === null ? '—' : (weeks.delta > 0 ? '+' : '') + weeks.delta.toFixed(1)
        }}</strong>
        kg
      </div>
    </div>
    <p>
      分别记录了 {{ weeks.now.count }} 天和
      {{ weeks.previous.count }} 天。只计算有记录的日期，不覆盖个人档案。
    </p>
    <form class="weigh" @submit.prevent="weigh()">
      <label
        >称重日期<input name="date" v-model="day" type="date" required min="2000-01-01" :max="today"
      /></label>
      <label
        >体重 kg<input name="weight"
          v-model.number="kg"
          type="number"
          min="0.1"
          max="500"
          step="0.1"
          placeholder="例如 84"
          required
      /></label>
      <button :disabled="busy" class="primary">保存</button>
    </form>
    <p role="status">{{ status }}</p>
    <div class="weightList">
      <div class="point" v-for="w in weights" :key="w.day">
        {{ w.day }}<strong>{{ w.kg }} kg</strong>
        <button aria-label="删除体重" :disabled="busy" @click="weigh(w.day)">
          <Trash2 :size="15" />
        </button>
      </div>
    </div>
  </section>
  <section class="panel wide">
    <h2>
      {{ name }} · 历史表现 <span>{{ demo ? '示例数据' : '个人记录' }}</span>
    </h2>
    <div class="scroll">
      <table>
        <thead>
          <tr>
            <th>日期</th>
            <th>最大重量</th>
            <th>组数</th>
            <th>容量</th>
            <th>e1RM</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="v in [...stats.history].reverse()" :key="v.day">
            <td>{{ v.day }}</td>
            <td>{{ v.load }} kg</td>
            <td>{{ v.sets }}</td>
            <td>{{ fmt(v.total) }} kg</td>
            <td>{{ v.estimate ? v.estimate + ' kg' : '—' }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p v-if="!stats.history.length">点击「记录训练」添加第一个训练日。</p>
  </section>
</template>

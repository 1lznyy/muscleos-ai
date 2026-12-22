<script setup lang="ts">
import WeightPanel from './WeightPanel.vue' 
import { computed, ref } from 'vue'
import { Trophy, TrendingUp } from '@lucide/vue'
import { fmt, type Training } from '../shared/training'
import { categories, catalog } from '../shared/catalog'
import { performance, progression, type WeighIn } from '../shared/performance'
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
      <optgroup v-for="category in categories" :key="category" :label="category"><option v-for="item in catalog.filter(x=>x.category===category)" :key="item.name" :value="item.name">{{item.name}}</option></optgroup>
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
  <WeightPanel :weights="weights" :today="today" :request="request" @update="emit('update',$event)" />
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

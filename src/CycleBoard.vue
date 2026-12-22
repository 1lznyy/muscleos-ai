<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowUpRight, Check, Plus, Trash2, CalendarDays } from '@lucide/vue'
import { exercises, groupOf, type Entry, type Training } from '../shared/training'
import { categories, catalog } from '../shared/catalog'
import {
  template,
  shift,
  phases,
  currentBlock,
  completedSets,
  validCycle,
  target,
  type Cycle,
} from '../shared/performance'
const props = defineProps<{
  today: string
  rows: Training[]
  cycle: Cycle | null
  request: (path: string, init: RequestInit) => Promise<Response>
}>()
const emit = defineEmits<{ save: [plan: Cycle]; record: [task: Entry, day: string] }>()
function fresh(): Cycle {
  return props.cycle ? JSON.parse(JSON.stringify(props.cycle)) : template(props.today)
}
const draft = ref(fresh())
const block = computed(() => currentBlock(validStart.value, props.today))
const validStart = computed(() =>
  draft.value.start && draft.value.start <= props.today ? draft.value.start : props.today,
)
const active = ref(block.value.index)
const editing = ref(false)
const saving = ref(false)
const notice = ref('')
function begin() {
  editing.value = true
  notice.value = ''
}
const days = computed(() =>
  draft.value.days.map((tasks, i) => {
    const date = shift(block.value.first, i)
    const rows = props.rows.filter((r) => r.day === date)
    const counts = tasks.map((t) => completedSets(t, rows))
    const complete = tasks.length > 0 && tasks.every((t, j) => counts[j] >= t.sets)
    const title = [...new Set(tasks.map((t) => groupOf(t)))].join(' · ') || '休息'
    return { date, tasks, counts, complete, title }
  }),
)
const trainingDays = computed(() => days.value.filter((d) => d.tasks.length))
const done = computed(() => days.value.filter((d) => d.complete).length)
const focus = computed(() => days.value[active.value])
function reset() {
  draft.value = fresh()
  editing.value = false
  active.value = block.value.index
  notice.value = ''
}
function add() {
  const n = exercises.findIndex(([name]) => !focus.value.tasks.some((t) => t.exercise === name))
  focus.value.tasks.push(target(n))
}
function change(j: number, event: Event) {
  const name = (event.target as HTMLSelectElement).value
  focus.value.tasks[j] = target(exercises.findIndex(([x]) => x === name))
}
async function save() {
  if (!validCycle(draft.value, props.today)) {
    notice.value = '至少保留一个训练日。检查日期、重量（0.25 kg 倍数）、次数和组数。'
    return
  }
  saving.value = true
  try {
    const res = await props.request('/api/cycle', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(draft.value),
    })
    if (!res.ok) throw Error()
    emit('save', await res.json())
    editing.value = false
    notice.value = '周期已保存，每 14 天重复。'
  } catch {
    notice.value = '保存失败，修改仍保留在本页。'
  } finally {
    saving.value = false
  }
}
</script>
<template>
  <section class="cycle panel">
    <div class="flexline">
      <div>
        <small class="cycle-state">{{ cycle ? '当前周期' : '模板预览' }}</small>
        <h2>{{ draft.phase }} · 两周 {{ trainingDays.length }} 练</h2>
      </div>
      <div class="buttons">
        <button v-if="editing" class="ghost" :disabled="saving" @click="reset">取消</button>
        <button v-else class="ghost" @click="begin">编辑周期</button>
        <button v-if="editing || !cycle" :disabled="saving" class="primary" @click="save">
          {{ editing ? '保存修改' : '启用模板' }}
        </button>
      </div>
    </div>
    <div v-if="editing" class="options">
      <label
        >起始日期<input name="start"
          v-model="draft.start"
          type="date"
          :max="today"
          min="2000-01-01"
          @change="active = block.index"
      /></label>
      <label
        >训练阶段<select name="phase" v-model="draft.phase">
          <option v-for="s in phases" :key="s">{{ s }}</option>
        </select></label
      >
    </div>
    <div class="timeline">
      <span
        ><CalendarDays :size="15" />第 {{ block.number }} 轮 · {{ block.first }} 至
        {{ days[13].date.slice(5) }}</span
      >
      <span>{{ cycle ? '达标' : '预览' }} {{ done }} / {{ trainingDays.length }} 天</span>
    </div>
    <div class="completion"><i :style="{width:100*done/Math.max(trainingDays.length,1)+'%'}"></i></div>
    <div class="dayGrid">
      <button
        v-for="(d, i) in days"
        :key="i"
        :disabled="saving"
        :class="{ rest: !d.tasks.length, done: d.complete, current:d.date===today }"
        :aria-pressed="i === active"
        @click="active = i"
      >
        <span
          >{{ d.date === today ? '今天' : d.date.slice(5).replace('-', '/') }}
          <Check v-if="d.complete" :size="14"
        /></span>
        <strong>{{ d.title }}</strong><span class="weekday">{{['周日','周一','周二','周三','周四','周五','周六'][new Date(d.date).getUTCDay()]}}</span>
        <div class="dots">
          <i
            v-for="(_, n) in d.tasks"
            :key="n"
            :class="{ achieved: d.counts[n] >= d.tasks[n].sets }"
          />
        </div>
      </button>
    </div>
    <p role="status" v-if="notice">{{ notice }}</p>
  </section>
  <section class="panel detail">
    <h2>
      第 {{ active + 1 }} 天 · {{ focus.date }} <span>{{ focus.tasks.length }} 个动作</span>
    </h2>
    <template v-if="editing">
      <div v-for="(t, j) in focus.tasks" :key="j" class="editTask">
        <label
          >动作<select :name="'task-exercise-'+j" :value="t.exercise" @change="change(j, $event)">
            <optgroup v-for="category in categories" :key="category" :label="category">
              <option v-for="item in catalog.filter(x=>x.category===category)" :key="item.name" :value="item.name"
                :disabled="item.name !== t.exercise && focus.tasks.some(x=>x.exercise===item.name)">{{item.name}}</option>
            </optgroup>
          </select></label
        >
        <label
          >重量 kg<input :name="'task-load-'+j" v-model.number="t.kg" type="number" step="0.25" min="0.25" max="600"
        /></label>
        <label>次数<input :name="'task-reps-'+j" v-model.number="t.reps" type="number" min="1" max="100" /></label>
        <label>组数<input :name="'task-sets-'+j" v-model.number="t.sets" type="number" min="1" max="30" /></label>
        <button aria-label="移除动作" :disabled="saving" @click="focus.tasks.splice(j, 1)">
          <Trash2 :size="17" />
        </button>
      </div>
      <button :disabled="focus.tasks.length >= 5 || saving" class="ghost addTask" @click="add">
        <Plus :size="15" />添加动作
      </button>
      <p>选日期后逐天修改。每天最多 5 个不同动作，清空即为休息日。修改将应用于整个重复模板。</p>
    </template>
    <template v-else>
      <div class="taskline" v-for="(t, j) in focus.tasks" :key="t.exercise">
        <strong>{{ t.exercise }}</strong><span
          >{{ t.kg }} kg × {{ t.reps }} 次 × {{ t.sets }} 组</span
        >
        <span :class="{ lime: focus.counts[j] >= t.sets }"
          >{{ focus.counts[j] }} / {{ t.sets }} 组达标</span
        >
        <button
          class="ghost"
          :disabled="focus.date > today"
          @click="emit('record', { ...t, sets: Math.max(1, t.sets - focus.counts[j]) }, focus.date)"
        >
          {{ focus.date > today ? '未到日期' : focus.counts[j] >= t.sets ? '追加' : '记录' }}
          <ArrowUpRight :size="15" />
        </button>
      </div>
      <p v-if="!focus.tasks.length">休息日 · 可通过「编辑周期」添加训练动作。</p>
      <p>当天同动作的重量和次数都达到目标才计入组数，仅统计非示例记录。模板重量可自由修改。</p>
    </template>
  </section>
</template>

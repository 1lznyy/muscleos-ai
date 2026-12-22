<script setup lang="ts">
import ExerciseLibrary from './ExerciseLibrary.vue'
import { byName } from '../shared/catalog'
import ImportPanel from './ImportPanel.vue'
import CoachChat from './CoachChat.vue'
import CycleBoard from './CycleBoard.vue'
import WeightPanel from './WeightPanel.vue'
import { resting } from '../shared/training'
import StrengthLab from './StrengthLab.vue'
import { currentBlock, completedSets, type Cycle, type WeighIn } from '../shared/performance'
import { routerKey, routeLocationKey } from 'vue-router'
import { pageIndex, pagePaths } from './router'
import { CalendarRange, Trophy } from '@lucide/vue'
import MetricStrip from './MetricStrip.vue'
import HeatPanel from './HeatPanel.vue'
import VolumeChart from './VolumeChart.vue'
import { ref, computed, onMounted, reactive, inject, watch } from 'vue'
import {
  Plus,
  Grid2x2,
  LayoutDashboard,
  ChartNoAxesCombined,
  UserRound,
  Scan,
  Sparkles,
  ArrowUpRight,
  Pencil,
  Trash2,
  ChevronRight,
  Target,
  Search,
  Copy,
  CheckCheck,
  X,
  Activity,
  Dumbbell,
  CalendarDays,
  Check,
  RotateCw,
  LibraryBig,
} from '@lucide/vue'
import {
  groups,
  fmt,
  initial,
  report,
  type Profile,
  groupOf,
  volume,
  exercises,
  summarize,
  dayAt,
  type Training,
  type Entry,
  type Group,
} from '../shared/training'

const props = defineProps<{ owner?: string; guest?: boolean }>()
const emit = defineEmits(['logout', 'expired'])
async function request(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers)
  headers.set('X-Muscle-Client', '4')
  headers.set('X-Muscle-Owner', props.owner ?? '')
  const res = await fetch(path, { ...init, headers })
  if (res.status === 401 || res.status === 409) emit('expired')
  return res
}
const cycle = ref<Cycle | null>(null)
const weights = ref<WeighIn[]>([])
const recordDate = ref('')
const achievement = ref('')
const todayPlan = computed(() => {
  const plan = cycle.value
  if (!plan) return null
  const block = currentBlock(plan.start, today.value)
  const tasks = plan.days[block.index]
  const actual = rows.value.filter((r) => r.day === today.value)
  return {
    n: block.index + 1,
    tasks,
    done: tasks.filter((t) => completedSets(t, actual) >= t.sets).length,
  }
})
const rows = ref<Training[]>([])
const today = ref(dayAt())
const period = ref(7)
const selected = ref<Group | null>(null)
const ready = ref(false),
  loadError = ref(false),
  saving = ref(false),
  saveError = ref(false)
const dialog = ref<HTMLDialogElement>()
const form = reactive<Entry>({ exercise: '杠铃卧推', kg: 80, reps: 6, sets: 3 })
const picker = ref<HTMLDialogElement>()
const pickerActive = ref(false)
const currentExercise = computed(() => byName.get(form.exercise))
const favoriteKey = props.owner && !props.guest ? 'muscleos:favorite-exercises:' + props.owner : ''
function readFavorites(): string[] {
  if (!favoriteKey) return []
  try {
    const items: unknown = JSON.parse(localStorage.getItem(favoriteKey) ?? '[]')
    return Array.isArray(items) ? items.filter((name): name is string => typeof name === 'string' && byName.has(name)) : []
  } catch { return [] }
}
const favorites = ref(readFavorites())
function toggleFavorite(name: string) {
  if (!byName.has(name)) return
  favorites.value = favorites.value.includes(name) ? favorites.value.filter(x => x !== name) : [...favorites.value, name]
  if (favoriteKey) {
    try { localStorage.setItem(favoriteKey, JSON.stringify(favorites.value)) } catch { /* Session-only fallback. */ }
  }
}
function openPicker() {
  pickerActive.value = true
  picker.value?.showModal()
}
function closePicker() {
  picker.value?.close()
  pickerActive.value = false
}
function chooseFromPicker(name: string) {
  if (name !== form.exercise) { form.exercise = name; preset() }
  closePicker()
}
function recordFromCatalog(name: string) {
  openForm()
  form.exercise = name
  preset()
}
const pages = [
  { label: '训练总览', tag: 'Overview', icon: LayoutDashboard },
  { label: '训练日志', tag: 'Workouts', icon: Dumbbell },
  { label: '肌群地图', tag: 'Anatomy', icon: Scan },
  { label: '数据分析', tag: 'Analytics', icon: ChartNoAxesCombined },
  { label: 'AI 私教', tag: 'Coach', icon: Sparkles },
  { label: '个人档案', tag: 'Profile', icon: UserRound },
  { label: '训练周期', tag: 'Cycle', icon: CalendarRange },
  { label: '力量纪录', tag: 'Performance', icon: Trophy },
  { label: '动作库', tag: 'Library', icon: LibraryBig },
]
const router = inject(routerKey, null)
const route = inject(routeLocationKey, null)
const page = ref(pageIndex(route?.path ?? '/dashboard'))
const cloudCoach = ref(false)
const sheet = ref<HTMLDialogElement>()
const allHistory = ref(false)
const query = ref('')
const profile = ref({ ...initial })
const draft = ref({ ...initial })
const mass = computed(()=> weights.value[0]?.kg ?? draft.value.weight)
const kcal = computed(()=>resting(draft.value.height,mass.value,draft.value.age,draft.value.sex))
const feedback = ref('')
const editing = ref<Training>()
const visible = computed(() => rows.value.filter((r) => profile.value.includeDemo || !r.demo))
const stats = computed(() => summarize(visible.value, period.value, today.value))
const previous = computed(() => summarize(visible.value, period.value,
  dayAt(-period.value, Date.parse(today.value))))
const start = computed(() => stats.value.bars[0].day)
const records = computed(() =>
  visible.value.filter(
    (r) =>
      r.exercise.includes(query.value.trim()) &&
      ((page.value === 1 && allHistory.value) || r.day >= start.value) &&
      r.day <= today.value &&
      (!selected.value || groupOf(r) === selected.value),
  ),
)
const date = (s: string) => s.slice(5).replace('-', '/')
function selectPeriod(n: number) {
  period.value = n
  allHistory.value = false
}
function choose(g: Group) {
  selected.value = selected.value === g ? null : g
}
async function load() {
  loadError.value = false
  try {
    const res = await request('/api/workouts')
    if (!res.ok) throw Error()
    const data = await res.json()
    if (props.owner && props.owner !== data.owner) {
      emit('expired')
      return
    }
    profile.value = data.profile ?? { ...initial }
    draft.value = { ...profile.value }
    cloudCoach.value = data.cloudCoach === true
    cycle.value = data.cycle ?? null
    weights.value = data.weights ?? []
    rows.value = data.rows
    today.value = data.today
    ready.value = true
  } catch {
    loadError.value = true
  }
}
onMounted(() => {
  document.title = pages[page.value].label + ' · MuscleOS AI'
  void load()
})
function openForm(row?: Training, copy = false) {
  recordDate.value = today.value
  editing.value = copy ? undefined : row
  const [name, , kg] = exercises.find(([, g]) => g === selected.value) ?? exercises[0]
  Object.assign(form, { exercise: name, kg, reps: 6, sets: 3 })
  if (row)
    Object.assign(form, { exercise: row.exercise, kg: row.kg, sets: row.sets, reps: row.reps })
  saveError.value = false
  dialog.value?.showModal()
}
function fromPlan(task: Entry, day: string) {
  openForm()
  recordDate.value = day
  Object.assign(form, task)
}
function preset() {
  form.kg = exercises.find(([name]) => name === form.exercise)![2]
}
async function save() {
  if (saving.value) return
  saving.value = true
  saveError.value = false
  try {
    const res = await request('/api/workouts' + (editing.value ? '/' + editing.value.id : ''), {
      method: editing.value ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(editing.value ? form : { ...form, day: recordDate.value }),
    })
    if (!res.ok) throw Error()
    const row: Training = await res.json()
    query.value = ''
    if (!editing.value && row.day < start.value && page.value < 4) {
      go(1)
      allHistory.value = true
    }
    achievement.value = ''
    if (editing.value) rows.value = rows.value.map((r) => (r.id === row.id ? row : r))
    else {
      const earlier = rows.value.filter((r) => !r.demo && r.exercise === row.exercise)
      const best = Math.max(0, ...earlier.map((r) => r.kg))
      achievement.value =
        best && row.kg > best
          ? row.exercise + ' · 新重量纪录 ' + row.kg + ' kg，原纪录 ' + best + ' kg。'
          : ''
      rows.value.unshift(row)
      rows.value.sort((a, b) => b.day.localeCompare(a.day) || b.id - a.id)
      if (page.value < 4 && row.day < start.value) period.value = 30
    }
    if (selected.value) selected.value = groupOf(row)
    dialog.value?.close()
  } catch {
    saveError.value = true
  } finally {
    saving.value = false
  }
}
function openWeeklyAnalysis() {
  period.value = 7
  go(3)
}
function activate(n: number, keep = false) {
  document.title = pages[n].label + ' · MuscleOS AI'
  achievement.value = ''
  page.value = n
  allHistory.value = false
  if (!keep) selected.value = null
  query.value = ''
  feedback.value = ''
  draft.value = { ...profile.value }
  window.scrollTo?.(0, 0)
}
function go(n: number, keep = false) {
  activate(n, keep)
  if (router && route?.path !== pagePaths[n]) void router.push(pagePaths[n])
}
watch(() => route?.path, path => {
  if (path && pageIndex(path) !== page.value) {
    if (picker.value?.open) closePicker()
    if (dialog.value?.open) dialog.value.close()
    if (sheet.value?.open) sheet.value.close()
    activate(pageIndex(path))
  }
})
const week = computed(() => summarize(visible.value, 7, today.value))
const insights = computed(() => report(visible.value, today.value, profile.value.goal))

const ranking = computed(() =>
  exercises
    .map(([name]) => {
      const items = records.value.filter((r) => r.exercise === name)
      return {
        name,
        total: items.reduce((n, r) => n + volume(r), 0),
        max: Math.max(0, ...items.map((r) => r.kg)),
        sets: items.reduce((n, r) => n + r.sets, 0),
      }
    })
    .filter((x) => x.total > 0)
    .sort((a, b) => b.total - a.total),
)
async function updateProfile() {
  saving.value = true
  try {
    const res = await request('/api/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(draft.value),
    })
    if (!res.ok) throw Error()
    profile.value = (await res.json()) as Profile
    feedback.value = '档案已保存'
  } catch {
    feedback.value = '保存失败，请核对输入'
  } finally {
    saving.value = false
  }
}
async function remove(row: Training) {
  if (
    !window.confirm(
      '删除 ' +
        row.day +
        ' 的' +
        row.exercise +
        ' ' +
        row.kg +
        ' kg × ' +
        row.reps +
        ' × ' +
        row.sets +
        '？',
    )
  )
    return
  try {
    const res = await request('/api/workouts/' + row.id, { method: 'DELETE' })
    if (!res.ok) throw Error()
    rows.value = rows.value.filter((r) => r.id !== row.id)
  } catch {
    window.alert('删除失败，请刷新后重试')
  }
}
</script>
<template>
  <div class="shell">
    <aside>
      <div class="logo"><i></i>MuscleOS <sup>AI</sup></div><button class="mobile-profile" @click="go(5)" :disabled="!ready" aria-label="个人档案">{{profile.name.slice(0,1)}}</button>
      <small class="nav-label">训练空间</small>
      <nav aria-label="训练空间导航">
        <button
          v-for="(item, n) of pages"
          :key="item.tag"
          :aria-pressed="page === n"
          :disabled="!ready"
          @click="go(n)"
        >
          <component :is="item.icon" :size="19" />{{ item.label }}
        </button>
      </nav>
      <div class="sidefoot">
        <div class="weekly">
          <div class="week-dial" :style="{'--arc': Math.min(100,week.active/profile.goal*100)+'%'}"><Target :size="24"/></div>
          <span
            >每周目标 <strong>{{ week.active }} / {{ profile.goal }} 天</strong></span
          >
          <div class="ticks">
            <i v-for="n in profile.goal" :key="n" :class="{ on: n <= week.active }"></i>
          </div>
          <small>最近 7 天</small>
        </div>
        <button class="person" :disabled="!ready" @click="go(5)">
          <b>{{ profile.name.slice(0, 1) }}</b>{{ profile.name }}<ChevronRight :size="15" />
        </button>
      </div>
    </aside>
    <div class="dock" role="navigation" aria-label="移动端导航">
      <button v-for="n in [0,1,2,4]" :key="n" :aria-pressed="page===n" @click="go(n)" :disabled="!ready">
        <component :is="pages[n].icon" :size="20"/>{{['总览','日志','肌群','','AI 私教'][n]}}
      </button>
      <button :aria-pressed="[3,5,6,7,8].includes(page)" @click="sheet?.showModal()" :disabled="!ready"><Grid2x2 :size="20"/>更多</button>
    </div>
    <main>
      <div class="heading top">
        <div>
          
          <h1>{{ pages[page].label }}</h1>
        </div>
        <div class="actions">
          <button class="logout" :disabled="saving" @click="emit('logout')">
            {{ guest ? '退出体验' : '退出登录' }}
          </button>
          <span class="status" v-if="ready"
            ><b></b>{{ page === 6 ? '达标仅计个人记录' : visible.some(r => r.demo) ? '含示例数据' : '仅个人记录' }}</span
          >
          <button class="primary" :disabled="!ready" @click="openForm()">
            <Plus :size="18" />记录训练
          </button>
        </div>
      </div>
      <div v-if="!ready" class="panel loading-panel" role="status">
        <button v-if="loadError" @click="load">
          <RotateCw :size="16" />训练数据加载失败，点击重试
        </button>
        <span v-else>正在读取训练数据…</span>
      </div>
      <template v-else>
        <div v-if="page < 4" class="range">
          <span v-if="allHistory">全部日期</span
          ><span v-else
            ><CalendarDays :size="16" /> {{ start.replaceAll('-', '/') }} – {{ date(today) }}</span
          >
          <div class="switch" role="group" aria-label="统计周期" :style="{'--count':page===1?4:3, '--index':allHistory?3:[7,14,30].indexOf(period)}">
            <button
              v-for="n in [7, 14, 30]"
              :key="n"
              :aria-pressed="!allHistory && period === n"
              @click="selectPeriod(n)"
            >
              近 {{ n }} 天
            </button>
            <button v-if="page === 1" :aria-pressed="allHistory" @click="allHistory = true">
              全部
            </button>
          </div>
        </div>
        <button class="summaryPlan" v-if="page === 0 && todayPlan" @click="go(6)">
          <CalendarRange :size="18" /> 第 {{ todayPlan.n }} 天 ·
          {{
            todayPlan.tasks.length ? todayPlan.tasks.map((t) => t.exercise).join(' / ') : '休息日'
          }}
          <span v-if="todayPlan.tasks.length"
            >{{ todayPlan.done }} / {{ todayPlan.tasks.length }} 项达标</span
          ><ChevronRight :size="16" />
        </button>
        <button v-if="achievement" class="summaryPlan" role="status" @click="achievement = ''">
          <Trophy :size="16" />{{ achievement }}<X :size="14" />
        </button>
        <div :class="['workspace', 'page' + page]">
          <section v-if="page===0 || page===3" class="performance-panel">
        <MetricStrip
          v-if="page === 0 || page === 3"
          :stats="stats"
          :visible="visible"
          :week="week" :previous="previous"
          :goal="profile.goal"
        />
          <VolumeChart
            v-if="page === 0 || page === 3"
            :stats="stats"
            :period="period" :previous="previous"
            :today="today"
          />
          </section>
          <ExerciseLibrary
            v-if="page === 8"
            :rows="rows" :favorites="favorites"
            @choose="recordFromCatalog" @favorite="toggleFavorite"
          />
          <CycleBoard
            v-if="page === 6"
            :request="request"
            :cycle="cycle"
            :today="today"
            :rows="rows"
            @save="cycle = $event"
            @record="fromPlan"
          />
          <StrengthLab
            v-if="page === 7"
            :request="request"
            :weights="weights"
            :rows="visible"
            :today="today"
            @update="weights = $event"
          />
          <HeatPanel
            v-if="page === 0 || page === 2"
            :stats="stats"
            :selected="selected"
            @choose="choose"
          />
          <section class="panel records" v-if="page < 3">
            <h2>
              {{ page === 0 ? '最近训练' : '动作明细' }}
              <button v-if="selected" class="pill" :aria-label="'取消' + selected + '筛选'" @click="selected = null">
                {{ selected }}<X :size="14" />
              </button>
              <button v-if="page !== 1" class="more" @click="go(1, true)">
                查看全部 {{ records.length }} 条 <ArrowUpRight :size="15" />
              </button>
              <span v-else>{{ records.length }} 条</span>
            </h2>
            <button v-if="page === 1" class="library-link" @click="go(8)"><LibraryBig :size="16"/> 浏览动作库 <ChevronRight :size="15"/></button>
            <ImportPanel v-if="page === 1" :today="today" :guest="guest" :request="request" @imported="allHistory = true; query = ''; selected = null; load()" />
            <div v-if="page === 1" class="filters">
              <label
                ><Search :size="16" /><input name="search"
                  v-model="query"
                  type="search"
                  placeholder="搜索动作"
                  aria-label="搜索动作"
              /></label>
              <button
                v-for="g in groups"
                :key="g"
                :aria-pressed="g === selected"
                @click="choose(g)"
              >
                {{ g }}
              </button>
            </div>
            <div class="scroll" tabindex="0" role="region" aria-label="训练记录">
              <table>
                <thead>
                  <tr>
                    <th>日期</th>
                    <th>动作</th>
                    <th>重量 × 次 × 组</th>
                    <th>容量</th>
                    <th v-if="page === 1">操作</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="r in page === 0 ? records.slice(0, 3) : records" :key="r.id">
                    <td>{{ r.day === today ? '今天' : allHistory ? r.day : date(r.day) }}</td>
                    <td>{{ r.exercise }}<span class="group-label">{{ groupOf(r) }}</span><em v-if="r.demo">示例</em></td>
                    <td>{{ r.kg }} kg × {{ r.reps }} × {{ r.sets }}</td>
                    <td>{{ fmt(volume(r)) }} kg</td>
                    <td v-if="page === 1">
                      <div class="tools">
                        <button
                          title="复制到今天"
                          aria-label="复制到今天"
                          @click="openForm(r, true)"
                        >
                          <Copy :size="16" />
                        </button>
                        <button title="编辑" aria-label="编辑" @click="openForm(r)">
                          <Pencil :size="16" />
                        </button>
                        <button title="删除" aria-label="删除" @click="remove(r)">
                          <Trash2 :size="16" />
                        </button>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div v-if="!records.length" class="empty-records">
              <Dumbbell :size="26" aria-hidden="true" />
              <p>没有匹配的记录。切换时段、取消筛选或添加训练。</p>
              <button v-if="selected || query" class="ghost" @click="selected = null; query = ''">清除筛选</button>
              <button v-else class="ghost" @click="openForm()">添加训练</button>
            </div>
          </section>
          <template v-if="page === 3">
            <section class="panel">
              <h2>肌群占比 <span>按组数</span></h2>
              <div class="distribution" v-for="g in groups" :key="g">
                {{ g }}
                <div>
                  <i :style="{ width: (stats.byGroup[g] / (stats.sets || 1)) * 100 + '%' }"></i>
                </div>
                {{ stats.byGroup[g] }} 组
              </div>
            </section>
            <section class="panel wide">
              <h2>动作容量排行 <span>所选时段</span></h2>
              <div class="scroll">
                <table>
                  <thead>
                    <tr>
                      <th>动作</th>
                      <th>累计组数</th>
                      <th>最大记录重量</th>
                      <th>总容量</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="item in ranking" :key="item.name">
                      <td>{{ item.name }}</td>
                      <td>{{ item.sets }} 组</td>
                      <td>{{ item.max }} kg</td>
                      <td>{{ fmt(item.total) }} kg</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p v-if="!ranking.length">当前时段暂无数据。</p>
            </section>
          </template>
          <CoachChat
            :key="guest ? 'guest' : owner"
            :memory-owner="guest ? undefined : owner"
            v-if="page === 4"
            :rows="visible"
            :today="today"
            :goal="profile.goal"
            :cycle="cycle"
            :request="request"
            :cloud-available="cloudCoach"
            @apply="cycle = $event"
          />
          <section class="panel coach" v-if="page === 4">
            <div class="week-ring" :style="{'--progress':Math.min(100,week.active/profile.goal*100)+'%'}"><strong>{{week.active}} / {{profile.goal}}</strong>每周目标</div>
            <h2 class="review-title">过去 7 天，训练了 {{ week.active }} 天</h2>
            <span>{{ week.bars[0].day }} 至 {{ today }} · 本地规则分析 · 未调用大模型</span>
            <article v-for="(line, i) in insights" :key="i">
              <h2>
                <component :is="[Target, Activity, Scan][i]" :size="19" />{{
                  ['目标进度', '容量对比', '肌群分布'][i]
                }}
              </h2>
              {{ line }}
            </article>
            <button class="primary" @click="openWeeklyAnalysis">
              查看近 7 天分析 <ArrowUpRight :size="17" />
            </button>
          </section>
          <section v-if="page === 5" class="panel bio">
            <div class="profile-mark"><b>{{profile.name.slice(0,1)}}</b><div>{{profile.name}}<span>{{guest?'访客空间':'个人训练空间'}}</span></div></div>
            <form @submit.prevent="updateProfile">
              <h2>
                我的资料 <span>{{ guest ? '临时体验 · 退出清除' : '保存在当前账号' }}</span>
              </h2>
              <label>显示名称<input name="nickname" v-model.trim="draft.name" required maxlength="16" /></label>
              <div class="inputs">
                <label
                  >身高 cm<input name="height"
                    v-model.number="draft.height"
                    required
                    type="number"
                    min="0"
                    max="270"
                    step="0.1"
                /></label>
                <label
                  >档案体重 kg<input name="weight"
                    v-model.number="draft.weight"
                    required
                    type="number"
                    min="0"
                    max="500"
                    step="0.1"
                /></label>
                <label
                  >每周目标（天）<input name="weeklyGoal"
                    v-model.number="draft.goal"
                    required
                    type="number"
                    min="1"
                    max="7"
                /></label>
              </div>
              <div class="inputs">
                <label>年龄（周岁）<input name="age" type="number" min="0" max="120" placeholder="选填" :value="draft.age || ''" @input="draft.age = Number(($event.target as HTMLInputElement).value)" /></label>
                <label>公式性别<select name="sex" :value="draft.sex || ''" @change="draft.sex = ($event.target as HTMLSelectElement).value as Profile['sex']" ><option value="">未设置</option><option value="M">男</option><option value="F">女</option></select></label>
              </div>
              <div class="resting">
                <h2>基础代谢参考<span>静息能量消耗估算</span></h2>
                <output aria-live="polite">{{ kcal ?? '—' }} <small>kcal / 天</small></output>
                <p>{{ weights.length ? weights[0].day+' 称重' : '档案体重' }} · {{mass || '—'}} kg　身高 {{draft.height || '—'}} cm</p>
                <p v-if="!kcal">请填写身高、体重、年龄及公式性别。仅估算 19–78 岁成人，填 0 代表未设置。</p>
                <p>按 <a href="https://pubmed.ncbi.nlm.nih.gov/2305711/" target="_blank" rel="noopener">Mifflin–St Jeor</a> 原式估算，不含活动消耗。优先使用最新称重，保存档案后保留参数。</p>
              </div>
              <label class="toggle"
                ><input name="showDemo" type="checkbox" v-model="draft.includeDemo" />显示并统计示例数据</label
              >
              <p>关闭后只展示你添加的记录，示例数据仍会保留。</p>
              <button class="primary" :disabled="saving"><CheckCheck :size="18" />保存档案</button>
              <p role="status">{{ feedback }}</p>
            </form>
          </section>
          <WeightPanel v-if="page===5" :weights="weights" :today="today" :request="request" @update="weights=$event" />
        </div>
      </template>
    </main>
  </div>
  <dialog ref="dialog" aria-labelledby="form-title" @cancel="saving && $event.preventDefault()">
    <form @submit.prevent="save">
      <h2 id="form-title">
        {{ editing ? '编辑记录 · ' + editing.day : '记录训练'
        }}<button type="button" aria-label="关闭" :disabled="saving" @click="dialog?.close()">
          <X :size="19" />
        </button>
      </h2>
      <label id="exercise-label">训练动作</label>
      <button type="button" class="exercise-trigger" aria-labelledby="exercise-label selected-exercise" :disabled="saving" @click="openPicker">
        <Dumbbell :size="20"/>
        <span class="trigger-name"><strong id="selected-exercise">{{form.exercise}}</strong><small>{{currentExercise?.category}} · {{currentExercise?.equipment}}</small></span>
        <ChevronRight :size="20"/>
      </button>
      <div class="inputs">
        <label
          >总重量 kg<input name="load"
            v-model.number="form.kg"
            type="number"
            min="0.25"
            max="600"
            step="0.25"
            required
        /></label>
        <label
          >每组次数<input name="reps" v-model.number="form.reps" type="number" min="1" max="100" required
        /></label>
        <label
          >组数<input name="sets" v-model.number="form.sets" type="number" min="1" max="30" required
        /></label>
      </div>
      <label v-if="!editing"
        >训练日期<input name="date" type="date" v-model="recordDate" min="2000-01-01" :max="today" required
      /></label>
      <p>
        哑铃动作填双手总重。本次容量 <strong>{{ fmt(volume(form)) }} kg</strong>
      </p>
      <p v-if="saveError" role="alert">保存未确认，请刷新核对记录后再试。</p>
      <button class="primary" :disabled="saving">
        <Check :size="18" />{{ saving ? '保存中…' : '保存记录' }}
      </button>
    </form>
  </dialog>
  <dialog class="catalog-dialog" ref="picker" aria-labelledby="catalog-title" @cancel="pickerActive=false" @close="pickerActive=false">
    <div class="catalog-header"><h2 id="catalog-title">选择训练动作</h2><button type="button" aria-label="关闭动作库" @click="closePicker"><X :size="21"/></button></div>
    <ExerciseLibrary v-if="pickerActive" picker :current="form.exercise" :rows="rows" :favorites="favorites" @choose="chooseFromPicker" @favorite="toggleFavorite" />
  </dialog>
  <dialog class="sheet" ref="sheet" aria-label="更多页面" @click.self="sheet?.close()">
    <h2>更多页面<button aria-label="收起" @click="sheet?.close()"><X/></button></h2>
    <button v-for="n in [3,6,7,5,8]" :key="n" @click="sheet?.close();go(n)">
      <component :is="pages[n].icon" :size="20"/>{{pages[n].label}}<ChevronRight :size="16"/>
    </button>
  </dialog>
</template>

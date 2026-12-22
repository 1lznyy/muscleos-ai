<script setup lang="ts">
import {computed,ref} from 'vue'
import {Trash2} from '@lucide/vue'
import {weightWeeks,type WeighIn} from '../shared/performance'
const props=defineProps<{weights:WeighIn[];today:string;request:(path:string,init:RequestInit)=>Promise<Response>}>()
const emit=defineEmits<{update:[points:WeighIn[]]}>()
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
    <p v-if="weights.length">最近称重　{{weights[0].day}}　<strong>{{weights[0].kg}} kg</strong></p>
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
</template>
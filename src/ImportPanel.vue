<script setup lang="ts">
import { ref } from 'vue'
import { fmt, volume } from '../shared/training'
import { parseXunji, type ImportDay } from '../shared/xunji'
const props = defineProps<{ today: string; guest?: boolean; request: (p: string, i?: RequestInit) => Promise<Response> }>()
const emit = defineEmits<{ imported: [] }>()
const open = ref(false), busy = ref(false), days = ref<ImportDay[]>([]), message = ref('')
async function pick(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  days.value = []
  message.value = ''
  if (!file) return
  try {
    if (file.size > 500000) throw Error('文件过大')
    days.value = parseXunji(await file.text(), props.today)
  } catch (e) {
    message.value = e instanceof Error ? e.message : '读取失败'
  }
}
async function commit() {
  if (busy.value || props.guest || !days.value.length) return
  busy.value = true
  let inserted = 0, skipped = 0
  try {
    for (const day of days.value) {
      const res = await props.request('/api/workouts/import-day', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(day)
      })
      if (!res.ok) throw Error()
      const result = await res.json()
      inserted += result.inserted
      if (result.skipped) skipped++
    }
    message.value = `导入 ${inserted} 组，跳过 ${skipped} 个已有记录的日期。`
    days.value = []
  } catch {
    message.value = `导入中断，已确认 ${inserted} 组。可以重新选择文件，已有日期将跳过。`
  } finally {
    busy.value = false
    emit('imported')
  }
}
</script>
<template>
  <div class="import-panel">
    <button class="ghost" type="button" :disabled="busy" @click="open = !open">{{ open ? '收起导入' : '导入历史 CSV' }}</button>
    <div v-if="open" class="import-content">
      <p v-if="guest">历史导入请先创建正式账号，访客数据会过期。</p>
      <template v-else>
        <label>选择已校验的训记 CSV<input type="file" accept=".csv,text/csv" :disabled="busy" @change="pick" /></label>
        <p>仅导入已完成的有效组。已有个人训练记录的日期整日跳过，避免重复和覆盖。</p>
        <div v-if="days.length" class="scroll" tabindex="0">
          <table><thead><tr><th>日期</th><th>组数</th><th>容量</th></tr></thead>
          <tbody><tr v-for="day in days" :key="day.day"><td>{{ day.day }}</td><td>{{ day.entries.length }}</td><td>{{ fmt(day.entries.reduce((n,e) => n+volume(e), 0)) }} kg</td></tr></tbody></table>
        </div>
        <button v-if="days.length" class="ghost" :disabled="busy" @click="commit">{{ busy ? '正在导入…' : '确认导入' }}</button>
      </template>
      <p v-if="message" role="status">{{ message }}</p>
    </div>
  </div>
</template>
<style scoped>
.import-panel{margin: 0 0 12px}.import-content{margin-top:12px;padding:16px;border-radius:12px;background:#181a1f;border:1px solid #ffffff10;display:grid;gap:12px}.import-content p{font-size:13px;color:#a1a1aa;margin:0}.import-content label{display:grid;gap:8px}.import-content input{max-width:100%}
</style>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { dayAt, type Training } from '../shared/training'
import { reviewExercise, reviewTraining } from '../shared/reviewSkill'
const props = defineProps<{ rows:Training[]; today:string }>()
const days = ref<7|14|30>(7)
const open = ref(false)
const result = computed(()=>reviewTraining(props.rows, props.today, days.value))
const options = computed(()=> {
  const start = dayAt(-29, Date.parse(props.today))
  return [...new Set(props.rows.filter(r=>!!r.demo === result.value.example && r.day>=start && r.day<=props.today).map(r=>r.exercise))]
})
const exercise = ref('')
watch(options, names=>{ if(!names.includes(exercise.value)) exercise.value=names[0] ?? '' },{immediate:true})
const strength = computed(()=>exercise.value ? reviewExercise(props.rows,props.today,exercise.value,result.value.example) : null)
const kg = (n:number)=>n.toLocaleString('zh-CN')+' kg'
</script>
<template>
  <div class="review-skill">
    <button type="button" class="review-open" :aria-expanded="open" @click="open=!open">
      <strong>训练复盘</strong><span>{{open?'收起':'查看报告'}} {{open?'−':'＋'}}</span>
    </button>
    <div v-if="open" class="review-body">
      <div class="review-period">
        <button v-for="n in ([7,14,30] as const)" :key="n" :aria-pressed="days===n" @click="days=n">近 {{n}} 天</button>
      </div>
      <small>{{result.from}} 至 {{today}} · {{result.example?'示例数据':result.hiddenDemo?'个人记录，已排除示例':'个人记录'}}</small>
      <div v-if="result.active" class="review-facts">
        <strong>{{kg(result.totalKg)}}</strong> · {{result.active}} 天 · {{result.sets}} 组
        <div v-if="result.comparison!==null">前 {{days}} 天 {{kg(result.previousKg!)}} · {{result.comparison===0?'持平':(result.comparison>0?'增加 ':'减少 ')+kg(Math.abs(result.comparison))}}</div>
        <div v-else>前 {{days}} 天没有记录，暂不比较。</div>
        <div class="review-groups"><span v-for="g in result.distribution" :key="g.group">{{g.group}} {{g.sets}} 组</span></div>
      </div>
      <p v-else>所选时段没有记录，换个时间范围试试。</p>
      <template v-if="strength">
        <label>单项力量 · 固定近 30 天
          <select v-model="exercise" aria-label="复盘动作"><option v-for="name in options" :key="name">{{name}}</option></select>
        </label>
        <div class="review-detail">{{strength.text}}</div>
        <div v-if="strength.progression">{{strength.progression}}</div>
      </template>
      <details><summary>本地计算依据 · {{result.trace.length+(strength?.trace.length??0)}} 个工具</summary>
        <code v-for="name in [...result.trace,...(strength?.trace??[])]" :key="name">{{name}}</code>
        复盘只读取本页训练记录，不调用云端模型。
      </details>
    </div>
  </div>
</template>
<style scoped>
.review-skill{margin:14px 0;border:1px solid #ffffff14;border-radius:15px;overflow:hidden;background:#181a1f;font-size:13px;line-height:1.65}
.review-skill .review-open{display:flex;align-items:center;justify-content:space-between;background:transparent;width:100%;padding:15px 16px;color:#fafafa}
.review-open span,.review-skill summary{color:#ccff00;font-size:13px;cursor:pointer}
.review-body{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;padding:0 16px 16px;color:#d4d4d8}
.review-period{display:flex;padding:3px;border-radius:12px;background:#09090b}
.review-period button{flex:1;padding:9px 0;background:transparent;color:#a1a1aa;font-size:13px;border-radius:9px}
.review-period button[aria-pressed=true]{background:#292b32;color:white}
.review-body small,.review-skill details{font-size:12px;color:#a1a1aa;letter-spacing:0}
.review-facts strong{font-size:24px;color:white;font-variant-numeric:tabular-nums}
.review-groups{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}
.review-groups span{padding:4px 9px;background:#ffffff0a;border-radius:8px}
.review-body select{display:block;width:100%;margin-top:6px;min-width:0;font-size:16px}
.review-detail{white-space:pre-line}
.review-skill code{display:block;overflow-wrap:anywhere}
</style>

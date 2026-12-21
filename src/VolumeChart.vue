<script setup lang="ts">
import { computed,ref } from 'vue'
import { fmt, type summarize } from '../shared/training'
const props = defineProps<{ stats: ReturnType<typeof summarize>; period: number; previous?:ReturnType<typeof summarize>; today: string }>()
const hovered=ref('')
const active=computed(()=>props.stats.bars.find(b=>b.day===hovered.value))
const compare=ref(false)
const comparing=computed(()=>compare.value && !!props.previous?.active)
const peak=computed(()=>Math.max(1,...props.stats.bars.map(b=>b.total),...(comparing.value ? props.previous!.bars.map(b=>b.total):[])))
// Keep successive control points inside each interval to avoid suggesting negative volume.
function curve(values: {x:number;y:number}[]) {
  const smooth = 0.35
  const slopes = values.map((p,i) => {
    const left = p.y-(values[i-1]?.y ?? p.y)
    const right = (values[i+1]?.y ?? p.y)-p.y
    return left*right > 0 ? Math.sign(left)*Math.min(Math.abs(left),Math.abs(right)) : 0
  })
  return values.map((p,i) => {
    if (!i) return 'M'+p.x+' '+p.y
    const last = values[i-1]
    const dx = (p.x-last.x)*smooth
    return 'C'+(last.x+dx)+' '+(last.y+smooth*slopes[i-1])+' '+(p.x-dx)+' '+(p.y-smooth*slopes[i])+' '+p.x+' '+p.y
  }).join(' ')
}
const previousPath=computed(()=>curve((props.previous?.bars??[]).map((b,i)=>({
  x:(i+.5)*1000/props.period,y:166-147*b.total/peak.value
}))))
const oldDay=computed(()=>props.previous?.bars[props.stats.bars.findIndex(b=>b.day===hovered.value)])
const points=computed(()=>props.stats.bars.map((b,i)=>({
  x:(i+.5)*1000/props.period,y:166-147*b.total/peak.value
})))
const path=computed(()=>curve(points.value))
const activeIndex=computed(()=>props.stats.bars.findIndex(b=>b.day===hovered.value))
const peakIndex=computed(()=>props.stats.bars.findIndex(b=>b.total>0 && b.total===Math.max(...props.stats.bars.map(item=>item.total))))
const date=(s:string)=>s.slice(5).replace('-','/')
</script>
<template>
<section class="panel chart">
  <h2>每日训练容量<button v-if="previous?.active" class="compare" :aria-pressed="comparing" @click="compare=!compare"><i/>对比前 {{period}} 天</button><span :class="{sr:active}">{{ active ? date(active.day)+' · '+fmt(active.total)+' kg' : '单位 · kg' }}</span></h2>
  
  <div class="bars" role="group" aria-label="每日容量趋势图">
    <svg viewBox="0 0 1000 170" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="fillVolume" x2="0" y2="1"><stop stop-color="var(--lime)" stop-opacity=".16"/><stop offset=".6" stop-color="var(--lime)" stop-opacity=".025"/><stop offset="1" stop-color="var(--lime)" stop-opacity="0"/></linearGradient></defs>
      <path :d="path+' V170 H'+points[0].x+'Z'" fill="url(#fillVolume)"/>
      <path v-if="comparing" :d="previousPath" stroke="var(--comparison)" stroke-width="2" stroke-dasharray="5 5" vector-effect="non-scaling-stroke" fill="none"/>
      <path :d="path" fill="none" stroke="var(--lime)" stroke-width="2.2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
    </svg>
    <output v-if="active" class="glass-tip" :style="{left:'clamp(76px,'+points[activeIndex].x/10+'%,100% - 76px)',top:points[activeIndex].y>85?'10%':'57%'}">
      {{ date(active.day) }} · {{ fmt(active.total) }} kg
      <span class="old-day" v-if="comparing && oldDay">{{date(oldDay.day)}} · {{fmt(oldDay.total)}} kg</span>
    </output>
    <div v-for="(bar,i) in stats.bars" :key="bar.day" tabindex="0" role="button"
      :aria-label="bar.day+' '+bar.total+' kg'" :aria-pressed="active?.day===bar.day"
      @mouseenter="hovered=bar.day" @mouseleave="hovered=''" @focus="hovered=bar.day" @blur="hovered=''"
      @keydown.esc="hovered=''" @click="hovered=bar.day" @keydown.enter.prevent="hovered=bar.day" @keydown.space.prevent="hovered=bar.day">
      <i :class="{hot:i===peakIndex || bar.day===today, probe:active?.day===bar.day}" :style="{top:points[i].y/1.7+'%'}">
        
      </i>
      <span class="bar-date" v-if="period===7 || (period===14 && i%2===1) || (period===30 && i%5===4)">{{bar.day===today?'今天':date(bar.day)}}</span>
    </div>
  </div>
</section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Dumbbell, Layers, Activity, Target } from '@lucide/vue'
import { fmt, type Training, type summarize } from '../shared/training'
type Stats=ReturnType<typeof summarize>
const props=defineProps<{ stats:Stats; visible:Training[]; week:Stats; goal:number; previous:Stats }>()
const totalMoves=computed(()=>new Set(props.visible.filter(r=>props.stats.bars.some(b=>b.day===r.day)).map(r=>r.exercise)).size)
const delta=computed(()=>props.stats.total-props.previous.total)
</script>
<template>
  <div class="metrics">
    <article><span><Dumbbell :size="17"/>训练总容量</span><div class="metric-value"><strong :key="stats.total">{{fmt(stats.total)}}</strong> kg</div>
      <div class="comparison" v-if="previous.active">较前 {{stats.bars.length}} 天 <b :class="{gain:delta>0}">{{delta>0?'+':''}}{{fmt(delta)}} kg</b></div>
      <div class="comparison" v-else>前 {{stats.bars.length}} 天暂无记录</div></article>
    <article><span><Layers :size="16"/>累计组数</span><div class="metric-value"><strong>{{stats.sets}}</strong> 组</div></article>
    <article><span><Activity :size="16"/>训练动作</span><div class="metric-value"><strong>{{totalMoves}}</strong> 种</div></article>
    <article><span><Target :size="16"/>训练天数</span><div class="metric-value"><strong>{{stats.active}}</strong> 天</div></article>
  </div>
</template>

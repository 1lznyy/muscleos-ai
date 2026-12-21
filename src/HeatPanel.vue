<script setup lang="ts">
import { MousePointerClick } from '@lucide/vue'
import { tint } from './MuscleMap'
import { groups, type Group, type summarize } from '../shared/training'
defineProps<{ stats: ReturnType<typeof summarize>; selected: Group | null }>()
const emit = defineEmits<{ choose: [group: Group] }>()
function pick(e: Event) {
  emit('choose', (e as CustomEvent<Group>).detail)
}
</script>
<template>
  <section class="panel map">
    <h2>
      肌群热力图 <span><MousePointerClick :size="15" /> 点击筛选记录</span>
    </h2>
    <div class="model">
      <muscle-map
        :model.prop="{ counts: stats.byGroup, selected }"
        @muscle-select="pick"
      ></muscle-map>
    </div>
    <div class="map-views" aria-hidden="true"><span>正面</span><span>背面</span></div>
    <div class="scale">
      0 组 <i v-for="n of [0, 1, 4, 7, 10]" :key="n" :style="{ background: tint(n) }"></i> 10+ 组
    </div>
    <div class="groups">
      <button
        v-for="g of groups"
        :key="g"
        :aria-pressed="selected === g"
        @click="emit('choose', g)"
      >
        <div class="load-track" aria-hidden="true"><i :style="{width:100*stats.byGroup[g]/Math.max(1,...Object.values(stats.byGroup))+'%'}"></i></div>{{ g
        }}<strong>{{ stats.byGroup[g] }} 组</strong>
      </button>
    </div>
    <p>按主练肌群统计，条长相对本期最高组数。</p>
  </section>
</template>

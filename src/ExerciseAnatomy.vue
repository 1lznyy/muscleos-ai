<script setup lang="ts">
import { computed } from 'vue'
import { anteriorData, posteriorData } from './geometry'
const props=defineProps<{muscles:string[];back:boolean}>()
const shapes=computed(()=>props.back?posteriorData:anteriorData)
</script>
<template>
  <svg viewBox="-2 0 104 224" aria-hidden="true" class="exercise-anatomy">
    <g v-for="shape in shapes" :key="shape.muscle" :fill="muscles.includes(shape.muscle)?'var(--lime)':'#4b4d55'" stroke="#1a1c20" stroke-width="0.8" stroke-linejoin="round">
      <polygon v-for="(points,index) in shape.svgPoints" :key="index" :points="points" />
    </g>
  </svg>
</template>

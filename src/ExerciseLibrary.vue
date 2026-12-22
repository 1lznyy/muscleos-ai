<script setup lang="ts">
import { computed, ref } from 'vue'
import { Search, X, Heart, Plus, Check, ArrowUpRight, History, SlidersHorizontal } from '@lucide/vue'
import { byName, catalog, categories, equipmentTypes, featuredNames, aliases, usageByName, type Category, type Equipment } from '../shared/catalog'
import type { Training } from '../shared/training'
import ExerciseAnatomy from './ExerciseAnatomy.vue'
const props=defineProps<{rows:Training[]; favorites:string[]; current?:string; picker?:boolean}>()
const emit=defineEmits<{choose:[name:string]; favorite:[name:string]}>()
const selected=ref<Category|'全部'>(props.current?byName.get(props.current)?.category??'全部':'全部')
const focus=ref('')
const equipment=ref<Equipment|'全部'>('全部')
const query=ref('')
const mode=ref<'all'|'featured'|'frequent'|'favorites'>('all')
const usage=computed(()=>usageByName(props.rows))
const countByCategory=computed(()=>Object.fromEntries(categories.map(c=>[c,catalog.filter(x=>x.category===c).length])))
const focuses=computed(()=>[...new Set(catalog.filter(x=>x.category===selected.value).map(x=>x.focus))])
const results=computed(()=>{
  const keywords=query.value.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean)
  return catalog.filter(x=>{
    const haystack=[x.name,x.category,x.focus,x.equipment,aliases[x.name]??''].join(' ').toLocaleLowerCase()
    return (selected.value==='全部'||x.category===selected.value)
      &&(!focus.value||x.focus===focus.value)
      &&(equipment.value==='全部'||x.equipment===equipment.value)
      &&keywords.every(k=>haystack.includes(k))
      &&(mode.value!=='featured'||featuredNames.has(x.name))
      &&(mode.value!=='favorites'||props.favorites.includes(x.name))
      &&(mode.value!=='frequent'||(usage.value.get(x.name)??0)>0)
  }).sort((a,b)=>mode.value==='frequent'?(usage.value.get(b.name)??0)-(usage.value.get(a.name)??0):0)
})
const sections=computed(()=>mode.value==='frequent'
  ? [{label:'按个人训练天数排序',items:results.value}].filter(x=>x.items.length)
  : equipmentTypes.map(label=>({label,items:results.value.filter(x=>x.equipment===label)})).filter(x=>x.items.length))
function chooseCategory(value:Category|'全部'){
  selected.value=value
  focus.value=''
}
function reset(){
  chooseCategory('全部')
  equipment.value='全部'
  query.value=''
  mode.value='all'
}
function search(value:string){
  query.value=value
  // Text search scans the entire library, not just the previously focused muscle.
  if(value.trim()) chooseCategory('全部')
}
</script>
<template>
  <section class="exercise-library" :class="{'is-picker':picker}" aria-label="动作库">
    <div v-if="!picker" class="library-hero">
      <div><h2>训练动作指南</h2>
        <p>按训练部位、器械或个人收藏选择动作。</p>
        <div class="library-totals"><strong>{{ catalog.length }}</strong><span> 个动作</span><i></i><strong>{{ categories.length }}</strong><span> 个训练部位</span></div>
      </div>
    </div>
    <div class="library-controls">
      <label class="library-search">
        <Search :size="19" aria-hidden="true"/>
        <input name="catalog-search" type="search" aria-label="搜索动作库" placeholder="搜索动作名称、部位或器械" :value="query" @input="search(($event.target as HTMLInputElement).value)"/>
        <button v-if="query" type="button" aria-label="清空动作搜索" @click="query=''"><X :size="17"/></button>
      </label>
      <div class="library-segment" role="group" aria-label="动作范围">
        <button type="button" :aria-pressed="mode==='all'" @click="mode='all'">全部</button>
        <button type="button" :aria-pressed="mode==='featured'" @click="mode='featured'">精选</button>
        <button type="button" :aria-pressed="mode==='frequent'" @click="mode='frequent'"><History :size="15"/>常练</button>
        <button type="button" :aria-pressed="mode==='favorites'" @click="mode='favorites'"><Heart :size="15"/>收藏<span v-if="favorites.length">{{favorites.length}}</span></button>
      </div>
    </div>
    <div class="library-body">
      <div class="library-categories" role="group" aria-label="训练部位">
        <div class="category-heading">训练部位</div>
        <button type="button" :aria-pressed="selected==='全部'" @click="chooseCategory('全部')"><span>全部部位</span><small>{{catalog.length}}</small></button>
        <button v-for="c in categories" :key="c" type="button" :aria-pressed="selected===c" @click="chooseCategory(c)"><span>{{c}}</span><small>{{countByCategory[c]}}</small></button>
      </div>
      <div class="library-results">
        <div class="library-filter" role="group" aria-label="器械筛选">
          <span class="filter-icon" aria-hidden="true"><SlidersHorizontal :size="16"/></span>
          <button v-for="e in ['全部',...equipmentTypes] as const" :key="e" type="button" :aria-pressed="equipment===e" @click="equipment=e">{{e==='全部'?'全部器械':e}}</button>
        </div>
        <div v-if="focuses.length>1" class="library-focus" role="group" aria-label="细分肌群">
          <button type="button" :aria-pressed="!focus" @click="focus=''">全部细分</button>
          <button v-for="f in focuses" :key="f" type="button" :aria-pressed="focus===f" @click="focus=f">{{f}}</button>
        </div>
        <div class="library-results-title">
          <div><h2>{{selected==='全部'?'动作目录':selected}}</h2><p role="status">{{results.length}} 个匹配动作<span v-if="mode==='frequent'"> · 仅个人历史</span></p></div>
          <button v-if="query||selected!=='全部'||focus||equipment!=='全部'||mode!=='all'" type="button" class="library-reset" @click="reset">重置筛选<X :size="14"/></button>
        </div>
        <div v-if="!results.length" class="library-empty">
          <component :is="mode==='favorites'?Heart:mode==='frequent'?History:Search" :size="32" aria-hidden="true"/>
          <h3>{{mode==='favorites'?'没有匹配的收藏':mode==='frequent'?'没有匹配的个人记录':'没有找到匹配动作'}}</h3>
          <p>试试其他关键词或筛选条件。点击卡片上的爱心即可收藏。</p>
          <button type="button" @click="reset">查看全部动作 <ArrowUpRight :size="16"/></button>
        </div>
        <div v-for="section in sections" :key="section.label" class="library-section">
          <h3>{{section.label}} <span>{{section.items.length}}</span></h3>
          <div class="library-grid">
            <article v-for="item in section.items" :key="item.name" class="exercise-card" :class="{'is-current':item.name===current}">
              <button type="button" class="exercise-select" :aria-label="'选择 '+item.name" @click="emit('choose',item.name)">
                <div class="exercise-visual">
                  <div class="visual-chip">{{item.category}}</div>
                  <ExerciseAnatomy :muscles="item.muscles" :back="item.back"/>
                  <span class="visual-caption">肌群示意</span>
                </div>
                <div class="exercise-content">
                  <div><strong>{{item.name}}</strong><small>{{item.focus}} <i></i> {{item.equipment}}</small></div>
                  <span class="exercise-add" :class="{'selected-add':item.name===current}"><Check v-if="item.name===current" :size="17"/><Plus v-else :size="18"/></span>
                </div>
              </button>
              <button type="button" class="exercise-favorite" :aria-label="(favorites.includes(item.name)?'取消收藏 ':'收藏 ')+item.name" :aria-pressed="favorites.includes(item.name)" @click="emit('favorite',item.name)"><Heart :size="19" :fill="favorites.includes(item.name)?'currentColor':'none'"/></button>
              <div v-if="usage.get(item.name)" class="exercise-usage"><History :size="12"/> 练过 {{usage.get(item.name)}} 天</div>
            </article>
          </div>
        </div>
        <p v-if="results.length" class="library-note">肌群图用于部位定位，不是动作教学。记录与统计仍使用原有主练肌群分类。</p>
      </div>
    </div>
  </section>
</template>

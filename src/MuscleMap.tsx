import { useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import type { Group } from '../shared/training'

export type MapState = { counts: Record<Group, number>; selected: Group | null }
export function tint(n: number) {
  return n === 0 ? 'var(--heat-0)' : n < 4 ? 'var(--heat-1)' : n < 7 ? 'var(--heat-2)' : n < 10 ? 'var(--heat-3)' : 'var(--heat-4)'
}

// Original bilateral contours, drawn as half-figures around the x=0 axis.
type Outline = Partial<Record<Group, string[]>>
const arms = [
  'M29 55 Q38 54 40 49 Q41 64 46 71 C38 73 31 64 29 55Z',
  'M31 61 Q39 73 46 73 Q49 83 60 103 L54 106 Q37 87 37 79Z',
  'M36 72 Q37 86 54 106 Q43 99 36 87 Q32 79 36 72Z',
  'M40 56 L47 69 L44 69Z',
]
const shoulders=['M20 33 C35 31 40 39 40 53 Q33 55 28 48 Q26 38 20 33Z','M24 34 Q35 39 38 52 Q32 50 24 34Z']
const shins=['M9 160 Q8 168 12 179 L16 200 L22 200 C21 181 31 179 23 157 L19 153Z']
const front: Outline={
  '胸部':['M1 39 Q10 34 20 35 Q28 41 28 49 C21 57 4 58 1 52Z','M2 37 L13 31 L21 33Z'],
  '肩部': shoulders, '手臂': arms,
  '核心':[
    ...[0,1,2].map(i=>'M1 '+(56+i*9)+' q6 1 10 -1 l-1 8 q-6 3 -9 0Z'),
    'M1 83 Q7 85 10 82 L4 99 L1 100Z',
    'M12 57 L25 52 L20 64 L12 70Z','M12 72 L20 66 Q17 77 20 87 L6 97Z',
    'M13 59 L22 56 L13 64Z','M12 66 L21 60 L12 71Z'],
  '腿部':[
    'M18 86 C27 97 29 126 23 146 Q16 139 14 118Z',
    'M6 98 L18 88 C13 108 18 129 17 142 Q10 134 6 98Z',
    'M2 102 L5 100 Q12 134 15 144 Q12 154 8 148 Q4 131 2 102Z',
    'M17 144 L22 147 L21 155 L13 156 L11 151Z',...shins,
    'M13 159 L19 159 L18 193 Q14 175 13 159Z','M22 161 Q26 171 20 189Z']
}
const back: Outline={
  '背部':['M1 22 L7 22 Q9 28 27 33 L13 40 L1 59Z',
    'M2 62 Q11 38 20 36 L29 51 L20 63 L4 78Z',
    'M5 79 L20 64 L18 80 L9 91Z','M1 64 L9 92 L1 98Z',
    'M12 44 L20 36 L27 49 L14 53Z'],
  '肩部':shoulders,'手臂':arms,
  '腿部':['M1 98 L12 88 Q23 82 24 108 C16 115 3 115 1 109Z',
    'M3 112 Q11 116 15 114 L11 148 Q6 139 3 112Z',
    'M16 114 L24 110 Q30 135 20 151 L13 146Z',
    'M11 150 L20 153 L14 162Z',...shins,
    'M15 156 Q25 158 23 174 Q17 184 15 175Z','M13 157 Q6 170 14 180Z']
}
const body='M0 2 C10 2 12 8 10 17 L8 23 Q8 29 24 32 C38 32 40 42 41 55 L47 71 Q52 76 54 84 L61 102 L66 108 L67 120 L64 120 L61 111 L59 119 L57 119 L56 112 L53 105 Q38 91 35 81 L34 74 L27 57 Q19 69 20 84 C29 106 30 129 24 147 L23 156 Q29 171 24 181 L21 201 L27 211 L27 215 L13 215 L13 209 L15 201 L9 178 L9 158 L5 138 L0 108Z'
export function MuscleMap({state,select}:{state:MapState;select:(group:Group)=>void}){
  const [tip,setTip]=useState<{group:Group;x:number;y:number}|null>(null)
  function show(group:Group,el:SVGGElement){
    const root=el.getRootNode() as ShadowRoot
    const box=root.host.getBoundingClientRect()
    const bounds=el.getBoundingClientRect()
    setTip({group,x:Math.max(60,Math.min(box.width-60,bounds.x+bounds.width/2-box.x)),
      y:bounds.y-box.y>42?bounds.y-box.y-40:bounds.bottom-box.y+5})
  }
  return <>
    <style>{`
      :host{position:relative;display:flex;align-items:center;justify-content:center;height:100%;gap:3%}
      svg{width:47%;height:100%;overflow:visible}
      [data-group]{cursor:pointer;transition:opacity .18s,fill .18s;outline:none}
      [data-group][data-max=true]{filter:drop-shadow(0 0 1.6px #d9ff0044)}
      [data-group][aria-pressed=true]{stroke:var(--text);stroke-width:1.15}
      [data-group]:hover,[data-group]:focus-visible{filter:brightness(1.42);opacity:1;stroke:var(--lime)}
      output{position:absolute;z-index:2;pointer-events:none;transform:translateX(-50%);background:var(--glass);backdrop-filter:blur(12px);border:1px solid var(--line);padding:7px 11px;color:var(--text);white-space:nowrap;font-size:13px;border-radius:9px;box-shadow:0 5px 18px #0006}
      @media(prefers-reduced-motion:reduce){[data-group]{transition:none}}
    `}</style>
    {[front,back].map((view,i)=><svg viewBox="-69 0 138 218" key={i} aria-label={i?'背面':'正面'}>
      <defs>
        <linearGradient id={'tone'+i} x2="1" y2=".15"><stop stopColor="#fff" stopOpacity=".05"/><stop offset=".45" stopOpacity="0"/><stop offset="1" stopOpacity=".12"/></linearGradient>
      </defs>
      {[1,-1].map(side=><g key={side} transform={'scale('+side+' 1)'} strokeLinejoin="round" stroke="var(--surface)" strokeWidth="1">
        <path d={body} fill="#282a30" stroke="none"/>
        <path d="M0 2 Q13 1 9 18 L4 25 L0 26Z" fill="#383a41" stroke="none"/>
        <path d="M0 26 L7 22 L12 31 L0 38Z" fill="#22242a" stroke="none"/>
        {(Object.keys(view) as Group[]).map(group=><g key={group} data-group={group} data-max={state.counts[group]>=10}
          onMouseEnter={e=>show(group,e.currentTarget)} onMouseLeave={()=>setTip(null)}
          onFocus={e=>show(group,e.currentTarget)} onBlur={()=>setTip(null)}
          role="button" aria-label={group+'，'+state.counts[group]+' 组'} aria-pressed={state.selected===group}
          tabIndex={side===1 && (i===0 || group==='背部')?0:-1}
          opacity={state.selected && group!==state.selected ? .22 : 1}
          fill={tint(state.counts[group])} onClick={()=>select(group)}
          onKeyDown={e=>{if(e.key==='Escape')setTip(null);if(e.key==='Enter'||e.key===' '){e.preventDefault();select(group)}}}>
          
          {view[group]!.map((d,j)=><g key={j}><path d={d}/><path d={d} fill={'url(#tone'+i+')'} pointerEvents="none" stroke="none"/></g>)}
        </g>)}
      </g>)}
    </svg>)}
    {tip && <output style={{left:tip.x,top:tip.y}}>{tip.group} · {state.counts[tip.group]} 组</output>}
  </>
}
class MuscleElement extends HTMLElement {
  private root?: Root
  private current?: MapState
  set model(value: MapState) {
    this.current = value
    this.paint()
  }
  connectedCallback() {
    this.root = createRoot(this.shadowRoot ?? this.attachShadow({ mode: 'open' }))
    this.paint()
  }
  disconnectedCallback() {
    this.root?.unmount()
    this.root = undefined
  }
  private paint() {
    if (this.current)
      this.root?.render(
        <MuscleMap
          state={this.current}
          select={(detail) =>
            this.dispatchEvent(
              new CustomEvent('muscle-select', { detail, bubbles: true, composed: true }),
            )
          }
        />,
      )
  }
}
if (!customElements.get('muscle-map')) customElements.define('muscle-map', MuscleElement)

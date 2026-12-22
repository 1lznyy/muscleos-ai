import { exercises, type Group, type Training } from './training'

// The browsing taxonomy is intentionally separate from the six persisted analytics groups.
// Names and primary group IDs stay identical to the training API and CSV importer.
export const categories = ['胸部', '背部', '肩部', '腿部', '臀部', '肱二头肌', '肱三头肌', '前臂', '小腿', '斜方肌', '核心'] as const
export type Category = typeof categories[number]
export const equipmentTypes = ['杠铃', '哑铃', '绳索', '史密斯机', '悍马机', '固定器械', 'T 杠', '自重', '其他 / 未指定'] as const
export type Equipment = typeof equipmentTypes[number]
export type CatalogItem = { name: string; group: Group; category: Category; focus: string; equipment: Equipment; kg: number; muscles: string[]; back: boolean }

function classify(name: string, group: Group): Pick<CatalogItem, 'category'|'focus'|'muscles'|'back'> {
  const make = (category: Category, focus: string, muscles: string[], back = false) => ({category, focus, muscles, back})
  if (group === '胸部') return make('胸部', /上斜.*(卧推|飞鸟)|上斜器械|低位绳索/.test(name) ? '上胸' : /下斜|高位绳索|下夹|双杠/.test(name) ? '中下胸' : '胸部综合', ['CHEST'])
  if (group === '背部') {
    if (/硬拉/.test(name)) return make('背部','下背 / 髋铰链',['LOWER_BACK','GLUTEAL','HAMSTRING'],true)
    if (/下拉|引体|直臂下压|上拉/.test(name)) return make('背部','背阔肌 / 垂直拉',['UPPER_BACK'],true)
    return make('背部','上背 / 水平拉',['UPPER_BACK','TRAPEZIUS'],true)
  }
  if (group === '肩部') {
    if (/耸肩/.test(name)) return make('斜方肌','上斜方肌',['TRAPEZIUS'],true)
    if (/反向飞鸟|俯身.*飞鸟|面拉/.test(name)) return make('肩部','后束',['BACK_DELTOIDS'],true)
    if (/侧平举|直立划船/.test(name)) return make('肩部','中束',['FRONT_DELTOIDS','BACK_DELTOIDS'])
    if (/前平举/.test(name)) return make('肩部','前束',['FRONT_DELTOIDS'])
    return make('肩部','推举综合',['FRONT_DELTOIDS'])
  }
  if (group === '腿部') {
    if (/提踵/.test(name)) return make('小腿','小腿后侧',['CALVES','LEFT_SOLEUS','RIGHT_SOLEUS'],true)
    if (/臀推|臀桥|后踢腿/.test(name)) return make('臀部','臀大肌',['GLUTEAL'],true)
    if (/髋外展/.test(name)) return make('臀部','髋外展',['GLUTEAL','ABDUCTORS'],true)
    if (/髋内收/.test(name)) return make('腿部','大腿内侧',['ABDUCTOR'])
    if (/腿弯举|罗马尼亚硬拉/.test(name)) return make('腿部','腘绳肌',['HAMSTRING','GLUTEAL'],true)
    if (/腿屈伸/.test(name)) return make('腿部','股四头肌',['QUADRICEPS'])
    return make('腿部','腿臀复合',['QUADRICEPS','GLUTEAL'])
  }
  if (group === '手臂') {
    if (/腕弯举/.test(name)) return make('前臂','腕部屈伸',['FOREARM'])
    if (/下压|臂屈伸/.test(name)) return make('肱三头肌','三头肌综合',['TRICEPS'],true)
    return make('肱二头肌',/锤式|反握/.test(name)?'肱肌 / 肱桡肌':'二头肌综合',/锤式|反握/.test(name)?['BICEPS','FOREARM']:['BICEPS'])
  }
  if (/背伸|鸟狗/.test(name)) return make('核心','核心稳定 / 下背',['LOWER_BACK'],true)
  if (/侧平板|转体|伐木|帕洛夫/.test(name)) return make('核心','侧腹 / 抗旋转',['OBLIQUES'])
  return make('核心',/平板|死虫/.test(name)?'核心稳定':'腹直肌',['ABS'])
}
function equipmentOf(name:string): Equipment {
  if (/史密斯/.test(name)) return '史密斯机'
  if (/悍马/.test(name)) return '悍马机'
  if (/T杠/.test(name)) return 'T 杠'
  if (/绳索|高位下拉|拉杆坐姿划船|宽握反手下拉|面拉|V杆下压|帕洛夫/.test(name)) return '绳索'
  if (/哑铃|阿诺德|锤式弯举|侧平举$/.test(name) && !/器械/.test(name)) return '哑铃'
  if (/杠铃|EZ杠|潘德雷|地板卧推|暂停卧推|高杠|低杠|架上硬拉|相扑硬拉|^罗马尼亚硬拉$/.test(name)) return '杠铃'
  if (/器械|蝴蝶机|辅助引体|哈克|腿举|腿屈伸|腿弯举|髋内收|髋外展|^坐姿推肩$/.test(name)) return '固定器械'
  if (/俯卧撑|双杠|引体向上|^臀桥$|仰卧举腿|悬垂|反向卷腹|平板支撑|死虫|鸟狗/.test(name) && !/负重/.test(name)) return '自重'
  return '其他 / 未指定'
}
export const catalog: CatalogItem[] = exercises.map(([name, group, kg])=>({name,group,kg,equipment:equipmentOf(name),...classify(name,group)}))
// Editorial discovery shortcuts, not personalized training recommendations.
export const featuredNames = new Set([
  '杠铃卧推','上斜哑铃卧推','坐姿器械推胸','蝴蝶机飞鸟',
  '高位下拉','杠铃划船','坐姿绳索划船','引体向上',
  '坐姿哑铃推举','哑铃侧平举','蝴蝶机反向飞鸟',
  '杠铃深蹲','罗马尼亚硬拉','倒蹬机腿举','坐姿腿弯举','杠铃臀推',
  '哑铃弯举','锤式弯举','直杆绳索下压','过头绳索臂屈伸',
  '腕弯举','站姿提踵','哑铃耸肩','绳索卷腹','死虫式',
])
export const byName = new Map(catalog.map(item=>[item.name,item]))
export function usageByName(rows: Training[]) {
  const days = new Map<string,Set<string>>()
  for (const row of rows) {
    if (row.demo) continue
    if (!days.has(row.exercise)) days.set(row.exercise,new Set())
    days.get(row.exercise)!.add(row.day)
  }
  return new Map([...days].map(([name,dates])=>[name,dates.size]))
}
export const aliases: Record<string,string> = {
  '杠铃卧推':'bench press 平板卧推', '杠铃深蹲':'squat 后蹲', '杠铃硬拉':'deadlift', '引体向上':'pull up pullup',
  '高位下拉':'lat pulldown', '哑铃侧平举':'lateral raise', '侧平举':'lateral raise', '杠铃划船':'barbell row',
  '蝴蝶机反向飞鸟':'reverse pec deck 后束飞鸟', '坐姿器械推胸':'chest press', '悍马机卧推':'hammer press',
  '哑铃保加利亚蹲':'bulgarian split squat 保加利亚分腿蹲', '直杆绳索下压':'triceps pushdown',
}

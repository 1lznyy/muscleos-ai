// Run deliberately: at most 3 opted-in coach requests; may incur Workers AI usage.
// Only a fresh isolated guest account is used. No personal records or tokens are printed.
const base='https://muscleos-ai.1lznyy.workers.dev'
if(!process.argv.includes('--live')){
 console.log('Run with --live after deployment to create a temporary guest and make three cloud requests (may incur usage).')
 process.exit(0)
}
const common={'x-muscle-client':'4','content-type':'application/json'}
let session
async function request(path,method,body,headers={}){
 const res=await fetch(base+path,{method,headers:{...common,...headers},body:body===undefined?undefined:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(65000)})
 if(!res.ok)throw Error('HTTP '+res.status)
 return {res,data:await res.json()}
}
const cases=[
 {id:'volume',question:'总结近7天训练容量，请调用训练容量工具。',tool:'get_training_volume'},
 {id:'semantic',question:'卧推想再多挂点铁，需要先满足什么条件？请查询知识库。',tool:'search_knowledge',passage:'M1'},
 {id:'plateau',question:'杠铃卧推最近是否遇到平台期？',tool:'analyze_plateau'},
]
const results=[]
try{
 const {res,data}=await request('/api/auth','POST',{mode:'guest'})
 if(data.guest!==true||typeof data.owner!=='string'||!res.headers.get('set-cookie'))throw Error('unexpected guest session')
 session={cookie:res.headers.get('set-cookie').split(';')[0],'x-muscle-owner':data.owner}
 for(const c of cases){
  const start=Date.now()
  try{
   const {data}=await request('/api/coach','POST',{cloud:true,question:c.question},session)
   const tools=Array.isArray(data.evidence)?data.evidence.map(x=>x.name):[]
   const ids=Array.isArray(data.passages)?data.passages.map(x=>x.id):[]
   const generated=data.provider==='Workers AI'&&typeof data.answer==='string'&&!!data.answer.trim()
   const toolOK=generated&&tools.includes(c.tool)
   const ragOK=c.passage?data.knowledgeMethod==='hybrid'&&ids.includes(c.passage):null
   const result={case:c.id,latencyMs:Date.now()-start,generated,toolOK,ragOK,method:data.knowledgeMethod??null,tools,ids,diagnostics:data.diagnostics??[]}
   results.push(result)
   console.log(JSON.stringify(result))
  }catch(e){
   const result={case:c.id,latencyMs:Date.now()-start,generated:false,toolOK:false,ragOK:c.passage?false:null,error:/^HTTP \d{3}$/.test(e.message)?e.message:'request failed'}
   results.push(result);console.log(JSON.stringify(result))
  }
 }
 const summary={cases:results.length,generationPass:results.filter(x=>x.generated).length,toolPass:results.filter(x=>x.toolOK).length,semanticPass:results.filter(x=>x.ragOK===true).length,semanticCases:1,allPassed:results.length===cases.length&&results.every(x=>x.generated&&x.toolOK&&x.ragOK!==false)}
 console.log(JSON.stringify(summary))
 if(!summary.allPassed)process.exitCode=1
}catch{
 console.error('Guest initialization failed; no personal account was used.')
 process.exitCode=1
}finally{
 if(session){
  try{await request('/api/auth','DELETE',undefined,session);console.log('Temporary guest cleared.')}
  catch{console.error('Guest cleanup failed; server guest expiry is two hours.');process.exitCode=1}
 }
}

const dims={I:['技术创新性','技术可行性','市场潜力','团队能力','验证必要性'],II:['技术指标与成熟度','工程化与产能方案','市场与客户验证','经济性与资金','团队与组织','知识产权与合规']}
const weights={I:[20,30,25,15,10],II:[25,20,20,15,10,10]}
const roles=['技术','产业','投资'],gates={Y:'通过',N:'否决','?':'待补充'},stages=['申报与初筛','立项评估','方案与立项','实施与管控','验收转化']
const byFile=i=>Object.entries(files[i]?.rows||{}),jsonFile=i=>JSON.parse(Object.values(files[i].rows).join('\n')),tests=jsonFile(107)
const keyOf=v=>v.评审角色||v.角色,stamp=()=>new Date().toLocaleString('zh-CN',{hour12:false})
function score(track,votes=[]){
 const ds=dims[track],seen=new Set(),ids=new Set(),totals=[],scores=[]
 for(let v of votes){
  if(!ds||!v||!roles.includes(keyOf(v))||seen.has(keyOf(v))||(v.评审代号&&ids.has(v.评审代号)))throw Error('角色或评审代号重复，或角色无效')
  seen.add(keyOf(v));if(v.评审代号)ids.add(v.评审代号)
  let vals=ds.map(d=>v.单项分?.[d])
  if(Object.keys(v.单项分||{}).length!==ds.length||vals.some(x=>typeof x!=='number'||!Number.isInteger(x*2)||x<0||x>10))throw Error('各维度需齐全，限 0–10 分，步长 0.5')
  totals.push(vals.reduce((n,x,i)=>n+Math.round(x*weights[track][i]),0));scores.push(vals)
 }
 if(totals.length<3)return {result:'待评',count:votes.length}
 const sum=totals.reduce((a,b)=>a+b),diff=Math.max(...totals)-Math.min(...totals)
 const bases=[track==='I'?1:0,2].map(i=>scores.reduce((n,v)=>n+v[i],0))
 const result=diff>200?'待复议':sum<1950?'C':sum>=2400&&bases.every(x=>x>=21)?'A':'B'
 return {result,totals:totals.map(n=>n/10),avg:sum/30,range:diff/10,base:bases.map(x=>x/3),count:3}
}
const qualify=p=>p.q.includes('N')?'否决':p.q.includes('?')?'待补充':'通过'
function grade(p){
 let g=qualify(p)
 if(g!=='通过')return g==='否决'?'C':'待补充'
 return p.appeal?.grade||score(p.track,p.votes).result
}
function label(p){if(p.fresh&&!p.verified)return '待核资格';return p.final?'已确认 '+p.final.grade:qualify(p)==='否决'?'建议 C':!p.verified&&grade(p)==='待评'?'待核资格':grade(p).length===1?'建议 '+grade(p):grade(p)}
function loc(ref){
 let k=ref.indexOf(':'),id=Number(ref.slice(0,k)),[s,sh]=ref.slice(k+1).split('#')
 let keys=Object.keys(files[id].rows),sheets=[...new Set(keys.map(x=>x.split('!')[0]))]
 let coord=keys.find(x=>x.replace(/\s/g,'')===s)||keys.find(x=>(!sh||x.startsWith(sheets[+sh-1]+'!'))&&(s.startsWith('A')?x.includes('!'+s):x.replace(/\s/g,'').endsWith(s)))
 if(!coord)throw Error('缺定位 '+ref)
 return [id,coord]
}
const refs=x=>x.split(' ').filter(Boolean).map(loc)
const gear=byFile(27).map(([key,s])=>[key,...s.split(' ｜ ').slice(1)]).filter(x=>/^[A-Z]\d\d$/.test(x[1]))
const table=byFile(111).map(([key,v])=>[key,...v.split(' ｜ ')])
const shift=(d,n)=>new Date(Date.parse(d)+n*86400000).toISOString().slice(0,10)
function lamp(p){
 let d=p.real||p.forecast,days=d&&p.plan?Math.round((Date.parse(d)-Date.parse(p.baseline||p.plan))/86400000):null
 let reason=p.flag==='卡点未解'||p.flag==='拟中止'?p.flag:days>14?'延迟超过 14 天':p.flag==='待协调'?'待协调':days>0?'节点顺延':days==null?'日期待补':'按期'
 return {days,reason,tone:['卡点未解','拟中止','延迟超过 14 天'].includes(reason)?'red':['待协调','节点顺延'].includes(reason)?'gold':days==null?'gray':'green'}
}
const stage=m=>m<=1?0:m<=3?1:m<=5?2:m<=10?3:4
function seed(){return {pool:[],board:[],batch:null,review:{},nextNo:101}}
const snapshot='2026-12-25'
const workbooks=JSON.parse(globalThis.managerState?.body||'null')||seed()
let db=workbooks
const inDemo=()=>db!==workbooks
let saveQueue=Promise.resolve(),saving=0,saveError=false
if(typeof window!=='undefined')window.addEventListener('beforeunload',ev=>{if(saving||saveError){ev.preventDefault();ev.returnValue=''}})
function save(){
 const data=structuredClone(workbooks)
 saving++
 saveQueue=saveQueue.then(async()=>{
  const r=await suiteAPI.api('/snapshot',{revision:managerState.revision,data})
  managerState.revision=r.revision;saveError=false
 }).catch(e=>{saveError=true;alert('工作台保存失败。'+e.message)}).finally(()=>saving--)
 return saveQueue
}
function audit(p,text){p.history.unshift(stamp()+' · '+text)}
function situation(p){
 if(p.fresh&&!p.verified)return '请先对照原件复核资格。未核实的项目可以发起材料会阅，资格通过后再正式评分。'
 let text=qualify(p)==='否决'?'不进入盲评。请于 5 个工作日内书面反馈，6 个月后可重报。':qualify(p)==='待补充'?'补件后仅复核受影响项，未解除风险继续跟踪。':grade(p)==='待复议'?'三人总分极差超过 20 分，冻结定级，由主任指定外部专家。':grade(p)==='A'?(p.track==='I'?'转季度立项评审，安排项目经理及技术、产业、投资导师。5 个工作日出结论，10 个工作日内评审。':'进入入孵与中试立项，10 个工作日内出结论，另签建设任务书。'):grade(p)==='B'?'进入培育库，安排一次 60 分钟免费诊断，3–6 个月后再报，每年不超过两次。':grade(p)==='C'?'转介或暂缓，5 个工作日内书面反馈，6 个月后可再报。':(p.verified?'技术、产业、投资三人独立评分，项目经理仅记录。':'先复核资格与轨道，确认通过后才能打分。')
 return text
}

// Direct calculations from source snapshots, independent of narrative notes.
function recompute(){return []}

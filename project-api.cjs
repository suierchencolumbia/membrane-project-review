'use strict'
const {Readable}=require('node:stream')
const {list}=require('./progress.cjs')
const baseline='2026-12-25', maxFile=25*1024*1024, maxBody=4*Math.ceil(maxFile/3)+512*1024
const stages=['申报与初筛','立项评估','方案与立项','实施与管控','验收转化']
const fail=(status,message,details)=>{throw Object.assign(new Error(message),{status,apiDetails:details})}
const aliases={id:['id','project_id','project','project_name'],code:['code','project_code'],credit_code:['credit_code','uscc'],org:['org','company','经营主体名称'],leader:['leader','项目负责人'],owner:['owner'],project_manager:['project_manager','manager','项目经理人'],status:['status','flag','progress_status','项目进度状态'],stage:['stage','m'],track:['track'],trl:['trl'],verified:['verified'],pool:['pool','source_pool'],q:['q','keyword'],refresh:['refresh'],manager_strict:['manager_strict']}
const norm=v=>String(v??'').normalize('NFKC').trim().toLowerCase()
const has=(v,q)=>norm(v).includes(q)
const select=(item,keys)=>Object.fromEntries(keys.filter(k=>Object.hasOwn(item,k)).map(k=>[k,item[k]]))
function bool(value,key){
 if([true,'true','1',1].includes(value))return true
 if([false,'false','0',0].includes(value))return false
 fail(400,`${key} 必须为 true 或 false`)
}
function filters(input,extra=[]){
 const allowed=new Set([...Object.values(aliases).flat(),...extra]), out={}
 for(const key of Object.keys(input))if(!allowed.has(key))fail(400,`不支持参数：${key}`)
 for(const [key,keys] of Object.entries(aliases)){
  const values=keys.filter(k=>Object.hasOwn(input,k)).map(k=>{
   const v=input[k]
   if(['verified','refresh','manager_strict'].includes(key))return bool(v,key)
   if(!['string','number'].includes(typeof v)||!norm(v)||String(v).length>250)fail(400,`${k} 格式无效`)
   return norm(v)
  })
  if(new Set(values).size>1)fail(400,`${key} 的参数值冲突`)
  if(values.length)out[key]=values[0]
 }
 if(out.pool&&!['all','pool','board'].includes(out.pool))fail(400,'pool 必须为 all、pool 或 board')
 if(out.track&&!['i','ii'].includes(out.track))fail(400,'track 必须为 I 或 II')
 if(out.trl&&!/^[1-9]$/.test(out.trl))fail(400,'trl 必须为 1 至 9')
 if(out.stage&&!/^(m)?([1-9]|1[0-2])$/.test(out.stage)&&!stages.includes(out.stage))fail(400,'stage 必须为 M1–M12 或业务阶段名称')
 return out
}
function timing(row){
 const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)?Date.parse(x):NaN
 const diff=(day(row.real||row.forecast)-day(row.baseline||row.plan))/86400000
 const days=Number.isFinite(diff)?diff:null
 const light=['卡点未解','拟中止'].includes(row.flag)||days>14?'红':row.flag==='待协调'||days>0?'黄':days===null?'灰':'绿'
 return {deviation_days:days,warning_light:light}
}
function projects(ws){
 const rows=new Map()
 for(const p of ws.pool)rows.set(p.id,{p})
 for(const b of ws.board)rows.set(b.id,{...rows.get(b.id),b})
 return [...rows.values()].map(({p,b})=>{
  const x=b||p,m=b?.m, stage=stages[m<=1?0:m<=3?1:m<=5?2:m<=10?3:b?4:0]
  const status=b?(b.flag||'未标注'):p.verified?'已复核建档':p.q?.includes('N')?'资格预筛存在否决':p.q?.includes('?')?'待补充复核':p.q?.length?'预筛通过待复核':'申报待初筛'
  const n={project_id:x.id,project_code:x.id,credit_code:p?.code||b?.code||null,name:x.name,short_name:p?.short||b?.short||null,org:p?.org||b?.org||null,sector:p?.sector||b?.sector||null,leader:p?.lead||b?.lead||null,owner:b?.owner||p?.coordinator||p?.owner||null,project_stage:b?'M'+m:stage,business_stage:stage,progress_status:status,warning_light:b?timing(b).warning_light:null,track:p?.track||b?.track||null,trl:p?.trl??b?.trl??null,flag:b?.flag||null,verified:p?!!p.verified:null,summary:p?.summary||b?.summary||null,source_pool:b?'board':'pool',source_key:p?.key||b?.key||null}
  return {p,b,n:{...n,project_manager:n.owner||null}}
 })
}
function match({p,b,n},f){
 if(f.pool==='pool'&&!p||f.pool==='board'&&!b)return false
 if(f.id&&![n.project_id,n.name,n.short_name,n.source_key].some(x=>has(x,f.id)))return false
 for(const [k,field] of Object.entries({code:'project_code',credit_code:'credit_code',org:'org',leader:'leader',owner:'owner'}))if(f[k]&&!has(n[field],f[k]))return false
 if(f.project_manager&&!(has(n.owner,f.project_manager)||!f.manager_strict&&has(n.leader,f.project_manager)))return false
 if(f.status&&![n.progress_status,n.project_stage,n.business_stage,n.track,n.warning_light,n.warning_light&&n.warning_light+'灯'].some(x=>has(x,f.status)))return false
 if(f.stage&&f.stage!==n.business_stage&&(!b||String(b.m)!==f.stage.replace(/^m/,'')))return false
 if(f.track&&f.track!==norm(n.track)||f.trl&&f.trl!==String(n.trl)||f.verified!==undefined&&f.verified!==n.verified)return false
 return !f.q||[...Object.values(n),b?.task,b?.risk,b?.need,p?.why,p?.plan].some(x=>has(x,f.q))
}
function query(params){
 const out=Object.create(null)
 for(const [k,v] of params){if(Object.hasOwn(out,k))fail(400,`参数重复：${k}`);out[k]=v}
 return out
}
async function payload(req){
 const type=req.headers['content-type']||''
 if(!/^(application\/json|multipart\/form-data)(?:\s*;|$)/i.test(type))fail(415,'请使用 JSON 或 multipart/form-data')
 const chunks=[];let size=0
 for await(const chunk of req){size+=chunk.length;if(size>maxBody)fail(413,'请求体过大');chunks.push(chunk)}
 const raw=Buffer.concat(chunks)
 if(/^application\/json/i.test(type)){
  let data
  try{data=JSON.parse(raw.toString('utf8'))}catch{fail(400,'JSON 格式无效')}
  if(!data||typeof data!=='object'||Array.isArray(data))fail(400,'请求体必须是对象')
  return data
 }
 let form
 try{form=await new Response(Readable.toWeb(Readable.from([raw])),{headers:{'Content-Type':type}}).formData()}catch{fail(400,'multipart 格式无效')}
 return query(form)
}
async function attachment(file){
 if(file===undefined||file===null)return null
 let name,bytes
 if(typeof file?.arrayBuffer==='function'){
  name=file.name
  if(file.size>maxFile)fail(413,'附件不能超过 25 MiB')
  bytes=Buffer.from(await file.arrayBuffer())
 }else{
  const encoded=file?.base64??file?.data_base64??file?.data
  name=file?.name??file?.filename
  if(typeof encoded!=='string'||!encoded||!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)||encoded.length%4===1)fail(400,'附件需提供有效的 base64')
  bytes=Buffer.from(encoded,'base64')
  if(bytes.toString('base64').replace(/=+$/,'')!==encoded.replace(/=+$/,''))fail(400,'附件需提供有效的 base64')
 }
 if(bytes.length>maxFile)fail(413,'附件不能超过 25 MiB')
 if(!bytes.length||typeof name!=='string'||!name.trim()||name.length>150||/[\\/\x00-\x1f]/.test(name)||! /\.(pdf|docx?|txt|md|wav|mp3|m4a|ogg|flac|webm|aac|opus)$/i.test(name))fail(400,'附件需为非空 PDF、Word、文本或常用录音文件')
 return {name,bytes}
}
const todoTypes=['next_action','coordination','blocker','draft_review','unresolved_issue']
const todoStatuses=['pending_follow_up','pending_review']
function todos(rows,entries,{type,status}){
 const items=[]
 for(const {n,p,b} of rows){
  const row=b||p
  const add=(kind,title,detail,{event=null,created=null,next=null,source=null}={})=>{
   if(typeof detail!=='string'||!detail.trim()||/^(无|暂无|暂无记录|无待办|无卡点|无风险|无协调事项|无[。.]|无需协调|不适用|[-—]+)$/.test(detail.trim()))return
   const state=kind==='draft_review'?'pending_review':'pending_follow_up'
   if(type&&type!==kind||status&&status!==state)return
   items.push({todo_id:`${n.project_id}:${kind}${event?':'+event:''}`,project_id:n.project_id,project_name:n.name,type:kind,status:state,title,detail:detail.trim(),project_manager:n.project_manager,project_warning_light:n.warning_light,due_date:null,draft_id:event,created_at:created,next_action:next,source})
  }
  add('next_action','下一步任务',row.task,{source:'project.task'})
  add('coordination','待协调事项',b?.need,{source:'board.need'})
  add('blocker','项目风险或卡点',b?.risk,{source:'board.risk'})
  if(!type||['draft_review','unresolved_issue'].includes(type)){
   for(const d of list(entries(n.project_id)).feed){
    if(!d.decision)add('draft_review','待核对草稿',d.name,{event:d.id,created:d.created,next:d.next||null,source:'draft'})
    else if(d.decision.kind==='跟进确认'&&!d.resolved)add('unresolved_issue','待处理疑点',d.decision.risk,{event:d.id,created:d.decision.created,next:d.decision.next||null,source:'follow_up'})
   }
  }
 }
 const rank={红:0,黄:1,灰:2,绿:3}
 return items.sort((a,b)=>(rank[a.project_warning_light]??4)-(rank[b.project_warning_light]??4)||a.project_id.localeCompare(b.project_id))
}
const fields=['revision','text','name','dry_run','attachment','file']
function route(url){
 const pathname=url.split('?')[0]
 const dynamic=pathname.match(/^\/api\/v1\/projects\/([^/]+)\/(info|progress|minutes)$/)
 if(dynamic){let id;try{id=decodeURIComponent(dynamic[1])}catch{fail(400,'项目编号编码无效')};return {key:dynamic[2],id}}
 return {key:({'/api/v1/projects':'list','/api/v1/project/info':'info','/api/v1/project/progress':'progress','/api/v1/project/minutes':'minutes','/api/v1/todos':'todos','/api/v1/minutes/confirm':'confirm','/api/v1/health':'health','/openapi.json':'openapi'})[pathname]}
}
function create({managerState,startData,entries,ext}){
 return async (req,json,actor='',staff='')=>{
  const {key,id}=route(req.url)
  if(!key)fail(404,'未找到接口')
  const method=['minutes','confirm'].includes(key)?'POST':'GET'
  if(req.method!==method)fail(405,`此接口仅支持 ${method}`)
  if(key==='openapi')return json(require('./project-api.openapi.json'))
  const body=method==='POST'?await payload(req):{}, params=query(new URL(req.url,'http://localhost').searchParams)
  const file=key==='minutes'?await attachment(body.attachment??body.file):null
  const ws=managerState(),data=ws.body?JSON.parse(ws.body):startData
  const rows=projects(data).filter(({p,b})=>!actor||(!b&&!staff)||(b?b.owner:p?.coordinator)===actor)
  if(key==='health')return json({ok:true,total:rows.length,workspace_revision:ws.revision,data_version:data.dataVersion??null})
  for(const k of Object.keys(body))if(Object.hasOwn(params,k))fail(400,`参数重复：${k}`)
  const input={...params,...body}
  if(id!==undefined){if(aliases.id.some(k=>Object.hasOwn(input,k)))fail(400,'路径已指定项目，请勿重复传入项目定位参数 id');input.id=id}
  const f=filters(input,key==='minutes'?fields:key==='confirm'?['draft_id','approved','who','result','risk','next','revision']:key==='todos'?['todo_type','todo_status','limit','offset']:[])
  if(!['list','todos'].includes(key)&&!Object.keys(f).some(k=>!['refresh','manager_strict'].includes(k)&&(k!=='pool'||f.pool!=='all')))fail(400,'请提供至少一个项目定位条件')
  const found=rows.filter(item=>match(item,f)&&(!id||norm(item.n.project_id)===norm(id)))
  if(key==='todos'){
   const type=input.todo_type,status=input.todo_status
   if(type!==undefined&&!todoTypes.includes(type))fail(400,'todo_type 可选：'+todoTypes.join('、'))
   if(status!==undefined&&!todoStatuses.includes(status))fail(400,'todo_status 可选：'+todoStatuses.join('、'))
   const page=(key,defaultValue,min,max)=>{
    if(!Object.hasOwn(input,key))return defaultValue
    const raw=input[key],v=Number(raw)
    if(!/^\d+$/.test(raw)||!Number.isSafeInteger(v)||v<min||v>max)fail(400,`${key} 超出允许范围`)
    return v
   }
   const limit=page('limit',50,1,200),offset=page('offset',0,0,Number.MAX_SAFE_INTEGER)
   const all=todos(found,entries,{type,status}),items=all.slice(offset,offset+limit)
   return json({total:all.length,count:items.length,project_count:new Set(all.map(x=>x.project_id)).size,limit,offset,items})
  }
  if(key==='list')return json({total:rows.length,count:found.length,pool_count:found.filter(x=>x.n.source_pool==='pool').length,board_count:found.filter(x=>x.n.source_pool==='board').length,baseline_date:baseline,items:found.map(x=>x.n)})
  if(!found.length)fail(404,'未找到匹配的项目')
  if(found.length>1)fail(409,'匹配多个项目，请补充项目编号', {candidates:found.map(({n})=>select(n,['project_id','name','org','source_pool']))})
  const {n,p,b}=found[0], x=b||p, pid=n.project_id, meta={...n,workspace_revision:ws.revision,data_version:data.dataVersion??null}
  if(key==='minutes'){
   if(body.attachment!=null&&body.file!=null)fail(400,'只允许提交一份附件')
   if(Object.hasOwn(params,'attachment')||Object.hasOwn(params,'file')||Object.hasOwn(params,'text'))fail(400,'请在请求体中提交纪要及附件')
   if(Object.hasOwn(input,'revision')&&input.revision!==ws.revision)fail(409,'台账已更新，请刷新后重新核对。')
   const dry=Object.hasOwn(input,'dry_run')?bool(input.dry_run,'dry_run'):false
   if(input.text!==undefined&&(typeof input.text!=='string'||input.text.length>100000))fail(400,'text 必须为不超过 10 万字的文本')
   if(!input.text?.trim()&&!file)fail(400,'请提供纪要正文或附件')
   const text=input.text?.trim()||( /\.(txt|md)$/i.test(file.name)?file.bytes.toString('utf8').replace(/^\uFEFF/,'').trim().slice(0,100000):'')||`仅提交原件《${file.name}》，请经理查看原件并核对。`
   const name=input.name??file?.name??'沟通纪要'
   const result=ext.submitMinutes(pid,{name,text},file?.bytes,dry)
   return json({status:dry?'dry_run':'draft',project_id:pid,project_name:n.name,name,draft_id:result.id,upload_id:result.upload,attachment:file?{name:file.name,size:file.bytes.length}:null,governance:'沟通草稿须由项目经理人工确认，不直接修改阶段、日期、灯色或评分'},dry?200:201)
  }
  const records=entries(pid), {feed}=list(records)
  if(key==='confirm'){
   if(input.approved!==true||!Number.isSafeInteger(input.draft_id)||input.draft_id<1||!Number.isSafeInteger(input.revision))fail(400,'请通过 JSON 提供 approved: true、draft_id 和当前 workspace_revision（参数名 revision）')
   if(!feed.some(d=>d.id===input.draft_id&&d.lane==='talk'))fail(404,'未找到本项目的沟通草稿')
   const result=await ext.action({id:pid},{action:'accept',approved:true,draft:input.draft_id,revision:input.revision,who:input.who,result:input.result,risk:input.risk,next:input.next})
   return json({status:'confirmed',project_id:pid,draft_id:input.draft_id,workspace_revision:result.revision,updated:{progress:result.item.progress,history:result.item.history,board:result.board}})
  }
  const drafts=feed.map(d=>select(d,['id','lane','name','created','upload','result','risk','next','decision','resolved']))
  if(key==='info'){
   const source=select(p||{},['id','name','short','org','lead','code','sector','track','trl','verified','q','status','summary','why','plan','gear','bench','task'])
   const board=select(b||{},['id','name','owner','m','flag','plan','real','forecast','risk','need','task','job','progress','metrics','gate','tech','market','tr','mr'])
   const docs=[...(p?.extras||[]),...(b?.reports||p?.reports||[])].filter(d=>d.upload).map(d=>({name:d.name,upload_id:d.upload,path:'/original/'+d.upload}))
   return json({...meta,basic:{...source,...board},state_subset:{feed:drafts,report_status:{tech:x.tech??null,market:x.market??null},review_ballots:p?.votes?.length??0,available:docs}})
  }
  const progress=b?{stage:n.project_stage,stage_status:n.progress_status,plan_date:b.plan||null,real_date:b.real||null,forecast_date:b.forecast||null,...timing(b),key_task:b.job||null,weekly_progress:b.progress||null,key_metrics:b.metrics||null,milestone_gate:b.gate||null,tech_report_status:b.tech||null,market_report_status:b.market||null,next_action:b.task||null,archive_events:b.archiveEvents||[]}: {stage:n.project_stage,status:n.progress_status,track:n.track,trl:n.trl,qualification_checks:p.q||[],qualification_status:p.status||null,preliminary_verdict:p.verified?'已人工复核':'待人工复核',review_ballots:p.votes?.length||0,history:p.history||[],weekly_progress:p.progress||null,tech_report_status:p.tech||null,market_report_status:p.market||null}
  const focus={summary:n.summary,key_concern:b?.risk||p?.why||null,coordination_needed:b?.need||null,follow_up_task:x.task||null,risk_items:(p?.risks||[]).filter(Array.isArray).map(([doc_index,level,text,evidence])=>({doc_index,level,text,evidence})),verification_plan:p?.plan||null,equipment_gear:p?.gear||null,benchmark:p?.bench||null,pending_draft_risks:drafts.filter(d=>!d.decision).map(d=>select(d,['id','lane','name','risk','next'])),unresolved_draft_risks:drafts.filter(d=>d.decision?.kind==='跟进确认'&&d.decision.risk&&!d.resolved).map(d=>({id:d.id,name:d.name,risk:d.decision.risk}))}
  return json({...meta,baseline_date:baseline,progress,focus})
 }
}
module.exports={create}

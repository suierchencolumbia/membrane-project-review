
'use strict'
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http'),crypto=require('node:crypto'),{DatabaseSync}=require('node:sqlite')
const {roles,dims,weights,score}=require('./score.cjs'),base=require('./base.json'),ai=require('./analysis.cjs')
const port=+(process.env.MJ_PORT||41873),local=`127.0.0.1:${port}`,origin=process.env.MJ_ORIGIN||`http://${local}`
const dir=process.env.MJ_DIR||path.join(os.homedir(),'Library','Application Support','MembraneReviewDemo')
process.umask(0o077);fs.mkdirSync(dir,{recursive:true,mode:0o700})
const online=!!process.env.MJ_ORIGIN
const config=require('./connectors.cjs').settings(dir),flow=require('./progress.cjs')
const qcc=require('./qcc.cjs').provider(dir)
const dbPath=path.join(dir,'archive.sqlite')
const {files,profiles,names,checks}=require("./catalog.cjs")
const db=new DatabaseSync(path.join(dir,'archive.sqlite'))
db.exec('CREATE TABLE IF NOT EXISTS entries(id INTEGER PRIMARY KEY,project TEXT NOT NULL,kind TEXT,owner TEXT,created TEXT,info TEXT,original BLOB)')
db.exec('CREATE TABLE IF NOT EXISTS workspace(id INTEGER PRIMARY KEY, revision INTEGER, body TEXT); CREATE TABLE IF NOT EXISTS uploads(id INTEGER PRIMARY KEY, original BLOB)')
const managerState=()=>db.prepare('select revision,body from workspace where id=1').get()||{revision:0,body:null}

const startData=new Function('files','profiles',fs.readFileSync(path.join(__dirname,'public','engine.js'),'utf8')+'\nreturn db')(files,profiles)

const shared='@library'
const {canSee,scopeData,mergeBoard}=require('./board-scope.cjs')
const createProject=require('./intake.cjs')({db,managerState,startData,check})
const currentData=()=>JSON.parse(managerState().body||'null')||startData
function projectData(id){
 if(!id)return null
 const data=JSON.parse(managerState().body||'null')||startData
 const ws=id.startsWith('DEMO-')?data.practice:data
 check(ws,'当前项目不存在',404)
 const p=ws.pool.find(p=>p.id===id),b=ws.board.find(x=>x.id===id)
 check(p||b,'当前项目不存在，请刷新',404)
 return {id,p,b,name:(p||b).name}
}
function reviewable(obj){
 const p=obj?.p
 return !!(p&&p.verified&&!p.final&&!p.votes.length&&!obj.b&&p.q.length===(p.track==='I'?5:8)&&p.q.every(x=>x==='Y')&&p.trl>=2&&p.trl<=5&&p.track===(p.trl>3?'II':'I'))
}
function choices(obj,a){
 const list=[]
 if(!obj)return list
 const {p,b}=obj
 const ids=[]
 for(const id of ids)if(![3,4,16].includes(id)&&files[id])list.push({key:'src:'+id,name:path.basename(files[id].path)})
 for(const doc of [...(p?.extras||[]),...(b?.reports||p?.reports||[])])if(doc.upload)list.push({key:'extra:'+doc.upload,name:doc.name})
 for(const d of a.filter(t=>t.kind==='收件'))list.push({key:'doc:'+d.id,name:`${d.name} · 第 ${d.version} 版`})
 return list
}
const now=()=>new Date().toISOString()
const entries=id=>db.prepare('select id,kind,owner,created,info from entries where project=? order by id desc').all(id||'').map(x=>({...JSON.parse(x.info),id:x.id,kind:x.kind,owner:x.owner,created:x.created}))
function save(pid,kind,owner,info={},data=null){
 return Number(db.prepare('insert into entries(project,kind,owner,created,info,original) values(?,?,?,?,?,?)').run(pid,kind,owner,now(),JSON.stringify(info),data).lastInsertRowid)
}
function openGate(a){return a.find(x=>x.kind==='开评')||null}
function approved(a){return openGate(a)?.items||[]}
function currentRound(a,round){check(round&&openGate(a)?.id===round&&!a.some(x=>x.kind==='阶段撤回'&&x.round===round),'送评轮次已更新，请向经理人获取本轮入口。',409)}
function canRead(a,key){return approved(a).some(x=>x.key===key)}

const badges={经理:'项目经理人',技术:'技术评审',产业:'产业评审',投资:'投资评审',申请:'项目申报方',资方:'合作资方'}
const secretFile=path.join(dir,'manager.token')
let managerKey=online&&fs.existsSync(secretFile)?fs.readFileSync(secretFile,'utf8').trim():crypto.randomBytes(32).toString('hex')
if(!/^[a-f0-9]{64}$/.test(managerKey))throw Error('无效的登录配置')
if(online&&!fs.existsSync(secretFile))fs.writeFileSync(secretFile,managerKey,{mode:0o600,flag:'wx'})
const tokens=new Map([[managerKey,{role:'经理'}]])
const issued=new Map()
function invite(role,pid,round){
 const k=[role,pid,round].join('/')
 if(!issued.has(k)){
  const token=crypto.randomBytes(32).toString('hex')
  tokens.set(token,{role,pid,round})
  issued.set(k,origin+'/#'+token)
 }
 return issued.get(k)
}
let ttl=Date.now()+12*3600000
function check(ok,message='当前身份没有该权限',status=403){if(!ok)throw Object.assign(new Error(message),{status})}
function value(x,n=240){check(typeof x==='string'&&x.trim().length&&x.length<=n,'请完整填写，限制 '+n+' 个字符',400);return x.trim()}
const one=(v,list)=>{check(list.includes(v),'请核对选项',400);return v}
function date(v){check(typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().startsWith(v),'请核对日期',400);return v}
function activeShare(e,a){return e.kind==='发放'&&Date.parse(e.until+'T23:59:59+08:00')>=Date.now()&&!a.some(x=>x.kind==='撤回'&&x.target===e.id)}

const milestone=require('./milestone.cjs').create({check,value,date,one,roles})
function sharedFile(a,id){
 return a.find(x=>['文件下发','停止共享'].includes(x.kind)&&x.doc===id)?.kind==='文件下发'
}
function state(role,obj){
 const pid=obj?.id||'',a=entries(pid),of=k=>a.filter(x=>x.kind===k),head={role,name:badges[role],pid,project:obj?`${pid} · ${obj.name}`:''}
 if(role==='资方')return {...head,project:`${pid} · 已授权资料`,shares:a.filter(x=>activeShare(x,a)).map(({title,text,until,id})=>({title,text,until,id}))}
 const docs=of('收件').map(x=>({...x,sent:x.owner==='经理'&&sharedFile(a,x.id)}))
 if(role==='申请')return {...head,docs:docs.filter(x=>x.owner===role||x.sent).map(({text,...rest})=>rest),requests:of('补件通知').map(x=>({id:x.id,until:x.until,text:x.text,closed:a.some(v=>v.kind==='事项答复'&&v.target===x.id)}))}
 const gate=of('开评')[0],mode=gate?.mode||'consult',track=gate?.track||obj?.p?.track
 const votes=of('投票').filter(x=>x.round===gate?.id),count=votes.length
 const common={...head,topicDetail:gate?.topic,stageClosed:mode==='stage'&&milestone.closed(a,gate),items:approved(a),gate:!!gate,round:gate?.id,mode,track,dims:dims[track]||[],weights:weights[track]||[],reason:gate?.reason,briefs:gate?of('送评').filter(x=>x.round===gate.id):[]}
 if(roles.includes(role))return {...common,own:votes.find(x=>x.owner===role)}
 const ballots=mode==='score'?votes.map(x=>x.ballot):[]
 return {...common,stageRows:obj?.b?milestone.list(a):[],stageVotes:mode==='stage'&&count===3?votes:[],contestOnly:process.env.MJ_CONTEST==='1',verification:verify.status(obj,a),online,qcc:qcc.status(),config:config.status(),...flow.list(a),topics:base.topics,evidence:[],files:{},eligible:reviewable(obj),canSync:reviewable(obj)&&gate?.track===obj?.p?.track&&gate?.epoch===(obj?.p?.reviewEpoch||0),available:choices(obj,a),orgs:ai.publicOrgs,count,submitted:votes.map(x=>x.owner),ballots:count===3?ballots:[],checks:of('核验'),result:gate&&mode==='score'?score(track,ballots):null,docs,requests:of('补件通知').map(x=>({id:x.id,until:x.until,text:x.text,closed:a.some(v=>v.kind==='事项答复'&&v.target===x.id)})),notes:entries(shared),reviews:of('季报'),stages:of('阶段'),briefs:of('送评').filter(x=>x.round===gate?.id),shares:of('发放').map(x=>({...x,active:activeShare(x,a)})),memo:of('分析').slice(0,12),legacyMemo:of('历史分析'),log:a.slice(0,100).map(({owner,created,kind,id})=>({owner,created,kind,id})),
 opinions:mode==='consult'?votes.map(x=>({role:x.owner,note:x.note})):[],
 history:of('开评').slice(1).map(r=>({id:r.id,created:r.created,mode:r.mode,reason:r.reason,items:r.items,ballots:of('投票').filter(x=>x.round===r.id&&x.ballot).length===3?of('投票').filter(x=>x.round===r.id).map(x=>x.ballot):[],returned:of('投票').filter(v=>v.round===r.id).map(v=>v.owner)}))}
}



// Internal dashboard reads metadata only. Attachments keep their per-project ACLs.
function centerSummary(practice,staff){
 const data=scopeData(currentData(),staff)
 const ws=practice?data.practice:data
 const ids=new Set([...(ws?.board||[]),...(ws?.pool||[])].map(x=>x.id))
 const result={}
 for(const id of ids){
  const a=entries(id),gate=openGate(a),issued=a.filter(x=>['交办','补件通知'].includes(x.kind)),notes=flow.list(a).feed
  const docs=a.filter(x=>x.kind==='收件').map(({id,name,owner,type,created,version,target})=>({id,name,owner,type,created,version,target}))
  const tasks=issued.map(x=>{
   const reply=a.find(v=>v.kind==='事项答复'&&v.target===x.id)
   return {id:x.id,assessment:x.assessment,to:x.to||'项目方',text:x.text,until:x.until,origin:x.origin,author:x.author,created:x.created,reply,received:docs.filter(d=>d.target===x.id).length}
  })
  const signed=notes.find(x=>x.decision?.kind==='跟进确认')?.decision
  const assessments=milestone.list(a),latestReview=assessments[0]
  const outstanding=assessments.reduce((n,item)=>n+item.fixes.filter((_,i)=>!item.checks.some(c=>c.index===i&&c.verdict==='已闭环')).length,0)
  result[id]={stagePending:!!milestone.pending(a,gate),assessment:latestReview?{node:latestReview.node,result:latestReview.result,reviewed:latestReview.reviewed,outstanding}:null,tasks,docs,round:gate?.id,mode:gate?.mode,submitted:gate?a.filter(x=>x.kind==='投票'&&x.round===gate.id).map(x=>x.owner):[],drafts:notes.filter(x=>!x.decision).length,
   latest:signed?{time:signed.created,who:signed.who,next:signed.next}:null,
   evidence:notes.filter(x=>x.upload).map(({name,upload,lane,created})=>({name,upload,lane,created}))}
 }
 return {result,revision:managerState().revision}
}

function activity(staff){
 const all=scopeData(currentData(),staff)
 const ids=[...new Set([...all.board,...all.pool,...(all.practice?.pool||[]),...(all.practice?.board||[])].map(x=>x.id))]
 const counts={}
 for(const id of ids){
  const a=entries(id),gate=openGate(a)
  const count=k=>a.filter(x=>x.kind===k).length
  counts[id]={count:a.filter(x=>x.kind==='投票'&&x.round===gate?.id).length,mode:gate?.mode,docs:count('收件'),ai:count('分析'),grants:a.filter(x=>activeShare(x,a)).length,stage:a.find(x=>x.kind==='阶段')?.stage}
 }
 return counts
}


const ext=flow.inject({db,save,entries,managerState,projectData,check,value,one,settings:config,startData})
const projectAPI=require('./project-api.cjs').create({managerState,startData,entries,ext})
const verify=require('./verification.cjs').create({files,profiles,entries,save,ext,provider:qcc,projectData})
let busy=false,last=0
async function run(r,b,obj){
 const pid=obj?.id,a=entries(pid),manager=r==='经理',kind=b.action
 if(process.env.MJ_CONTEST==='1'&&['qccQuery','qccSet','qccProbe','verifyRun','lookup','configure','probe','agentGrant'].includes(kind))check(false,'赛事演示仅使用脱敏底档，不调用外部服务。',403)
 if(!['public','note','configure','probe','qccProbe','qccSet','qccList'].includes(kind))check(obj,'请先选择一个项目',400)
 const record=(k,v,blob)=>save(k==='知识'?shared:pid,k,r,v,blob)
 const findDoc=id=>a.find(x=>x.id===id&&x.kind==='收件')
 if(kind==='upload'){
  check(manager||r==='申请')
  const name=value(b.name,150).split(/[\\/]/).pop(),text=value(b.text,125000),type=one(b.type,['申报材料','合同','专利','客户回执','财报','测试记录','验证报告','评审反馈','技术报告','市场报告','任务书','整改说明','验收材料','其他'])
  check(/\.(pdf|txt|docx|pptx|xlsx|csv)$/i.test(name),'仅收带文字的 PDF、TXT、DOCX、PPTX、XLSX 和 CSV',400)
  const raw=Buffer.from(value(b.data,8500000),'base64')
  check(raw.length>0&&raw.length<=6291456,'附件最大 6 MB',400)
  const sha=crypto.createHash('sha256').update(raw).digest('hex')
  check(!a.some(x=>x.owner===r&&x.sha===sha),'本账号已提交相同内容，请核对版本。',409)
  const target=Number(b.target||0)
  if(target||b.target&&b.target!=='0')check(r==='申请'&&a.some(x=>x.kind==='补件通知'&&x.id===target)&&!a.some(x=>x.kind==='事项答复'&&x.target===target),'请刷新后选择本项目尚未完成的通知',409)
  const received=record('收件',{type,name,text,sha,target,size:raw.length,version:1+a.filter(x=>x.name===name&&x.owner===r).length},raw)
  if(manager&&b.sendNow==='on'&&b.checked===true)record('文件下发',{doc:received})
 }else if(kind==='vote'){
  check(roles.includes(r))
  currentRound(a,b.round)
  const g=openGate(a)
  check(!a.some(x=>x.kind==='投票'&&x.owner===r&&x.round===g.id),'本轮已提交',409)
  check(b.declare===true,'请确认独立意见',400)
  if(g.mode==='stage'){
   check(obj.b&&milestone.pending(a,g),'本轮评估已结束，请刷新。',409)
   record('投票',milestone.expert(g,b))
  }else if(g.mode==='consult'){
   record('投票',{round:g.id,note:value(b.note,800)})
  }else{
   check(reviewable(obj)&&g.track===obj.p.track&&g.epoch===(obj.p.reviewEpoch||0),'资格或轮次已变动，请联系项目经理重新送评。',409)
   const ds=dims[g.track]
   check(Array.isArray(b.vals)&&b.vals.length===ds.length,'请完成全部评分',400)
   const rationale=Object.fromEntries(ds.map((d,i)=>{
    const cited=g.items.find(t=>t.key===b['ref'+i])
    check(cited||b['ref'+i]==='brief','请选择本轮获授权的材料或送评说明',400)
    const reason=value(b['why'+i],450),location=value(b['loc'+i],130)
    check(reason.length>=6&&location.length>=2,'请写明引用位置及给分原因',400)
    return [d,{来源:cited?.name||'送评说明及缺证记录',位置:location,理由:reason}]
   }))
   const ballot={项目编号:pid,评审角色:r,逐项依据:rationale,评审代号:'独立评审-'+r,单项分:Object.fromEntries(ds.map((k,i)=>[k,b.vals[i]])),意见:value(b.note,800)}
   try{score(g.track,[ballot])}catch(e){check(false,e.message,400)}
   record('投票',{round:g.id,ballot})
  }
 }else{
  check(manager)
  switch(kind){
  case 'sendDocument':case 'withdrawDocument':{
   const doc=findDoc(Number(b.doc)),send=kind==='sendDocument'
   check(doc&&doc.owner==='经理'&&b.checked===true,'仅可操作本项目中心登记的文件。',400)
   check(send!==sharedFile(a,doc.id),'该文件的共享状态已经改变，请刷新。',409)
   record(send?'文件下发':'停止共享',{doc:doc.id});break
  }
  case 'stageRequest':case 'stageConfirm':case 'stageOffline':case 'stageCancel':case 'stageCheck':
   milestone.apply(obj,a,openGate(a),b,record);break
  case 'chatSuggest':{
   const question=value(b.question,1200)
   if(busy||config.status().remote)return {available:false}
   try{
    busy=true
    return await require('./chat-local.cjs').suggest(config,obj,question)
   }catch{return {available:false}}finally{busy=false}
  }
  case 'verifyFill':case 'verifyRun':case 'verifyReview':return verify.run(obj,b)
  case 'qccSet':return qcc.set(b)
  case 'qccProbe':return qcc.refresh()
  case 'qccList':return {tools:qcc.list(b.module)}
  case 'qccQuery':{
   check(!verify.isBlocked(obj),'赛事样例与演练项目只使用离线资料。')
   check(!Object.values(b.args||{}).some(v=>verify.restricted.has(require('./verification.cjs').norm(v))),'样例资料不可外查。')
   const subject=verify.status(obj,a)
   if(b.authorize==='one-manual-query'&&b.approved===true&&obj.p&&b.module==='company'&&b.tool==='get_company_registration_info'&&Object.keys(b.args||{}).length===1&&b.args?.searchKey===subject.search){
    return verify.run(obj,{action:'verifyRun',modules:['company'],version:subject.version,current:subject.current,search:subject.search,authorize:'verify:company',approved:true,requestId:crypto.randomUUID()})
   }
   const data=await qcc.query(b)
   return {id:record('外部核查',data)}
  }
  case 'configure':return config.write(b)
  case 'probe':{
   const c=config.status()
   if(c.remote) {
    check(b.consent===true,'请确认发送测试请求')
    await config.ask([{role:'user',content:'请用 JSON 回复 {"ok":true}'}],{},c.provider+'/'+c.model)
   }else check(await config.available(),'无法找到本机模型，请检查端口和模型名',503)
   return {ok:true}
  }
  case 'draft':case 'discard':case 'accept':case 'resolve':case 'agentGrant':case 'lookup':case 'evidence':return ext.action(obj,b)
  case 'gate':{
   check(b.checked===true,'请先核对项目和材料',400)
   check(openGate(a)?.id===b.round,'送评轮次已改变，请先刷新。',409)
   const mode=one(b.mode,['consult','score','stage'])
   check(!milestone.pending(a,openGate(a)),'请先确认或撤回进行中的阶段评估。',409)
   if(mode==='stage')check(obj.b,'项目建档后才可发起阶段评估。',409)
   if(mode==='score')check(reviewable(obj),'当前项目不满足正式评分条件，请先复核资格或选择材料会阅。',409)
   const options=choices(obj,a)
   const keys=new Set(Array.isArray(b.items)?b.items:[])
   const items=options.filter(x=>keys.has(x.key))
   check(keys.size===items.length,'存在不属于本项目或不可外发的文件。',400)
   record('开评',{mode,topic:mode==='stage'?milestone.subject(b):undefined,track:obj.p?.track,epoch:obj.p?.reviewEpoch||0,items,reason:value(b.reason,1200)})
   break}
  case 'brief':{
   currentRound(a,b.round)
   check(!a.some(x=>x.kind==='投票'&&x.round===b.round),'已经收到意见，需开启新一轮',409)
   record('送评',{text:value(b.text,1200),round:b.round});break}

  case 'check':{
   const doc=findDoc(b.doc)
   check(doc&&['合同','专利'].includes(doc.type),'请选择合同或专利原件',400)
   record('核验',{doc:doc.id,parties:value(b.parties),scope:value(b.scope,600),basis:value(b.basis,500),status:one(b.status,['待核验','待补证','复核完成']),next:value(b.next),until:date(b.until)})
   break}
  case 'delegate':{
   const to=one(b.to,['项目方','中心主任','内部跟进'])
   const task={to,text:value(b.text,600),until:date(b.until),author:value(b.author,60),origin:b.origin&&obj.b?.need===b.origin?b.origin:''}
   check(!a.some(x=>x.text===task.text&&(x.to||'项目方')===to&&['交办','补件通知'].includes(x.kind)&&!a.some(y=>y.kind==='事项答复'&&y.target===x.id)),'本项目已有相同的待办事项',409)
   return {id:record(to==='项目方'?'补件通知':'交办',task)}
  }
  case 'respond':{
   const target=Number(b.target),item=a.find(x=>['交办','补件通知'].includes(x.kind)&&x.id===target)
   check(item&&!a.some(x=>x.kind==='事项答复'&&x.target===target),'事项不存在或已处理，请刷新',409)
   check(!item.assessment||b.outcome==='取消','请到阶段评估复核整改，完成后关联通知将同步关闭。',409)
   const outcome=one(b.outcome,item.to==='中心主任'?['同意','调整方案','暂缓']:['已完成','取消'])
   return {id:record('事项答复',{target,outcome,reason:value(b.reason,600),author:value(b.author,60)})}
  }
  case 'request':record('补件通知',{text:value(b.text,600),until:date(b.until)});break
  case 'publish':{
   const until=date(b.until)
   check(Date.parse(until+'T23:59:59+08:00')>Date.now()&&b.approved===true,'请核对有效期和对外范围',400)
   record('发放',{title:value(b.title,80),text:value(b.text,2000),until});break}
  case 'revoke':check(a.some(x=>x.id===b.id&&activeShare(x,a)),'授权已失效',409);record('撤回',{target:b.id});break
  case 'stage':record('阶段',{stage:one(b.stage,['未投资','投前评估','已投资','已退出']),why:value(b.why,500)});break
  case 'quarter':check(a.find(x=>x.kind==='阶段')?.stage==='已投资','先单独登记已投资状态',409)
   check(/^\d{4}-Q[1-4]$/.test(b.q),'请按 2027-Q1 的格式填写季度',400)
   record('季报',{q:b.q,cash:value(b.cash),test:value(b.test),clients:value(b.clients),patent:value(b.patent),next:value(b.next),until:date(b.until)});break
  case 'note':check(base.topics[b.topic]&&Number.isInteger(b.topic)&&b.approved===true,'请核实来源和适用范围',400);record('知识',{topic:b.topic,source:value(b.source),text:value(b.text,320)});break
  case 'public':{
   check(Number.isInteger(b.index)&&b.index>=0&&b.index<(b.type==='paper'?6:4),'请使用公开选项',400)
   check(Date.now()-last>1200,'间隔一秒后再查询',429);last=Date.now()
   try{return await ai.publicSearch(b.type,b.index)}catch{check(false,'查询暂时失败，无法据此判断主体或技术。稍后可重试。',502)}break}
  case 'analysis':{
   check(!busy,'本机正在分析，请稍后再试',409)
   const d=b.doc?findDoc(b.doc):b.snippet?{name:value(b.topicName,160),type:'申报材料',text:value(b.snippet,125000)}:null
   if(b.doc||b.snippet)check(d,'未找到材料',404)
   else check(false,'请选择本项目材料',400)
   check(await config.available(),'本机模型未启动，请用启动脚本重新运行',503)
   try{busy=true
    const data=await ai.analyse(b.mode,d?{...d,kind:d.type}:null,entries(shared),config,b.consent)
    const id=record('分析',{data,doc:d?.id||null,title:d?.name||''})
    return {id}
   }catch(e){check(false,'本轮分析未完成，请检查模型或缩短材料。'+e.message.slice(0,90),502)}finally{busy=false}
   break}
  default:check(false,'无此操作',404)
  }
 }
 return {ok:true}
}


const root=path.join(__dirname,'public')
const assets=['stage-review.js','center.js','center.css','assistant.css','assistant.js','verification.js','verification.css','start.js','records.js','records.css','voice-license.txt','extensions.js','extensions.css','voice/worker.js','voice/vosk.js','voice/cn-model.tar.gz','index.html','layout.css','projects.css','projects.js','suite.css','view.js','home.js','board.js','engine.js','intake.js','ui.js','review.js','desk.js','style.css','work.js','importer.js','cross.js','fresh.js','polish.css','icon.svg','lib/jszip.min.js','lib/pdf.js','lib/pdf.worker.js']
const server=http.createServer(async(req,res)=>{
 res.setHeader('Content-Security-Policy',"default-src 'self'; base-uri 'none'; frame-ancestors 'none'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; worker-src 'self' blob:; media-src 'self' blob:; connect-src 'self' blob:; object-src 'none'; form-action 'none'")
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('Cache-Control','no-store')
 const json=(x,status=200)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(x))}
 try{
  check(req.headers.host===local&&(!req.headers.origin||req.headers.origin===origin))
  const url=req.url,asset=url==='/'?'index.html':url.slice(1)
  if(req.method==='GET'&&assets.includes(asset)){
   if(['center.js','assistant.js','engine.js','intake.js','ui.js','review.js','board.js','home.js','projects.js','fresh.js','records.js','stage-review.js','work.js','desk.js'].includes(asset)){
    const account=tokens.get(req.headers.authorization?.replace(/^Bearer /,''))
    check(account&&(account.role==='经理'||['stage-review.js','work.js','desk.js'].includes(asset)),'请使用授权入口',401)
   }
   if(asset.startsWith('voice/')){
    if(asset==='voice/worker.js')res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self' 'unsafe-eval'; connect-src 'self' blob: data:")
    const fp=path.join(root,asset);check(fs.existsSync(fp),'此版本未安装离线语音包',404)
    res.writeHead(200,{'Content-Type':asset.endsWith('.js')?'text/javascript':'application/octet-stream','Cache-Control':'private, max-age=86400','Content-Length':fs.statSync(fp).size})
    return fs.createReadStream(fp).pipe(res)
   }
   const body=fs.readFileSync(path.join(root,asset))
   res.writeHead(200,{'Content-Type':{'.svg':'image/svg+xml','.png':'image/png','.js':'text/javascript; charset=utf-8','.html':'text/html; charset=utf-8','.txt':'text/plain; charset=utf-8','.css':'text/css'}[path.extname(asset)]});res.end(body);return
  }
  if(url==='/favicon.ico'){res.writeHead(204);res.end();return}
  if(/^\/mcp\/[a-zA-Z0-9_-]{1,80}$/.test(url)){
   check(req.method==='POST','仅支持 Streamable HTTP POST',405)
   let chunk=[],size=0
   for await(const c of req){size+=c.length;check(size<=32768,'请求过大',413);chunk.push(c)}
   const result=await ext.mcp(url.split('/')[2],req.headers.authorization?.match(/^Bearer ([a-f0-9]{64})$/)?.[1]||'',JSON.parse(Buffer.concat(chunk).toString()))
   if(!result){res.writeHead(202);return res.end()}
   return json(result)
  }
  const user=tokens.get(req.headers.authorization?.replace(/^Bearer /,''))
  check(user&&(Date.now()<ttl||online&&user.role==='经理'),'请从本次启动生成的工作台重新进入。',401)
  // The shared demonstration login may switch perspectives. A personal
  // link is bound to its named manager regardless of browser headers.
  const staff=user.staff||''
  const actor=staff||(user.role==='经理'?decodeURIComponent(req.headers['x-board-manager']||''):'')
  if(url.startsWith('/api/v1/')||url.split('?')[0]==='/openapi.json'){
   check(user.role==='经理')
   return await projectAPI(req,json,actor,staff)
  }
  const r=user.role,requested=req.headers['x-project']
  if(r!=='经理'&&requested)check(requested===user.pid)
  const pid=user.pid||requested||'',obj=projectData(pid)
  if(obj&&actor&&(staff||obj.b))check(canSee(obj.p,obj.b,actor),'请打开自己负责的项目。')
  const a=entries(pid)
  if(roles.includes(r))currentRound(a,user.round)
  if(/^\/demo\/[0-3]$/.test(url)&&req.method==='GET'){
   check(r==='经理')
   const name=['01_水性阻隔膜项目BP.pptx','02_年度财务预测与生产底稿.xlsx','03_客户签收回执.txt','04_融资条款摘要.txt'][+url.at(-1)]
   res.writeHead(200,{'Content-Type':'application/octet-stream'})
   return res.end(fs.readFileSync(path.join(__dirname,'交叉核查演练','来件',name)))
  }
  if(url==='/manager-link'&&req.method==='POST'){
   check(r==='经理'&&!staff&&!actor)
   const body=[];let size=0
   for await(const part of req){size+=part.length;check(size<=1024,'请只选择一名经理。',413);body.push(part)}
   const name=value(JSON.parse(Buffer.concat(body).toString()).name,80)
   const data=currentData()
   check((process.env.MJ_MANAGERS||'').split(/[,，]/).some(n=>n.trim()===name)||data.board.some(x=>x.owner===name)||data.pool.some(x=>x.coordinator===name),'没有找到该项目经理。',404)
   const t=crypto.randomBytes(32).toString('hex')
   tokens.set(t,{role:'经理',staff:name})
   return json({url:origin+'/#'+t,until:ttl})
  }
  if(url==='/project-intake'&&req.method==='POST'){
   check(r==='经理'&&req.headers['content-type']==='application/json')
   let chunks=[],size=0
   for await(const chunk of req){size+=chunk.length;check(size<=30000000,'材料过大，请分批提交。',413);chunks.push(chunk)}
   const payload=JSON.parse(Buffer.concat(chunks).toString())
   const result=createProject(payload,staff)
   if(!result.repeated&&!payload.practice&&payload.sourceMode==='real'){
    void verify.onIntake(result.id,payload.requestId).catch(()=>console.warn('Auto verification interrupted',result.id))
   }
   return json({...result,data:scopeData(result.data,staff)})
  }
  if(url==='/verification'&&req.method==='GET'){check(r==='经理'&&obj);return json(verify.status(obj,a))}
  if((url==='/center'||url==='/center-practice')&&req.method==='GET'){check(r==='经理');return json(centerSummary(url==='/center-practice',staff))}
  if(url==='/activity'&&req.method==='GET'){check(r==='经理');return json(activity(staff))}
  if(url==='/catalog'&&req.method==='GET'){
   if(r==='经理'){
    const state=managerState()
    if(staff)state.body=JSON.stringify(scopeData(currentData(),staff))
    return json({files,profiles,names,checks,managerState:state,staffManager:staff,managerRoster:staff?[staff]:(process.env.MJ_MANAGERS||'').split(/[,，]/).map(s=>s.trim()).filter(Boolean)})
   }
   check(roles.includes(r))
   return json({files:Object.fromEntries(approved(a).filter(x=>x.key.startsWith('src:')).map(x=>{const i=x.key.slice(4);return [i,files[i]]}))})
  }
  if(url==='/original'&&req.method==='POST'){
   check(r==='经理')
   const parts=[];let length=0
   for await(const chunk of req){length+=chunk.length;check(length<=26214400,'请上传 25 MB 以内的材料',413);parts.push(chunk)}
   check(length>0,'空文件无法归档',400)
   const v=db.prepare('insert into uploads(original) values(?)').run(Buffer.concat(parts))
   return json({id:Number(v.lastInsertRowid)})
  }
  if(/^\/original\/\d+$/.test(url)&&req.method==='GET'){
   check(r==='经理'||roles.includes(r)&&canRead(a,'extra:'+url.split('/')[2]))
   if(staff){
    const ws=scopeData(currentData(),staff),key=+url.split('/')[2]
    check([...ws.pool,...ws.board].some(x=>[...(x.extras||[]),...(x.reports||[])].some(y=>y.upload===key)||flow.list(entries(x.id)).feed.some(y=>y.upload===key)))
   }
   const x=db.prepare('select original from uploads where id=?').get(Number(url.split('/')[2]))
   check(x,'原件未找到',404)
   res.writeHead(200,{'Content-Type':'application/octet-stream'});return res.end(x.original)
  }
  if(url==='/snapshot'&&req.method==='POST'){
   check(r==='经理')
   const parts=[];let length=0
   for await(const chunk of req){length+=chunk.length;check(length<=30000000,'档案过大，请联系管理员',413);parts.push(chunk)}
   let {revision,data}=JSON.parse(Buffer.concat(parts).toString())
   check(Array.isArray(data.pool)&&Array.isArray(data.board),'不完整的工作记录',400)
   const prev=JSON.parse(managerState().body||'null')
   check(managerState().revision===revision,'另一页已经更新过项目，本页改动未保存。请刷新本页再录入。',409)
   data=mergeBoard(prev||startData,data,staff,actor,check)
   if(prev?.dataVersion==='full-v10'){
    check(data.dataVersion===prev.dataVersion&&prev.pool.every(p=>data.pool.some(t=>t.id===p.id))&&prev.board.every(p=>data.board.some(t=>t.id===p.id)),'档案已更新，请刷新页面。',409)
    if(prev.practice)check(data.practice&&prev.practice.pool.every(p=>data.practice.pool.some(t=>t.id===p.id)),'演练项目需独立保存。',409)
   }
   db.prepare('insert or replace into workspace(id,revision,body) values(1,?,?)').run(revision+1,JSON.stringify(data))
   return json({revision:revision+1})
  }
  if(url==='/roles'&&req.method==='GET'){
   check(r==='经理')
   check(obj,'请先选择项目',400)
   const g=openGate(a)
   const options=[...(g&&(g.mode!=='stage'||milestone.pending(a,g))?roles:[]),'申请','资方']
   return json(options.map(role=>({role,name:badges[role],url:invite(role,pid,roles.includes(role)?g.id:null),round:roles.includes(role)?g.id:null})))
  }
  if(/^\/(raw|read)\/\d+$/.test(url)&&req.method==='GET'){
   const [,how,index]=url.split('/'),i=Number(index),entry=files[i]
   check(entry&&(r==='经理'||roles.includes(r)&&canRead(a,'src:'+i)))
   const ext=how==='read'?'pdf':path.extname(entry.path).slice(1)
   const fp=path.join(__dirname,'sources',`${i}.${ext}`)
   check(fs.existsSync(fp),'无此格式预览',404)
   res.writeHead(200,{'Content-Type':'application/octet-stream'})
   return fs.createReadStream(fp).pipe(res)
  }

  if(req.method==='GET'&&url==='/state')return json({...state(r,obj),model:r==='经理'&&await config.available()})
  if(req.method==='GET'&&/^\/file\/[0-9]+$/.test(url)){
   const row=db.prepare("select info,owner,original from entries where kind='收件' and project=? and id=?").get(pid,Number(url.split('/')[2]))
   check(row&&(r==='经理'||r==='申请'&&(row.owner==='申请'||sharedFile(a,Number(url.split('/')[2])))||roles.includes(r)&&canRead(a,'doc:'+url.split('/')[2])))
   res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Disposition':`attachment; filename*=UTF-8''${encodeURIComponent(JSON.parse(row.info).name)}`});return res.end(row.original)
  }
  check(req.method==='POST'&&url==='/action'&&req.headers['content-type']==='application/json','请求无效',400)
  let buf=[],size=0
  for await(const chunk of req){size+=chunk.length;check(size<=10000000,'文件过大',413);buf.push(chunk)}
  const payload=JSON.parse(Buffer.concat(buf).toString())
  const live=projectData(pid)
  if(live&&actor&&(staff||live.b))check(canSee(live.p,live.b,actor),'该项目的分工已改变，请刷新。')
  if(staff)check(!['configure','qccSet','agentGrant'].includes(payload.action),'请由中心管理员配置。')
  try{return json(await run(r,payload,live))}catch(e){if(!e.status&&['lookup','probe','qccQuery','qccProbe'].includes(payload.action))check(false,'外部服务暂不可用，请检查接口和网络。未形成核验结论。',502);throw e}
 }catch(e){json({error:e.status?e.message:'请求未完成，请核实文件与本机服务。',...e.apiDetails},e.status||(/^\/(api\/v1\/|openapi\.json)/.test(req.url)?500:400))}
})
server.on('error',e=>{console.error(e.code==='EADDRINUSE'?'本机服务已运行，请打开角色入口。':'启动失败 '+e.message);process.exit(1)})
server.listen(port,'127.0.0.1',()=>{
 console.log('上海湾区先进膜材概念验证中心 已启动，在工作台选择项目后可打开专属身份入口。')
 const launch=path.join(dir,'打开工作台.html')
 console.log('请在浏览器打开本机入口文件 '+launch)
 function writeEntry(){
 const url=origin+'/#'+managerKey
 fs.writeFileSync(launch,'<!doctype html><meta charset="utf-8"><meta name="referrer" content="no-referrer"><meta http-equiv="refresh" content="0;url='+url+'"><a href="'+url+'">进入项目经理工作台</a>',{mode:0o600})
 }
 writeEntry()
 setInterval(()=>{
 tokens.clear();issued.clear()
 if(!online)managerKey=crypto.randomBytes(32).toString('hex')
 tokens.set(managerKey,{role:'经理'});ttl=Date.now()+12*3600000
 writeEntry()
 },12*3600000).unref()
 if(process.env.MJ_OPEN==='1')require('node:child_process').spawn('open',[launch])
})


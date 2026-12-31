'use strict'
const crypto=require('node:crypto')
const free=require('./free.cjs')
const {error}=require('./connectors.cjs')
const digest=s=>crypto.createHash('sha256').update(s).digest('hex')
const lanes={report:'验证报告',tech:'技术报告',market:'市场报告',talk:'沟通跟进'}
const opts=['阶段报告已收','编制中','待复测','待评审','已交付','已归档','待核对','未开始']
function extract(text,lane,pid){
 const ids=text.match(/MN-\d{4}-\d{3,}/gi)||[]
 if(ids.some(v=>v.toUpperCase()!==pid))throw error('材料含其他项目编号，请确认归属后分开提交。')
 const lines=text.split(/\n+/).map(x=>x.trim()).filter(Boolean)
 const rules={tech:/指标|技术|检测|实测|标准|测试|厚度|压力|批次|良率|透过|雾度|强度|温度|复测|验证结果|合格|MPa|μm|[≤≥]/i,market:/市场|客户|合同|试用|签收|采购|订单|回款|销售|终端|验收|意向|送样|复购/,talk:/沟通|完成|本周|确定|结论|约定|提出|进展|安排|进度|会议|交付/}
 const find=(re,n)=>lines.filter(s=>re.test(s)).slice(0,n).map(s=>s.slice(0,280))
 const hits=find(rules[lane],6),risk=find(/未|缺|暂停|待核|不达|低于|超出|超限|争议|延期|延迟|异常|失败|不合格|风险|复测|卡点|疑点|不构成|尚无/,4)
 if(lane==='market'&&/签收|送样|试用/.test(text)&&!/(已签订采购|已回款|正式订单号)/.test(text))risk.push('需核实采购凭证，送样或试用记录不能单独证明成交。')
 return {result:(hits.length||lane!=='talk'?hits:lines.slice(0,4)).join('\n').slice(0,1750),risk:risk.join('\n').slice(0,900),next:find(/下一步|负责|跟进|截至|截止|下周|计划|安排|之前|补交|补充|复测|需在|将于/,2).join('\n').slice(0,460)}
}
const active=a=>{const grant=a.find(x=>['Agent授权','Agent撤回'].includes(x.kind));return grant?.kind==='Agent授权'&&Date.parse(grant.expires)>Date.now()?grant:null}
function list(a){
 const events=a.filter(x=>x.kind==='跟进确认'||x.kind==='退回草稿')
 const feed=a.filter(x=>x.kind==='跟进草稿').map(({text,...x})=>({...x,decision:events.find(v=>v.draft===x.id),resolved:a.find(v=>v.kind==='疑点处理'&&v.draft===x.id)}))
 const grant=active(a)
 return {feed,lookups:a.filter(x=>x.kind==='外部核查').slice(0,20),agent:grant?{expires:grant.expires,publicData:grant.publicData,summary:grant.summary}:null}
}
function inject({db,save,entries,managerState,projectData,check,value,one,settings,startData}){
 const record=(pid,k,v,actor='经理')=>save(pid,k,actor,v)
 function draft(pid,b,actor='经理'){
  const lane=actor==='经理'?one(b.lane,Object.keys(lanes)):'talk',text=value(b.text,100000),name=value(b.name,170)
  const upload=actor==='经理'?b.upload:null
  if(upload)check(db.prepare('SELECT id FROM uploads WHERE id=?').get(upload),'原件不存在',400)
  const x={lane,name,text,upload:upload||null,...extract(text,lane==='report'?'tech':lane,pid)}
  if(lane==='report'){
   const market=extract(text,'market',pid)
   x.tech=x.result;x.market=market.result;x.risk=market.risk
   x.result=[x.tech,x.market].filter(Boolean).join('\n')
  }
  if(b.receipt&&actor==='经理'){
   const doc=entries(pid).find(z=>z.kind==='收件'&&z.id===Number(b.receipt))
   check(doc&&doc.type===lanes[lane]&&!upload,'请核实原件和报告类别',400)
   x.receipt=doc.id;x.originalName=doc.name
  }
  return {id:record(pid,'跟进草稿',x,actor)}
 }
 async function action(obj,b){
  const pid=obj.id,a=entries(pid),feed=list(a).feed
  if(b.action==='lookup'){
   check(b.approved===true,'请确认公开检索词',400)
   const data=await free.lookup(b)
   const alerts=free.compare(data,obj.p)
   const id=record(pid,'外部核查',{...data,alerts})
   return {id}
  }
  if(b.action==='agentGrant'){
   if(b.clear){record(pid,'Agent撤回',{});return {ok:true}}
   const token=crypto.randomBytes(32).toString('hex')
   record(pid,'Agent授权',{sha:digest(token),publicData:b.publicData===true,summary:value(b.summary,1800),expires:new Date(Date.now()+7*86400000).toISOString()})
   return {token}
  }
  if(b.action==='draft')return draft(pid,b)
  const d=feed.find(x=>x.id===b.draft)
  check(d,'草稿不属于当前项目',404)
  if(b.action==='evidence')return {text:a.find(x=>x.id===d.id).text}
  if(b.action==='resolve'){
   check(d.decision?.kind==='跟进确认'&&d.decision.risk&&!d.resolved,'请核对疑点状态',409)
   record(pid,'疑点处理',{draft:d.id,note:value(b.note,600),who:value(b.who,60)});return {ok:true}
  }
  check(!d.decision,'此草稿已处理，请刷新',409)
  if(b.action==='discard'){record(pid,'退回草稿',{draft:d.id});return {ok:true}}
  check(b.action==='accept'&&b.approved===true,'请逐项确认',400)
  const ws=managerState()
  check(ws.revision===b.revision,'项目已由另一页面更新，请刷新后重新核对。',409)
  const body=ws.body?JSON.parse(ws.body):structuredClone(startData)
  const scope=pid.startsWith('DEMO-')?body.practice:body
  const board=scope.board.find(x=>x.id===pid),target=board||scope.pool.find(x=>x.id===pid)
  const lane=d.lane,isTalk=lane==='talk',field=isTalk?'progress':lane==='tech'?'tr':'mr'
  const report=lane==='report'
  const data={draft:d.id,who:value(b.who,60),result:report?'':value(b.result,2000),risk:b.risk?value(b.risk,1000):'',next:b.next?value(b.next,500):'',before:target[field]||'',oldStatus:target[lane]||''}
  if(report){
   const title={tech:'技术验证',market:'市场验证'}
   const keys=Object.keys(title).filter(k=>b['include_'+k]==='on')
   check(keys.length,'请至少勾选一项有报告依据的内容。',400)
   data.parts=keys.map(k=>{
    const key=k==='tech'?'tr':'mr'
    const item={key:k,before:target[key]||'',oldStatus:target[k]||'',result:value(b[k],2000),status:one(b[k+'Status'],opts)}
    target[k]=item.status
    target[key]=item.result+'\n〔'+d.name+' · '+data.who+' 核对〕'
    return item
   })
   const describe=k=>data.parts.map(p=>title[p.key]+' · '+(p[k]||'无')).join('\n')
   data.result=describe('result');data.before=describe('before');data.status=describe('status');data.oldStatus=describe('oldStatus')
  }
  if(!isTalk){
   if(!report){data.status=one(b.status,opts);target[lane]=data.status}
   if(d.upload){target.reports??=[];if(!target.reports.some(f=>f.upload===d.upload))target.reports.push({name:d.name,upload:d.upload})}
  }
  if(!report)target[field]=data.result+'\n〔'+d.name+' · '+data.who+' 核对〕'
  target.history??=[];target.history.unshift(new Date().toLocaleString('zh-CN',{timeZone:'Asia/Shanghai'})+' · '+data.who+' 确认'+lanes[lane]+'《'+d.name+'》'+(data.risk?' · 新增疑点':''))
  db.exec('BEGIN IMMEDIATE')
  try{
   check(managerState().revision===ws.revision,'进度已更新',409)
   db.prepare('insert or replace into workspace(id,revision,body) values(1,?,?)').run(ws.revision+1,JSON.stringify(body))
   record(pid,'跟进确认',data)
   db.exec('COMMIT')
  }catch(e){db.exec('ROLLBACK');throw e}
  return {revision:ws.revision+1,item:target,board:!!board}
 }
 const throttle=new Map()
 async function mcp(pid,bearer,msg){
  const grant=active(entries(pid))
  check(grant&&digest(bearer)===grant.sha,'授权无效或已撤回',401)
  const {method,params,id}=msg
  const ok=result=>({jsonrpc:'2.0',id,result})
  if(method==='notifications/initialized')return null
  if(method==='initialize')return ok({protocolVersion:['2025-03-26','2025-06-18','2025-11-25'].includes(params?.protocolVersion)?params.protocolVersion:'2025-06-18',capabilities:{tools:{}},serverInfo:{name:'membrane-project',version:'2.0'}})
  if(method==='ping')return ok({})
  if(method==='tools/list')return ok({tools:[...(grant.publicData?[free.tool]:[]),
   {name:'project_brief',description:'仅读取经理人授权摘要',inputSchema:{type:'object',properties:{},additionalProperties:false}},
   {name:'propose_update',description:'创建跟进草稿，须经人工确认',inputSchema:{type:'object',properties:{name:{type:'string',maxLength:170},text:{type:'string',maxLength:5000}},required:['name','text'],additionalProperties:false}}
  ]})
  if(method==='tools/call'){
   projectData(pid)
   const reply=text=>ok({content:[{type:'text',text}]})
   if(params?.name==='project_brief')return reply(grant.summary)
   if(params?.name==='public_records'&&grant.publicData){
    check(Date.now()-(throttle.get(pid)||0)>6000,'请稍后再查询',429)
    throttle.set(pid,Date.now())
    return reply(JSON.stringify(await free.lookup(params.arguments||{})))
   }
   if(params?.name==='propose_update'){
    const x=params.arguments||{};value(x.text,5000)
    check(entries(pid).filter(t=>t.owner==='企业 Agent'&&Date.now()-Date.parse(t.created)<86400000).length<60,'今日建议已达上限',429)
    return reply('已生成待审核草稿 '+draft(pid,x,'企业 Agent').id)
   }
  }
  return {jsonrpc:'2.0',id,error:{code:-32601,message:'不支持此操作'}}
 }
 function submitMinutes(pid,b,attachment,dryRun){
  const text=value(b.text,100000),name=value(b.name,170)
  if(dryRun){extract(text,'talk',pid);return {id:null,upload:null}}
  if(!attachment)return {...draft(pid,{lane:'talk',text,name}),upload:null}
  db.exec('BEGIN IMMEDIATE')
  try{
   const upload=Number(db.prepare('insert into uploads(original) values(?)').run(attachment).lastInsertRowid)
   const result=draft(pid,{lane:'talk',text,name,upload})
   db.exec('COMMIT')
   return {...result,upload}
  }catch(e){db.exec('ROLLBACK');throw e}
 }
 return {action,mcp,submitMinutes}
}
module.exports={inject,list,extract}

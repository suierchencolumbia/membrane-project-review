
'use strict'
const {createHash}=require('node:crypto')
const {error}=require('./connectors.cjs')
const norm=v=>String(v??'').normalize('NFKC').toUpperCase().replace(/\s+/g,'')
const codeOk=v=>/^[0-9A-Z]{18}$/.test(norm(v))&&!/^DEMO/.test(norm(v))
const types={
 company:['get_company_registration_info','工商登记'],
 risk:['get_judicial_documents','司法裁判文书'],
 ipr:['get_patent_info','有效专利']
}
function walk(data,fn,depth=0){
 if(depth>9||!data)return
 if(typeof data==='string'){
  if(/^\s*[\[{]/.test(data))try{walk(JSON.parse(data),fn,depth+1);return}catch{}
  if(/企业名称|统一社会信用代码/.test(data)){
   const rows={}
   for(const line of data.split(/\n/)){
    const m=line.replace(/[*`]/g,'').match(/(?:^|[|\s-])(企业名称|公司名称|统一社会信用代码|法定代表人|登记状态)\s*[:：|]\s*([^|，；\n]{1,110})/)
    if(m)rows[m[1]]=m[2].trim()
   }
   if(rows.企业名称||rows.公司名称||rows.统一社会信用代码)fn(rows)
  }
  return
 }
 if(typeof data!=='object')return
 if(!Array.isArray(data))fn(data)
 for(const [k,v] of Object.entries(data)){
  if(/^(args|params|input|request|searchkey|请求参数|检索条件)$/i.test(k))continue
  if(typeof v==='object'||(typeof v==='string'&&(Array.isArray(data)||/^(content|text|data|result|正文)$/i.test(k))))walk(v,fn,depth+1)
 }
}
function read(r,...keys){
 for(const target of keys){
  const key=Object.keys(r).find(k=>norm(k).replaceAll('_','')===norm(target).replaceAll('_',''))
  if(key&&['string','number'].includes(typeof r[key])&&String(r[key]).trim())return String(r[key]).trim().slice(0,220)
 }
 return ''
}
function registration(input,expected){
 const rows=[]
 walk(input,r=>{
  const code=read(r,'统一社会信用代码','统一信用代码','信用代码','creditCode','unifiedSocialCreditCode','uscc')
  const org=read(r,'企业名称','公司名称','主体名称','companyName','enterpriseName')||(code?read(r,'name'):'')
  if(!org&&!code)return
  const item={org,code,legal:read(r,'法定代表人','法定代表人姓名','operName','legalPersonName'),status:read(r,'登记状态','经营状态','企业状态','status','regStatus')}
  if(!rows.some(x=>x.org===org&&x.code===code))rows.push(item)
 })
 const precise=codeOk(expected.code)?rows.filter(x=>norm(x.code)===norm(expected.code)):[]
 const pick=precise.length===1?precise[0]:rows.length===1?rows[0]:null
 if(!pick)return {state:'unknown',title:rows.length?'多个候选主体':'未取得可核对的登记字段',advice:rows.length?'请按信用代码复核候选，不合并不同公司。':'请核对原始返回，补登记证明或换公开来源。未匹配不代表企业不存在。'}
 const org=pick.org&&expected.org?(norm(pick.org)===norm(expected.org)?'相同':'不同'):'缺字段'
 const code=codeOk(pick.code)&&codeOk(expected.code)?(norm(pick.code)===norm(expected.code)?'相同':'不同'):'缺字段'
 const conflict=org==='不同'||code==='不同'
 const matched=org==='相同'&&code==='相同'
 let advice=code==='不同'?'请暂停归属，核查录入、同名企业或母子公司。':org==='不同'?'核对曾用名、工商变更日期及签署时点。':matched?'请再核对登记状态、来源和日期，字段相符仅说明名称和代码一致。':'请补齐法定全称和 18 位信用代码，再核对原始登记资料。'
 if(/注销|吊销|迁出|撤销|清算|异常/.test(pick.status))advice+=' 登记状态需重点核实。'
 return {pick,org,code,state:conflict?'conflict':matched?'match':'unknown',title:conflict?'主体信息有差异':matched?'名称与代码一致':'主体信息不全',advice}
}
function lineItems(input,k,p){
 const list=[],seen=new Set(),patents=[...new Set((p.extras||[]).flatMap(a=>String(a.text||'').toUpperCase().match(/(?:CN|WO|EP|US)\s*\d{6,13}[ABU]?\d?/g)||[]).map(norm))].slice(0,15)
 walk(input,r=>{
  const ref=k==='risk'?read(r,'案号','案件编号','caseNo','caseNumber','文书编号'):read(r,'专利号','公开号','申请公布号','授权公告号','申请号','patentNo','applicationNumber','publicationNumber')
  const title=k==='risk'?read(r,'案件名称','案由','标题','文书标题','caseName','title'):read(r,'专利名称','发明名称','patentName','title')
  if(!ref&&!title)return
  const who=k==='risk'?read(r,'当事人角色','案件身份','角色','诉讼地位','role'):read(r,'专利权人','当前权利人','权利人','patentee')
  const issue=k==='risk'?read(r,'裁判结果','判决结果','结案方式','result'):read(r,'专利状态','法律状态','status')
  if(seen.has(ref||title))return
  seen.add(ref||title)
  list.push({ref,title,who,issue,ownerCheck:k==='ipr'&&who&&p.org?(norm(who)===norm(p.org)?'权利人字段一致':'权利人字段不同，请核共有、转让或实施许可。'):'',referenced:k==='ipr'&&!!ref&&patents.includes(norm(ref))})
 })
 const advice=k==='risk'?'按案号区分原告、被告与执行身份，再查结案或撤诉情况。涉诉本身不能表明违规。':'仅对照本次返回的有效专利。申请人与现权利人需分开，未命中不能断定没有专利。'
 return {title:list.length?'本次识别 '+list.length+' 条线索':'未识别到可用明细',advice,items:list.slice(0,12),patents:k==='ipr'?patents:[]}
}
function create({files,profiles,entries,save,ext,provider,projectData}){
 const restricted=new Set()
 for(const x of profiles||[]){
  const rows=files[x.reg]?.rows||{}
  for(const line of Object.values(rows)){
   const m=line.match(/统一社会信用代码[：:\s]+([0-9A-Z]{18})/)
   if(m)restricted.add(norm(m[1]))
   const n=line.match(/企业名称[：:\s]+([^\s|｜]+)/)
   if(n)restricted.add(norm(n[1]))
  }
 }
 const stamp=p=>createHash('sha256').update(JSON.stringify([p.id,p.org,p.code,p.extras?.map(x=>[x.upload,x.sha])])).digest('hex')
 const sample=p=>!!(process.env.MJ_CONTEST==='1'||p?.sourceMode==='contest'||p?.key||
  /模拟|虚构|彩排|演练|虚拟|脱敏|样例|测试集|黑客松|仅供比赛|赛事专用|\bDEMO\b/i.test([p?.name,p?.org,p?.code,...(p?.extras||[]).map(d=>d.name+' '+d.text)].join(' '))||p?.id?.startsWith('DEMO-')||/模拟|演练|虚构|彩排|样例企业|^DEMO/i.test((p?.code||'')+' '+(p?.org||''))||restricted.has(norm(p?.org))||restricted.has(norm(p?.code)))
 const isBlocked=obj=>sample(obj.p||obj.b)
 function local(p){
  const rows=files[p.reg]?.rows||{}
  const pair=Object.entries(rows).find(([k,t])=>/统一社会信用代码/.test(t)&&/企业名称/.test(t))
  if(!pair)return null
  const code=pair[1].match(/统一社会信用代码[：:\s]+([0-9A-Z]{18})/)?.[1]
  const org=pair[1].match(/企业名称[：:\s]+([^\s|｜]+)/)?.[1]
  return {...registration([{企业名称:org,统一社会信用代码:code}],p),ref:p.reg,line:pair[0]}
 }
 const running=new Set(),queued=new Set()
 let queue=Promise.resolve()
 function status(obj,a=entries(obj?.id)){
  if(!obj)return null
  const base=obj.p||obj.b,extra=a.find(x=>x.kind==='主体补录'&&x.org===base.org)
  const supplement=!codeOk(base.code)&&extra?extra:null
  const p=supplement?{...base,code:supplement.code}:base
  const version=stamp(p),blocked=isBlocked(obj)||sample(p),rows=a.filter(x=>x.kind==='外部核查'&&x.verification)
  const relevant=rows.filter(x=>x.version===version)
  const company=relevant.find(x=>x.module==='company')
  const parts=Object.fromEntries(Object.keys(types).map(k=>{
   const t=k==='company'?company:relevant.find(x=>x.module===k&&x.parent===company?.id)
   return [k,t&&{id:t.id,created:t.created,source:t.source,...t.verification}]
  }))
  const current=Object.values(parts).filter(Boolean).map(x=>x.id).join('-')||'local'
  const allReviews=a.filter(x=>x.kind==='主体复核')
  const autoNote=a.find(x=>x.kind==='自动核查'&&x.version===version)?.message
  return {autoNote,version,supplement,org:p.org||'',code:p.code||'',blocked,parts,current,local:local(p),search:codeOk(p.code)?norm(p.code):String(p.org||'').trim(),busy:running.has(obj.id)||queued.has(obj.id),older:rows.length-relevant.length,review:allReviews.find(x=>x.version===version&&x.current===current),history:allReviews.slice(0,8)}
 }
 async function run(obj,b){
  const s=status(obj),pid=obj.id
  if(s.version!==b.version||s.current!==b.current)throw error('项目、材料或核查记录已更新，请刷新后复核。',409)
  if(running.has(pid)||queued.has(pid))throw error('该项目正在查询，请稍后刷新。',409)
  if(b.action==='verifyFill'){
   if(!obj.p||s.blocked||codeOk(obj.p.code)||!s.org||b.approved!==true)throw error('当前项目不适用信用代码补录。',403)
   const code=norm(b.code),who=String(b.who||'').trim(),reason=String(b.reason||'').trim()
   if(!codeOk(code)||restricted.has(code)||!who||who.length>60||reason.length<6||reason.length>700)throw error('请提供合法的公开代码和可追溯的申报凭证。')
   return {id:save(pid,'主体补录','经理',{code,org:s.org,who,reason})}
  }
  if(b.action==='verifyReview'){
   const decision=b.decision,who=String(b.who||'').trim(),reason=String(b.reason||'').trim()
   if(!['核对完成','待补证','暂不归属'].includes(decision)||!who||who.length>60||reason.length<6||reason.length>700||b.approved!==true)throw error('请记录复核人、原件出处与处理理由。')
   const basis=s.parts.company||s.local
   if(decision==='核对完成'&&basis?.state!=='match')throw error('主体字段尚不一致或缺证，请先补证。')
   if(s.review?.decision===decision&&s.review.reason===reason&&s.review.who===who)return {id:s.review.id}
   const draft=decision==='待补证'?ext.action(obj,{action:'draft',lane:'talk',name:'主体核实 · 待补证',text:'待补证，需核实 '+s.org+' 的主体与证据。\n'+reason,upload:null}):null
   const item=draft?await draft:null
   return {id:save(pid,'主体复核','经理',{decision,who,reason,version:s.version,current:s.current,org:s.org,code:s.code,draft:item?.id})}
  }
  const plan=b.modules
  if(!Array.isArray(plan)||!plan.length||plan.length>3||new Set(plan).size!==plan.length||plan.some(x=>!Object.hasOwn(types,x))||plan.includes('company')&&plan[0]!=='company')throw error('请核对查询模块')
  if(!obj.p||s.blocked||!s.org||!s.search||s.search.length>100||/[\r\n]/.test(s.search))throw error('样例或未登记的主体不能发送至企查查。',403)
  if(b.approved!==true||b.authorize!=='verify:'+plan.join(',')||b.search!==s.search)throw error('请逐项确认企业、调用次数和查询条件。',403)
  if(!plan.includes('company')&&s.parts.company?.state!=='match')throw error('请先核对工商全称和信用代码。')
  if(!/^[a-zA-Z0-9-]{12,80}$/.test(b.requestId||''))throw error('无效的请求编号')
  if(entries(pid).some(x=>x.requestId===b.requestId))throw error('该次申请已处理，请刷新查看。',409)
  for(const k of plan)if(!provider.list(k).some(t=>t.name===types[k][0]))throw error('所选工具尚未授权，请先检查接口设置。')
  running.add(pid)
  let parent=s.parts.company?.id,matched=s.parts.company?.state==='match',attempted=0
  const skipped=[]
  try{
   save(pid,'核查请求','经理',{requestId:b.requestId,version:s.version,plan})
   for(const k of plan){
    if((k!=='company'&&!matched)||status(projectData(pid)).version!==s.version){skipped.push(k);continue}
    const tool=types[k][0],args={searchKey:s.search}
    attempted++
    let data,verification
    try{
     data=await provider.query({module:k,tool,args,approved:true,authorize:'one-manual-query'},raw=>k==='company'?registration(raw,s):lineItems(raw,k,obj.p))
     verification=data.verification||{state:'unknown',title:'未取得可核对的字段',advice:'请检查原始返回。'}
     if(k==='company')matched=verification.state==='match'
    }catch(e){
     const msg=e.status?e.message:'请求未完成。请先核对平台记录，再决定是否重试。'
     data={source:'企查查 · '+types[k][1],tool,args,name:s.search,body:msg}
     verification={state:'error',title:'查询未完成',advice:msg};if(k==='company')matched=false
    }
    const id=save(pid,'外部核查','经理',{...data,version:s.version,module:k,verification,parent:k==='company'?null:parent,requestId:b.requestId})
    if(k==='company')parent=id
   }
   return {attempted,skipped}
  }finally{running.delete(pid)}
 }
 // The project has committed. Only the first successful intake can schedule calls.
 function onIntake(pid,requestId){
  const original=status(projectData(pid))
  if(original.blocked||original.busy)return Promise.resolve()
  queued.add(pid)
  const next=queue.then(async()=>{
   queued.delete(pid)
   if(status(projectData(pid)).version!==original.version)return
   return execute(pid,requestId)
  })
  queue=next.catch(()=>{});return next
 }
 async function execute(pid,requestId){
  const obj=projectData(pid),s=status(obj)
  if(obj.p?.sourceMode!=='real'||s.blocked||s.busy||s.current!=='local')return
  const note=message=>save(pid,'自动核查','经理',{version:s.version,message})
  if(!provider.status().configured)return note('企查查未配置，未外查。请检查接口设置。')
  if(!codeOk(s.code)&&(!/公司|合作社|事务所|合伙企业|研究院|工厂/.test(s.org)||s.org.length<5))
   return note('请先核实企业法定全称或补录信用代码。')
  const modules=Object.keys(types).filter(k=>{try{return provider.list(k).some(t=>t.name===types[k][0])}catch{return false}})
  if(!modules.includes('company'))return note('工商工具未授权，未调用司法和专利。请检查接口设置。')
  try{
   const res=await run(obj,{action:'verifyRun',version:s.version,current:s.current,modules,search:s.search,approved:true,authorize:'verify:'+modules.join(','),requestId:'auto-'+requestId})
   const missing=Object.keys(types).filter(k=>!modules.includes(k)).map(k=>types[k][1])
   note('自动核查已请求 '+res.attempted+' 项。'+(res.skipped.length?'主体未匹配或材料已变化，已停止后续核查。':'')+(missing.length?'未授权或未连接的工具有'+missing.join('、')+'。':''))
  }catch{note('自动查询未完成。请先核对记录，避免重复扣费。')}
 }
 return {run,status,isBlocked,restricted,onIntake}
}
module.exports={create,registration,lineItems,types,codeOk,norm}


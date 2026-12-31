'use strict'
// Milestone findings are separate from intake grading and board progress.
const nodes=['入港评估','立项评审','M1','M2','M3','M4','结题']
const results=['通过','有条件通过','不通过','申请终止']
const routes=['转入下一里程碑','进入中试','孵化入驻','转介','出库','整改后复评','待决策']
function create({check,value,date,one,roles}){
 const optional=(x,n)=>x?.trim?.()?value(x,n):''
 function mark(x){
  if(x===''||x==null)return null
  const n=Number(x)
  check(/^\d{1,3}(\.\d{1,2})?$/.test(String(x))&&n>=0&&n<=100,'请填写 0 至 100 分，最多两位小数，或留空。',400)
  return n
 }
 function subject(b){
  return {node:one(b.node,nodes),reported:date(b.reported),report:value(b.report,200),criteria:value(b.criteria,1200)}
 }
 const closed=(a,g)=>a.some(x=>['阶段评估','阶段撤回'].includes(x.kind)&&x.round===g?.id)
 const pending=(a,g)=>g?.mode==='stage'&&!closed(a,g)
 function expert(g,b){
  const cite=g.items.find(x=>x.key===b.cite)
  check(b.cite==='brief'||cite,'请选择本轮共享的材料或评审说明。',400)
  return {round:g.id,expert:value(b.expert,70),decision:one(b.decision,results),score:mark(b.score),
   source:cite?.name||'送评说明',position:value(b.position,180),note:value(b.note,800)}
 }
 function list(a){
  return a.filter(x=>x.kind==='阶段评估').map(x=>({...x,checks:a.filter(k=>k.kind==='整改复核'&&k.target===x.id),notices:a.filter(k=>k.kind==='补件通知'&&k.assessment===x.id&&!a.some(y=>y.kind==='事项答复'&&y.target===k.id))}))
 }
 function apply(obj,a,g,b,record){
  check(obj.b&&b.checked===true,'请核对在库项目及材料后确认。',400)
  const active=pending(a,g)
  if(b.action==='stageCheck'||b.action==='stageRequest'){
   const x=list(a).find(x=>x.id===Number(b.target)),index=Number(b.index)
   check(x&&Number.isInteger(index)&&x.fixes[index],'整改项不属于当前项目。',400)
   const checks=x.checks.filter(c=>c.index===index)
   check(!checks.some(c=>c.verdict==='已闭环')&&Number(b.previous)===(checks[0]?.id||0),'整改项已变动，请刷新。',409)
   const notice=x.notices.find(k=>k.index===index)
   if(b.action==='stageRequest'){
    check(!notice,'已发送过这项整改通知，请刷新。',409)
    record('补件通知',{to:'项目方',assessment:x.id,index,author:value(b.by,70),text:value(b.text,600),until:x.fixes[index].due})
    return
   }
   const day=date(b.day)
   check(day>=(checks[0]?.day||x.reviewed),'复核日期不能早于评审或前次复核。',400)
   record('整改复核',{target:x.id,index,day,verdict:one(b.verdict,['已闭环','继续整改']),by:value(b.by,70),proof:value(b.proof,900)})
   if(notice&&b.verdict==='已闭环')record('事项答复',{target:notice.id,outcome:'已完成',reason:b.proof.trim().slice(0,600),author:b.by.trim()})
   return
  }
  check(g?.id===b.round,'评审轮次已变动，请刷新。',409)
  if(b.action==='stageCancel'){
   check(active,'本轮已经结束。',409)
   record('阶段撤回',{round:g.id,by:value(b.by,70),reason:value(b.reason,600)})
   return
  }
  const online=b.action==='stageConfirm'
  check(online?active:!active,'请核对当前轮次或先撤回正在进行的送评。',409)
  const votes=online?a.filter(x=>x.kind==='投票'&&x.round===g.id):[]
  if(online)check(roles.every(role=>votes.some(x=>x.owner===role)),'请收齐三方意见后再确认。',409)
  const latest=a.find(x=>x.kind==='阶段评估')?.id||0
  check(Number(b.previous)===latest,'已有新评估记录，请刷新核对。',409)
  const topic=online?g.topic:subject(b),reviewed=date(b.reviewed)
  check(reviewed>=topic.reported,'评审日期不能早于报告提交日。',400)
  const result=one(b.result,results)
  const fixes=Array.isArray(b.fixes)?b.fixes.map(f=>({task:value(f.task,500),person:value(f.person,70),due:date(f.due)})):[]
  check(fixes.length<=50&&fixes.every(f=>f.due>=reviewed),'整改期限不能早于评审日期，每次最多 50 项。',400)
  check(result!=='有条件通过'||fixes.length>0,'有条件通过须填写整改事项、责任人和期限。',400)
  check(result!=='通过'||!fixes.length,'存在整改项时请选择有条件通过或其他结论。',400)
  const route=one(b.route,routes)
  check(!['申请终止','不通过'].includes(result)||['转介','出库','整改后复评','待决策'].includes(route),'未通过时不可直接推荐进入下一里程碑、中试或孵化。',400)
  const item={...topic,reviewed,result,route,fixes,round:online?g.id:null,opinions:votes.map(x=>({...x})),
   reportFiles:online?g.items:[],basis:online?g.reason:value(b.minutes,800),manager:obj.b.owner||'',title:obj.b.name,
   technical:value(b.technical,1000),market:value(b.market,1000),techScore:mark(b.techScore),marketScore:mark(b.marketScore),
   lead:value(b.lead,70),comment:value(b.comment,1200),next:optional(b.next,600)}
  if(!online)check(!a.some(x=>x.kind==='阶段评估'&&!x.round&&x.report===item.report&&x.node===item.node&&x.reviewed===reviewed&&x.basis===item.basis),'相同会议与报告已归档，请核对记录。',409)
  record('阶段评估',item)
 }
 return {apply,expert,subject,closed,pending,list}
}
module.exports={create}


window.verifyUI=(()=>{
const esc=safe,stamp=t=>new Date(t).toLocaleString('zh-CN',{hour12:false})
let busy=false
const buttons={company:'工商登记',risk:'司法裁判文书',ipr:'有效专利'}
const ids={company:'get_company_registration_info',risk:'get_judicial_documents',ipr:'get_patent_info'}
const summary=p=>`<details class="embedded-check" id="v-inline"><summary><b>企业核查</b><span class="v-short-info" role="status">读取核查记录中…</span><span>查看依据 ↓</span></summary><div id="v-content"></div></details>`
function open(){
 if(!selectedPool())return toolPage(8)
 if(screen!==5)pick(db.pool.indexOf(selectedPool()),6)
 const block=document.getElementById('v-inline')
 if(block){block.open=true;block.scrollIntoView({block:'start'})}
}
async function loadSummary(p,expand=false){
 const block=document.getElementById('v-inline')
 if(!block||!p)return
 const el=block.querySelector('.v-short-info'),target=block.querySelector('#v-content')
 const current=()=>scopeId===p.id&&block.isConnected&&screen===5
 try{
  await saveQueue
  if(!current())return
  const st=await suiteAPI.update()
  if(!current()||st.pid!==p.id)return
  const x=st.verification,basis=x.parts.company||x.local
  const state=k=>x.parts[k]?.state==='error'?'未完成':x.parts[k]?'已返回':'未查'
  el.textContent=[x.blocked?'本地核查 · 未外发':x.busy?'企查查 MCP 查询中…':basis?'企查查 MCP':x.autoNote||'尚未外查',basis?.title||(x.blocked?'无匹配底档，待补证':''),!x.blocked&&basis?'司法'+state('risk')+' / 专利'+state('ipr'):'',x.review?.decision||(basis?'待人工复核':'')].filter(Boolean).join('　')
  target.innerHTML=panel(st,true)
  if(expand)block.open=true
  if(x.busy)setTimeout(()=>{if(current())loadSummary(p)},2200)
 }catch{if(current()){el.textContent='记录读取失败';target.innerHTML='<button type="button" onclick="verifyUI.loadSummary(selectedPool())">重新读取</button>'}}
}
const label=(text,kind='')=>`<span class="v-label ${kind}">${esc(text)}</span>`
function panel(s,embedded=false){
 const x=s.verification
 if(!x)return ''
 const {parts,review,blocked}=x,p=selectedPool(),remote=parts.company,reg=remote||x.local
 const ready=s.qcc?.modules||[]
 const stages=[
 ['申报主体',x.org?'已提取':'待补充',!!x.org],
 ['工商核对',reg?.title||(blocked?(reg?'待核底档':'无匹配底档'):'待查询'),reg?.state==='match'],
 ['司法与专利',blocked?'仅看本地底档':[parts.risk,parts.ipr].filter(t=>t&&t.state!=='error').length+' / 2 已返回',!!(parts.risk&&parts.ipr&&parts.risk.state!=='error'&&parts.ipr.state!=='error')],
 ['人工复核',review?.decision||'待确认',review?.decision==='核对完成']]
 const val=(k,fallback)=>esc(x[k]||fallback)
 const status=reg?.state==='match'?'match':reg?.state==='conflict'?'conflict':''
 const source=remote?'企查查 · '+stamp(remote.created):x.local?'命题方模拟底档':'尚无登记资料'
 const checks=Object.entries(buttons).map(([k,text])=>{
  const available=ready.find(m=>m.key===k)?.count
  const done=parts[k]&&parts[k].state!=='error'
  return `<label class="v-opt"><input type="checkbox" name="module" value="${k}" ${!available?'disabled':k==='company'&&remote?.state!=='match'?'checked':''}><span><b>${text}</b><small>${!available?'未授权或未连接':done?'已有返回 · 重查可能再次计费':k==='company'?'比对全称和登记代码':k==='risk'?'区分案件角色与结果':'核对公开号与权利人'}</small></span></label>`
 }).join('')
 const compare=reg?`<div class="v-evidence"><div class="v-top"><h3>主体字段对照</h3>${label(reg.title,status)}<small>${esc(source)}</small></div><div class="v-table">
 ${[['字段','申报档案','登记资料','结果'],['公司全称',x.org,reg.pick?.org,reg.org],['信用代码',x.code,reg.pick?.code,reg.code]].map((a,i)=>`<div>${a.map((v,j)=>`<span class="${i&&j===3&&v==='不同'?'v-red':''}">${esc(v||'待核对')}</span>`).join('')}</div>`).join('')}</div>
 ${reg.pick?.status||reg.pick?.legal?`<p>登记状态　${esc(reg.pick.status||'未列明')}　　法定代表人　${esc(reg.pick.legal||'未列明')}</p>`:''}
 <p><b>尽调建议　</b>${esc(reg.advice)}</p>${!remote&&x.local?sourceLink(x.local.ref,x.local.line,'打开登记底档'):''}</div>`:''
 const extras=['risk','ipr'].map(k=>{
  const t=parts[k]
  return t?`<div class="v-evidence"><div class="v-top"><h3>${buttons[k]}</h3>${label(t.title)}<small>${esc(stamp(t.created))}</small></div><p>${esc(t.advice)}</p>${t.patents?.length?'<p>申报材料提及　'+esc(t.patents.join('、'))+'</p>':''}${(t.items||[]).map(r=>`<div class="v-item"><b>${esc([r.ref,r.title].filter(Boolean).join(' · '))}</b><small>${esc([r.who,r.issue,r.ownerCheck,r.referenced?'申报材料中有同号记录':''].filter(Boolean).join('　')||'需展开原始结果核对')}</small></div>`).join('')}</div>`:''
 }).join('')
 const chooser=blocked||!p?`<div class="v-sample"><b>${blocked?(p?.fresh?'模拟项目已建档，未向企查查发送资料':'本项目仅比对本地底档'):'本项目只有在库台账'}</b>　${blocked?'模拟或演练材料仅供内部核对。可返回项目摘要查看交叉核验结果。真实企业需核实主体并确认授权后才能外查。':'请先从申报材料建立可核对的企业档案。'} ${embedded?'':'<button type="button" data-v="detail">查看项目档案 →</button>'}</div>`:
 `<form id="v-query"><div class="v-top"><h3>企查查 MCP · 按项目核查</h3><small>先查工商。名称和代码同时一致后，才继续已勾选的司法或专利查询。</small></div>
 <div class="v-opts">${checks}</div>
 <div class="v-top"><span>仅发送检索词　<b>${esc(x.search)}</b></span><small>不会发送 BP 原件、配方或联系人</small></div>
 ${!s.qcc?.configured?'<p>请到「接口设置」配置企查查后验证授权。也可直接使用下方免费来源。</p>':!/^([A-Z0-9]{18})$/.test(x.code)?'<p>代码不全，本次只按名称查工商。补齐申报代码前，不能自动归属司法与专利。</p>':''}
 <div class="v-top"><label class="ack"><input name="agree" type="checkbox" required> 我已核实主体和公开查询权限，同意本次所选调用可能扣积分。</label><button class="primary" ${x.busy||!s.qcc?.configured?'disabled':''}>${x.busy?'查询中，请稍后刷新':'确认并查询企查查'}</button></div></form>`
 return `<section class="extcard v-flow"><div class="v-top"><h2>企业主体核查</h2>${label(blocked?'仅内部核对':remote?'已有外查记录':'尚未查询企查查')}${embedded?'<button type="button" onclick="toolPage(8)">核查记录与公开来源</button>':'<button type="button" data-v="detail">返回项目摘要</button>'}</div>
 <div class="v-stages">${stages.map(([n,t,done],i)=>`<div class="${done?'good':''}"><i>${done?'✓':i+1}</i><div><b>${n}</b><small>${esc(t)}</small></div></div>`).join('')}</div>
 <div class="v-id"><div>申报单位<b>${val('org','未登记')}</b></div><div>统一社会信用代码<b>${val('code','待补充')}</b></div><div>材料来源<b>${esc(p?.extras?.[0]?.name||p?.source||'中心台账')}</b></div></div>
 ${x.older?'<p class="xalert">材料已变动，旧查询仅供追溯。请重新核对当前资料。</p>':''}
 ${x.supplement?`<small>核查使用补录代码，保留原申报值。依据　${esc(x.supplement.reason)} · ${esc(x.supplement.who)}</small>`:''}
 ${p&&!blocked&&!/^[A-Z0-9]{18}$/.test(p.code)?'<button type="button" data-v="fill">补录申报信用代码</button>':''}
 ${x.autoNote?'<p>'+esc(x.autoNote)+'</p>':''}${x.busy?'<p>正在核查，结果自动更新。</p>':blocked?chooser:`<details><summary>补查或重试 · 可能扣积分</summary>${chooser}</details>`}<p id="v-notice" role="status"></p>${compare}${extras}
 ${x.busy?'':`<div class="v-conclude"><div class="v-top"><b>人工复核</b>${label(review?.decision||'待确认',review?.decision==='核对完成'?'match':'')}<small>仅保存到当前项目，不改变资格、评级或看板灯色。</small><button type="button" data-v="review">记录复核意见</button></div>
 ${review?`<p>${esc(review.who)} · ${esc(stamp(review.created))}　${esc(review.reason)} ${review.draft?'<button type="button" data-v="timeline">查看待补证草稿 →</button>':''}</p>`:''}
 ${x.history?.length?'<details><summary>查看复核留痕 · '+x.history.length+'</summary>'+x.history.map(r=>`<p>${esc(stamp(r.created))} · ${esc(r.who)} · ${esc(r.decision)}　${esc(r.reason)}</p>`).join('')+'</details>':''}</div>`}</section>`
}
async function post(payload,notice){
 if(busy)return
 const s=suiteAPI.state,x=s.verification,pid=s.pid
 if(!x||!pid||scopeId!==pid)return
 const action=payload.action
 busy=true
 const note=document.getElementById(notice)
 if(note)note.textContent=action==='verifyRun'?'正在按顺序核查并保存证据，请勿重复提交。':'正在保存…'
 const btn=document.querySelector(action==='verifyRun'?'#v-query button.primary':'#v-review button.primary')
 if(btn)btn.disabled=true
 try{
  const r=await suiteAPI.api('/action',{...payload,version:x.version,current:x.current,approved:true},pid)
  if(scopeId!==pid)return
  if(action!=='verifyRun')document.getElementById('box').close()
  dirty=false
  if(screen===5)await loadSummary(selectedPool(),true)
  else{await suiteAPI.update();if(scopeId!==pid)return;suiteAPI.render()}
  const result=document.getElementById('v-notice')
  if(result)result.textContent=action==='verifyFill'?'已补录。请在核对后重新发起工商核查。':action==='verifyReview'?'已保存复核意见。':`已发起 ${r.attempted} 次查询。${r.skipped?.length?'本次跳过 '+r.skipped.map(k=>buttons[k]).join('、')+'，请先核对前置结果。':''}详见下方字段对照和项目查询记录。`
  if(action==='verifyRun')result?.scrollIntoView({block:'center'})
 }catch(e){const holder=document.getElementById(notice)||document.getElementById('v-notice');if(holder)holder.textContent=e.message+' 请先刷新查看记录，避免重复调用。'}
 finally{busy=false;if(btn)btn.disabled=false}
}
document.addEventListener('click',e=>{
 const k=e.target.closest('[data-v]')?.dataset.v
 if(!k||busy)return
 if(k==='detail'){if(selectedPool())pick(db.pool.indexOf(selectedPool()),6);else chooseProject(scopeId,5);return}
 if(k==='timeline')return toolPage(6)
 if(k==='fill'){
  modal('补录申报信用代码',`<div class="extcard"><b>${esc(suiteAPI.state.verification.org)}</b><p>仅用于当前项目核查。请依据申请书或执照补录，不要照抄外查结果。原档案不变，旧核查结果留存。</p>
  <form id="v-review"><label>申报方提供的信用代码<input name="code" required pattern="[a-zA-Z0-9]{18}" maxlength="18"></label>
  <label>经办人<input name="who" required maxlength="60"></label><label>申报方凭证、日期与位置<textarea name="reason" required minlength="6" maxlength="700"></textarea></label>
  <label class="ack"><input type="checkbox" required> 已核对申报方提供的材料</label><button class="primary">保存补录</button><small id="v-error"></small></form></div>`)
  return
 }
 if(k!=='review')return
 const x=suiteAPI.state.verification,ok=(x.parts.company||x.local)?.state==='match'
 modal('记录主体复核意见',`<div class="extcard"><b>${esc(x.org||suiteAPI.state.project)}</b>
 <form id="v-review"><label>处理结论<select name="decision">${ok?'<option>核对完成</option>':''}<option>待补证</option><option>暂不归属</option></select></label>
 <small>信息不全或字段冲突时不能标为核对完成。待补证会生成一条跟进草稿，需单独确认。</small>
 <label>复核人<input name="who" required maxlength="60"></label>
 <label>原件出处、判断理由和下一步<textarea minlength="6" name="reason" maxlength="700" required placeholder="写明登记来源、日期、原件位置及仍需补交的证据"></textarea></label>
 <label class="ack"><input type="checkbox" required> 已核对当前项目和来源</label>
 <button class="primary">保存复核意见</button><small id="v-error" role="alert"></small></form></div>`)
})
document.addEventListener('submit',e=>{
 const f=e.target
 if(!['v-query','v-review'].includes(f.id))return
 e.preventDefault();e.stopImmediatePropagation()
 if(busy)return
 const fd=new FormData(f),x=suiteAPI.state.verification
 if(f.id==='v-review')return post({action:fd.has('code')?'verifyFill':'verifyReview',code:fd.get('code'),decision:fd.get('decision'),who:fd.get('who'),reason:fd.get('reason')},'v-error')
 const modules=fd.getAll('module')
 const notice=document.getElementById('v-notice')
 if(!modules.length){notice.textContent='请至少选择一个查询模块。';return}
 if(!modules.includes('company')&&x.parts.company?.state!=='match'){notice.textContent='请先勾选工商登记，核对主体。';return}
 if(!confirm(`${x.org}\n检索词　${x.search}\n${modules.map(k=>buttons[k]).join('、')}，最多 ${modules.length} 次，可能消耗积分。仅授权本次查询？`))return
 post({action:'verifyRun',modules,authorize:'verify:'+modules.join(','),search:x.search,requestId:crypto.randomUUID()},'v-notice')
},true)
return {panel,open,summary,loadSummary,ids,get busy(){return busy}}
})()


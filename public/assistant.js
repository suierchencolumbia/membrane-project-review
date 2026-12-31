'use strict'
// Shared by the local roadshow and the hosted workbench. All record reads/writes require manager auth.
const chatText=(()=>{
 const clean=v=>String(v??'').normalize('NFKC').replace(/\s+/g,'').toLowerCase()
 const num=id=>id.split('-').pop()
 function locate(input,rows,current=''){
  const zh=c=>c?('零一二三四五六七八九'.indexOf(c.replace('两','二'))):0
  let q=clean(input).replace(/([一二两三四五六七八九])百(?:零|([一二三四五六七八九])?十)?([一二三四五六七八九])?(?=号|项目|这个项目)/g,(all,a,b,c)=>String(zh(a)*100+(b?zh(b):all.includes('十')?1:0)*10+zh(c))).replace(/([零〇一幺二两三四五六七八九]{3})(?=号|项目|这个)/g,s=>[...s].map(c=>'零〇一幺二两三四五六七八九'.indexOf(c)).map(i=>[0,0,1,1,2,2,3,4,5,6,7,8,9][i]).join(''))
  const set=new Set(), unknown=[]
  const add=key=>{
   const matches=rows.filter(r=>[clean(r.id),num(r.id)].includes(key))
   if(!matches.length)unknown.push(key)
   for(const r of matches)set.add(r.id)
  }
  q=q.replace(/(?:mn|demo)-\d{4}-\d{3,}/g,id=>{add(id);return ' '})
  for(const m of q.matchAll(/(?<![a-z0-9.])(\d{3,})(?![\d.])/g)){
   const [n]=m,pre=q.slice(0,m.index),after=q.slice(m.index+n.length)
   if(/^(?:年|月|天|万|元|%|亿|个|卷|米|毫米|件|人|张|份|小时|kg|g|[/-]\d)/i.test(after))continue
   if(/^(?:号(?!码)|项目|这个项目)/.test(after)||/(?:项目|编号|切到|看下|查下|问问|跟|联系|对接|和|给|记录|提到|关于|去查|问一下|帮我查一下|再看一下|查一下|看一下|核对|看看)$/.test(pre)||n.length===3&&(!pre||/[,、和与及看查问 ]$/.test(pre)||/^(?:的|这|呢|现在|进|风|有|怎么样|客户|沟通|开会|联系|反馈|说|目前)/.test(after)))add(n)
  }
  for(const r of rows)for(let a of [r.org,r.short,r.name]){
   a=clean(a)
   if(a.length>=2&&q.includes(a))set.add(r.id)
  }
  if(unknown.length)return {error:'找不到编号 '+unknown.join('、')+'。请核对编号，或在上方选择项目。'}
  if(set.size>1)return {error:'我识别到多个项目。为避免串档，请一次只问一个项目，或分开提交沟通内容。'}
  return {id:[...set][0]||current,explicit:set.size===1}
 }
 const topics=[
  ['融资',/融资|估值|股权|投前|投后|稀释|股比/],
  ['财务',/财务|产能|收入|预测|营收|毛利|利润|成本|售价|单价|满产|现金流/],
  ['知识产权',/专利|权属|产权|质押|许可|转让/],
  ['司法',/司法|纠纷|诉讼|法人|法院|撤诉|被执行/],
  ['客户',/回执|客户|签收|订单|销量|销售|市场|送样|收货|试用|回款/],
  ['技术',/技术|检测|指标|剥离|雾度|测试|复测|边部|残胶|良率|温度|强度|透过|达标|中断/],
  ['设备',/设备|工位|故障|停机|排期|机台|产线|幅宽/]
 ]
 function intent(q,mode){
  if(mode!=='note'&&/^(记录沟通|记沟通|更新进度|我要更新|帮我记一下|新增跟进)[。！! ]*$/.test(q))return 'prompt'
  const ask=/[?？]|进展[如怎]|到哪|查一下|查查|帮我看|看一下|现在的风险|有风险吗|进度[如怎]|什么进度|哪些|哪[个位些家]|多少|几[个卷批项]|怎么样|怎么[样做办]|如何|为什么|为啥|谁|什么|是否|有没有|了[吗没]|了吗|吗[。 ]?$|呢[。 ]?$|哪一步|几点|什么时候|啥情况|哪儿|咋样|在哪|还有啥/.test(q)
  const explicit=/帮我(?:记录|记下|更新|写入|登记)|记一[笔下条]|补充(?:进度|记录)|记录[下：:]|更新(?:一下)?(?:项目)?进度[：:,， ]/.test(q)
  const report=/当面|给我回|致电|商量|答复|电话里|收到|开了会|约了|我刚|刚和|刚跟|刚与|开完会|聊完|聊了|打了电话|同意|确定了|下周|昨天|刚开|今天|刚才|刚刚|昨日|昨天|本周|沟通(了|后|[，：:])|会[议后]|已[经收到经发提完签]|反馈|约好|约定|确认了|答应|表示|说[了，：:]|对方说|客户说|补交|安排了|[，。]下周/.test(q)
  const deny=/不要|不用|别[记写更]|不必|暂不|仅查询|只查|取消/.test(q)
  if(!deny&&(mode==='note'||(!ask&&(explicit||report)&&q.length>=6)))return 'note'
  if(/待办|谁负责|负责人|接下来|下一步|要做什么|怎么推进|后续行动|何时交/.test(q)&&!/风险|卡点/.test(q))return 'todo'
  if(/风险|卡点|问题|疑点|隐患|异常|困难|冲突|红灯|依据|证据|注意|担心|优先|研判|建议|追问|分析|判断|为什么|为啥|情况|进[度展]|怎么样|哪[一儿步]|现状|概况|总结|汇报|状态|阶段|沟通|说了|怎样|如何|资料|详情|项目|跟进|最近|更新|做什么|谁|啥|下一步|如何|延[期迟]|预警|多少天|评级|评审|报告|进到|灯|看[下看]|如何|记录|简报|核查|有哪些|问问/.test(q)||topics.some(t=>t[1].test(q))||/(?:^|\D)\d{3}(?:号|呢)?[?？]?$/.test(q))return 'query'
  return 'unknown'
 }
 function extract(text){
  const content=text.trim().replace(/^(?:(?:请)?帮我)?(?:记录一下|记一下|记录沟通|更新一下进度|记一笔|更新进度|补充进度)[：:，,\s]*/,'')
  const pieces=content.replace(/([^\s，,。；;\n])(?=下周|明天|后天|下一步|下个月|下星期)/g,'$1，').split(/[，,。；;\n]+(?!\d{3}\b)/).map(x=>x.trim()).filter(Boolean)
  const risk=pieces.filter(t=>!/无风险|没有风险|已解决|已排除|无异常|已解除/.test(t)&&/缺|尚未|未[收齐到完核签达提供解决通拿付出交]|还没|没有收到|还[缺等待需]|仍[需待有]|待[核补定复确认]|暂[缓停]|卡[住点]|延期|推迟|延迟|超[标限]|异常|偏高|不[达合通]|故障|停机|不一致|有风险|争议/.test(t))
  const next=pieces.filter(t=>/安排|约[定好]|下[周月次一步]|明[早晚天下]|后天|周[一二三四五六日天]|星期|计划|将[于在由]|负责|跟进|需[要在]|请[于在]|截至|截止|日前|补交|再[做测跟]|承诺|补齐|复测时间/.test(t))
  return {result:content,risk:risk.join('。'),next:next.join('。')}
 }
 return {locate,intent,extract,num,topics}
})()
if(typeof module!=='undefined'&&module.exports)module.exports=chatText
if(typeof window!=='undefined')window.projectChat=(()=>{
 const {locate,intent,extract,num,topics}=chatText
 const icon=(name='star')=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${({star:'M10 3Q11 11 19 12Q11 13 10 21Q9 13 1 12Q9 11 10 3Z M19 2v6 M16 5h6 M20 16v4 M18 18h4',close:'M6 6l12 12M6 18L18 6',send:'M12 20V4M5 11l7-7 7 7',mic:'M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0z M5 10v2a7 7 0 0 0 14 0v-2M12 19v3',stop:'M6 6H18V18H6Z',file:'M5 3h9l5 5v13H5zM13 3v6h6M9 13h6M9 17h4'})[name]}"/></svg>`
 const s=safe, noEmpty=v=>v&&!/^(无|暂无|无风险|无卡点|无协调事项|不适用|[-—]+)[。.]?$/.test(v)
 const rows=()=>Array.from(new Map(projectGroups().flatMap(([,items])=>items).map(p=>[p.id,p])).values())
 const row=id=>rows().find(p=>p.id===id),label=p=>num(p.id)+' · '+(p.short||p.name)
 const get=(path,data,id='')=>suiteAPI.api(path,data,id), path=(id,lane)=>'/api/v1/projects/'+encodeURIComponent(id)+'/'+lane
 const button=(act,text,val='',cls='')=>`<button type="button" class="${cls}" data-caction="${act}" data-arg="${s(val)}">${s(text)}</button>`
 let dlg,feed,box,select,notice,quick,send,mic,chosen='',anchor='',mode='',busy=false,rec=null,session=0,activeDraft=null,lastTopic=''
 const conversations=new Map();let conversationOwner=''
 function mount(){
  if(el('chatLaunch'))return
  const b=document.createElement('button')
  b.type='button';b.id='chatLaunch';b.innerHTML=icon()+'项目助手';b.onclick=open
  el('roletools').before(b)
 }
 function init(){
  dlg=document.createElement('dialog');dlg.id='projectAssistant';dlg.setAttribute('aria-label','项目助手')
  dlg.innerHTML=`<div class="ca-shell">
  <div class="ca-top"><div class="ca-mark">${icon()}</div><div><strong>项目助手</strong><div class="ca-meta">项目台账 · 经理确认后更新</div></div>
  <button data-caction="close" aria-label="关闭项目助手">${icon('close')}</button></div>
  <div class="ca-scope"><label for="ca-project">当前项目</label><select id="ca-project"></select></div>
  <div class="ca-feed" role="log" aria-live="polite"></div>
  <div class="ca-bottom"><div class="ca-quick"></div><div class="ca-note" role="status"></div>
  <form class="ca-compose"><textarea rows="2" maxlength="2000" aria-label="向项目助手提问或记录沟通"></textarea>
  <div class="ca-tools"><button type="button" data-caction="mic" title="录音仅在浏览器内转写，请先征得同意" aria-label="语音输入">${icon('mic')}</button><span>回车发送 · Shift + 回车换行</span><button type="submit" class="ca-send" aria-label="发送">${icon('send')}</button></div></form></div></div>`
  document.body.append(dlg)
  const find=q=>dlg.querySelector(q)
  feed=find('.ca-feed');box=find('.ca-compose textarea');select=find('#ca-project')
  notice=find('.ca-note');quick=find('.ca-quick');send=find('.ca-send');mic=find('[data-caction=mic]')
  dlg.addEventListener('cancel',ev=>{ev.preventDefault();close()})
  dlg.addEventListener('click',ev=>{
   const b=ev.target.closest('[data-caction]')
   if(b&&!b.disabled)dispatch(b).catch(err=>tell(err.message))
   else if(ev.target===dlg&&ev.clientX<dlg.getBoundingClientRect().left)close()
  })
  select.onchange=()=>{
   if((box.value.trim()||activeDraft)&&!confirm('切换项目会放弃当前未提交的内容。确定切换？')){select.value=chosen;return}
   clearDraft();box.value='';scope(select.value);box.focus()
  }
  box.onkeydown=ev=>{if(ev.key==='Enter'&&!ev.shiftKey&&!ev.isComposing&&ev.keyCode!==229){ev.preventDefault();if(!busy&&!rec)box.form.requestSubmit()}}
  box.form.onsubmit=ev=>{ev.preventDefault();if(!busy&&!rec)ask(box.value)}
 }
 function tell(t=''){notice.textContent=t}
 function lock(flag){
  busy=flag
  select.disabled=box.disabled=send.disabled=flag
  mic.disabled=flag&&!rec
  dlg.querySelectorAll('button[data-caction]:not([data-caction="mic"])').forEach(b=>b.disabled=flag)
  if(activeDraft)activeDraft.querySelectorAll('input,textarea').forEach(v=>v.disabled=flag)
 }
 async function open(){
  if(typeof inDemo==='function'&&inDemo())return toast('当前为独立演练区。请返回中心工作台，再查询中心项目。')
  if(suiteAPI.busy||extrasUI.busy||verifyUI.busy||dirty)return toast('请先保存当前表单，或等当前操作完成。')
  if(!dlg)init()
  const currentOwner=center.actor()
  if(currentOwner!==conversationOwner){clearDraft();box.value='';conversations.clear();anchor=chosen='';conversationOwner=currentOwner}
  if(dlg.open)return
  select.innerHTML='<option value="">自动识别编号或名称</option>'+projectGroups().map(([title,arr])=>`<optgroup label="${s(title)}">${arr.map(p=>`<option value="${s(p.id)}">${s(label(row(p.id)))}</option>`).join('')}</optgroup>`).join('')
  const id=(scopeId&&row(scopeId)?scopeId:'')||(anchor===''&&row(chosen)?chosen:'')
  anchor=scopeId
  if(id!==chosen){clearDraft();box.value=''}
  scope(id)
  dlg.showModal();setTimeout(()=>{feed.scrollTop=feed.scrollHeight;box.focus()},40)
 }
 function close(){
  if(busy){if(rec)rec.stop();return}
  if((activeDraft||box.value.trim())&&!confirm('尚有内容未提交，确定放弃并关闭吗？'))return
  clearDraft();box.value='';session++;dlg.close()
 }
 function scope(id){
  chosen=id;select.value=id;mode='';lastTopic='';tell()
  feed.replaceChildren()
  if(!conversations.has(id))conversations.set(id,[])
  for(const item of conversations.get(id))feed.append(item)
  if(!feed.children.length)welcome()
  shortcuts();feed.scrollTop=feed.scrollHeight
 }
 function shortcuts(){
  quick.innerHTML=mode==='note'?button('cancelnote','退出记录模式'):chosen?button('ask','进展与风险','项目进展怎么样，有哪些风险？')+button('ask','下一步','下一步要做什么，谁负责？')+button('note','＋ 记沟通')+button('timeline','看时间线'):button('note','＋ 记沟通')
  box.placeholder=mode==='note'?'写下今天沟通的内容、疑点和下次安排…':chosen?'继续追问，或直接说今天沟通了什么…':'输入项目编号或名称，问进展、查风险…'
 }
 function welcome(){
  const p=row(chosen), pool=db.pool.filter(x=>!db.board.some(b=>b.id===x.id))
  const samples=[pool.find(p=>p.risks?.length&&p.q?.every(v=>v==='Y'))||pool[0],center.myBoard().find(b=>b.flag==='卡点未解')||center.myBoard()[0]].filter(Boolean)
  const html=p?`<strong>${s(p.name)}</strong><div class="ca-caption">${s(p.id)} · ${s(p.short||p.owner||'项目台账')}</div>`:
   `<strong>想先了解哪个项目？</strong><p>说编号或项目名，我会查当前进展、核对风险，也能帮你记录沟通。</p>`
  add('greet',`<div class="ca-spark">${icon()}</div>${html}${p?'':samples.map(x=>button('ask',num(x.id)+' · '+(x.short||x.name)+'　进展和风险如何？',num(x.id)+' 现在进展怎么样，有哪些风险？','ca-example')).join('')}`)
 }
 function add(kind,html,save=true){
  const d=document.createElement('div');d.className='ca-'+kind;d.innerHTML=html;feed.append(d)
  if(save){const list=conversations.get(chosen);list.push(d);while(list.length>34)list.shift().remove()}
  feed.scrollTop=feed.scrollHeight;return d
 }
 function reveal(d){feed.scrollTop+=d.getBoundingClientRect().top-feed.getBoundingClientRect().top-12}
 function bubble(text){add('user',s(text))}
 function lead(text){return `<div class="ca-lead">${icon()}${s(text)}</div>`}
 function say(text){add('reply','<p>'+s(text)+'</p>')}
 function block(title,text,kind='',extra=''){
  if(!text)return ''
  return `<div class="ca-part ${kind}"><b>${s(title)}</b><p>${s(text)}</p>${extra}</div>`
 }
 function uploadRef(r){
  const match=String(r.evidence||'').match(/@(\d+)_(\d+)/)
  if(!match)return ''
  const file=row(chosen)?.extras?.find(f=>f.upload===+match[1])
  return file?button('upload','原件 ↗',JSON.stringify([+match[1],+match[2]]),'ca-source'):''
 }
 function cite(r){
  const upload=uploadRef(r)
  if(upload)return upload
  const refs=String(r.evidence||'').matchAll(/(?:^|\s)(\d+):(\S+)/g)
  for(const [,n,key] of refs){
   if(!window.files?.[n]?.rows)continue
   const name=files[n].path?.split('/').pop()||'原始材料'
   return button('evidence','查看依据 · '+key+' ↗',JSON.stringify([+n,key]),'ca-source')+`<span class="ca-filename" title="${s(name)}">${s(name)}</span>`
  }
  return r.evidence?`<div class="ca-caption">${s(String(r.evidence).slice(0,165))}</div>`:''
 }

 function briefRisks(risks){
  const chosen=[],seen=new Set()
  for(const r of risks){
   if(r.level==='排除')continue
   const kind=topics.find(t=>t[1].test(r.text))?.[0]||'核查'
   if(seen.has(kind)&&kind!=='核查')continue
   const sentences=String(r.text).split(/[。；]/).filter(Boolean)
   const fact=sentences.find(t=>/差\s*[\d,]+\.?\d*|差额|高于|逾期|未达/.test(t))||sentences[0]
   if(!fact)continue
   seen.add(kind)
   const short=fact.length>57?fact.slice(0,56)+'…':fact
   const ref=String(r.evidence||'').match(/(?:^|\s)(\d+):(\S+)/)
   const link=ref&&window.files?.[ref[1]]?.rows?button('evidence','依据 ↗',JSON.stringify([+ref[1],ref[2]]),'ca-source'):uploadRef(r)
   chosen.push('<div class="ca-one"><b>'+s(kind)+'</b><span>'+s(short)+'</span>'+link+'</div>')
   if(chosen.length>=3)break
  }
  return chosen.length?'<div class="ca-risk ca-brief">'+chosen.join('')+'</div>':''
 }
 function overview(a,info,q,type){
  const b=a.source_pool==='board',p=a.progress,f=a.focus,x=row(a.project_id),raw=info.basic
  const follow=info.state_subset.feed.filter(d=>d.lane==='talk'&&d.decision?.kind==='跟进确认')
  const confirmed=follow[0]?.decision
  const pending=f.pending_draft_risks.length
  const field=topics.find(t=>t[1].test(q))
  const direct=/哪.*风险|[隐风]患|风险|卡点|异常|疑点|问题|冲突|红灯|注意|优先|担心|依据|研判|分析|为什么|证据|困难|预警/.test(q)
  const askRisk=type!=='todo'&&(direct||field||/怎么|情况|状态|进[展度]|怎样/.test(q))
  const assess=p.preliminary_verdict==='待人工复核'?(/否决/.test(a.progress_status)?'有否决项，待经理复核':/待补充/.test(a.progress_status)?'有材料待补，待经理复核':'资格待人工复核'):'已复核资格'
  const prelim=(x?.final?'已确认 '+x.final.grade+' 类':assess)+' · 三方评审已收 '+(p.review_ballots||0)+'/3 票'
  const warning=p.warning_light, stage=b?[a.business_stage,p.stage_status,warning?warning+'灯':''].filter(Boolean).join(' · '):'初筛 · '+prelim
  const time=p.deviation_days==null?'':p.deviation_days===0?'节点日期与计划一致':p.deviation_days>0?'比计划晚 '+p.deviation_days+' 天':'比计划早 '+(-p.deviation_days)+' 天'
  const fresh=p.weekly_progress?.split('\n〔')[0]
  const status=[p.key_task, fresh||(!b&&raw.summary)||(!b&&f.summary),b&&time].filter(Boolean).join('\n')
  const final=x?.final, task=!b&&final?[final.owner,final.date,final.task].filter(Boolean).join(' · '):f.follow_up_task
  let html=lead(label(x))+`<div class="ca-stage">${s(stage)}</div>`
  if(type!=='todo'&&(!field||/进[展度]|概况/.test(q)))html+=block(fresh?'最新进展':b?'当前任务':'申报摘要',status||'暂时没有已确认的沟通进展。')
  if(!b&&/评审|评级|打分/.test(q)&&!x?.final)html+=block('评级状态','尚未确认等级。'+(p.preliminary_verdict==='待人工复核'?'先由经理核对资格，再进入正式评审。':'请在三方评审中核对评审意见。'))
  if(/技术报告|市场报告|报告状态|交付情况/.test(q))html+=block('报告状态','技术报告 · '+(p.tech_report_status||'未登记')+'　市场报告 · '+(p.market_report_status||'未登记'))
  if(/之前|上次|历史|前一次|沟通记录|最近说|几次/.test(q)){
   const past=follow.slice(0,3).map(d=>new Date(d.decision.created).toLocaleDateString('zh-CN')+'　'+d.decision.result)
   html+=block('近期确认的沟通',past.join('\n')||'还没有已确认的沟通记录。')
  }
  if(askRisk||type==='todo'){
   const issues=f.unresolved_draft_risks.filter(r=>r.risk)
   if(issues.length)html+=block('沟通中待处理 · '+issues.length+' 项',issues.slice(0,3).map(r=>r.risk).join('\n'),'ca-warn')
  }
  if(askRisk){
   let risks=f.risk_items.filter(r=>r.text)
   const term=q.replace(/(?:MN|DEMO)-\d+-\d+/gi,'').match(/(?:[a-z]{1,4}\d{1,4})\b/i)?.[0]
   const query=field?.[1]||(term?new RegExp(term,'i'):null)
   const match=r=>!query||query.test(String(r))
   if(query)risks=risks.filter(r=>match(r.text))
   const boardRisk=b&&noEmpty(f.key_concern)&&match(f.key_concern)?f.key_concern:''
   if(boardRisk)html+=block('看板卡点',boardRisk,'ca-warn')
   const riskLine=r=>block(r.level?String(r.level)+' · 初筛核查':'初筛核查',r.text,'ca-risk',cite(r))
   const compact=!query&&risks.length>1
   const count=compact?0:2
   if(field?.[0]==='客户'&&raw.summary)html+=block('签收与验证',raw.summary)
   html+=compact?briefRisks(risks):risks.slice(0,count).map(riskLine).join('')
   if(risks.length>count)html+='<details><summary>'+(compact?'查看全部 ':'查看其余 ')+(risks.length-count)+' 条核查记录及原件</summary>'+risks.slice(count).map(riskLine).join('')+'</details>'
   if(!risks.length&&!boardRisk){
    const other=[!b&&f.key_concern,field&&f.verification_plan,field&&f.equipment_gear,b&&p.key_metrics,field&&f.summary].filter(v=>typeof v==='string'&&noEmpty(v)&&match(v))
    if(other.length)html+=block('相关记录',other.slice(0,2).join('\n'))
    else if(!f.unresolved_draft_risks.length||query)html+=block('待核实','台账里暂未找到'+(field?field[0]:'相关')+'风险记录，还需核对原件。')
   }
  }
  if(type==='todo'||/谁|人员|负责人|牵头/.test(q))html+=block('中心跟进人',a.owner||'尚未分配')+(a.leader?block('申报方负责人',a.leader):'')
  if(noEmpty(f.coordination_needed))html+=block('待协调',f.coordination_needed)
  if(confirmed?.next)html+=block('最近约定',confirmed.next,'ca-next')
  if(task&&task!==confirmed?.next)html+=block(confirmed?.next?'原定任务':'下一步',task,'ca-next')
  if(!task&&!confirmed?.next&&type==='todo')html+=block('下一步','尚未填写后续安排，可用“记沟通”补充。')
  if(/怎么验证|验证方案|验证计划|如何复测|哪些设备|哪些工位/.test(q))html+=block('验证安排',[f.verification_plan,f.equipment_gear].filter(v=>typeof v==='string').join('\n'))
  if(pending)html+=`<div class="ca-caption">另有 ${pending} 份草稿待核对，未计入进度。</div>`
  html+=`<div class="ca-caption">依据 · ${b?'验证看板':'初筛档案'}${follow.length?'、跟进时间线':''}　${s(a.project_id)}</div>
  <div class="ca-actions">${button('profile','项目档案 ↗')}${button('timeline','跟进与报告 ↗')}${isLocal()?button('suggest','本机研判',q):''}</div>`
  return html
 }
 const isLocal=()=>suiteAPI.state?.model&&!suiteAPI.state?.config?.remote
 async function suggest(q,id,turn){
  const loading=add('reply','正在用本机模型查找相关依据…',false)
  try{
   const v=await Promise.race([get('/action',{action:'chatSuggest',question:q.slice(0,1200)},id),new Promise(resolve=>setTimeout(()=>resolve(null),18000))])
   if(session!==turn||id!==chosen)return
   if(!v?.available)return say('本机模型暂时没有返回可引用的依据。上方仍可查看项目台账和原件。')
   reveal(add('reply',lead('本机研判 · '+v.model)+block(v.source.label+'原文',v.source.text)+block('建议向企业追问',v.follow,'ca-next')+'<div class="ca-caption">仅供复核，未写入项目。</div>'))
  }finally{loading.remove()}
 }
 async function ask(message,forced=''){
  if(busy)return
  const q=message.trim()
  if(!q)return tell('请输入问题或沟通内容。')
  if(q.length>2000)return tell('请将消息分成 2,000 字以内的几段。')
  if(activeDraft)return tell('请先确认或取消上面的草稿，也可以直接在草稿中修改。')
  const target=locate(q,rows(),chosen)
  if(target.error)return tell(target.error)
  if(!target.id)return tell('请先选择项目，或在消息开头写明编号。内容已保留。')
  const id=target.id,plan=forced||intent(q,mode)
  if(plan==='prompt'){box.value='';return startNote()}
  if(id!==chosen)scope(id)
  const type=plan==='unknown'&&target.explicit?'query':plan
  box.value='';mode='';shortcuts();bubble(q);tell()
  if(type==='unknown'){
   add('reply','我能查进度、风险、负责人与下一步。若这是沟通内容，请点下方按钮核对。<div class="ca-actions">'+button('convert','整理为沟通记录',q)+'</div>');return
  }
  const turn=++session
  lock(true)
  try{
   await saveQueue
   if(saveError||saving)throw Error('工作台尚未保存，请先处理保存提示。')
   tell('正在核对项目台账…')
   const [a,info]=await Promise.all([get(path(id,'progress')),get(path(id,'info'))])
   if(a.project_id!==id||info.project_id!==id||a.workspace_revision!==info.workspace_revision||a.workspace_revision!==managerState.revision)throw Error('台账已在其他页面更新，请先复制输入内容，刷新工作台后再试。')
   tell()
   if(type==='note')return preview(id,q,a)
   const field=topics.find(t=>t[1].test(q))
   if(field)lastTopic=field[0]
   const query=!field&&lastTopic&&/依据|证据|为什么|这点|这项|这条/.test(q)?lastTopic+' '+q:q
   const card=add('reply',overview(a,info,query,type));reveal(card)
   if(isLocal()&&/研判|深入分析|建议追问|优先.*[问核查]|最.*[担盯]|该问什么|重点追问/.test(q))await suggest(query,id,turn)
  }catch(err){tell(err.message);box.value=q}
  finally{lock(false);if(!activeDraft)box.focus({preventScroll:true})}
 }
 function startNote(){
  if(activeDraft)return
  mode='note';shortcuts();tell('记录模式 · 先生成可编辑的预览，确认后才写入。');box.focus()
 }
 function preview(id,q,a){
  const f=extract(q)
  const area=(k,t,n)=>`<label>${t}<textarea name="${k}" rows="${k==='result'?3:2}" maxlength="${n}" ${k==='result'?'required':''}>${s(f[k])}</textarea></label>`
  const before=a.progress.weekly_progress
  const d=activeDraft=add('draft',lead('待确认 · '+label(row(id)))+
    `<div class="ca-caption">${s(id)}　仅更新进度，保留历史、评分和灯色。</div>${before?'<details><summary>查看更新前的进度</summary><p>'+s(before)+'</p></details>':''}
    <form>${area('result','最新进展',2000)}${area('risk','待处理疑点（可选）',1000)}${area('next','下一步约定（可选）',500)}
    <label class="ca-signer">确认人<input name="who" required maxlength="60" value="项目经理人"></label>
    <div class="ca-actions">${button('commit','确认更新进度','','ca-primary')}${button('save','只存草稿')}${button('discard','取消')}</div></form>`,false)
  d.state={id,q,revision:a.workspace_revision}
  d.querySelector('form').onsubmit=e=>e.preventDefault()
  d.querySelectorAll('textarea').forEach(t=>{t.value=t.value.slice(0,t.maxLength)})
  dlg.classList.add('ca-review');reveal(d)
 }
 function clearDraft(){
  activeDraft?.remove();activeDraft=null;dlg.classList.remove('ca-review');tell()
 }
 async function commit(saveOnly){
  const card=activeDraft
  if(!card||busy)return
  const form=card.querySelector('form')
  if(!form.reportValidity())return
  const {id,q,revision}=card.state
  const v=Object.fromEntries(new FormData(form))
  for(const k in v)v[k]=v[k].trim()
  if(!v.result||!v.who)return tell('请填写进展和确认人。')
  for(const txt of [q,v.result,v.risk,v.next]){
   const check=locate(txt,rows(),id)
   if(id!==chosen||check.id!==id||check.error)return tell(check.error||'项目与草稿不一致，请重新核对。')
  }
  lock(true)
  try{
   await saveQueue
   if(saveError||saving||revision!==managerState.revision||dirty||suiteAPI.busy||extrasUI.busy||verifyUI.busy)throw Error('页面有其他修改。请先处理变更，再核对本次进度。')
   tell('正在核对台账版本…')
   const text=saveOnly?[v.result,v.risk&&'待处理疑点 · '+v.risk,v.next&&'下一步 · '+v.next].filter(Boolean).join('\n'):q
   if(!card.state.draft){
    const saved=await get(path(id,'minutes'),{name:'助手沟通 · '+new Date().toLocaleDateString('zh-CN'),text,revision})
    if(saved.project_id!==id||!saved.draft_id)throw Error('未收到草稿编号，请到跟进与报告核对。')
    card.state.draft=saved.draft_id
   }
   if(saveOnly){
    clearDraft()
    return saySuccess(id,'草稿已保存','可在「跟进与报告」继续核对，正式进度未更改。')
   }
   const result=await get('/api/v1/minutes/confirm',{id,revision,draft_id:card.state.draft,approved:true,...v})
   if(result.status!=='confirmed'||result.project_id!==id)throw Error('请刷新查看确认状态。')
   const target=(result.updated.board?db.board:db.pool).find(x=>x.id===id)
   target.progress=result.updated.progress;target.history=result.updated.history
   managerState.revision=result.workspace_revision
   clearDraft()
   saySuccess(id,'进度已更新',v.result,v.risk,v.next)
   if(el('suite').hidden)render()
   else if(scopeId===id)await suiteAPI.show(activeSection-6,navigation)
  }catch(err){
   if(!activeDraft)tell('已更新。请刷新工作台查看最新进度。')
   else if(card.state.draft){
    clearDraft();say('已提交草稿，未能核实最终状态。请到「跟进与报告」核对，避免重复提交。'+err.message)
   }else tell(err.message+' 如遇网络中断，请先在跟进与报告中核对是否已生成草稿。')
  }finally{lock(false);box.focus({preventScroll:true})}
 }
 function saySuccess(id,title,content,risk='',next=''){
  const d=add('reply',lead(num(id)+' · '+title)+block('沟通记录',content,'ca-next')+block('待处理疑点',risk,'ca-warn')+block('下一步约定',next)+`<div class="ca-actions">${button('timeline','查看时间线 ↗')+button('ask','再查进展','现在进展怎么样？')}</div>`)
  reveal(d)
 }

 async function dictate(){
  if(rec){if(rec.state==='recording')rec.stop();return}
  if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)return tell('此浏览器不支持录音，请直接输入文字。')
  if(!confirm('请先征得同意。语音只在本页转写，最长 90 秒。转写后请先核对文字，再点发送。'))return
  const turn=++session
  lock(true);tell('请允许浏览器使用麦克风…')
  let stream
  try{
   stream=await navigator.mediaDevices.getUserMedia({audio:true})
   const r=rec=new MediaRecorder(stream),chunks=[]
   const stop=setTimeout(()=>{if(r.state==='recording')r.stop()},90000)
   r.ondataavailable=ev=>{if(ev.data.size)chunks.push(ev.data)}
   r.onstop=async()=>{
    clearTimeout(stop);stream.getTracks().forEach(t=>t.stop());rec=null
    mic.disabled=true;mic.innerHTML=icon('mic');mic.setAttribute('aria-label','语音输入')
    try{
     const result={value:''}
     await extrasUI.decodeVoice(new Blob(chunks,{type:r.mimeType}),notice,result,()=>dlg.open&&turn===session)
     const text=[box.value,result.value].filter(Boolean).join(' ')
     box.value=text;tell('请核对编号、专业术语和数字。校正后点发送。')
    }catch(err){tell('语音未转写完成。'+err.message+' 可改用键盘输入。')}
    finally{lock(false);box.focus()}
   }
   r.start();mic.disabled=false;mic.innerHTML=icon('stop');mic.setAttribute('aria-label','停止录音')
   tell('正在录音 · 再点一次停止，最长 90 秒。')
  }catch(err){stream?.getTracks().forEach(t=>t.stop());rec=null;lock(false);tell('未能启动麦克风，请检查权限或改用文字输入。')}
 }
 async function dispatch(b){
  const act=b.dataset.caction,arg=b.dataset.arg
  if(act==='mic')return dictate()
  if(busy)return
  if(act==='close')return close()
  if(act==='commit'||act==='save')return commit(act==='save')
  if(act==='discard'){clearDraft();say('已取消，项目进度没有变化。');box.focus();return}
  if(act==='upload'){
   const [id,i]=JSON.parse(arg)
   if(row(chosen)?.extras?.some(f=>f.upload===id))return previewLine(id,i)
   return tell('该附件不属于当前项目，请核对。')
  }
  if(act==='evidence')return readOriginal(...JSON.parse(arg))
  if(activeDraft)return tell('请先确认或取消上方的草稿。')
  if(act==='note')return startNote()
  if(act==='cancelnote'){mode='';tell();shortcuts();return}
  if(box.value.trim())return tell('输入框里还有内容，请先发送或清空。')
  if(act==='ask'||act==='convert')return ask(arg,act==='convert'?'note':'query')
  if(act==='suggest'){lock(true);try{await suggest(arg,chosen,++session)}finally{lock(false)}return}
  if(act==='timeline'||act==='profile'){
   const pid=chosen;close()
   if(act==='profile')return chooseProject(pid,5)
   if(!allowSwitch())return
   scopeId=pid
   if(selectedPool())current=db.pool.indexOf(selectedPool())
   await toolPage(6)
   if(scopeId!==pid||activeSection!==12)return
   const recent=[...el('suite').querySelectorAll('.timeline-grid>.extcard details')].find(t=>t.querySelector('summary')?.textContent.includes('助手沟通'))
   if(recent){recent.open=true;recent.scrollIntoView({block:'nearest'})}
  }
 }
 return {mount}
})()

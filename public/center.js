window.center=(()=>{
const art='<svg class="film" viewBox="0 0 380 145" preserveAspectRatio="xMaxYMid slice" aria-hidden="true"><defs><linearGradient id="cdfilm-sheet" x2="1" y2="0.35"><stop stop-color="#a9e4ff" stop-opacity=".3"/><stop offset=".32" stop-color="#57cce8" stop-opacity=".52"/><stop offset=".57" stop-color="#fbffff" stop-opacity=".84"/><stop offset=".81" stop-color="#4792ee" stop-opacity=".68"/><stop offset="1" stop-color="#1274dc" stop-opacity=".74"/></linearGradient><linearGradient id="cdfilm-fine" x1="0" x2="1" y1=".35" y2=".7"><stop stop-color="#74cff2" stop-opacity="0"/><stop offset=".5" stop-color="#1164bb" stop-opacity=".7"/><stop offset="1" stop-color="#51d1ec"/></linearGradient><pattern id="cdfilm-mesh" width="20" height="20" patternUnits="userSpaceOnUse" patternTransform="skewX(-26)"><path d="M0 20V0H20" stroke="#599bcd" opacity=".16" fill="none"/></pattern><g id="cdfilm-film"><path d="M0 62Q74 79 142 47T269 18L356 57Q301 38 216 84T79 99Z" fill="url(#cdfilm-sheet)" stroke="#edfcff" stroke-width="1.1"/><path d="M79 99Q140 125 216 84T356 57" fill="none" stroke="url(#cdfilm-fine)" stroke-width="1.6"/><path d="M41 81Q109 98 180 67T318 40" stroke="#fff" fill="none" opacity=".68"/></g></defs><rect width="100%" height="100%" fill="url(#cdfilm-mesh)"/><g transform="translate(44 -13) rotate(-7 200 80)"><use href="#cdfilm-film" y="43" opacity=".73"/><use href="#cdfilm-film" y="21"/><use href="#cdfilm-film"/><path d="M316 35v46M252 65v45M114 108v47" stroke="#4485d3" stroke-dasharray="3 3" opacity=".65"/></g></svg>'
 const short=id=>id.split('-').pop()
 const clean=x=>String(x||'').toLowerCase().replace(/\s+/g,'')
 const yearDate=v=>v?String(v).slice(5,10).replace('-','.'):'未定'
 const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(new Date())
 const iso=v=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(new Date(v))
 const prefer=k=>sessionStorage.getItem('center.'+k)||''
 let manager=prefer('me'),lead=false,chosen='',only=false,keyword='',segment='',pageNo=0,meta={},libraryType='',libText='',cacheId=0,error='',channel='我的项目',focusGroup=''
 const tags=['全部','申报初筛','在库验证','待分配']
 const assigned=window.staffManager||''
 const list=()=>[...myBoard(),...db.pool.filter(p=>!db.board.some(b=>b.id===p.id))]
 const owner=p=>p?.owner||p?.coordinator||''
 const people=()=>assigned?[assigned]:[...new Set([...(window.managerRoster||[]),...db.board.map(owner),...db.pool.map(owner)].filter(Boolean))]
 const me=()=>assigned||(people().includes(manager)?manager:people()[0]||'')
 const chief=()=>!assigned&&lead
 const actor=()=>inDemo()||chief()?'':me()
 const myBoard=()=>{const user=actor();return chief()||inDemo()?db.board:db.board.filter(b=>user&&b.owner===user)}
 const allowed=id=>!id||!db.board.some(b=>b.id===id)||myBoard().some(b=>b.id===id)
 async function personal(){
  if(!chief()||!chosen)return toast('请先选择一名项目经理。')
  const who=chosen
  try{
   const result=await suiteAPI.api('/manager-link',{name:who},'')
   if(!chief()||chosen!==who)return
   modal('项目经理专属入口',info(e(who)+'　仅可操作本人负责的项目，不能切换人员或主任。请只交给本人。')+
    '<div class="c-share"><a class="rolelink" target="_blank" rel="noopener noreferrer" href="'+safe(result.url)+'">'+e(who)+'的工作台 ↗</a><button onclick="center.copy(this)">复制入口</button></div>'+
    small('本次入口有效至 '+e(new Date(result.until).toLocaleString('zh-CN'))+'，服务重启后需重新生成。'))
  }catch(err){toast(err.message)}
 }
 const infoOf=p=>meta[p.id]||{}
 const tasks=p=>infoOf(p).tasks||[]
 const pending=p=>tasks(p).filter(x=>!x.reply)
 const need=p=>p.need&&!/^(?:无|暂无|无须|无需|—|-)$/.test(p.need)?p.need:''
 const requests=p=>pending(p).filter(x=>x.to==='中心主任')
 const sourceNeed=p=>!!(p.m&&p.key&&need(p)&&!tasks(p).some(x=>x.origin===need(p)||x.text===need(p)))
 const countNeed=p=>requests(p).length+(sourceNeed(p)?1:0)
 const openReq=p=>countNeed(p)>0
 const latest=p=>tasks(p).filter(x=>x.reply&&x.to==='中心主任').sort((a,b)=>b.reply.id-a.reply.id)[0]
 const nudge=p=>requests(p).length?'主任待答复':sourceNeed(p)?'台账待确认':infoOf(p).drafts?'待核草稿':p.m?lamp(p).reason:stateWord(p)
 const sched=p=>p.m?stages[stage(p.m)]+' · '+(p.gate&&p.gate!=='无'?'技术 '+p.gate:'业务 M'+p.m):'申报初筛 · '+trackName(p)
 const taskText=p=>p.m?p.task:p.final?.task||p.summary||p.task||'核对申报主体与材料'
 const highlighted=p=>!lead&&latest(p)?'主任已答复 · '+latest(p).reply.reason:infoOf(p).submitted?.length===3&&!p.m&&!p.votes?.length&&!p.final?'三方已交，待查看':infoOf(p).drafts?infoOf(p).drafts+' 份草稿待确认':infoOf(p).latest?.next||taskText(p)
 const unplanned=p=>!p.m&&!p.final
 const cmp=(a,b)=> Number(unplanned(a))-Number(unplanned(b))||(lead?Number(openReq(b))-Number(openReq(a)):0)||Number(!!b.m)-Number(!!a.m)||(a.m?rank(a):2)-(b.m?rank(b):2)||(b.m?lamp(b).days:0)-(a.m?lamp(a).days:0)
 const labelDate=p=>p.m?`${chip((p.flag==='卡点未解'||p.flag==='拟中止'?p.flag+' · ':'')+lag(p),lamp(p).tone)}<small>原定 ${yearDate(p.baseline||p.plan)}　${p.real?'实际':'预计'} ${yearDate(p.real||p.forecast)}</small>`:chip(unplanned(p)?'未列计划':stateWord(p),p.final?tone(p):'gray')+`<small>${e(p.final?.date||'仅初筛阶段')}</small>`
 const action=(label,call,cl='')=>`<button type="button" class="${cl}" onclick="${e(call)}">${label}</button>`
 const call=(method,...args)=>'center.'+method+'('+args.map(v=>JSON.stringify(v)).join(',')+')'
 const to=(p,k)=>`chooseProject(${JSON.stringify(p.id)},${k})`
 function mount(){
  const frame=el('frame')
  document.body.classList.add('c12')
  el('crumb').innerHTML='<button class="c-logo" onclick="go(0)"><img alt="MC" src="icon.svg">上海湾区先进膜材概念验证中心</button>'
  frame.querySelector('header').after(el('sideLinks'))
 }
 function nav(k){
  if(assigned&&k===17)k=0
  if(k===0||k===17){if((k===17)!==lead){keyword='';only=false;chosen='';segment='';pageNo=0;channel='我的项目'}lead=k===17;sessionStorage.setItem('center.view',lead?'chief':'manager')}
  const tabs=assigned?[[0,e(assigned)+'的工作台',0]]:[[0,'项目经理',0],[17,'中心主任',9]]
  el('status').innerHTML='<div class="c-switch">'+tabs.map(([v,l])=>action(l,'go('+v+')',v===(lead?17:0)?'on':'')).join('')+'</div>'
  if(!lead&&!assigned&&people().length){
   el('status').insertAdjacentHTML('beforeend',`<label class="c-manager">切换经理<select id="managerSwitch" aria-label="切换项目经理">${people().map(n=>`<option value="${e(n)}" ${me()===n?'selected':''}>${e(n)} · ${db.board.filter(p=>p.owner===n).length} 项在库</option>`).join('')}</select></label>`)
   el('managerSwitch').onchange=ev=>{const x=ev.target.value;ev.target.value=me();setMe(x)}
  }
  if(assigned)el('status').insertAdjacentHTML('beforeend','<small>专属入口 · 仅本人</small>')
  el('roletools').innerHTML=link('使用帮助','center.guide()')+extrasUI.btn('退出','signout')
  const sections2=[[lead?17:0,'工作台',0],[1,'初筛尽调',1],[2,'验证看板',2],[13,'设备管理',3],[18,'资料与知识库',5],[15,'接口设置',11]]
  el('sideLinks').innerHTML=sections2.filter(([k])=>!assigned||k!==15).map(([n,label,i])=>action(icon(i)+label,n===7||n===15?'toolPage('+(n-6)+')':'go('+n+')',(k===n||n===18&&k===7)?'selected':'')).join('')+action('查找项目　⌕','center.finder()','c-search')+action('＋ 导入 BP','center.importBP()','c-add')
 }
 function scope(k){
  const p=activeProject(),b=selectedBoard()
  if(!p)return ''
  const a=[[16,'进展总览'],[5,'项目档案'],[3,'材料与依据'],[8,'材料收发'],[12,'跟进与报告'],[9,b?'阶段评估':'三方评审']]
  const subtitle=(b?stages[stage(b.m)]:trackName(p))+'　 /　'+(owner(b||p)||'未分配')
  return `<div class="scopebar c-scope"><div><small>${e(p.id)}　 /　${e(subtitle)}</small><div><b>${e(p.name)}</b>　${b?light(b):chip(stateWord(p),tone(p))}</div></div><div class="row">${action('评审登录入口 ↗',`roleMenu('review')`)}${action('项目方登录入口 ↗',`roleMenu('申请')`)}${action('更多操作 ▾','center.more()')}</div></div>`+
   `<div class="c-navigation">${a.map(([n,t])=>action(t,n===3?'center.materials()':to(p,n),n===k||n===3&&k===6?'active':'')).join('')}</div>`+
   ([3,6].includes(k)?`<div class="c-subnav">${[[3,'原件、设备与证据'],[6,'材料分析']].map(([n,t])=>action(t,n===3?'center.materials()':to(p,n),k===n?'on':'')).join('')}</div>`:'')
 }
 function more(){
  modal('项目操作',`<div class="c-options">${[['角色专属入口','roleMenu()'],['送评与回票','toolPage(3)'],['材料收发与合同','toolPage(2)'],['资方授权','toolPage(4)'],['投后跟进','toolPage(5)'],['材料分析','toolPage(0)']].map(([n,c])=>btn(n,'box.close();'+c)).join('')}</div>`)
 }
 function finder(){
  modal('查找项目',`<input class="c-find" id="cQuery" type="search" placeholder="输入编号、项目、申报单位或内部跟进人" oninput="center.search(this.value)"><div id="cResults"></div>`)
  search('');el('cQuery').focus()
 }
 const match=(p,v)=>clean([p.id,p.name,p.short,p.org,p.code,owner(p),db.pool.find(x=>x.id===p.id)?.org].join(' ')).includes(clean(v))
 function search(v){
  const found=list().filter(p=>match(p,v))
  el('cResults').innerHTML=small('共 '+found.length+' 项'+(found.length>50?'，显示前 50 项，请细化关键词':''))+found.slice(0,50).map(p=>action(`<b>${e(short(p.id))}　${e(p.name)}</b><small>${e(sched(p))}　${e(owner(p)||p.org||'未分配')}</small>`,'box.close();'+to(p,p.m?16:5),'c-result')).join('')
 }
 function guide(){
  modal('工作台使用帮助',`<h3>导入新案例</h3><p>点击「导入 BP」，一起选入财务表、测试记录和回执。核对归属后建档。图片和扫描件需先转成文字。选择真实企业时，保存后自动查询工商。名称和代码一致再查司法及专利。赛事样例只查本地。</p><h3>项目内办理</h3><p>项目档案看摘要和交叉核查。材料与依据查原件、管理设备，在材料收发登记来件或发原件给项目方。进展总览派发事项，跟进与报告记录电话、走访和验证报告。</p><h3>送评与反馈</h3><p>资格复核后可正式送评。在三方评审勾选文件，生成本轮技术、产业、投资入口，三人交齐再取回。会阅只收意见，不改变评分。</p><h3>内部视图</h3><p>演示入口可切换身份。主任点选经理后可生成专属入口，经理只能操作本人负责的验证项目。项目方、专家、资方须使用各项目的独立入口。台账里写的协调事项需确认后才会交办。</p>`+row(btn('原版总览','box.close();go(19)')+btn('操作说明','box.close();workbenchGuide()')+(assigned?'':btn('独立演练','box.close();openDemo()'))))
 }
 async function load(){
  const ticket=++cacheId
  await saveQueue
  const result=await suiteAPI.api(inDemo()?'/center-practice':'/center',null,'')
  if(ticket!==cacheId)return
  meta=result.result;error=result.revision!==managerState.revision?'另一窗口已更新项目，请刷新页面同步档案。':''
 }
 async function paint(){
  const n=navigation
  pageNo=0
  app.innerHTML='<div class="c-loading">正在同步项目台账…</div>'
  try{await load()}catch(err){error='同步未完成，'+err.message;meta={}}
  if(n!==navigation)return
  app.innerHTML='<div class="c-desk">'+(error?info(e(error)+btn('刷新页面','location.reload()')):'')+(screen===16?progress():screen===18?archive():dashboard())+'</div>'
 }
 async function receipts(){
  const n=navigation,p=activeProject()
  if(!el('crx'))return
  try{await saveQueue;await suiteAPI.update();if(n===navigation&&el('crx'))el('crx').innerHTML=receiptList(p)}catch{}
 }
 async function merge(id){
  const p=selectedPool(),doc=suiteAPI.state.docs.find(x=>x.id===id)
  if(!doc||!p||suiteAPI.state.pid!==p.id)return
  try{
   const data=await suiteAPI.api('/file/'+id)
   if(scopeId!==p.id||!allowSwitch())return
   if(!confirm('复核后会更新选定的资格项并归档原有评分。确认使用本项目来件「'+doc.name+'」？'))return
   current=db.pool.indexOf(p);pick(current,3)
   supplement(new File([data],doc.name),p)
  }catch(err){toast(err.message)}
 }
 function projected(){
  const all=list()
  if(lead)return all.filter(x=>(!chosen||owner(x)===chosen)&&(!only||openReq(x))&&(!segment||(segment==='待分配'?!owner(x):segment==='在库验证'?x.m:!x.m))&&match(x,keyword)).sort(cmp)
  if(channel==='全部项目'&&inDemo())return all.filter(x=>match(x,keyword)).sort(cmp)
  if(channel==='待分配')return all.filter(x=>!owner(x)&&match(x,keyword)).sort(cmp)
  const my=all.filter(x=>owner(x)===me()&&me())
  return my.filter(x=>match(x,keyword)).sort(cmp)
 }
 function dashboard(){
  const all=list(),managers=people(),n=all.filter(openReq).length,unassigned=all.filter(x=>!owner(x)).length
  if(inDemo()&&!lead)channel='全部项目'
  else if(!lead&&!managers.length)channel='待分配'
  const owned=all.filter(p=>owner(p)===me()&&me())
  const mine=lead?all:owned,late=mine.filter(p=>p.m&&lamp(p).days>0),reds=mine.filter(p=>p.m&&rank(p)===0)
  const focus=[...mine].filter(x=>openReq(x)||latest(x)||infoOf(x).drafts||x.m&&rank(x)<2).sort(cmp)[0]
  const headline=lead?'团队进度与决策':(me()?e(me())+'的工作台':'项目工作台')
  const summary=lead?`${managers.length} 位项目经理　·　${db.board.length} 项在库　·　${all.length-db.board.length} 项申报　·　${reds.length} 项红灯`:`负责 ${owned.length} 项　·　今日已跟进 ${owned.filter(x=>infoOf(x).latest?.time&&iso(infoOf(x).latest.time)===today()).length} 项　·　${late.length} 项较原计划延后`
  return `<section class="c-hero"><div>${art}<small>${today().replaceAll('-',' / ')}　　${lead?'中心主任':'项目经理'}视图</small><h1>${headline}</h1><p>${summary}</p></div></section>`+
   (lead?`<div class="c-team">${managers.map(x=>{
    const arr=all.filter(t=>owner(t)===x),r=arr.filter(t=>t.m&&lamp(t).days>0).length,c=arr.filter(openReq).length,f=arr.filter(t=>infoOf(t).latest?.time&&iso(infoOf(t).latest.time)===today()).length
    return action(`<div class="c-line"><i>${e(x[0])}</i><b>${e(x)}</b><span>${arr.length} 项</span></div><div class="c-strip">${arr.map(t=>`<i class="${t.m?lamp(t).tone:'gray'}"></i>`).join('')}</div><div class="c-stat"><span>今日跟进 ${f}</span><span>延后 ${r}</span><span>待协调 ${c}</span></div>`,call('forOwner',x),'c-person '+(chosen===x?'active':''))
   }).join('')}</div>`:focus?`<div class="c-remind">${icon(6)}<b>项目助手提醒</b><span>${e(short(focus.id))}　${e(latest(focus)?.reply?.reason||need(focus)||highlighted(focus))}${focus.m&&lamp(focus).days>0?'　·　较原计划延后 '+lamp(focus).days+' 天':''}</span>${action('查看进展 →',to(focus,16),'link')}</div>`:'')+
   `<section class="c-panel"><div class="c-head"><h2>${lead?chosen?e(chosen)+'负责的项目':'全中心项目进展':channel==='我的项目'?'项目跟进':channel}</h2>`+
   (lead?`<div class="c-toggle">${(chosen?action('生成经理专属入口','center.personal()','c-outline'):'')+action('全部人员',`center.forOwner('')`,!chosen?'active':'')}${action('只看待协调 '+n,'center.setOnly()',only?'active':'')}</div><select aria-label="项目范围" onchange="center.filter(this.value)">${tags.map((x,i)=>`<option ${segment===x?'selected':''} value="${i?x:''}">${x}</option>`).join('')}</select>`:`<div class="c-toggle">${(inDemo()?['全部项目']:assigned?['我的项目']:['我的项目','待分配']).map(x=>action(x+(x==='待分配'?' '+unassigned:''),call('filter',x),x===channel?'active':'')).join('')}</div>`)+
   `<input type="search" value="${e(keyword)}" aria-label="筛选项目" placeholder="编号、名称或单位" oninput="center.filterText(this.value)">${link('同步','center.sync()')}</div><div id="c-list">${grid()}</div></section>`+
   `<div class="c-meta"> 按原计划、预计日期与卡点计算预警。今日跟进统计已确认的沟通与报告，申报阶段不计进度灯色。 ${link('阶段与灯色说明','lampInfo()')} · ${link('项目总览','go(19)')} · ${assigned?'':link('独立演练','openDemo()')}</div>`
 }
 function grid(){
  const arr=projected(),rows=arr.slice(pageNo*20,(pageNo+1)*20)
  const html=rows.map((p,i)=>{
   const r=infoOf(p),last=latest(p)
   let route=p.m?12:5,button=p.m?'记跟进':'办理初筛'
   if(!owner(p)&&!(channel==='我的项目'&&!lead)){button='分配跟进人';route=-1}
   if(lead&&openReq(p)){button=requests(p).length?'处理请求':'核对协调项';route=16}
   else if(lead&&owner(p)){button='查看进展';route=16}
   else if(!p.m&&r.round&&!p.final){button='查看回票';route=9}
   const extra=(p.m||owner(p)?'':`<span class="c-pending">未分配${channel==='我的项目'&&!lead?' · 建议认领':''}</span>`)
   const waiting=pending(p).filter(x=>x.to==='项目方'),returned=waiting.filter(x=>x.received).length
   const status=[returned?returned+' 项已回传，待核对':'',waiting.length>returned?(waiting.length-returned)+' 项待补交':''].filter(Boolean).join(' · ')
   const firstUnplanned=unplanned(p)&&i>0&&!unplanned(rows[i-1])
   return `<div class="c-tr${firstUnplanned?' c-plan-end':''}" data-project="${e(p.id)}"><div>${action(`<em>${e(short(p.id))}</em>${e(p.name)}`,to(p,p.m?16:5),'c-project')}<small>${lead&&owner(p)?e(owner(p))+'　·　':''}${e(sched(p))}</small>${extra}</div>
    <div><b>${e(lead?p.progress||(p.m?p.job:stateWord(p)):p.job||p.org)}</b><small>${e(highlighted(p))}</small>${status?action(status,to(p,8),'link c-returned'):r.docs?.length?small('已登记 '+r.docs.length+' 份材料'):''}</div>
    <div>${labelDate(p)}</div>`+
    (lead?`<div>${openReq(p)?chip(nudge(p),'gold')+`<small>${e(requests(p)[0]?.text||need(p))}</small>`:last?chip(last.reply.outcome,'green')+small(e(last.reply.reason)):small('暂无请求')}</div>`:'')+
    `<div class="c-ops c-project-ops">${action(button,route<0?call('assign',p.id):to(p,route),'c-outline')}${action('补件收发',to(p,8),'c-outline')}
     ${action(lead?'项目档案':route===16?'材料与依据':'进展与事项',to(p,lead?5:route===16?3:16),'link')}${action('项目方登录',`roleMenu('申请',${JSON.stringify(p.id)})`,'link')}</div></div>`
  }).join('')
  return `<div class="c-table ${lead?'chief':''}"><div class="c-tr c-th"><div>项目与阶段</div><div>${lead?'进展与下一步':'今天要做什么'}</div><div>对照原计划</div>${lead?'<div>需要协调</div>':''}<div>操作</div></div>${html||'<p class="c-empty">当前范围没有匹配的项目，试试其他筛选条件。</p>'}</div>`+
   (arr.length>20?row((pageNo?btn('上一页','center.step(-1)'):'')+small(`第 ${pageNo+1} 页 · 共 ${arr.length} 项`)+(arr.length>(pageNo+1)*20?btn('下一页','center.step(1)'):'')):'')
 }
 const repaint=()=>{pageNo=0;app.querySelector('.c-desk').innerHTML=dashboard()}
 function setMe(x){
  if(assigned||lead||!people().includes(x)||x===me()||!allowSwitch())return
  manager=x;sessionStorage.setItem('center.me',x);channel='我的项目';keyword='';pageNo=0;scopeId=''
  go(screen===2?2:0)
 }
 function forOwner(x){chosen=chosen===x?'':x;keyword='';repaint()}
 function filter(v){if(lead)segment=v;else channel=v;keyword='';repaint()}
 function filterText(v){keyword=v;pageNo=0;el('c-list').innerHTML=grid()}
 function step(v){pageNo+=v;el('c-list').innerHTML=grid()}
 function assign(id){
  const p=list().find(x=>x.id===id)
  if(!p||assigned)return
  if(p.m)return manage(db.board.indexOf(p))

  modal('分配内部跟进人',`<p>${e(p.id+'　'+p.name)}</p>`+input('who','项目经理',owner(p)||me(),'text','required maxlength="80" list="roster"')+'<datalist id="roster">'+people().map(n=>'<option value="'+e(n)+'"></option>').join('')+'</datalist>'+small('仅更新中心内部分工。申报书中的企业负责人保持不变。'),v=>{
   if(list().filter(t=>t.id!==id&&owner(t)===v.who).length>=3&&!confirm('已负责 3 项或以上，确认继续分配？'))return false
   p.coordinator=v.who;audit(p,'内部跟进人分配给 '+v.who);pageNo=0
  },'确认分配')
 }
 function reviewSteps(s){
  const done=s.count===3,d=selectedPool(),consult=s.mode==='consult',ready=s.gate&&done,returned=!!(d?.votes?.length===3)
  let next=!s.gate?'选择本轮材料与任务':!done?'分别发送三位评审的专属入口':consult?'查看三方意见，按需交办后续事项':s.canSync?'取回评分，核对差异与理由':returned?'评分已回到档案，查看分级依据':'本轮已收齐，请核实资格及轮次'
  return `<section class="c-panel c-review"><div class="c-head"><h2>${e(next)}</h2>${s.gate&&!done?prime('打开三方入口',`roleMenu('review')`):ready&&s.canSync&&s.mode==='score'?prime('取回三票','syncBallots()'):returned?btn('查看评审结果','pick(current,4)'):btn('进展与事项','go(16)')}</div>`+
   `<div class="c-track">${[['01　核对资格',s.eligible?'可正式评分':s.gate&&!consult?s.track+' 轨':'可先征求意见'],...roles.map(x=>[x+'评审',s.submitted.includes(x)?'已提交':s.gate?'待提交':'待送达']),['结果回档',returned?'已取回':ready?consult?'意见已收齐':'待取回':`${s.count} / 3`]].map(([k,v],i)=>`<div class="${i===0||v==='已提交'||i===4&&ready?'now':''}"><b>${e(k)}</b><small>${e(v)}</small></div>`).join('')}</div></section>`
 }
 function progress(){
  const b=selectedBoard(),p=selectedPool(),x=b||p,r=infoOf(x),i=b?stage(b.m):0
  const track=stages.map((t,j)=>`<div class="${j===i?'now':j<i?'past':''}"><b>0${j+1}　${e(t)}</b><small>${j===i?e(b?b.job:stateWord(p)):j<i?'已过此阶段':'后续阶段'}</small></div>`).join('')
  const scope=(n,k)=>action(n,to(x,k),'link')
  const item=(k,v)=>`<div class="c-detail"><small>${e(k)}</small><span>${e(v||'待补充')}</span></div>`
  let plan=b?item('当前任务',b.job)+item('本周进度',b.progress)+item('验证指标',b.metrics)+item('原定与当前',`${b.baseline||b.plan||'未定'}　→　${b.real||b.forecast||'未定'}（${lag(b)}${b.derived?'，台账反推':''}）`)+item('关注风险',b.risk)+item('下一步',b.task)+(b.planHistory?.length?`<details><summary>计划调整记录</summary>${b.planHistory.map(v=>item(v.time,'原计划 '+v.original+'　'+v.reason)).join('')}</details>`:''):
  item('申报单位',p.org)+item('技术成熟度',`${p.trl?'TRL '+p.trl:'待核实'}　${trackName(p)}`)+item('项目摘要',simpleSummary(p))+item('资格判断',p.verified?qualify(p):'待经办人核实')+item('下一步',p.final?.task||p.task||p.summary)
  const tickets=tasks(x),acted=tickets.filter(t=>t.reply)
  function ticket(t){
   return `<div class="c-ticket"><div class="c-line">${chip(t.to,t.reply?'gray':'gold')}<small>${t.reply?e(t.reply.outcome):t.received?'已登记，待核对':'截至 '+e(t.until)}</small></div><p>${e(t.text)}</p>`+
    (t.reply?`<div class="c-answer">${e(t.reply.author)} · ${e(t.reply.outcome)}　${e(t.reply.reason)}<small>${e(iso(t.reply.created))}</small></div>`:
     row(t.to==='项目方'?scope(t.received?'核对来件':'查看登记入口',8):'')+
     (t.assessment?scope('复核整改',9):t.to==='中心主任'&&!lead?small('待中心主任答复'):action(t.to==='中心主任'?'处理请求':'记录结果',call('respond',t.id),'c-outline')))+`</div>`
  }
  const record=sourceNeed(x)?`<div class="c-ticket">${chip('台账待确认','gold')}<p>${e(need(x))}</p>${action('转主任协调',call('delegate','中心主任',true),'c-outline')} ${action('内部跟进',call('delegate','内部跟进',true),'link')}</div>`:''
  const summary=r.assessment
  const status=b&&r.stagePending?'阶段评估中　'+(r.submitted?.length||0)+' / 3 已交':b&&summary?summary.node+' · '+summary.result+(summary.outstanding?' · '+summary.outstanding+' 项待整改':''):b&&r.mode==='stage'?'已撤回':r.round?`${r.mode==='score'?'正式评分':'材料会阅'}　${r.submitted?.length||0} / 3 已交`:'尚未送评'
  return `<section class="c-panel"><div class="c-head"><h2>项目进展</h2>${b?labelDate(b):chip('申报阶段','gray')}${b?prime('更新进度',`manage(${db.board.indexOf(b)})`):prime('办理初筛',`pick(${db.pool.indexOf(p)},${nextPart(p)})`)}${link('刷新','center.sync()')}</div><div class="c-track">${track}</div></section>`+
   `<div class="c-columns"><div><section class="c-panel"><div class="c-head"><h2>进展大要</h2>${b?scope('跟进与录音 →',12):scope('查看完整项目档案 →',5)}</div>${plan}`+
   (b?item('技术验证',b.tech+'　'+(b.tr||''))+item('市场验证',b.market+'　'+(b.mr||'')):'')+
   row(scope('材料与依据',3)+scope('登记材料',8))+'</section>'+
   `<section class="c-panel"><div class="c-head"><h2>${b?'阶段评估':'三方评审'}</h2>${chip(status,'gray')}${scope(b?'评估与导出 →':'办理送评与回票 →',9)}</div>`+
   (b&&!r.stagePending&&r.mode!=='consult'?`<p>${summary?e(summary.reviewed)+' 已归档，可查看意见与整改记录。':'按任务书送评，或登记线下评估结果。'}</p>`:
   `<div class="c-three">${roles.map((v,j)=>`<div><b>${e(v)}评审</b><small>${['样品与工艺','客户与量产','资金与权属'][j]}</small>${chip(r.submitted?.includes(v)?'已提交':r.round?'待提交':'待送达',r.submitted?.includes(v)?'green':'gray')}</div>`).join('')}</div>`)+
   (p?.votes.length?action('查看档案内评分和依据',`pick(${db.pool.indexOf(p)},4)`,'link'):'')+(b?.key?`<details><summary>查看台账中的历史评审与跟进</summary>${originalHistory(b)}</details>`:'')+'</section></div>'+
   `<div><section class="c-panel"><div class="c-head"><h2>项目事项</h2>${prime('＋ 新增事项','center.delegate()')}</div><p>内部跟进人　<b>${e(owner(x)||'待分配')}</b> ${assigned||b&&!lead?'':action(owner(x)?'调整':'分配',call('assign',x.id),'link')}</p>`+
   (r.drafts?scope('查看 '+r.drafts+' 份待核草稿 →',12):'')+(r.docs?.length?scope('查看 '+r.docs.length+' 份登记材料 →',8):'')+
   (pending(x).map(ticket).join('')+record||'<p class="c-empty">暂无待办。需要时可分别向项目方、主任或内部同事发起事项。</p>')+
   (acted.length?`<h3>处理结果</h3>${acted.map(ticket).join('')}`:'')+
   '</section></div></div>'
 }
 function submitTask(title,body,submit,op){
  const id=scopeId
  modal(title,`<form id="c-dispatch">${body}<p id="c-err" role="alert"></p><button class="primary">${submit}</button></form>`)
  const f=el('c-dispatch')
  f.onsubmit=async ev=>{
   ev.preventDefault()
   const b=f.querySelector('button.primary');b.disabled=true
   try{await suiteAPI.api('/action',{...op,...Object.fromEntries(new FormData(f))},id)
    if(id!==scopeId||!f.isConnected)return
    box.close();render();toast('已记录在当前项目')
   }catch(err){el('c-err').textContent=err.message;b.disabled=false}
  }
 }
 function delegate(who='内部跟进',from=false){
  const p=selectedBoard()||selectedPool()
  submitTask('新增项目事项',`<p>${e(p.name)}</p>`+select('to','交给谁',['内部跟进','项目方','中心主任'],who)+area('text','需要处理的事与交付要求',from?need(p):'','required maxlength="600"')+input('until','截止日',shift(today(),3),'date')+input('author','发起人',lead?'中心主任':owner(p)||'项目经理')+small('选择项目方后，事项内容和截止日会在本项目的登记入口显示。其他事项仅内部可见。'),'保存事项',{action:'delegate',origin:from?need(p):''})
 }
 function respond(id){
  const p=activeProject(),t=tasks(p).find(x=>x.id===id),isLead=t.to==='中心主任'
  if(isLead&&!lead)return
  submitTask(isLead?'主任答复':'记录处理结果',`<p>${e(t.text)}</p>`+select('outcome','处理决定',isLead?['同意','调整方案','暂缓']:['已完成','取消'])+area('reason','依据与后续安排','','required maxlength="600"')+input('author','处理人',isLead?'中心主任':owner(p)||'项目经理')+small('答复留在项目中供内部查阅。不会自动改动原计划、材料或评分。'),'确认并回到项目',{action:'respond',target:id})
 }
 function fileList(){
  const data=Object.entries(files).filter(([,f])=>f.sha).map(([n,f])=>({n:+n,g:f.path.split('/')[0],name:fname(n),text:f.path,f}))
  const seen=new Set()
  for(const p of list()){
   const full=db.pool.find(x=>x.id===p.id),m=infoOf(p),text=p.id+'　'+p.name
   for(const t of [...(full?.extras||[]),...(p.reports||[]),...(m.evidence||[])])if(t.upload&&!seen.has(t.upload)){
    seen.add(t.upload);data.push({g:'项目新增原件',name:t.name,text,upload:t.upload,id:p.id})
   }
   for(const t of m.docs||[])data.push({g:'在线登记材料',name:t.name,text:text+' · 第 '+t.version+' 版 · '+t.owner,id:p.id,doc:t.id})
  }
  return data
 }
 function archive(){
  const data=fileList()
  const buckets=[...new Set(data.map(r=>r.g))]
  const menu=[['','所有资料'],...buckets.map(x=>[x,x.replace(/^\d+_/,'')])]
  return `<div class="c-head"><h1>资料全库</h1>${small('原始资料 '+Object.values(files).filter(f=>f.sha).length+' 份　·　项目新增及登记 '+(data.length-Object.values(files).filter(f=>f.sha).length)+' 份')}${btn('同步资料','center.sync()')}</div>
  <div class="c-archive"><div class="c-panel">${menu.map(([v,l])=>action(`<span>${e(l)}</span><em>${v?data.filter(x=>x.g===v).length:data.length}</em>`,call('bucket',v),libraryType===v?'active':'')).join('')}</div>
  <section class="c-panel"><div class="c-head"><input type="search" value="${e(libText)}" placeholder="输入文件名、项目编号或原始资料正文关键词" aria-label="检索资料" oninput="center.libSearch(this.value)">${link('多源底档检索','go(13);group=1;render()')}</div><div id="c-files">${results(data)}</div></section></div>`
 }
 function results(data){
  const term=clean(libText),hits=[]
  for(const r of data){
   if(libraryType&&r.g!==libraryType)continue
   const fromName=clean(r.name+r.text).includes(term)
   let line=-1
   if(!fromName&&r.f)line=Object.values(r.f.rows).findIndex(v=>clean(v).includes(term))
   if(!fromName&&line<0)continue
   const text=line>=0?Object.entries(r.f.rows)[line].join('　'):r.id?r.text:r.g
   const route=r.f?`view(${r.n},${line})`:r.doc?call('readDoc',r.id,r.doc,r.name):'previewExtra("/original/'+Number(r.upload)+'",'+JSON.stringify(r.name)+')'
   hits.push(`<div class="c-file"><i>${e(r.name.split('.').pop().toUpperCase().slice(0,6))}</i>${action(`<b>${e(r.name)}</b><small>${e(text.slice(0,140))}</small>`,route,'c-file-name')}${action(r.f?'下载原件':'打开项目',r.f?`downloadRaw(${r.n})`:`chooseProject(${JSON.stringify(r.id)},16)`,'link')}</div>`)
  }
  return small('共 '+hits.length+' 份')+hits.join('')
 }
 async function readDoc(id,num,name){
  const keep=scopeId
  try{
      if(scopeId===keep)await previewExtra('/file/'+num,name,null,id)
  }catch(err){toast(err.message)}
 }
 function bucket(v){libraryType=v;libText='';app.querySelector('.c-desk').innerHTML=archive()}
 let timeout
 function libSearch(v){libText=v;clearTimeout(timeout);timeout=setTimeout(()=>{if(el('c-files'))el('c-files').innerHTML=results(fileList())},200)}
 async function copy(b){
  const a=b.parentNode.querySelector('a')
  try{await navigator.clipboard.writeText(a.href);b.textContent='已复制'}
  catch{b.textContent='请右键复制左侧入口'}
 }
 async function reportFromDoc(id){
  const doc=suiteAPI.state.docs.find(x=>x.id===id),pid=scopeId
  if(!doc||suiteAPI.state.pid!==pid||!allowSwitch())return
  const lane=doc.type==='验证报告'?'report':doc.type==='技术报告'?'tech':'market'
  try{
   const data=await suiteAPI.api('/file/'+id,null,pid)
   const text=lineText(await extractFile(new File([data],doc.name)))
   if(scopeId!==pid||screen!==8)return
   await toolPage(6)
   if(scopeId===pid&&screen===12)extrasUI.create(lane,doc.name+' · 收件 '+id+' 第 '+doc.version+' 版',text.slice(0,100000),id)
  }catch(err){toast(err.message)}
 }
 function importBP(){if(!allowSwitch())return;intake()}
 function chooseFilter(v){
  for(const b of document.querySelectorAll('.projectChoice'))b.hidden=!clean(b.dataset.match).includes(clean(v))
 }
 function sync(){if(navigation&&!allowSwitch())return;if(error)location.reload();else render()}
 return {actor,chief,myBoard,allowed,personal,chooseFilter,materials(){if(!allowSwitch())return;query="";group=1;screen=3;render();scrollTo(0,0)},readOriginalBtn:action,copy,reportFromDoc,people,me,nav,mount,scope,guide,more,receipts,merge,reviewSteps,paint,setMe,forOwner,filter,filterText,step,assign,delegate,respond,bucket,libSearch,readDoc,finder,search,importBP,sync,setOnly(){only=!only;repaint()}}
})()

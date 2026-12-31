
const rank=x=>['red','gold','gray','green'].indexOf(lamp(x).tone)
function priority(b=db.board){return [...b].sort((x,y)=>rank(x)-rank(y)||Number(y.flag==='卡点未解')-Number(x.flag==='卡点未解')||lamp(y).days-lamp(x).days)}
const gateText=v=>({M1:'配方可行性',M2:'指标是否达标',M3:'工艺放大',M4:'连续运行稳定性',无:'本环节无技术评审'})[v]||'待核实'
const due=p=>p.task
const lag=p=>{const a=lamp(p);return a.days==null?'请补日期':a.days===0?'进度无偏差':a.days<0?'提前 '+(-a.days)+' 天':'延后 '+a.days+' 天'}
const stateWord=p=>p.fresh&&!p.verified?'待核资格':p.final?'已确认 '+p.final.grade:qualify(p)==='否决'?'建议 C · 暂缓':qualify(p)==='待补充'?'待补材料':!p.verified?'待核资格':grade(p)==='待评'?(p.votes.length?'已录 '+p.votes.length+'/3':'待评分'):label(p)
const nextPart=p=>p.final?4:qualify(p)==='待补充'?3:!p.verified&&qualify(p)==='否决'?1:!p.verified?3:4
const actionTitle=p=>p.final?'查看结论':nextPart(p)===1?'核对疑点':qualify(p)==='待补充'?'查缺件':p.verified?'查看评审':'核实资格'
function jumpInbox(i){go(1);filter=i;render()}
function jumpBoard(i){go(2);filter=i;render()}
function home(){
 const ps=db.pool,b=center.myBoard(),reds=b.filter(x=>rank(x)===0),gold=b.filter(x=>rank(x)===1),tasks=priority(b).filter(x=>rank(x)<3),wait=ps.filter(x=>intakeStage(x)===2)
 const stats=[['申报项目',ps.length,'个项目',ps.filter(p=>!p.verified).length+' 项待人工复核','go(1)',1],['待补材料',wait.length,'个项目','查看缺少哪些凭证','jumpInbox(2)',8],['在库验证',b.length,'个项目',`${b.filter(x=>rank(x)===3).length} 项按期或提前`,'go(2)',2],['需优先跟进',tasks.length,'个项目',chip(reds.length+' 红灯','red')+' '+chip(gold.length+' 黄灯','gold'),'jumpBoard(4)',11]]
 return cover(inDemo()?'演练工作台':'项目工作总览',inDemo()?'独立演练，不影响中心的申请及验证台账。':'从申报材料到阶段评审，查看每个项目的进展、依据与下一步。',btn(inDemo()?'返回中心工作台':'打开演练项目',inDemo()?'leavePractice()':'openDemo()')+(ps.length?btn('对外预览','preview()'):''))+(!ps.length?`<section class="panel gettingStarted"><h2>从一份新申报开始</h2><p>选择上方「载入演练项目」，核对四份虚构材料并建立档案，即可查看 BP、财务预测、客户回执和融资条款的交叉核查结果。</p></section>`:'')+`<div class="metrics">${stats.map(([n,num,u,s,act,i])=>`<button onclick="${act}"><small>${n}</small><i>${icon(i)}</i><div><b>${num}</b>${u}</div><div class="mtxt">${s}</div></button>`).join('')}</div>`+
 `<div class="maincols">${panel(row(h('申报初筛')+push(link('全部项目 →','go(1)')))+sub((ps.length>6?'最近 6 项　·　':'')+'点击项目查看摘要、原件、风险与后续动作。')+`<div class="hometable">`+tbl(['申报方 / 领域','首要核查事项','当前状态'],ps.slice(-6).map((p)=>tr([`<b>${p.id.slice(-3)}　${e(p.short)}</b>`+sub(e(p.sector)),e(p.final?.task||p.summary),chip(stateWord(p),tone(p))],`pick(${ps.indexOf(p)})`)).join(''))+'</div>')}
 ${panel(row(h('在库项目 · 优先跟进')+push(link('全部 '+b.length+' 项 →','go(2)')))+sub('先处理试验中断，再跟进延期与协调。')+tasks.slice(0,4).map(x=>`<button class="queue" onclick="chooseProject('${x.id}',12)"><i class="${lamp(x).tone}"></i><div><b>${e(x.id.slice(-3))}　${e(x.name)}</b><div>${e(x.risk)}</div><small>${e(due(x))}</small></div>${chip(lamp(x).reason==='卡点未解'?'试验受阻':lag(x),lamp(x).tone)}</button>`).join('')+(!tasks.length?info('当前无预警'):''))}</div>`+
 panel(row(h('验证项目分布')+small('按业务阶段分组')+push(link('打开验证看板 →','go(2)')))+stageBand())+recentWork()
}

function cover(title,desc,action){
 return `<div class="mast"><div><h1>${title}</h1><p>${desc}</p><div class="row">${prime('＋ 导入申报材料','intake()')}${action}</div></div></div>`
}
function intakeStage(p){
 if(p.final)return 5
 if(p.fresh&&!p.verified)return 1
 if(grade(p)==='C')return 3
 if(qualify(p)==='待补充')return 2
 return p.verified?4:1
}
function screenPool(){
 const q=query.trim().toLowerCase()
 return db.pool.filter(p=>(!filter||intakeStage(p)===filter)&&(!q||[p.id,p.org,p.sector,p.name,p.short,p.code].join(' ').toLowerCase().includes(q)))
}
function screeningList(list){
 if(!list.length)return `<div class="emptyCase">没有符合条件的申报项目。${link('清除筛选','go(1)')}</div>`
 return `<div class="scroll">`+tbl(['申报项目','成熟度建议','关注事项','当前状态','下一步'],list.map(p=>{
 const i=db.pool.indexOf(p),fresh=p.fresh&&!p.verified
 return tr([`<div class="idLine"><span>${p.id.slice(-3)}</span>${link(e(p.short),`event.stopPropagation();pick(${i})`)}</div>`+sub(e(p.name)),(p.track==='待核'?'待人工核对':trackName(p))+sub(p.trl?'TRL '+p.trl:'未填成熟度'),e(p.final?.task||p.summary),chip(stateWord(p),fresh?'':tone(p))+sub(p.final?'已定级':p.verified?'已人工复核':'待人工核实'),btn((fresh?'核实资格':actionTitle(p))+' →',`event.stopPropagation();pick(${i},${nextPart(p)})`)],`pick(${i})`)
 }).join(''))+`</div>`
}
function glance(list,id){
 const p=list.find(x=>x.id===id)||list[0]
 if(!p)return ''
 const i=db.pool.indexOf(p),gearIds=(p.gear||'').split(' ').filter(Boolean)
 return `<div class="row">${h('项目速览')}<div class="push">${chip(stateWord(p),p.fresh&&!p.verified?'':tone(p))}</div></div>
 <select aria-label="速览项目" onchange="el('glance').innerHTML=glance(screenPool(),this.value)">${list.map(t=>`<option value="${e(t.id)}" ${t===p?'selected':''}>${e(t.id.slice(-3)+'　'+t.short)}</option>`).join('')}</select>
 <h3>${e(p.name)}</h3><p>${e(simpleSummary(p))}</p>
 <div class="quickCounts">${[['申报原件',p.docs.length+p.extras.length,0],['尽调核查',p.risks.length,1],['匹配工位',gearIds.length,2]].map(([k,n,t])=>`<button onclick="pick(${i},${t})"><strong>${n}</strong><small>${k} ↗</small></button>`).join('')}</div>
 <h3>下一步</h3><p>${e(p.final?.task||p.task)}</p>
 <div class="actions">${prime('进入项目档案 →',`pick(${i})`)}${btn('查看送评范围',`chooseProject('${p.id}',9)`)}</div>`
}
function searchInbox(value){
 query=value
 const list=screenPool()
 el('inboxTable').innerHTML=screeningList(list)
 el('glance').innerHTML=glance(list)
 el('listCount').textContent=list.length+' 个项目'
}
function inbox(){
 const list=screenPool(),ps=db.pool
 const counts=['全部','待核资格','待补材料','建议 C','待评审或确认','已确认'].map((k,n)=>k+' '+(n?ps.filter(p=>intakeStage(p)===n).length:ps.length))
 return cover('初筛尽调','从申报原件提取摘要，对照实测数据，复核资格后送交三方评审。',ps.length?btn('导出全部评估单','report(-1)'):btn('载入演练项目','openDemo()'))+
 `<div class="row listTools">${tabs(counts,filter,i=>`filter=${i};render()`)}<input type="search" aria-label="搜索申报项目" oninput="searchInbox(this.value)" value="${e(query)}" placeholder="搜索项目编号、名称或申报单位"></div>`+
 `<div class="screenGrid"><div class="panel caseList"><div class="row">${h('申报项目')}<small id="listCount">${list.length} 个项目</small>${''}</div>
 <div id="inboxTable">${screeningList(list)}</div>
 <div class="intakeTip">${db.batch?e(db.batch):'不同项目的文件分别归档，请逐份核对送评范围。'}</div></div>
 <div class="panel" id="glance">${glance(list)}</div></div>`
}

const trackName=p=>p.track==='待核'?'待核轨道':p.track==='I'?'早期验证 · I 轨':'中试放大 · II 轨'
function summaryTab(p){
 const f=k=>p.facts.find(x=>x[0]===k),why=p.risks.filter(t=>t[1]!=='排除'&&t[1]!=='核实').slice(0,2)
 const line=(k,name)=>f(k)?`<div class="factbox"><small>${name}</small><p>${e(f(k)[1])}</p>${evs(f(k)[2])}</div>`:''
 return row(h('项目摘要')+(p.fresh?`<button type="button" id="autoStatus" class="link" onclick="el('aiProgress').scrollIntoView({block:'start'})">${modelLabel(p)}</button>`:'')+push(link('查看全部要素 →','showProjectTab(0)')))+info(e(simpleSummary(p)))+crossNotice(p)+`<p><b>制备方法　</b>${e(f('工艺')?.[1]||'待核对')}</p><div class="duo">${line('实测','已测到什么')||line('实测候选','实测候选')}${line('目标','要达到什么')||line('目标候选','目标候选')}</div>`+
 (p.fresh?metricsView(p.measures,m=>evs(m.ref)):'')+`<h3>优先核对的证据</h3>`+why.map(([n,l,t,r])=>`<div class="rule">${chip(l,l==='否决'?'red':'gold')}　${small(n?names[n-1]:'单独核对')}<p>${e(t)}</p>${evs(r)}</div>`).join('')+
 `<div class="actions">${btn('查看完整尽调','showProjectTab(1)')}${btn('实验方案与设备','showProjectTab(2)')}${btn('查看疑点与追问','caseAI()')}</div>`+fileBlock(p)+receivedProject(p)+(p.fresh?freshModel(p):'')
}
function fileBlock(p){
 return `<h3>申报原件　${p.docs.length+p.extras.length} 份</h3>`+p.docs.map(n=>`<button class="docitem" onclick="view(${n})"><i>${e(fname(n).split('.').at(-1).toUpperCase())}</i><b>${e(fname(n))}</b><span>打开 ↗</span></button>`).join('')+attachments(p)
}
function caseAI(){return toolPage(0)}
function simpleSummary(p){return p.overview||p.summary}
function digest(i){
 const p=db.pool[i]
 return `<div class="sheet"><b>上海湾区先进膜材概念验证中心　/　申报摘要　·　内部模拟</b><h1>${p.id}　${e(p.name)}</h1>${e(p.org)}　${e(p.time)}　${chip(stateWord(p),tone(p))}${info(e(simpleSummary(p)))}<h3>主要依据</h3>`+
 facts(p,true)+`<h3>需要优先核对</h3>`+p.risks.filter(x=>!['核实','排除'].includes(x[1])).slice(0,2).map(([n,l,t,r])=>`<div class="rule">${chip(l)}　${e(t)}${evs(r,true)}</div>`).join('')+
 `<h3>后续安排</h3>${e(p.final?.task||p.task)}<p>${e(p.final?p.final.owner+'　'+p.final.date:situation(p))}</p><hr>`+
 small('原始材料和完整风险见初筛尽调评估单。评级与扶持以负责人确认为准。')+'</div>'
}
function printDigest(i){printDoc(digest(i),'申报摘要-'+db.pool[i].id)}
function receivedProject(p){return '<div id="crx">'+receiptList(p)+'</div>'}
function receiptList(p){
 if(suiteAPI.state.pid!==p.id)return `<div class="actions">${btn('查看本项目线上收件与合同','toolPage(2)')}${link('刷新收件','refreshDocs()')}</div>`
 const docs=suiteAPI.state?.docs||[]
 return `<h3>线上收到的材料　${docs.length} 份</h3>`+(docs.length?docs.map(x=>`<button class="docitem" onclick="readSubmission(${x.id})"><i>${e(x.type)}</i><b>${e(x.name)}　·　第 ${x.version} 版</b><span>阅读 ↗</span></button>`).join(''):sub('申报方提交的文件将在此列出。'))+
 row(link('刷新收件','refreshDocs()')+link('登记材料或核对合同 →','toolPage(2)'))+sub('线上来件需单独核对，原资格与评分不会自动改变。')
}
async function readSubmission(id){
 const doc=suiteAPI.state.docs.find(x=>x.id===id)
 await previewExtra('/file/'+doc.id,doc.name)
}
async function refreshDocs(){const n=navigation;await suiteAPI.update();if(n===navigation){render();toast('已同步线上来件')}}


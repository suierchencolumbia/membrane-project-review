
const selectedPool=()=>db.pool.find(p=>p.id===scopeId)
const selectedBoard=()=>db.board.find(p=>p.id===scopeId)
const activeProject=()=>selectedPool()||selectedBoard()
const projectGroups=()=>[['申报项目',db.pool.filter(p=>!db.board.some(b=>b.id===p.id))],['在库项目',db.board]]
function scopePicker(k){
 return `<select aria-label="切换项目" id="scopePicker" onchange="chooseProject(this.value,${k})"><option value="">选择项目…</option>${projectGroups().map(([n,arr])=>`<optgroup label="${n}　${arr.length} 项">${arr.map(p=>`<option value="${e(p.id)}" ${scopeId===p.id?'selected':''}>${e(p.id.slice(-3))}　${e(p.short||p.name)}</option>`).join('')}</optgroup>`).join('')}</select>`
}
const purpose={3:'查工位、原始文件和核查依据',5:'查看项目档案',6:'依据当前项目材料提出追问',8:'上传原件、发补件通知和复核合同',9:'选定一项，再指定材料和本轮任务',10:'为单个项目开放限时摘要',11:'记录投资进度和季度跟进',12:'管理沟通记录、报告和待处理疑点',14:'核对企业与外部数据源'}
function pickProjectPage(k){
 const cards=projectGroups().map(([name,arr],j)=>panel(row(h(name)+chip(arr.length+' 项','gray'))+arr.map(p=>`<button class="projectChoice" onclick="chooseProject('${p.id}',${k})"><strong>${p.id.slice(-3)}</strong><span><b>${e(p.short||p.name)}</b>${sub(e(j?p.job:p.name))}</span><span data-pinfo="${e(p.id)}">${j?light(p):chip(stateWord(p),tone(p))}</span><span>→</span></button>`).join(''))).join('')
 return `<div class="pagehead"><div>${title(sections[k])}${small(purpose[k]+'。每次只处理一个项目。')}</div>${scopePicker(k)}</div>`+(k===3?row(btn('浏览中心全部设备和底档','openCommon()')):'')+`<div class="pickcols">${cards}</div>`
}
function scopeBar(k){
 const p=activeProject(),b=selectedBoard()
 return `<div class="scopebar"><div><small>${b?'在库项目':'申报项目'}　 /　${e(p.id)}</small><div><b>${e(p.name)}</b>　${b?light(b):chip(stateWord(p),tone(p))}</div></div><div class="row push"><label for="scopePicker">切换项目</label>${scopePicker(k)}${link('项目列表',`chooseProject('',${k})`)}</div></div>`
}
function chooseProject(id,k){
 if(!allowSwitch())return
 scopeId=id
 const p=selectedPool()
 if(p)current=db.pool.indexOf(p)
 if(k===5&&p)return pick(current)
 if(k===3||k===5)return go(k)
 toolPage(k-6)
}
function openCommon(){
 go(13)
}
function boardDetail(){
 const b=selectedBoard(),i=db.board.indexOf(b)
 return `<div class="pagehead">${title('在库项目档案')}${row(btn('跟进与报告','toolPage(6)')+btn('回验证看板','go(2)')+prime('更新进展',`manage(${i})`))}</div>`+
 `<div class="grid">${panel(h(e(b.job))+small(`${stages[stage(b.m)]}　·　${gateText(b.gate)}　·　${e(b.owner)}`)+info(e(b.task))+
 tbl(['事项','当前情况'],[['进度',lag(b)],['本周',b.progress],['指标',b.metrics],['风险',b.risk],['协调',b.need],['技术报告',b.tech+' '+(b.tr||'')],['市场报告',b.market+' '+(b.mr||'')]].map(([l,v])=>tr([l,e(v||'暂无记录')])).join(''))+
 '<h3>跟进记录</h3>'+historyList(b))}<div>${panel(h('本项目资料')+projectDocs(null,b)+row(btn('设备与底档','go(3)')+btn('三方评审','toolPage(3)')+btn('合同与补件','toolPage(2)')))}</div></div>`
}
function projectDocs(p,b){
 const stageId={'MN-2026-204':108,'MN-2026-206':109}[scopeId]
 return (p?fileBlock(p):'')+(b?.key?sourceLink(111,b.key,'查看本项目台账记录'):'')+(stageId?sourceLink(stageId,'','打开阶段报告'):'')+
 (b?.reports||[]).map((r,j)=>btn(e(r.name),`readReport(${db.board.indexOf(b)},${j})`)).join('')+`<p class="actions">${link('查看线上收件和合同 →','toolPage(2)')}</p>`
}
function projectSources(p,b){
 const records=new Map()
 const add=(id,k)=>{if(!files[id]?.rows[k])return;records.set(id+' '+k,[id,k])}
 if(p){
 if(p.reg)add(p.reg,'行10')
 if(p.fresh)for(const c of p.localHits)for(const {id,key} of c.hits)add(id,key)
 for(const x of [...p.facts,...p.risks,...recompute(p)])if(x.at(-1)&&!x.at(-1).startsWith('@'))for(const [id,k] of refs(x.at(-1)))add(id,k)
 }
 if(b?.key)for(const [k,s] of byFile(111))if(s.includes(b.id))add(111,k)
 for(const id of b?.id.endsWith('204')?[108]:b?.id.endsWith('206')?[109]:[])for(const k of ['块26','块28','块35 表行2','块61'])add(id,k)
 return [...records.values()]
}
function projectLibrary(){
 const p=selectedPool(),b=selectedBoard(),pr=p||b
 const attached=projectSources(p,b),list=gear.filter(v=>(pr.gear||'').split(' ').includes(v[1]))
 const match=v=>!query||v.toLowerCase().includes(query.toLowerCase())
 const found=list.filter(x=>match(x.join(' ')))
 const src=attached.filter(([id,k])=>match(fname(id)+' '+k+' '+files[id].rows[k]))
 const hits=evidenceGroups(src)+(p?.fresh?p.extras.map((v,i)=>`<details class="sourcegroup"><summary>${e(v.name)}</summary>${assetRows(v).map(([k,t],j)=>match(k+t)?`<div class="rule">${evs(freshRef(v,j))}<p>${e(t)}</p></div>`:'').join('')}</details>`).join(''):'')
 return `<div class="pagehead">${title('设备与底档')}${row(btn('管理关联工位','assignGear()')+link('浏览中心公共库 →','openCommon()'))}</div>`+
 tabs(['关联工位 '+list.length,'项目原件','核查依据 '+(attached.length+(p?.fresh?p.extras.reduce((s,t)=>s+assetRows(t).length,0):0))],group,i=>`group=${i};query='';render()`)+
 panel((group===1?'':row(`<input class="search" id="search" placeholder="在本项目内查找" value="${e(query)}" onkeydown="if(event.key==='Enter')doSearch()">`+prime('检索','doSearch()')+link('清空',"query='';render()")))+
 (group===1?projectDocs(p,b):group===0?(p?.plan?info(e(p.plan)):'')+small('下列设备来自项目建议或经理人关联。关联仅供核对能力，尚未预约。')+(found.length?'<div class="equipmentgrid">'+equipment(found)+'</div>':info(list.length?'没有匹配工位':'尚无明确的工位编号。可根据报告核实后关联中心设备。')):hits||info('暂时没有匹配的核查依据。')))
}
function assignGear(){
 const pr=activeProject(),ids=(pr.gear||'').split(' ')
 modal('关联工位 · '+e(pr.name),small('仅修改本项目的关联，不会变更中心设备或其他项目。')+gear.map(([,id,name])=>`<label class="equipcheck"><input type="checkbox" name="gear" value="${id}" ${ids.includes(id)?'checked':''}> <b>${id}</b>　${e(name)}</label>`).join(''),(v,f)=>{
 pr.manualGear=true;pr.gear=new FormData(f).getAll('gear').join(' ');audit(pr,'调整关联设备 · '+(pr.gear||'无'));group=0;query=''
 },'保存本项目工位')
}
function projectInput(){
 const p=selectedPool(),b=selectedBoard()
 const flowText=[...(suiteAPI.state.feed||[])].filter(x=>x.decision?.kind==='跟进确认').slice(0,6).map(x=>[x.name,x.decision.result,x.resolved?x.resolved.note:x.decision.risk,x.decision.next].join(' ')).join('\n')
 if(p?.fresh)return (flowText+'\n'+projectOriginalText(p)).slice(0,54000)
 const extras=[...(p?.extras||[])].map(x=>x.text).join('\n')
 const sources=projectSources(p,b).map(([id,k])=>docTitle(id)+' '+k+' '+files[id].rows[k].replace(/\s+/g,' ').slice(0,340)).join('\n')
 return [flowText,b?[b.job,b.progress,b.metrics,b.risk,b.task,b.tr,b.mr].filter(Boolean).join('\n'):'',sources,extras].filter(Boolean).join('\n').slice(0,42000)
}


async function selectForTool(key,seq){
 try{
 const overview=await suiteAPI.api('/activity')
 if(seq!==navigation)return
 el('app').querySelectorAll('[data-pinfo]').forEach(node=>{
  const stat=overview[node.dataset.pinfo]
  if(!stat)return
  const submitted=stat.mode==='consult'?'会阅':'评分'
  const status={6:stat.ai+' 次分析',8:stat.docs+' 份来件',9:stat.mode?submitted+' '+stat.count+'/3':'未送评',10:stat.grants+' 项授权',11:stat.stage||'未登记',12:'跟进与报告',14:'外部核查'}[key]
  node.innerHTML=chip(status,key===9&&stat.mode?stat.count===3?'green':'gold':'gray')
 })
 }catch{}
}
function evidenceGroups(src){
 const grouped=new Map()
 for(const [id,k] of src){if(!grouped.has(id))grouped.set(id,[]);grouped.get(id).push(k)}
 return [...grouped.entries()].map(([id,keys])=>`<details class="sourcegroup"><summary>${e(fname(id))}　${chip(keys.length+' 处','gray')}</summary>${keys.map(k=>`<div class="rule">${sourceLink(id,k,k)}<p>${e(files[id].rows[k].replaceAll(' ｜ ','　').slice(0,210))}</p></div>`).join('')}</details>`).join('')
}


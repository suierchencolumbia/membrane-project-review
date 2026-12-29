
const sign=p=>{let d=lamp(p).days;return d==null?'缺日期':(d>0?'+':'')+d+' 天'}


let boardGroup=-1,boardStyle=0
const stageName=()=>boardGroup<0?'全部阶段':stages[boardGroup]
const lights=['全部状态','红灯','黄灯','绿灯','需跟进','缺日期']
const inStage=(i=boardGroup)=>db.board.filter(p=>i<0||stage(p.m)===i)
const matchesLamp=(p,i=filter)=>i===0||i===4&&rank(p)<3||lamp(p).tone===['','red','gold','green',null,'gray'][i]
const boardRows=()=>priority(inStage().filter(x=>matchesLamp(x)))
function stageFocus(i){if(screen!==2){screen=2;boardStyle=0;scopeId='';scrollTo(0,0)}boardGroup=i;filter=0;render()}
function stageBand(full=false){
 return `<div class="stageband${full?' chooseStage':''}">${(full?[-1]:[]).concat(stages.map((v,i)=>i)).map(i=>{
 const a=inStage(i),marked=full&&boardGroup===i,count=a.filter(x=>rank(x)<2).length
 return `<button class="${marked?'chosen':''}" ${full?`aria-pressed="${marked}"`:''} onclick="stageFocus(${i})"><small>${i>=0?'0'+(i+1)+'　'+stages[i]:'全部阶段'}</small><div><b>${a.length}</b> 个项目　${count?chip(count+' 需跟进','gold'):''}</div><div class="barseg">${priority(a).map(x=>`<i class="${lamp(x).tone}"></i>`).join('')}</div></button>`
 }).join('')}</div>`
}
function stageFilters(a){
 return `<div class="lights">${lights.map((label,i)=>{
 const n=a.filter(p=>matchesLamp(p,i)).length
 return i===5&&!n?'':`<button aria-pressed="${filter===i}" class="${filter===i?'on':''}" onclick="filter=${i};render()">${i>0&&i<4?`<i class="bulb l${i}"></i>`:''}${label} <b>${n}</b></button>`
 }).join('')}</div>`
}

function lampInfo(){
 modal('预警和编号从哪里来？',
 '<h3>预警依据 · 中心日常跟进表</h3>'+tbl(['状态','企业规则','经理人怎么做'],[
 tr([chip('红灯','red'),'延迟超过 14 天、卡点未解或拟中止','优先协调，主任每周查看']),
 tr([chip('黄灯','gold'),'延迟 1–14 天或待协调','确认责任人和下次交付']),
 tr([chip('绿灯','green'),'按期或提前且没有以上事项','保持正常更新'])].join(''))+
 '<p>业务编号记录项目进度，技术检查另行记录。具体分组以实际业务为准。</p>',null,'',true)
}
function board(){
 const b=db.board,a=inStage(),arr=boardRows()
 const tableView=tbl(['项目 / 负责人','状态与原因','正在做什么','技术与市场报告','下一步交付'],arr.map(x=>{
 const i=b.indexOf(x)
 return tr([`<b>${e(x.name)}</b>`+sub(x.id.slice(-3)+'　·　'+e(x.owner)),light(x)+sub(lag(x))+(rank(x)<2?sub(e(x.risk)):''),
 e(x.job)+sub(x.gate==='无'?stages[stage(x.m)]:'技术检查 · '+gateText(x.gate)),
 '技术　'+e(x.tech)+sub('市场　'+e(x.market)),e(due(x))+'<br>'+link('打开跟进',`event.stopPropagation();manage(${i})`)+'　'+link('项目档案 ↗',`event.stopPropagation();chooseProject('${x.id}',5)`)],`manage(${i})`)
 }).join(''))
 const kanban=`<div class="rail ${boardGroup>=0?'oneStage':''}">${stages.map((s,i)=>boardGroup>=0&&boardGroup!==i?'':`<div class="lane">${row(`<b>${s}</b>`+push(chip(arr.filter(p=>stage(p.m)===i).length)))}${arr.filter(p=>stage(p.m)===i).map(x=>`<article onclick="manage(${b.indexOf(x)})">${row(light(x)+push(small(lag(x))))}<h3>${e(x.name)}</h3>${small(e(x.job))}<hr>${e(due(x))}${sub('技术 · '+e(x.tech))}${sub('市场 · '+e(x.market))}</article>`).join('')||sub('本阶段暂无匹配项目')}</div>`).join('')}</div>`

 const empty=info(`${stageName()}中没有符合「${lights[filter]}」的项目。　`+(filter?link('查看本阶段全部','filter=0;render()'):link('查看全部阶段','stageFocus(-1)')))
 return `<div class="pagehead"><div>${title('验证看板')}${small('本机模拟台账　·　选择阶段后，可按灯色查看项目')}</div>`+
 row(btn('导入阶段报告','reportFile()')+btn('导出当前清单','boardPrint()')+prime('预览跟进提醒','reminders(true)'))+'</div>'+
 panel(row(h('业务阶段')+push(link('红黄绿灯和 M 编号怎么读？','lampInfo()')))+stageBand(true))+
 panel(`<div class="row boardline">${h(stageName())}${small('共 '+a.length+' 项')}${boardGroup>=0||filter?link('重置筛选','stageFocus(-1)'):''}${push(tabs(['跟进清单','按阶段看板'],boardStyle,i=>`boardStyle=${i};render()`))}</div>`+
 `<div class="row scopefilters">${stageFilters(a)}${push(small(`当前显示 ${arr.length} / ${a.length} 项`))}</div>`+
 (arr.length?(boardStyle?kanban:`<div class="scroll follow">${tableView}</div>`):empty))+
 `<div class="actions">${small('导出和提醒使用当前筛选。技术与市场报告的「待核对」表示尚未确认交付情况。')}</div>`

}
function reminders(scoped=false){
 let notes=(scoped?boardRows():db.board).filter(x=>lamp(x).tone!=='green').sort((a,b)=>Number(lamp(a).tone!=='red')-Number(lamp(b).tone!=='red'))
 modal('跟进提醒 · '+(scoped?stageName()+' / '+lights[filter]:'全部项目'),(!notes.length?info('当前范围没有需要跟进的项目。'):'')+info('仅本地预览，发送接口未连接。红灯抄送中心主任，黄灯提醒项目经理人。')+notes.map(x=>`<div class="rule">${light(x)}　${e(x.owner)}　${lamp(x).tone==='red'?'＋ 中心主任':''}<h3>${x.id} · ${e(x.name)}</h3>${e(x.job)} / ${gateText(x.gate)}　${lamp(x).reason}，偏差 ${sign(x)}。${e(x.risk)}。<p>${e(x.need)}</p><b>${e(x.task)}</b></div>`).join(''))
}

function readReport(i,j){const f=db.board[i].reports[j];return previewExtra('/original/'+f.upload,f.name)}
function manage(i){
 const p=db.board[i],idx=db.pool.findIndex(x=>x.id===p.id)
 const history=table.filter(x=>x.includes(p.id)&&!x[0].startsWith('跟进台账')).reverse().map(a=>`<div class="rule">${small(e(a[0]))}${sub(e(a.slice(2).join(' · ')))}</div>`).join('')
 const reportId=null
 modal(`${p.id} · ${e(p.name)}`,row(light(p)+chip(lamp(p).reason+' / '+sign(p),'gray')+push(btn('项目设备与底档',`box.close();chooseProject('${p.id}',3)`)+btn('三方评审',`box.close();chooseProject('${p.id}',9)`)+btn('导出技术与市场报告','dual('+i+')')+(idx>=0?link('回初筛档案',`box.close();pick(${idx})`):'')))+
 '<h3>'+e(p.job)+'</h3>'+sub(stages[stage(p.m)]+'（业务 M'+p.m+'）　·　'+gateText(p.gate)+(p.gate==='无'?'':'（技术 '+p.gate+'）'))+info(`<b>下一步　${e(p.task)}</b><br>本周进展　${e(p.progress||'暂无记录')} · ${e(p.metrics)}<br>现有卡点　${e(p.risk)}<br>待协调　${e(p.need)}`)+(p.key?sourceLink(111,p.key,'查看台账原行'):'')+(reportId?sourceLink(reportId,'','直接阅读阶段报告'):'')+
 (p.reports||[]).map((v,j)=>btn('阅读 '+e(v.name),`readReport(${i},${j})`)).join('')+
 (reportId?`<details><summary>看试验结果、客户反馈与责任人 ${p.applied?'· 已更新台账':'· 待确认'}</summary>${stageAnalysis(reportId)}${link('阅读完整报告',`view(${reportId})`)} ${btn('核对并更新',`applyStage(${i},${reportId})`)}</details>`:'')+
 `<details><summary>跟进日志与阶段评审</summary>${historyList(p)}${history}</details><hr>`+
 `<div class="half">${select('m','业务进度 · 对应跟进表 E 列',Array.from({length:12},(_,j)=>[j+1,`${['受理','入港评估','立项评审'][j]||stages[stage(j+1)]} · M${j+1}`]),p.m)}${select('gate','这次技术检查什么',['无','M1','M2','M3','M4'].map(x=>[x,gateText(x)+(x==='无'?'':' · '+x)]),p.gate)}${input('owner','项目经理人',p.owner)}${select('flag','状态',['正常','待协调','卡点未解','拟中止'],p.flag)}${input('plan','计划完成日',p.plan,'date')}${input('forecast','预计完成日',p.forecast,'date','')}${input('real','实际完成日（未完成留空）',p.real,'date','')}${input('risk','风险与卡点',p.risk)}</div>`+
 small(p.derived?'当前日期由台账偏差反推，请核对。':'实际日优先于预计日。')+input('need','协调事项',p.need)+input('task','下一步 · 谁、何时、交什么',p.task)+
 `<div class="half">${['tech','market'].map((x,j)=>select(x,j?'市场报告':'技术报告',['待核对','未开始','编制中','阶段报告已收','待复测','待评审','已交付','已归档'],p[x])).join('')}${area('tr','技术结果与依据',p.tr,'')}${area('mr','市场验证与依据',p.mr,'')}</div>`+
 area('log','本次跟进记录或技术评审依据'),v=>{
 if(!v.real&&!v.forecast)throw Error('请补录预计完成日或实际完成日')
 if((+v.m>p.m||v.gate!==p.gate)&&(['拟中止','卡点未解'].includes(v.flag)||v.tech==='待复测'))throw Error('请先解除卡点并完成必要复测，再变更技术检查或推进')
 if(+v.m>p.m&&+v.m>p.m+1)throw Error('请逐节点推进，保留每步记录')
 let {log,...next}=v; audit(p,`${v.owner} · 业务 M${p.m} → M${v.m}，技术检查项 ${p.gate} → ${v.gate} · ${log} · ${v.task}`)
 Object.assign(p,next,{m:+v.m,derived:false})
 },'保存跟进',true)
}
function preview(mode=0,k=0){
 if(!db.pool.length)return intake()
 let p=db.pool[k],b=db.board.find(x=>x.id===p.id)
 const tx=mode?`<div class="actions">${db.pool.map((x,i)=>btn(x.id.slice(-3),`preview(1,${i})`,i===k?'primary':'')).join('')}</div>${h(e(p.name))}${info(b?stages[stage(b.m)]+' · M'+b.m:p.final?'初筛已完成':'受理与初筛')}<p>已确认反馈　${e(p.feedback||'尚无对外反馈')}</p>`:
 tbl(['匿名代号','服务阶段','业务节点'],[...db.pool.filter(x=>!db.board.some(y=>y.id===x.id)),...db.board].map((x,i)=>tr(['项目 '+String(i+1).padStart(2,'0'),x.m?stages[stage(x.m)]:'申报与初筛',x.m?'M'+x.m:x.final?'初筛完成':'受理中'])).join(''))
 modal('对外信息预览',small('内部脱敏预览。实际部署需按项目授权。此离线包含内部底档，请勿直接对外分发。')+tabs(['公开进度','项目方反馈'],mode,j=>`preview(${j},${k})`)+tx)
}
function printDoc(html,name){box.close();$('print').innerHTML=html;let old=document.title;document.title=name;window.print();document.title=old}
function dual(i){let p=db.board[i];printDoc(title(e(p.name)+' · 双维验证报告')+small(p.id+'　'+e(p.job)+' · '+gateText(p.gate))+'<h3>技术验证 · '+p.tech+'</h3>'+e(p.tr||p.metrics)+'<h3>市场验证 · '+p.market+'</h3>'+e(p.mr||'尚未填报')+info(e(p.task))+historyList(p),'双维验证报告-'+p.id)}
function feedback(){let p=db.pool[current];printDoc(title('初筛反馈 · '+p.id)+h(e(p.name))+info(situation(p))+e(p.feedback)+`<p>${e(p.final.owner)} · ${e(p.final.date)}</p>`,'初筛反馈-'+p.id)}
function boardPrint(){let rows=boardRows();if(!rows.length)return toast('当前筛选没有可导出的项目');printDoc(title('验证服务台账 · '+stageName()+' · '+lights[filter]) + small(snapshot+'　共 '+rows.length+' 项')+tbl(['项目','工作 / 技术检查','状态','技术 / 市场','下一步'],rows.map(p=>tr([e(p.name)+sub(p.id),e(p.job)+' / '+gateText(p.gate),light(p)+' '+sign(p),p.tech+' / '+p.market,e(p.task)])).join('')),'验证服务台账')}
function sheet(p){
 let f=p.final
 return `<div class="sheet ${p.fresh?'freshSheet':''}"><b>上海湾区先进膜材概念验证中心　 /　 项目工作台　·　制度 V3.1　内部模拟</b><h1>候选项目初筛尽调与分级评估单</h1><h2>${p.id}　${e(p.name)}</h2>${e(p.org)}　${e(p.code)}　${e(p.time)}<br>自报 TRL ${e(p.self)}　${p.verified?'复核':'建议'} ${p.track} 轨 / TRL ${p.trl}　${chip(label(p),tone(p))}${info(e(p.why))}<h3>01　程序核对与证据 · ${e(p.sector)}</h3>`+facts(p,true)+
 `<h3>02　尽调与排除依据</h3>${e(p.lead)} · 工商 ${p.reg==null?'待核':evs(p.reg+':行10',true)}${risks(p,true)}<div class="page2"><b>上海湾区先进膜材概念验证中心　/　评审与处置　·　${p.id}　${e(p.short)}</b></div><h3>03　资格预筛 · ${p.fresh&&!p.verified?'待人工核对':qualify(p)}</h3>`+gateTable(p)+
 `<h3>04　独立评分与复议</h3>${qualify(p)==='通过'?detailScore(p.track,p.votes):'不进入评分'}${p.appeal?e(JSON.stringify(p.appeal)):''}<h3>05　专家与投资负责人复核</h3>${recompute(p).map(([k,v])=>'<div class="item"><b>'+k+'</b>　'+e(v)+'</div>').join('')}<hr>技术 · ${e(f?.tech||p.plan)}${p.fresh&&f?'<br>候选工位 · '+e(p.plan):''}<br>行业 · ${e(p.bench)} ${p.bp?'参考汇编第 '+p.bp+' 页':''}<br>投资与合规 · ${e(f?.invest||p.task)}<h3>06　人工确认与处置</h3>${info(situation(p))}下一步　${e(f?.task||p.task)}<br>${f?e([f.who,f.time,f.grade,f.support,f.owner,f.date,f.task].join('　')):'待人工确认 · 评级与扶持未生效。经办人 __________　复核人 __________　期限 __________'}<div class="reportHistory">${historyList(p)}</div>${p.fresh?'<div class="page2 crossPrint">'+crossPage(p,true)+'</div>':''}</div>`
}
function report(i){printDoc((i<0?db.pool:[db.pool[i]]).map(sheet).join(''),'候选项目初筛尽调与分级评估单')}


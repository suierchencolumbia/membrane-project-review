'use strict'
window.stageUI=(()=>{
 const labels={'入港评估':'入港评估','立项评审':'立项评审',M1:'技术 M1 · 配方可行性',M2:'技术 M2 · 指标达标',M3:'技术 M3 · 工艺放大',M4:'技术 M4 · 连续运行稳定性','结题':'结题验收'}
 const emphasis={'入港评估':'核对技术成熟度与处置意见，沿用已确认的初筛评分。','立项评审':'核对任务书、里程碑目标、责任分工与资源。',M1:'核对配方、原材料、制样条件与验证结果。',M2:'逐项对比目标值和实测值，注明测试条件与重复次数。',M3:'核对放大批次、良率、能耗与工艺窗口。',M4:'核对运行时长、批次波动、失效风险与复测。','结题':'逐项核对任务书完成情况、成果归属和转化去向。'}
 const results=['通过','有条件通过','不通过','申请终止'],routes=['转入下一里程碑','进入中试','孵化入驻','转介','出库','整改后复评','待决策']
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
 const today=()=>new Date(Date.now()+28800000).toISOString().slice(0,10)
 const tag=x=>labels[x]||x,grid=(...a)=>'<div class="ms-grid">'+a.join('')+'</div>'
 const opt=(val,label,chosen)=>`<option value="${esc(val)}" ${val===chosen?'selected':''}>${esc(label)}</option>`
 const select=(name,title,vals,chosen='')=>`<label>${title}<select name="${name}" required>${opt('','请选择',chosen)}${vals.map(x=>Array.isArray(x)?opt(...x,chosen):opt(x,x,chosen)).join('')}</select></label>`
 const input=(k,l,x='',n=70,typ='text')=>`<label>${l}<input name="${k}" type="${typ}" value="${esc(x)}" required maxlength="${n}"></label>`
 const day=(k,l,x=today())=>input(k,l,x,10,'date')
 const grade=(k,l)=>`<label>${l}（选填）<input type="number" name="${k}" min="0" max="100" step="0.01" placeholder="0–100 分"></label>`
 const area=(k,l,n,ph='',x='',req=true)=>`<label>${l}<textarea name="${k}" ${req?'required':''} maxlength="${n}" rows="2" placeholder="${esc(ph)}">${esc(x)}</textarea></label>`
 const hidden=(k,x)=>`<input type="hidden" name="${k}" value="${esc(x)}">`
 const confirm=(text,title)=>`<label class="ms-check"><input type="checkbox" name="check" required> ${text}</label><button type="submit" class="primary">${title}</button>`
 const fold=(t,body,show=false)=>`<details class="ms-fold" ${show?'open':''}><summary>${t}</summary>${body}</details>`
 const line=(a,x)=>`<div class="ms-line"><b>${esc(a)}</b><span>${esc(x??'')}</span></div>`
 const withScore=(x,n)=>x+(n==null?'':' · '+n+' 分')
 const roles=['技术','产业','投资']
 function formHead(b,s){
  const node=/^M[1-4]$/.test(b.gate)?b.gate:b.m>=11?'结题':b.m===3?'立项评审':b.m<=2?'入港评估':''
  const files=s.available.filter(x=>/阶段报告|验证报告|评估报告/.test(x.name))
  return grid(select('node','本次评估阶段',Object.entries(labels),node),day('reported','报告提交日'))+`<div class="ms-hint">${esc(emphasis[node]||'请按本次报告选阶段，技术编号与业务进度分别记录。')}</div>`+
   input('report','报告名称及版本',files.length===1?files[0].name:'',200)+
   area('criteria','任务书目标与评估标准',1200,'列明目标值、检测条件及判定方法')
 }
 function send(s,b,file){
  return '<form data-kind="gate">'+hidden('mode','stage')+formHead(b,s)+area('reason','送评说明与待核实问题',1200,'写明实际进展、偏差、需专家判断的事项')+
   '<h3>选择向技术、产业、投资三方开放的原件</h3><p>专家仅能看到本轮送评信息与勾选的文件。未勾选时仅发送文字。</p>'+
   (s.available.map(x=>`<div class="materialcheck"><label><input type="checkbox" name="item" value="${esc(x.key)}"> ${esc(x.name)}</label>${file(x,'查阅')}</div>`).join('')||'<p>暂无独立原件，可先到「材料与依据」登记报告。</p>')+
   confirm('我已核对本次评估范围及文件授权','生成三方评估入口')+'</form>'
 }
 function conclude(s,b,online){
  const val=(a,t)=>[a,t].filter(v=>v&&!/^(待核对|待提交|阶段报告已收|无)$/.test(v)).join('　')
  return `<form data-kind="${online?'stageConfirm':'stageOffline'}">${hidden('previous',s.stageRows[0]?.id||0)}`+
   (online?'':formHead(b,s)+area('minutes','线下会议依据',800,'评审会日期、参会专家、签字纪要文件名及页码'))+
   grid(day('reviewed','评审日期'),input('lead','评审负责人 / 签字人'))+
   grid(area('technical','技术实测结果与依据',1000,'写明实测值、目标差异和报告页码',val(b.tech,b.tr)),area('market','市场验证结果与依据',1000,'写明验证范围与凭证。未验证请说明原因',val(b.market,b.mr)))+
   '<div class="ms-scores"><p>仅在任务书规定百分制时填分。技术、市场分别记录，保留原初筛等级。</p>'+grid(grade('techScore','技术得分'),grade('marketScore','市场得分'))+'</div>'+
   grid(select('result','评审结论',results),select('route','建议去向',routes))+
   area('comment','主要意见及判断理由',1200,'汇总评审意见，说明分歧、风险和判定依据')+
   '<div class="ms-fixes"></div><button type="button" data-ms="add">＋ 添加整改项</button>'+
   area('next','下一步安排（选填）',600,'拟推进的里程碑或转化安排','',false)+
   confirm('我已核对意见和依据，确认归档。本次评估不自动推进项目阶段。','确认并归档评估')+'</form>'
 }
 const fixRow=()=>'<div class="ms-fix">'+area('task','整改事项与完成要求',500)+grid(input('person','责任人'),day('due','整改截止日',''))+'<button type="button" data-ms="remove">移除此项</button></div>'
 function history(s,b){
  const old=(b.archiveEvents||[]).filter(x=>x.kind==='评审').map(x=>({old:true,node:x.topic.replace(/ 阶段评审$/,''),reported:x.submitted,reviewed:x.date,result:x.status,comment:x.detail,due:x.due,closure:x.closure,basis:x.key,report:'原阶段评审台账',opinions:[],checks:[],fixes:[]}))
  return [...s.stageRows,...old].sort((x,y)=>String(y.reviewed).localeCompare(String(x.reviewed)))
 }
 const mode=x=>x.old?'原台账':x.round?'三方线上评估':'线下评估'
 const done=(x,i)=>x.checks.some(c=>c.index===i&&c.verdict==='已闭环')
 const closure=x=>x.old?x.closure||'原表未填':!x.fixes.length?'无整改项':x.fixes.every((_,i)=>done(x,i))?'已闭环':x.fixes.filter((_,i)=>!done(x,i)).length+' 项待整改'
 const due=x=>x.old?x.due:x.fixes.filter((_,i)=>!done(x,i)).map(f=>f.due).sort()[0]||x.fixes.map(f=>f.due).sort().at(-1)||''
 function fields(x){
  const rows=[['报告阶段',tag(x.node)],['报告 / 提交日',[x.report,x.reported].filter(Boolean).join('　')],['评审日期',x.reviewed],['评审结论',x.result],['主要意见',x.comment],['整改情况',[closure(x),due(x)].filter(Boolean).join('　')]]
  if(!x.old)rows.push(['任务书目标',x.criteria],[withScore('技术验证',x.techScore),x.technical],[withScore('市场验证',x.marketScore),x.market],['建议去向',x.route],['下一步',x.next],['评审负责人',x.lead],['归档时项目经理',x.manager])
  rows.push([x.old?'原台账位置':x.round?'送评说明':'会议依据',x.basis],['开放原件',x.reportFiles?.map(y=>y.name).join('、')])
  for(const y of x.opinions)rows.push([withScore(y.owner+'评审 · '+y.decision,y.score),y.expert+'　'+y.source+' / '+y.position+'\n'+y.note])
  x.fixes.forEach((f,i)=>{
   rows.push(['整改 '+(i+1)+' · '+(done(x,i)?'已闭环':'待整改'),f.person+'　截至 '+f.due+'\n'+f.task])
   for(const c of x.checks.filter(c=>c.index===i).reverse())rows.push(['复核 '+(i+1)+' · '+c.verdict,c.day+'　'+c.by+'\n'+c.proof])
  })
  return rows.filter(row=>row[1]!=null&&row[1]!=='')
 }
 const detail=x=>fields(x).map(([k,v])=>line(k,v)).join('')
 function recheck(s,x,f,i){
  if(done(x,i))return ''
  const last=x.checks.find(c=>c.index===i)
  const notice=x.notices.find(k=>k.index===i)
  const files=notice?s.docs.filter(d=>d.target===notice.id):[]
  const request=notice?line('已发给项目方',notice.text)+(files.length?files.map(d=>`<button type="button" data-op="readfile" data-val="${d.id}">查看回传 · ${esc(d.name)}</button>`).join(''):'<p>等待项目方回传材料</p>'):
   fold('向项目方发送整改要求','<form data-kind="stageRequest">'+hidden('target',x.id)+hidden('index',i)+hidden('previous',last?.id||0)+input('by','发起人')+area('text','对外公开的整改要求',600,'',f.task)+confirm('确认仅发送上述文字和整改期限，内部评审记录不公开','发送至项目方工作台')+'</form>')
  return fold('复核整改 '+(i+1)+'　'+esc(f.person)+' · '+esc(f.due)+' 到期'+(f.due<today()?' · 已逾期':''),
   request+'<form data-kind="stageCheck">'+hidden('target',x.id)+hidden('index',i)+hidden('previous',last?.id||0)+
   line('整改要求',f.task)+grid(input('by','复核人'),day('day','复核日期'))+select('verdict','复核结果',['继续整改','已闭环'])+area('proof','复核依据与意见',900,'写明复测材料、页码和是否达标')+confirm('已核对本项整改的实际完成情况','保存复核记录')+'</form>')
 }
 const briefing=t=>line('报告阶段',tag(t.node))+line('报告 / 提交日',t.report+'　'+t.reported)+line('任务书目标',t.criteria)
 function expert(s,delivery){
  const y=s.own,t=s.topicDetail
  const form='<form data-kind="vote">'+input('expert','评审人 / 签字代号')+grid(select('decision','独立建议',results),grade('score','本方百分制得分'))+
   '<p>仅在任务书有计分要求时填写分数。</p>'+select('cite','引用材料',[['brief','送评说明'],...s.items.map(x=>[x.key,x.name])])+input('position','页码 / 指标位置','',180)+area('note','意见、依据与整改建议',800,'说明是否满足本次任务书要求')+confirm('我已核对材料并独立作出判断','提交阶段评估意见')+'</form>'
  return `<section class="ms"><h1>${esc(s.role)}评审 · ${esc(tag(t.node))}</h1><p>${esc(s.project)}　/　第 ${s.round} 轮</p>`+
   grid('<div class="ms-panel">'+briefing(t)+delivery(s.role,s)+'</div>','<div class="ms-panel"><h2>'+(y?'已提交独立意见':'我的评估意见')+'</h2>'+(y?line(withScore(y.decision,y.score),y.note)+line('引用依据',y.source+' / '+y.position):s.stageClosed?'本轮已结束':form)+'</div>')+'</section>'
 }
 function ongoing(s,file){
  return `<div class="ms-panel"><div class="ms-head"><h2>${esc(tag(s.topicDetail.node))} · ${s.count} / 3 已交</h2><div><button type="button" data-op="reload">刷新进度</button> <button type="button" class="primary" onclick="roleMenu('review')">打开三方评估入口</button></div></div>`+
   '<div class="ms-roles">'+roles.map(r=>'<div><b>'+r+'评审</b>　'+(s.submitted.includes(r)?'已提交':'待提交')+'</div>').join('')+'</div>'+
   fold('查看本轮报告与送评依据',briefing(s.topicDetail)+line('送评说明',s.reason)+s.items.map(x=>file(x)).join(''))+
   (s.count===3?s.stageVotes.map(v=>line(withScore(v.owner+' · '+v.decision,v.score),v.expert+'　'+v.source+' / '+v.position+'\n'+v.note)).join(''):'<p>请将三个入口分别发给对应评审。收齐三方意见后可确认结论。</p>')+
   fold('撤回本轮送评','<form data-kind="stageCancel">'+input('by','撤回人')+area('reason','撤回原因',600)+confirm('撤回后原入口立即失效','确认撤回')+'</form>')+'</div>'
 }
 function manager(s,b,file,prior,prepare){
  const a=history(s,b),active=s.mode==='stage'&&!s.stageClosed
  const open=active?ongoing(s,file)+(s.count===3?fold('确认本轮评估结论',conclude(s,b,true),true):''):
   '<div class="ms-actions">'+fold('发起三方评估',send(s,b,file))+fold('登记线下评估',conclude(s,b,false))+'</div>'
  const total=a.reduce((n,x)=>n+x.fixes.filter((_,i)=>!done(x,i)).length,0)
  return `<section class="ms"><div class="ms-head"><div><h1>阶段评估</h1><p>当前业务进度 M${esc(b.m)}　·　${esc(labels[b.gate]||'按报告选择评估阶段')}　·　${a.length} 次归档${total?'　·　'+total+' 项待整改':''}</p></div>
   <div><button type="button" data-op="reload">刷新评估</button> <button type="button" class="primary" data-ms="excel"  ${a.length?'':'disabled'}>导出评估台账 Excel</button></div></div>${open}
   <div class="ms-panel"><h2>评估记录</h2>`+
   (a.map((x,i)=>`<article><div class="ms-head"><div><b>${esc(tag(x.node))}</b>　<span class="ms-badge">${esc(x.result)}</span><p>${esc(x.reviewed)}　·　${mode(x)}　·　${esc(closure(x))}</p></div>
    <button type="button" data-ms="print" data-id="${i}">导出评估单 PDF</button></div>
    <p>${esc(x.comment)}</p>${fold('查看评估依据与意见',detail(x))}${x.fixes.map((f,j)=>recheck(s,x,f,j)).join('')}</article>`).join('')||'<p>尚无阶段评估。线上收齐意见或登记线下会议后，确认归档即可导出。</p>')+'</div></section>'+
   (!active?fold('材料会阅 · 仅征求意见',s.mode==='stage'?prepare():prior()):'')
 }

 function printOne(b,x){
  const title=b.id+'-'+x.node+'-'+x.reviewed+'-阶段评估单'
  printDoc(`<section class="sheet ms-print"><small>上海湾区先进膜材概念验证中心　/　${mode(x)}</small><h1>概念验证项目阶段评估单</h1><h3>${esc(b.id)}　${esc(b.name)}</h3>${detail(x)}<p>评审负责人签字　　　　　　　　　　　　　归档日期　　　　　　　　　</p></section>`,title)
 }
 // Inline text cells preserve leading zeros and never interpret user input as formulas.
 const xml=x=>esc(x).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'')
 const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main'
 const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
 function sheet(rows,widths){
  const cols=widths.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join('')
  const body=rows.map((row,i)=>{
   const count=Math.max(...row.map((v,j)=>String(v??'').split('\n').reduce((n,s)=>n+Math.max(1,Math.ceil(s.replace(/[^\x00-\x7F]/g,'xx').length/(widths[j]-3))),0)))
   const cells=row.map((v,j)=>`<c r="${String.fromCharCode(65+j)}${i+1}" t="inlineStr" s="${i?0:1}"><is><t xml:space="preserve">${xml(v)}</t></is></c>`).join('')
   return `<row r="${i+1}" ht="${i?Math.min(405,Math.max(30,18*count+10)):28}" customHeight="1">${cells}</row>`
  }).join('')
  return `<worksheet xmlns="${ns}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols}</cols><sheetData>${body}</sheetData><autoFilter ref="A1:${String.fromCharCode(64+widths.length)}${rows.length}"/></worksheet>`
 }
 async function excel(b,a){
  const table=[['序号','项目编号','项目名称','报告阶段','报告提交日','评审日期','评审结论','主要意见','整改截止日','闭环情况']]
  const evidence=[['序号','项目编号','报告阶段','评审日期','评估方式','项目 / 角色','评估依据与记录']]
  a.forEach((x,i)=>{
   table.push([i+1,b.id,b.name,x.node,x.reported,x.reviewed,x.result,x.comment,due(x),closure(x)])
   for(const [name,content] of fields(x))evidence.push([i+1,b.id,x.node,x.reviewed,mode(x),name,content])
  })
  const z=new JSZip(),file=(name,content)=>z.file(name,'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+content)
  const relationships=rs=>`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rs.map(([k,t],i)=>`<Relationship Id="rId${i+1}" Type="${rel}/${k}" Target="${t}"/>`).join('')}</Relationships>`
  file('_rels/.rels',relationships([['officeDocument','xl/workbook.xml']]))
  file('xl/_rels/workbook.xml.rels',relationships([['worksheet','worksheets/sheet1.xml'],['worksheet','worksheets/sheet2.xml'],['styles','styles.xml']]))
  file('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+
   [['workbook','sheet.main'],['styles','styles'],['worksheets/sheet1','worksheet'],['worksheets/sheet2','worksheet']].map(([part,k])=>`<Override PartName="/xl/${part}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.${k}+xml"/>`).join('')+'</Types>')
  file('xl/workbook.xml',`<workbook xmlns="${ns}" xmlns:r="${rel}"><sheets><sheet name="阶段评审记录" sheetId="1" r:id="rId1"/><sheet name="评估依据" sheetId="2" r:id="rId2"/></sheets></workbook>`)
  file('xl/styles.xml',`<styleSheet xmlns="${ns}"><fonts count="2"><font><sz val="11"/><name val="微软雅黑"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="微软雅黑"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF164C90"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf xfId="0" fontId="0" fillId="0" borderId="0" numFmtId="0" applyAlignment="1"><alignment wrapText="1" vertical="center"/></xf><xf xfId="0" fontId="1" fillId="2" borderId="0" numFmtId="0" applyFill="1" applyFont="1" applyAlignment="1"><alignment vertical="center" horizontal="center"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`)
  file('xl/worksheets/sheet1.xml',sheet(table,[9,20,32,16,16,16,18,70,16,22]))
  file('xl/worksheets/sheet2.xml',sheet(evidence,[9,20,16,16,19,32,90]))
  const url=URL.createObjectURL(await z.generateAsync({type:'blob',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}))
  const link=document.createElement('a')
  link.href=url;link.download=b.id+'-阶段评估台账.xlsx';link.click()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
 }
 document.addEventListener('change',ev=>{
  const el=ev.target
  if(!el.closest('.ms form'))return
  const f=el.form
  if(el.name==='node')f.querySelector('.ms-hint').textContent=emphasis[el.value]||'请选择本次评估阶段'
  if(el.name==='result'&&el.value==='有条件通过'&&!f.querySelector('.ms-fix'))f.querySelector('.ms-fixes').insertAdjacentHTML('beforeend',fixRow())
 })
 document.addEventListener('click',async ev=>{
  const el=ev.target.closest('.ms [data-ms]')
  if(!el)return
  const k=el.dataset.ms
  if(k==='remove')return el.closest('.ms-fix').remove()
  if(k==='add')return el.form.querySelector('.ms-fixes').insertAdjacentHTML('beforeend',fixRow())
  const b=selectedBoard(),s=suiteAPI.state
  if(!b||b.id!==s.pid||s.role!=='经理')return
  const a=history(s,b)
  if(k==='print')printOne(b,a[Number(el.dataset.id)])
  if(k==='excel'&&a.length)try{await excel(b,a)}catch(err){alert('导出失败，请重试。'+err.message)}
 })
 return {expert,manager}
})()


const val=(x)=>x==null?'—':x.toFixed(2)
function gateTable(p){return tbl(['资格项','判定口径','结果'],p.q.map((x,i)=>tr([`${i+1} · ${names[i]}`,checks[i],chip(x==='?'&&p.fresh&&!p.verified?'待核对':gates[x],x==='Y'?'green':x==='N'?'red':'gold')])).join(''))}
function gatePanel(p){return row(h('资格预筛')+chip(p.fresh&&!p.verified?'待核对':qualify(p),tone(p))+push(chip(p.verified?'人工已核':'待人工复核','gray')))+gateTable(p)+info(situation(p))+`<div class="actions">${!p.final?prime('复核资格与轨道','gateForm()'):''}${btn('补件重审','supplement()')}${link('查看原始风险','showProjectTab(1)')}</div>`+historyList(p)+attachments(p)}
function ballotReset(p){
 if(p.votes.length||p.appeal||p.final)audit(p,'上一轮归档 '+JSON.stringify({votes:p.votes,复议:p.appeal,确认:p.final}))
 p.reviewEpoch=(p.reviewEpoch||0)+1;p.votes=[];p.appeal=null;p.final=null;p.feedback='';p.verified=false
}
function gateForm(){
 let p=db.pool[current];if(p.final)return
 modal('资格与轨道复核',info('请按实际样件选择 TRL，核实每个适用门槛。改轨或修改结论后原评分归档，须按新口径评审。')+
 select('trl','复核 TRL · 2–3 对应 I 轨，4–5 对应 II 轨',[['','请核对成熟度'],1,2,3,4,5,6,7,8,9],p.trl||'')+
 names.map((s,i)=>`<div class="row rule" id="q${i}"><div><b>${i+1}　${s}</b>${sub(checks[i])}${p.fresh?(p.hints[i]?`<p class="proofhint">${e(p.hints[i].t)} ${evs(p.hints[i].ref)}</p>`:sub('未定位说明，需人工核对')):''}</div>${push(select('q'+i,'',Object.entries(gates),p.q[i]||'?'))}</div>`).join('')+
 input('owner','项目经理人')+area('note','本次判断依据 · 变更请写明原件坐标及原因'),v=>{
 let trl=+v.trl,track=trl>3?'II':'I',q=names.slice(0,track==='I'?5:8).map((_,i)=>v['q'+i]);if(trl<2||trl>5)q[0]='N'
 if(p.trl!==trl||p.q.join('')!==q.join('')){
 audit(p,`改动前 ${p.track} 轨 TRL ${p.trl} ${p.q.map(x=>gates[x]).join('/')}`);ballotReset(p)}
 Object.assign(p,{track,trl,q,verified:true});if(p.fresh)analyzeFresh(p)
 audit(p,`${v.owner} 确认 ${track} 轨 TRL ${trl}，${q.map(x=>gates[x]).join('/')}。${v.note}`)
 part=qualify(p)==='待补充'?3:4
 },'确认预筛',!!p.fresh)
 let t=box.querySelector('[name=trl]');t.onchange=()=>{for(let i=5;i<8;i++)$('q'+i).style.display=+t.value<=3?'none':'flex'};t.onchange()
}
function supplement(incoming,p=db.pool[current]){
 if(db.board.some(x=>x.id===p.id)){alert('项目已经建档，请在验证看板添加跟进记录。');return}
 modal('补件重审 · '+e(p.short),info('仅重审所选门槛，其余风险与材料保留。原评分和定级归档，复核轨道后再开评。')+
 (incoming?small(e(incoming.name)):`<input type="file" name="file" required>`)+
 select('n','受影响门槛',p.q.map((x,i)=>[i,`${i+1} ${names[i]} · ${gates[x]}`]),Math.max(0,p.q.indexOf('?')))+
 select('v','本项复审结果',Object.entries(gates),'?')+input('who','经办人')+area('why','依据及仍需跟进的事项'),async v=>{
 let f=incoming||v.file,sha=await fileHash(f)
 if(db.pool.some(v=>v.extras.some(x=>x.sha===sha)))throw Error('本文件已归档，请核对原件。')
 const rows=await readLines(f),t=lineText(rows),identityShown=identity(rows)
 if(!t.trim()||t.length>800000)throw Error('请补充可读的文字版，较长的文件请拆分。')
 if(identityShown.code&&p.code!=='待补充'&&p.code!==identityShown.code)throw Error('文件主体代号与所选项目不一致，请先核实。')
 const upload=await storeOriginal(f)
 let n=+v.n
 audit(p,`${v.who} 追加 ${f.name}，${names[n]} ${gates[p.q[n]]} → ${gates[v.v]}。${v.why}`)
 ballotReset(p);p.q[n]=v.v;p.extras.push({upload,time:stamp(),name:f.name,text:t.slice(0,50000),sha,rows});if(p.fresh){const prior=p.gear;analyzeFresh(p);p.gear=[...new Set((prior+' '+p.gear).split(' '))].filter(x=>x&&!p.recommend.blocks.some(y=>y.id===x)).join(' ');p.ai=null}
 staged=staged.filter(x=>x.sha!==sha);current=db.pool.indexOf(p);scopeId=p.id;part=3;screen=5
 },'保存并重开资格复核')
}
function detailScore(t,vs){
 let r=score(t,vs)
 if(!r.totals)return info(`已收 ${r.count} / 3 票　·　待评。齐票前不披露个人分。`)
 return info(`${chip(r.result,r.result==='待复议'?'red':'')}　综合 <b>${val(r.avg)}</b>　极差 ${val(r.range)}　技术 ${val(r.base[0])}　市场 ${val(r.base[1])}<br>`+vs.map((v,i)=>`${keyOf(v)} ${val(r.totals[i])}`).join('　'))+
 tbl(['维度','权重',...vs.map(keyOf)],dims[t].map((d,i)=>tr([d,weights[t][i]+'%',...vs.map(v=>v.单项分[d])])).join(''))+extrasUI.compare(dims[t],vs)
}
function votePanel(p){
 let ok=qualify(p)==='通过'&&p.verified,r=grade(p)
 return info('可先发起会阅征求意见。正式评分需先复核资格，收齐三票后带回本项目。　'+link('进入三方评审 →','toolPage(3)'))+row(h('三方独立评分')+push(link('算法与自测','go(4)')))+
 (!p.verified?info('请先由项目经理人确认轨道和资格。')+prime('核对资格','gateForm()'):ok?detailScore(p.track,p.votes)+
 (p.votes.length<3?`<details><summary>代录已收回的评分表或导入选票</summary><p>仅用于录入线下评分。若已在「三方评审」开评，请从那里取回本轮结果，避免重复。</p><div class="actions">${roles.map(role=>p.votes.some(v=>keyOf(v)===role)?chip(role+' 已提交','green'):btn('代录'+role+'评分',`vote('${role}')`)).join('')}${btn('导入 JSON','voteImport()')}</div></details>`:''):info(qualify(p)==='否决'?'资格否决，停止评分。':'缺件暂停评分。'))+
 (p.appeal?info('外部专家 '+e(p.appeal.who)+' · '+e(p.appeal.grade)+' · '+e(p.appeal.note)):'')+
 '<hr>'+h('定级与扶持')+info(situation(p))+(p.final?finalBlock(p):!p.verified?'':r==='待复议'?prime('登记主任指定的外部复议','appeal()'):['A','B','C'].includes(r)?prime('人工确认 '+r+' 类及处置','confirmGrade()'):'')+`<h3>本轮依据</h3>`+historyList(p)
}
function vote(role){
 const p=db.pool[current],t=p.track
 if(!p.verified||qualify(p)!=='通过'||p.votes.some(v=>keyOf(v)===role))return
 modal(`${role}独立评审 · ${p.track} 轨`,input('who','评审代号')+extrasUI.rubric(dims[t],weights[t])+area('note','评审意见')+`<label><input type="checkbox" required> 已确认无应回避的关系，独立提交</label>`,v=>{
 let a={项目编号:p.id,评审代号:v.who.trim(),评审角色:role,逐项依据:extrasUI.reasons(dims[t],v),单项分:Object.fromEntries(dims[t].map((d,i)=>[d,+v['v'+i]])),意见:v.note}
 score(t,[...p.votes,a]);p.votes.push(a);audit(p,role+' 票已提交')
 },'封存本票')
}
function applyVotes(data){
 if(!Array.isArray(data)||!data.length)throw Error('请使用标准选票数组')
 let sets={}
 for(let v of data){
 let id=v.项目编号,p=db.pool.find(x=>x.id===id),t=p?.track||({'MN-2026-201':'I','MN-2026-203':'II'})[id]
 if(!t||!v.评审代号||typeof v.评审代号!=='string'||!v.评审代号.trim()||!roles.includes(v.评审角色))throw Error('请核对编号、评审代号与角色')
 if(p&&(!p.verified||qualify(p)!=='通过'||p.final||p.votes.length===3))throw Error(id+' 未获准开评或已齐票')
 if(p&&dims[t].some(d=>{const x=v.逐项依据?.[d];return !x?.来源?.trim()||!x.位置?.trim()||!(x.理由?.trim().length>=6)}))throw Error('本项目每个评分维度均需在逐项依据中注明来源、位置和理由')
 let list=sets[id]??=p?[...p.votes]:[]
 list.push({...v,评审代号:v.评审代号.trim()});score(t,list)
 }
 for(let [id,vs] of Object.entries(sets)){
 let p=db.pool.find(x=>x.id===id)
 if(p){p.votes=vs;audit(p,'导入选票，累计 '+vs.length+' 票')}
 else db.review[id]=vs
 }
 if(Object.keys(sets).every(x=>x.includes('-2')))screen=4
 toast('成功导入 '+data.length+' 票')
}
function voteImport(){
 modal('导入独立选票',info('按项目编号匹配，校验角色、评审代号、分值与轨道。')+'<input name="file" type="file" required accept=".json">',async v=>applyVotes(JSON.parse((await v.file.text()).replace(/^\uFEFF/,''))),'校验并导入')
}
function appeal(){
 let p=db.pool[current]
 if(grade(p)!=='待复议')return
 modal('外部复议',input('chief','指定人 · 中心主任')+input('who','外部专家')+input('no','复议凭证编号')+area('note','复议意见及调整理由')+select('grade','外部复议建议',[['','请选择'],'A','B','C']),v=>{
 p.appeal=v;audit(p,`${v.chief} 指定 ${v.who} 复议，待复议 → ${v.grade}，${v.no}，${v.note}`)
 },'记录复议意见')
}
function confirmGrade(){
 let p=db.pool[current],g=grade(p)
 if(!p.verified||p.final||!['A','B','C'].includes(g))return
 modal('确认定级 · '+g+' 类',info(situation(p))+area('tech','技术专家意见 · 样品、工位及放大要求')+area('invest','投资与合规意见 · 风险处置及限制')+
 select('support','资源安排',g==='C'?['暂缓并转介']:g==='B'?['培育诊断，暂不投资']:['验证服务，暂不投资','验证服务，另提投资评议'])+
 input('who','确认负责人')+input('owner','下一步责任人')+input('date','截止日','','date')+area('task','交付物 / 项目方可见反馈',p.task)+`<label><input type="checkbox" required> 确认评级与扶持，已核查反馈不含内部记录或配方</label>`,v=>{
 p.final={...v,grade:g,time:stamp()};p.feedback=v.task;audit(p,`${v.who} 确认 ${g} 类 · ${v.support} · ${v.task}`)
 },'确认生效')
}
function finalBlock(p){
 let f=p.final
 return `<div class="pale"><b>确认 ${f.grade} 类 · ${e(f.support)}</b><p>${e(f.owner)}　${e(f.date)}　${e(f.task)}</p>${sub(e(f.who)+' · '+f.time)}</div><div class="actions">`+(f.grade==='C'?link('书面反馈','feedback()'):db.board.some(x=>x.id===p.id)?link('查看已建档项目','go(2)'):prime('一键建档','archive()'))+'</div>'
}
function archive(){
 let p=db.pool[current],f=p.final
 if(!f||f.grade==='C'||db.board.some(x=>x.id===p.id))return
 db.board.unshift({id:p.id,name:p.name,owner:f.owner,m:1,plan:f.date,forecast:f.date,real:'',gate:'无',job:f.task,progress:p.progress||'已完成初筛',reports:p.reports||[],metrics:'待立项评估',risk:'待复查原始风险',need:f.support,task:f.task,flag:'正常',tech:p.tech||'未开始',market:p.market||'未开始',tr:p.tr||'',mr:p.mr||'',history:[stamp()+' · 初筛建档 '+f.grade+' 类']})
 audit(p,'已转入服务看板');save();go(2)
}
function lab(){
 return row(title('评审校验')+push(prime('导入选票 JSON','voteImport()')))+
 info('项目经理人只组织与记录。每人按维度加权后四舍五入至 1 位，合计后再求三人均分。极差 >20 冻结，A 要求总分 ≥80 且双底线 ≥7，低于 65 为 C，其他为 B。')+
 `<div class="half">`+['I','II'].map((t,i)=>panel(h(t+' 轨 · '+(i?'中试产业化':'概念验证'))+dims[t].map((d,j)=>row(e(d)+push(weights[t][j]+'%'))).join(''))).join('')+'</div>'+
 Object.entries(db.review).map(([id,v])=>panel(h('历史校准 · '+id)+detailScore(id.endsWith('1')?'I':'II',v))).join('')+
 panel(row(btn('导出本地记录','download()')+btn('重置演示','reset()')))
}
function showTest(i){let x=tests[i];modal(x.场景号+' · '+x.说明,detailScore(x.假设轨道,x.独立评分))}
function reset(){if(confirm('仅重置经理端预筛和验证看板到赛事快照？协作收件与选票会保留。')){const nextNo=db.nextNo||101+db.pool.length;db=seed();db.nextNo=nextNo;staged=[];$('print').innerHTML='';save();go(0)}}
function download(){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(db,null,2)],{type:'application/json'}));a.download='先进膜材概念验证中心-内部记录.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}


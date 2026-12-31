window.suiteAPI=(()=>{

'use strict'
const $=k=>document.getElementById(k==='app'?'suite':k)
const esc=t=>String(t??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const button=(title,op,value='',cls='')=>`<button type="button" class="${cls}" data-op="${op}" data-val="${esc(value)}">${esc(title)}</button>`
const small=t=>`<small>${esc(t)}</small>`,row=x=>`<div class="row">${x}</div>`,note=t=>`<div class="note">${esc(t)}</div>`,card=(h,t)=>`<section><h2>${esc(h)}</h2>${t}</section>`,cols=(x,y)=>`<div class="grid">${x}${y}</div>`,badge=(s,off=false)=>`<span class="badge ${off?'amber':''}">${esc(s)}</span>`
const hero=(title,t)=>`<div class="hero">${small(s.project||'中心共用资源')}<h1>${esc(title)}</h1><p>${esc(t)}</p></div>`
const details=(title,x)=>`<details><summary>${esc(title)}</summary>${x}</details>`,pre=t=>`<pre>${esc(t)}</pre>`,time=t=>new Date(t).toLocaleString('zh-CN',{hour12:false}),empty=t=>`<div class="empty">${esc(t)}</div>`
const list=(a,fn,none='暂时没有记录')=>a.length?a.map((v,i)=>`<div class="entry">${fn(v,i)}</div>`).join(''):empty(none)
const field=(k,t,v='',type='text',limit=240)=>`<label>${esc(t)}<input type="${type}" required name="${k}" value="${esc(v)}" maxlength="${limit}"></label>`
const area=(k,t,n=600)=>`<label>${esc(t)}<textarea required name="${k}" maxlength="${n}"></textarea></label>`
const select=(k,t,a,chosen)=>`<label>${esc(t)}<select name="${k}">${a.map(x=>`<option ${x===chosen?'selected':''}>${esc(x)}</option>`).join('')}</select></label>`
const tick=t=>`<label><input name="check" type="checkbox" required> ${esc(t)}</label>`
const form=(op,t,content)=>`<form data-kind="${op}">${content}<button class="primary">${esc(t)}</button></form>`
let s,page=0,topic=1,source=null,pending=false,timeout
const modes={tech:'边部剥离力',money:'收入与产能',sales:'客户回执',finance:'融资口径',contract:'合同摘录',file:'材料核对'}
function toast(t,ms=3900){$('msg').textContent=t;$('msg').hidden=false;clearTimeout(timeout);if(ms)timeout=setTimeout(()=>$('msg').hidden=true,ms)}
async function api(url,data,id=scopeId){
 const owner=window.center?.actor?.()
 const r=await fetch(url,{method:data?'POST':'GET',headers:{...(owner?{'X-Board-Manager':encodeURIComponent(owner)}:{}),...(id&&url!=='/snapshot'?{'X-Project':id}:{}),authorization:'Bearer '+sessionStorage.getItem('access'),'content-type':'application/json'},body:data?JSON.stringify(data):undefined})
 if(!r.ok)throw Error((await r.json()).error||'请求未完成')
 return url.startsWith('/file/')?r.blob():r.json()
}
function download(name,blob){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
function evidence(xs){
 return xs.map(t=>details(t.id+'　'+t.ref,small(s.files[t.ref.split(' ')[0]])+pre(t.text)+(window.files?.[+t.ref.split(' ')[0]]?sourceLink(+t.ref.split(' ')[0],t.ref.split(' · ')[1],'打开原件'):''))).join('')
}
function analysisCard(x){
 const d=x.data
 return badge((x.title||modes[d.mode])+' · '+d.elapsed+' 秒')+small(time(d.time)+'　'+d.model)+
 d.items.map((t,i)=>`<h3>${esc(t.finding)}</h3><p>${esc(t.question)}</p>${details('回看 '+t.id+' · '+t.ref,pre(t.original))}${s.memo?.some(m=>m.id===x.id)?extrasUI.btn('提炼经验','learnAI',x.id+'_'+i):''}`).join('')+
 (!d.items.length?note('本次没有可定位且通过数字检查的结果。请查阅原文后再试。'):'')+
 details('全部输入片段 · '+d.inputs.length,pre(d.inputs.map(v=>v.id+'　'+v.ref+'\n'+v.text).join('\n\n'))+small(d.context.join(' ')))+
 (d.skipped?small('有 '+d.skipped+' 条未通过引用或数值检查，已隐藏。'):'')
}

function analysisPage(){
 const special=false
 const source=projectInput()
 return `<div class="pagehead"><div><h1>材料分析</h1>${small('仅核对当前项目。结果保存到本项目，供人工回看。')}</div>${badge(s.config?.remote?'外部模型已配置':s.model?s.config.model+' 已就绪':'请在接口设置中连接模型',!s.model)}</div>`+
 extrasUI.reviewQueue(s)+cols(card('选择分析材料',small(s.project)+
 (!special&&source?'<h3>按方向追问</h3>'+row([['technical','技术与检测'],['client','客户与量产'],['capital','资金与权属']].map(([k,t])=>button(t,'focus',k)).join(''))+small('只从本项目的材料中选取相关段落。没有找到依据时，先补材料。'):'')+
 '<h3>本项目记录与证据</h3>'+details('查看候选片段',pre(source))+(source?button('从本项目材料提取疑点','analyzescope','','primary'):small('待补充资料。'))+
 '<h3>合同与线上来件</h3>'+list(s.docs,x=>`<b>${esc(x.name)}</b> `+button(x.type==='合同'?'提取条款':'分析文件','doc',x.id),'暂无线上来件。')+button('管理材料 →','nav',2)+
 note('模型仅使用选取的文字片段，可能漏项。请核对原文中的数字、单位和适用条件，人工确认结论。')),
 card('本项目的核查结果与追问',s.memo.length?analysisCard(s.memo[0])+s.memo.slice(1).map(x=>details((x.title||modes[x.data.mode])+' · '+time(x.created),analysisCard(x))).join(''):empty('本项目还没有生成核对草稿。')))
}

function library(){
 const t=s.topics[topic]
 return hero('中心知识库 · 行业与产业链','上游看材料来源，中游看工艺能否稳定放大，下游看谁愿意验证、谁愿意买。以下是行业路径，未确认具体企业的供货关系。')+
 row(s.topics.map((x,i)=>button(x.name,'topic',i,i===topic?'on':'')).join(''))+
 cols(card(t.name+' · 产业链',`<div class="chain">${['上游原料','中游生产','下游应用'].map((n,i)=>`<div class="card">${small(n)}<b>${esc(t[['up','mid','down'][i]])}</b></div>`).join('')}</div>`+
 note(t.ask)+small('行业分类参考')+
 t.pages.map(x=>details('第 '+x.n+' 页 · '+x.text.split('\n')[2],pre(x.text))).join('')+
 '<h3>复核过的经验</h3>'+list(s.notes.filter(x=>x.topic===topic),x=>`<b>${esc(x.text)}</b>`+small(x.source+' · '+time(x.created)),'这一类还没有新增经验。')+
 form('note','加入中心共享知识库',area('text','适用条件与核验问题',320)+field('source','出处、页码或 DOI')+tick('已核对来源和适用范围'))+small('材料分析会按膜材方向检索最近三条匹配经验，仅作为参考问题。不会改写原件或自动训练模型。')),
 card('公开资料查询',small('只传下方固定的英文主题词或示例企业名。不会发送项目内容、附件或人员资料。')+
 '<h3>Crossref · 论文题录</h3>'+`<p>${esc(t.query)}</p>`+button('联网查论文','paper',topic,'primary')+
 '<h3>GLEIF · 法人识别编码</h3>'+row(s.orgs.map((n,i)=>button(n,'lei',i)).join(''))+
 (source?'<h3>'+esc(source.source)+' · '+esc(source.term)+'</h3>'+small(time(source.time))+
 list(source.rows,x=>`<a target="_blank" rel="noopener noreferrer" href="${esc(x.url)}">${esc(x.title)} ↗</a>`+small(x.sub),'未匹配到记录，仍需人工核实。'):'')+
 note('论文命中不代表技术通过验证。LEI 只覆盖有登记的主体，同名候选需人工消歧。无结果不代表企业不存在。')))
}
function proofCheck(x){
 if(!['专利','合同'].includes(x.type))return ''
 const pat=x.type==='专利',checks=s.checks.filter(c=>c.doc===x.id)
 return (checks[0]?note(checks[0].status+' · '+checks[0].until+'　'+checks[0].next):badge('未登记人工核验',true))+
 details(pat?'专利权属与许可核对':'合同履约与专利条款核对',
 (pat?'<a target="_blank" rel="noopener noreferrer" href="https://pss-system.cponline.cnipa.gov.cn/seniorSearch">国家知识产权局 · 手动检索 ↗</a>'+small('仅打开网站。赛题为模拟主体，请只用本地底档核对。'):'')+
 form('check','保存人工核验记录','<input type="hidden" name="doc" value="'+x.id+'">'+field('parties',pat?'公开号、登记权利人与申请主体':'合同号、签约双方与签署状态')+
 area('scope',pat?'许可范围、期限、共有、质押及转让':'付款、交付、验收条件与专利归属')+area('basis','证据来源、日期、原文位置与待补项',500)+
 select('status','人工处理状态',['待核验','待补证','复核完成'])+field('next','责任人和下一步')+field('until','跟进日期','','date'))+
 list(checks,c=>small(time(c.created)+'　'+c.status)+pre([c.parties,c.scope,c.basis,c.until+' '+c.next].join('\n')),'暂无核验记录。'))
}
function materialPage(){
 const mgr=s.role==='经理',open=s.requests.filter(x=>!x.closed),closed=s.requests.filter(x=>x.closed)
 const author=mgr?(center.chief()?'中心主任':center.me()||'项目经理'):''
 const requestForm=mgr?form('delegate','发送补件通知','<input type="hidden" name="to" value="项目方">'+
  area('text','需要项目方补交的材料')+'<div class="mx-fields">'+field('until','截止日','','date')+field('author','发起人',author,'text',60)+'</div>'):''
 function request(x){
  const replies=s.docs.filter(d=>d.target===x.id&&d.owner==='申请')
  const feedback=!!replies.length
  const review=mgr&&s.stageRows?.some(r=>r.notices?.some(n=>n.id===x.id))
  let next=''
  if(!x.closed){
   if(!mgr)next=button(feedback?'继续补交':'按此要求补交','replyRequest',x.id,'primary')
   else if(review)next=button('去阶段评估复核','nav',3)
   else if(feedback)next=details('确认收件',form('respond','确认已收齐',
    `<input type="hidden" name="target" value="${x.id}"><input type="hidden" name="outcome" value="已完成">`+
    field('author','核对人',author,'text',60)+area('reason','内部核对依据')+small('确认后项目方可见已处理状态。核对依据仅供中心内部查阅。')))
  }
  return '<div class="mx-request">'+row(badge(x.closed?'已处理':feedback?'已回传 · 待核对':'待补交',!x.closed)+small('截至 '+esc(x.until)))+
   '<p>'+esc(x.text)+'</p>'+replies.map(d=>row(button('查看回传 · '+d.name,'readfile',d.id)+small('第 '+d.version+' 版'))).join('')+next+'</div>'
 }
 const upload=form('upload','登记材料',(!mgr&&s.requests.some(x=>!x.closed)?'<label>关联通知（可选）<select name="target"><option value="0">主动登记 · 不关联通知</option>'+s.requests.filter(x=>!x.closed).map(x=>'<option value="'+x.id+'">'+esc(x.text)+'</option>').join('')+'</select></label>':'')+select('type','文件类别',['申报材料','合同','专利','客户回执','财报','测试记录','验证报告','评审反馈','任务书','整改说明','验收材料','其他'])+'<label>有文字的 PDF、Word、PPT、Excel、CSV 或 TXT，限 6 MB<input type="file" name="file" required accept=".pdf,.docx,.pptx,.xlsx,.csv,.txt"></label>'+(mgr?'<label><input type="checkbox" name="sendNow"> 同时发给本项目的项目方，允许下载整份原件</label>':'')+tick('已核对项目归属和提交权限，文件不含未经授权的敏感信息'))
 const inbox=mgr?'':card('中心发来的文件',list(s.docs.filter(x=>x.sent),x=>badge(x.type+' · 第 '+x.version+' 版')+'<b>'+esc(x.name)+'</b>'+small(time(x.created))+row(button('阅读材料','readfile',x.id)+button('下载原件','file',x.id)),'暂未收到中心文件。'))
 const notices=card(mgr?'补件对接':'补件通知',
  (mgr?'<details class="mx-compose" '+(open.length?'':'open')+'><summary>发起补件</summary>'+requestForm+'</details>':'')+
  open.map(request).join('')+(!open.length&&!mgr?small('暂无待补交事项，可以主动登记材料。'):'')+
  (closed.length?details('已处理 '+closed.length+' 项',closed.map(request).join('')):''))
 return (mgr?'<div class="pagehead"><div><h1>材料收发与合同档案</h1>'+small('发补件通知后，项目方可以在工作台回传原件。中心文件仅在明确发送后对项目方可见。')+'</div>'+button('刷新收件','reload')+'</div>':
  hero('项目方工作台 · 材料收发','接收中心文件，登记已有材料，或按补件与整改要求回传。'))+
 cols('<div class="mx-stack">'+(mgr?notices:'')+card(mgr?'登记材料':'上传项目文件',upload)+'</div>',
 '<div class="mx-stack">'+(mgr?'':notices+inbox)+
 card(mgr?'项目文件 · 收发记录':'我的提交记录',list(s.docs.filter(x=>mgr||!x.sent),x=>(mgr?badge(x.owner==='申请'?'项目方来件':x.sent?'已发给项目方':'仅中心留档'):'')+badge(x.type+' · 第 '+x.version+' 版')+`<b>${esc(x.name)}</b>`+small(time(x.created)+'　'+Math.ceil(x.size/1024)+' KB')+(x.target?small('关联要求　'+esc(s.requests.find(q=>q.id===x.target)?.text||'')):'')+row(button('阅读材料','readfile',x.id)+button('下载原件','file',x.id)+(mgr&&x.owner==='经理'?button(x.sent?'停止共享':'发给项目方',x.sent?'withdrawDocument':'sendDocument',x.id):'')+(mgr&&['验证报告','技术报告','市场报告'].includes(x.type)?'<button type="button" onclick="center.reportFromDoc('+x.id+')">提取'+x.type+'草稿</button>':'')+(mgr&&selectedPool()&&!selectedBoard()?'<button onclick="center.merge('+x.id+')" type="button">归入初筛复核</button>':'')+(mgr?button(x.type==='合同'?'提取合同条款':'本机核对','doc',x.id,'primary'):''))+
 (mgr?details('解析文字与文件指纹',small('SHA-256　'+x.sha)+pre(x.text))+proofCheck(x):''),
 '尚未收件。')+(mgr?note('解析文本由提交端提供，请最终复核原件。模型读取至多 40 个片段、约 3400 字，可能遗漏条款。这里不办理电子签约或专利权属认证。'):''))+'</div>')
}


const namesByRole=['技术','产业','投资']
const modeName=m=>m==='stage'?'阶段评估':m==='score'?'正式评分':'材料会阅'
const focusByRole={
 技术:['技术指标和测试条件','核实样品来源、测试方法、达标情况和复测条件。'],
 产业:['客户验证与放大条件','区分收样、试用、验收与订单，核实量产条件及下游反馈。'],
 投资:['资金与权属依据','核实资金来源、收入测算和知识产权，列出需要补充的凭证。']
}
function reviewFile(x,txt){
 const [kind,id]=x.key.split(':')
 if(kind==='src'&&window.files?.[id])return sourceLink(+id,'',txt||x.name)
 if(!['doc','extra'].includes(kind))return small('原件已更新，请刷新')
 return `<button type="button" class="evi" data-file="${esc(x.name)}" onclick="previewExtra('/${kind==='doc'?'file':'original'}/${+id}',this.dataset.file)">${esc(txt||x.name)} ↗</button>`
}
function questionFor(role,items){
 const data=focusByRole[role],ids=items.map(x=>x.key)
 let out=`<h3>${data[0]}</h3><p>${data[1]}</p>`
 return out
}
function delivery(role,data){
 return `<h3>经理人请你核实</h3><div class="briefText">${esc(data.reason)}</div>`+(data.briefs||[]).map(b=>note(b.text)).join('')+
 `<h3>本轮送评原件　${data.items.length} 份</h3>`+(data.items.length?data.items.map(x=>`<div class="sendfile">${reviewFile(x)}</div>`).join(''):small('本轮仅附文字说明。需要额外原件时，请在意见中列出。'))+questionFor(role,data.items)+(data.items.some(x=>/^(extra|doc):/.test(x.key))?'<div class="assignedInsight">正在从已选原件提取复核依据…</div>':'')
}
function reviewCase(){
 const scoring=s.mode==='score'
 const head=`<div class="reviewtitle"><div>${small(s.pid+'　 /　'+s.role+'评审　 /　送评单 '+s.round)}<h1>${esc(s.project.split(' · ').slice(1).join(' · '))}</h1><p>${modeName(s.mode)}　·　${scoring?s.track+' 轨，独立打分':'只提意见，本轮不计分'}</p></div>${badge(s.own?'已提交':'待我处理',!s.own)}</div>`
 const body=s.own?badge('仅显示你的提交')+(scoring?s.dims.map(d=>`<div class="line row">${esc(d)}<b class="spacer">${s.own.ballot.单项分[d]} 分</b></div>`).join(''):'')+(scoring?extrasUI.compare(s.dims,[s.own.ballot]):pre(s.own.note)):
 form('vote',scoring?'确认并独立提交':'提交会阅意见',(scoring?small('每项 0–10 分，步长 0.5。三人独立提交。')+extrasUI.rubric(s.dims,s.weights,s.items):small('请写明依据、主要疑点和建议补充的材料。'))+area('note','我的意见',800)+tick('确认独立评审，无应回避的关系'))
 return head+cols(card('送评任务',delivery(s.role,s)),card('我的'+s.role+'意见',body))
}
function gateReason(){
 const p=selectedPool()
 if(!p||selectedBoard())return '在库项目可就阶段报告和后续安排征求意见。初筛评分已结束。'
 if(p.final||p.votes.length)return '已有评分或已确认处置。可以继续征求意见，已有选票和评级保持不变。'
 if(qualify(p)==='否决')return '存在资格否决项，请先查清依据。可发送材料会阅，暂不进入正式评分。'
 if(qualify(p)==='待补充')return '资格材料尚有缺口，可先征求意见。补件并复核通过后才能评分。'
 return '正式评分前，需要经理人完成资格复核。'
}
function prepareForm(){
 const p=selectedPool()
 return form('gate','确认送给三位评审',
 `<div class="recipients">${namesByRole.map((r,i)=>`<div><b>${r}评审</b>${small(['样品与工艺','客户与量产','资金与权属'][i])}</div>`).join('')}</div>`+
 `<h3>1　选择本轮任务</h3><select name="mode" aria-label="本轮任务"><option value="consult">材料会阅　·　只征求意见</option><option value="score" ${s.eligible?'selected':'disabled'}>正式评分　·　${s.eligible?p.track+' 轨':'资格条件未满足'}</option></select>`+
 (s.eligible?small('正式评分须收齐三票，结果由负责人确认。'):small(gateReason())+(p&&!selectedBoard()?'<button type="button" class="evi" onclick="pick(current,3)">查看资格与补件 →</button>':''))+
 `<h3>2　选择送评材料</h3>`+small('三位评审接收同一组文件。只有勾选的整份原件会开放，包含备注与隐藏页。跨项目合编文件和中心总表已排除。')+
 (s.available.length?s.available.map(x=>`<div class="materialcheck"><label><input type="checkbox" name="item" value="${esc(x.key)}"> ${esc(x.name)}</label>${reviewFile(x,'查阅')}</div>`).join(''):note('本项目暂无可直接送评的独立原件。可仅发文字说明，或先到「合同与补件」上传。'))+
 `<h3>3　说明要核实的问题</h3><textarea name="reason" aria-label="送评说明" required maxlength="1200" placeholder="例如，检测数据是否足以证明达标？还需哪些复测记录？"></textarea>`+
 (p?.fresh?'<button type="button" class="evi" data-op="writeBrief">填入三方核查提纲</button>':'')+
 `<div class="row"><b>预览</b>${namesByRole.map((r,i)=>`<button type="button" onclick="suiteAPI.managerPreview(${i},true)">${r}视角</button>`).join('')}</div>`+
 tick('确认向技术、产业和投资评审开放上述范围，仅用于 '+s.pid+' 本轮任务'))
}
function votesPage(){
 if(s.role!=='经理')return s.mode==='stage'?stageUI.expert(s,delivery):reviewCase()
 if(selectedBoard())return stageUI.manager(s,selectedBoard(),reviewFile,initialPage,prepareForm)
 return initialPage()
}
function initialPage(){
 const r=s.result
 const progress=s.gate?row(badge(modeName(s.mode))+' '+badge(s.count+' / 3 已交',s.count<3)+button('刷新进度','reload'))+
 namesByRole.map(n=>`<div class="line row">${n}评审　${s.submitted.includes(n)?'已提交':'等待提交'}<button class="evi spacer" onclick="suiteAPI.managerPreview(${namesByRole.indexOf(n)})">预览所见</button></div>`).join('')+
 small('每个入口仅限此项目、本轮及指定身份。请单独提供给对应人员。')+
 (s.mode==='consult'?list(s.opinions,(x,i)=>`<b>${esc(x.role)}意见</b>`+pre(x.note)+extrasUI.btn('提炼经验','consult',i),'尚未收到会阅意见。'):
 r?.totals?note(`建议 ${r.result}　均分 ${r.avg.toFixed(2)}　极差 ${r.range.toFixed(2)}`)+(s.canSync?'<small>可在上方取回三票，写入当前项目档案。</small>':small('请回到项目档案核对当前评分和资格状态。'))+button('另存选票 JSON','votes')+extrasUI.compare(s.dims,s.ballots,true):note('收齐三票后再显示具体评分。'))+
 (s.count?'':details('补充本轮说明',form('brief','保存补充说明',area('text','首份意见提交后停止补充',1200)))):
 note('本项目还没有送评。左侧确认后，将生成三个专属入口。')+small('原始卷宗、未勾选的附件、其他项目和内部分析不会进入送评页。')
 return `<div class="pagehead"><div><h1>三方评审</h1>${small('先选送评范围，再用各自的入口独立提交。仅限当前项目。')}</div><button onclick="toolPage(2)">管理本项目材料</button></div>`+
 cols(card(s.gate?'送评单 '+s.round:'准备送评',s.gate?`<h3>已生成三方入口，请分别分享</h3>`+pre(s.reason)+s.briefs.map(x=>note(x.text)).join('')+`<h3>本轮已开放 ${s.items.length} 份原件</h3>`+s.items.map(x=>reviewFile(x)).join('')+details('开启新一轮送评',note('此前的入口将失效，既有记录留档。')+prepareForm()):prepareForm()),
 card('本轮进度',progress+(s.history.length?details('历史送评单',list(s.history,x=>`<b>送评单 ${x.id}　${modeName(x.mode)}</b>`+small(time(x.created)+'　共 '+x.returned.length+' 人提交')+pre(x.reason)+small(x.items.map(y=>y.name).join('、'))+(x.ballots?.length?extrasUI.compare(Object.keys(x.ballots[0].单项分),x.ballots):''))):'')))
}
function managerPreview(i,draft=false){
 const f=el('suite').querySelector('[data-kind=gate]')
 const items=draft?s.available.filter(x=>new FormData(f).getAll('item').includes(x.key)):s.items
 const data=draft?{items,reason:f.elements.reason.value||'尚未填写送评说明',mode:f.elements.mode.value}:s
 const r=namesByRole[i]
 modal('预览 · '+r+'评审',small(safe(s.project)+'　/　'+modeName(data.mode))+delivery(r,data)+info('这里只展示评审可读的内容。预览不会发出材料或提交选票。'),null,'',true)
 inspectAssigned(el('box'),r,items)
}

function sharing(){
 const manager=s.role==='经理'
 const items=list(s.shares,x=>badge((x.active===false?'已失效 · ':'')+'有效至 '+x.until,x.active===false)+`<h3>${esc(x.title)}</h3>`+pre(x.text)+(manager&&x.active?button('撤回授权','revoke',x.id):''),'没有已开放的内容。')
 if(!manager)return hero('合作资方 · 获授权的项目摘要','中心逐项选择可见内容。本页面不会显示申报原件、财报、投票或内部尽调记录。')+card('当前可查阅',items)
 return '<div class="actions"><button onclick="roleMenu(\'资方\')">查看本项目资方入口 ↗</button></div>'+hero('对合作资方开放哪些内容？','仅发布手工核对过的摘要。原件、选票、模型记录和投后报告保持内部可见。')+cols(card('新建限时授权',form('publish','开放给本机合作资方',field('title','对外标题','','text',80)+area('text','开放给资方的完整文字',2000)+field('until','有效期至北京时间当日结束','','date')+tick('已核对授权范围、敏感信息与有效期'))+small('撤回后停止后续查询，不能收回已保存或截屏的内容。')),
 card('已开放与已撤回',items))
}
function portfolio(){
 const stage=s.stages[0]?.stage||'未投资'
 return hero('从投前核实到投后陪跑','验证服务可以独立开展。先确认发生投资，再按季度追踪资金用途、技术里程碑、客户与专利。')+
 cols(card('投资进度　·　'+stage,form('stage','登记变更',select('stage','独立于验证服务的状态',['未投资','投前评估','已投资','已退出'],stage)+area('why','依据与后续安排，仅限彩排',500))+
 list(s.stages,x=>small(time(x.created))+`<b>${esc(x.stage)}</b>`+esc(x.why),'尚未记录投资决定。')+
 (stage==='已投资'?'<h3>新增季度跟进</h3>'+form('quarter','保存季度记录',field('q','季度，如 2027-Q1')+field('cash','资金用途与季度财报')+field('test','中试进展与良率')+field('clients','下游试用、订单和回款')+field('patent','专利归属、许可与剩余风险')+field('next','下一步、责任人、交付物')+field('until','下次跟进日期','','date')):note('进入「已投资」状态后开放季度记录。已退出时保留历史。'))),
 card('季度跟进记录',list(s.reviews,x=>badge(x.q)+'<h3>'+esc(x.next)+'</h3>'+small('下次跟进 '+x.until)+
 ['资金用途','技术进展','客户转化','知识产权'].map((t,i)=>`<p>${t}　${esc([x.cash,x.test,x.clients,x.patent][i])}</p>`).join(''),'暂无季度跟进。')+
 details('最近操作记录',s.log.map(x=>small(time(x.created)+'　'+x.owner+' · '+x.kind)).join(''))))
}
const pages=[analysisPage,library,materialPage,votesPage,sharing,portfolio,extrasUI.timeline,null,extrasUI.external,extrasUI.settings]
function render(){
 $('who').textContent=s.name
 const mgr=s.role==='经理'
 $('app').innerHTML=mgr?pages[page]():s.role==='申请'?materialPage():s.role==='资方'?sharing():votesPage()
 if(mgr&&page===3&&!selectedBoard())el('suite').insertAdjacentHTML('afterbegin',center.reviewSteps(s))
 if(mgr&&page===0&&!s.model)$('app').querySelectorAll('[data-op=focus],[data-op=model],[data-op=doc],[data-op=analyzescope]').forEach(b=>{b.disabled=true;b.title='需先配置分析模型'})
 if(namesByRole.includes(s.role))inspectAssigned(el('suite'),s.role,s.items)
}
async function load(seq=navigation){
 const dto=await api('/state')
 if(navigation!==seq)return
 s=dto
 if(['技术','产业','投资'].includes(s.role))window.files=(await api('/catalog')).files
 if(seq===navigation){dirty=false;render();if(s.role==='经理'&&page===3&&s.gate){const label=el('context').querySelector('.scopebar .chip');if(label&&s.mode==='score'&&s.eligible)label.textContent=s.count===3?'三票已齐 · 待取回':'待评 '+s.count+'/3'}}
}
function fail(e){toast(e.message==='Failed to fetch'?'本机服务未连接，请重新启动协作台。':e.message,6500)}
async function perform(fn){
 if(pending)return toast('正在处理上一项操作，请稍候。')
 try{pending=true;await fn()}catch(e){fail(e)}finally{pending=false}
}
document.addEventListener('click',ev=>{
 const b=ev.target.closest('[data-op]')
 if(!b)return
 const k=b.dataset.op,v=b.dataset.val
 perform(async()=>{
 if(k==='writeBrief'){
 const field=b.closest('form').elements.reason
 if(field.value.trim()&&!confirm('用三方核查提纲替换当前说明吗？'))return
 field.value='技术评审请对照目标和各批次实测结果，列明复测条件。产业评审请区分签收、试用与采购证据。投资评审请核对资金来源及成果权属。所选原件未覆盖的部分，请注明还需哪些补证。'
 dirty=true;field.focus();return
 }
 if(k==='nav'){queueMicrotask(()=>setTimeout(()=>toolPage(+v),0));return}
 if(k==='reload'){if(dirty&&!confirm('刷新会丢弃尚未提交的内容，继续吗？'))return;if(el('reader').open)el('reader').close();await load();toast('已刷新');return}
 if(k==='topic'){topic=+v;source=null;render();return}
 if(k==='votes')return download(s.pid+'-本轮模拟选票.json',new Blob([JSON.stringify(s.ballots,null,2)],{type:'application/json'}))
 if(k==='replyRequest'){
  const f=el('suite').querySelector('form[data-kind="upload"]')
  if(!f?.elements.target||!s.requests.some(x=>!x.closed&&x.id===Number(v)))return toast('请刷新收件，检查补件要求。')
  if(f.elements.file.files.length&&f.elements.target.value!==v&&!confirm('要把已选文件关联到这条要求吗？'))return
  f.elements.target.value=v
  f.elements.target.dispatchEvent(new Event('input',{bubbles:true}))
  f.scrollIntoView({block:'center'})
  f.elements.type.focus({preventScroll:true})
  toast('已关联补件通知，请核对文件类别后上传。')
  return
 }
 if(k==='sendDocument'||k==='withdrawDocument'){
  const doc=s.docs.find(x=>x.id===+v)
  if(!doc||!confirm(k==='sendDocument'?'确认向 '+s.pid+' 项目方开放完整文件《'+doc.name+'》？':'停止共享后，项目方不能再从平台下载本文件。已下载的副本无法撤回。'))return
  await api('/action',{action:k,doc:doc.id,checked:true});await load()
  toast(k==='sendDocument'?'已发送至本项目的项目方工作台':'已停止共享');return
 }
 if(k==='readfile')return previewExtra('/file/'+v,s.docs.find(x=>x.id===+v).name)
 if(k==='file')return download(s.docs.find(x=>x.id===+v).name,await api('/file/'+v))
 if(k==='paper'||k==='lei'){
  source=null;render();toast('正在查询公开资料…',0)
  source=await api('/action',{action:'public',type:k,index:+v});render();toast('已收到 '+source.rows.length+' 条公开候选，尚未入库。');return
 }
 if(['model','doc','analyzescope','focus'].includes(k)){
  if(!s.model)return toast('请在接口设置中启用分析模型。上方规则核查可直接使用。')
  const consent=extrasUI.modelApproval();toast('正在核对所选材料，请稍候…',0)
  const data=k==='doc'?{doc:+v}:k==='model'?{mode:v}:{snippet:projectInput(),mode:k==='focus'?v:null,topicName:s.project.slice(0,130)+(k==='focus'?' · '+b.textContent:'')}
  await api('/action',{action:'analysis',...data,consent})
  page=0;screen=6;drawSide(6);await load();toast('已生成本项目的分析草稿，请核对原文。');return
 }
 if(k==='revoke'){await api('/action',{action:'revoke',id:+v});await load();toast('已停止提供该摘要')}
 })
})
document.addEventListener('submit',ev=>{
 if(!el('suite').contains(ev.target)||ev.target.dataset.extform)return
 ev.preventDefault()
 const f=ev.target,v=Object.fromEntries(new FormData(f)),action=f.dataset.kind
 perform(async()=>{
  if(action==='delegate'&&v.to==='项目方'&&!confirm('向 '+s.project+' 的项目方发送这条补件通知？'))return
  if(action==='respond'&&v.outcome==='已完成'&&!confirm('确认本次补件已收齐并完成核对？'))return
  if(action==='stageCheck'&&v.verdict==='已闭环'&&!confirm('确认复核达标并闭环？关联的项目方整改通知将同步标为已处理。'))return
  if(action==='gate'&&s.gate&&!confirm('开启新轮次会让旧入口失效，原记录留档。确认重新送评吗？'))return
  if(action==='upload'){
   const file=v.file
   if(v.sendNow==='on'&&!confirm('确认向 '+s.pid+' 项目方发送整份文件《'+file.name+'》？'))return
   if(!file.size||file.size>6*1024*1024)throw Error('请选择 6 MB 内有文字的附件')
   toast('正在本机读取材料…',0)
   v.text=(await extractFile(file)).map(([k,x])=>k+'　'+x).join('\n')
   v.name=file.name;delete v.file
   v.data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=reject;reader.readAsDataURL(file)})
  }
  if(action==='stageOffline'||action==='stageConfirm'){
   v.fixes=[...f.querySelectorAll('.ms-fix')].map(row=>Object.fromEntries(['task','person','due'].map(k=>[k,row.querySelector('[name='+k+']').value])))
  }
  const checked=v.check==='on'
  if(action==='gate'){
   v.items=new FormData(f).getAll('item')
   if(v.mode==='score'&&!s.eligible)throw Error('请先复核资格。')
  }
  await api('/action',{...v,doc:v.doc?Number(v.doc):undefined,action,topic,round:s.round,declare:checked,approved:checked,checked,vals:action==='vote'?s.dims.map((_,i)=>Number(v['v'+i])):[]})
  await load();toast(action==='delegate'?'已发送至本项目的项目方工作台':action==='respond'?'已确认收件，补件通知已处理':action==='gate'?'已为本项目生成三位评审的专属入口':action==='upload'?(s.role==='申请'?'已交至项目经理工作台':v.sendNow==='on'?'已发送至项目方工作台':'已登记，仅中心留档'):action==='stageRequest'?'已发送至项目方工作台':'已记录在本项目')
 })
})

setInterval(async()=>{if(s?.role==='资方'){try{await load()}catch{$('app').textContent='无法核实当前权限，已隐藏摘要。'}}},5000)



// Refresh arrivals on return to a project. Do not discard an in-progress form.
let checking=false
async function arrivals(){
 if(s?.role==='申请'){
  if(checking||document.hidden||pending||dirty||el('reader').open||el('box').open)return
  const old=s
  try{
   checking=true
   const next=await api('/state')
   if(old!==s||dirty||pending||el('reader').open||el('box').open||next.pid!==old.pid)return
   if(JSON.stringify([next.requests,next.docs])!==JSON.stringify([old.requests,old.docs])){
    s=next;render();toast('中心文件与通知已同步')
   }
  }catch{}finally{checking=false}
  return
 }
 if(checking||document.hidden||pending||dirty||s?.role!=='经理'||!s.pid||scopeId!==s.pid||el('suite').hidden||el('reader').open||el('box').open||![2,3].includes(page))return
 const old=s,num=navigation
 try{
  checking=true
  const counts=(await api('/activity'))[s.pid]
  if(!counts||old!==s||num!==navigation||dirty||pending||el('box').open||el('reader').open)return
  if(page===3&&old.gate&&counts.count!==old.count||(page===2||page===3&&old.stageRows?.length)&&counts.docs!==old.docs.length){
   const fresh=await api('/state')
   if(old!==s||num!==navigation||dirty||pending||el('box').open||el('reader').open||fresh.pid!==scopeId)return
   s=fresh;render();toast(page===3&&counts.docs===old.docs.length?'已同步三方提交进度':'已收到新材料')
  }
 }catch{}finally{checking=false}
}
window.addEventListener('focus',arrivals)
setInterval(arrivals,15000)
return {managerPreview,get busy(){return pending},get state(){return s},async update(){const seq=navigation,d=await api('/state');if(seq===navigation)s=d;return d},api,show(i,seq){page=i;return load(seq)},render,analysisCard}
})()

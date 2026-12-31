window.extrasUI=(()=>{

 const esc=safe,st=()=>suiteAPI.state,api=b=>suiteAPI.api('/action',b)
 const btn=(text,op,n='',primary=false)=>`<button type="button" class="${primary?'primary':''}" data-ext="${op}" data-id="${esc(n)}">${esc(text)}</button>`
 const field=(label,name,val='',type='text',extra='required')=>`<label>${esc(label)}<input type="${type}" name="${name}" value="${esc(val)}" ${extra}></label>`
 const area=(label,name,val='',max=1000,req=true)=>`<label>${esc(label)}<textarea maxlength="${max}" name="${name}" ${req?'required':''}>${esc(val)}</textarea></label>`
 const sel=(label,name,options,value)=>`<label>${esc(label)}<select name="${name}" required>${Object.entries(options).map(([k,v])=>`<option value="${esc(k)}" ${k===value?'selected':''}>${esc(v)}</option>`).join('')}</select></label>`
 const confirmBox=t=>`<label class="ack"><input type="checkbox" name="approved" required> ${esc(t)}</label>`
 const card=(h,body)=>`<section class="extcard"><h2>${esc(h)}</h2>${body}</section>`
 const form=(kind,text,body,id='')=>`<form data-extform="${kind}" data-id="${id}">${body}<button class="primary">${esc(text)}</button></form>`
 const head=(title,t,aux='')=>`<div class="pagehead"><div><h1>${esc(title)}</h1><small>${esc(t)}</small></div>${aux}</div>`
 const time=x=>new Date(x).toLocaleString('zh-CN',{hour12:false})
 const lanes={report:'验证报告',talk:'沟通跟进',tech:'技术报告',market:'市场报告'}
 const statuses=['阶段报告已收','编制中','待复测','待评审','已交付','已归档','待核对','未开始']
 const directions=['对照现有方案与新颖性依据','核查试验重复性与条件','需求访谈、替代成本与付费意愿','核心成员经历和投入时间','验证缺口与资源必要性','目标、批次实测与稳定性','产能、良率及放大条件','区分送样、验收与采购凭证','成本、现金流和资金到账','分工、交付经验与人员承诺','权属、授权范围与合规证明']
 function rubric(ds,w,items){
  return `<div class="rubric"><div class="note">参考尺度（辅助说明） · 0–3 关键证据缺失或矛盾，3.5–6 有初步依据但需补证，6.5–8 关键指标可复核，8.5–10 多方或跨批次印证。由评审独立判断。</div>`+ds.map((d,i)=>`<fieldset><legend>${esc(d)}　${w[i]}%</legend><small>${directions[i+(ds.length===6?5:0)]}</small><div class="xpair">${field('分数','v'+i,'','number','required min="0" max="10" step="0.5"')}${items?sel('依据原件','ref'+i,{'':'请选依据',...Object.fromEntries(items.map(x=>[x.key,x.name])),brief:'送评说明及缺证记录'}):field('依据文件或缺证记录','ref'+i)}</div>${field('页码、表格行号或具体缺口','loc'+i,'','text','required minlength="2" maxlength="130"')}${area('给分理由与扣分点（至少 6 字）','why'+i,'',450)}</fieldset>`).join('')+'</div>'
 }
 function reasons(ds,v){
  return Object.fromEntries(ds.map((d,i)=>{
   const reason=v['why'+i]?.trim(),pos=v['loc'+i]?.trim(),src=v['ref'+i]?.trim()
   if(!reason||reason.length<6||!pos||pos.length<2||!src)throw Error('请填写每个维度的来源、位置和理由。')
   return [d,{来源:src,位置:pos,理由:reason}]
  }))
 }
 function compare(ds,vs,enable=false){
  if(!vs?.length)return ''
  const rows=ds.map(d=>{const pts=vs.map(v=>v.单项分[d]);return {d,delta:Math.max(...pts)-Math.min(...pts)}}).sort((a,b)=>b.delta-a.delta)
  return '<div class="comparison"><h3>逐项依据与复议对照</h3>'+rows.map(({d,delta},j)=>`<details ${j===0?'open':''}><summary>${esc(d)}　${vs.length===3?'分差 '+delta+' 分':''}</summary>`+vs.map(v=>{const x=v.逐项依据?.[d];return `<div class="xcite"><b>${esc(v.评审角色)} · ${v.单项分[d]} 分</b><p>${esc(x?.理由||'旧票未记录逐项依据')}</p><small>${esc(x?x.来源+' · '+x.位置:'')}</small></div>`}).join('')+'</details>').join('')+vs.map((v,i)=>`<p><b>${esc(v.评审角色)}意见　</b>${esc(v.意见)} ${enable&&v.意见?btn('提炼经验','expert',i):''}</p>`).join('')+'</div>'
 }
 function access(){
  document.body.classList.add('access-page')
  el('status').textContent='需授权'
  el('app').innerHTML=`<section class="xlogin"><div class="welcome"><div class="welcome-logo"><img src="icon.svg" alt="MC">上海湾区先进膜材概念验证中心</div><h1>项目验证工作台</h1><p>申报初筛　/　验证跟进　/　三方评审</p></div><div class="welcome-form"><h2>登录工作台</h2><p>中心人员使用访问码。项目方和评审使用经理分享的专属链接。</p>
 <form id="xlogin"><div class="login-modes" role="group" aria-label="选择登录身份">${['工作台','项目方','技术评审','产业评审','投资评审'].map((t,i)=>`<button type="button" aria-pressed="${!i}" data-login="${i===1?'申请':i?t.slice(0,2):''}">${t}</button>`).join('')}</div>
 <label><span id="loginHint">访问码或专属链接</span><input required type="password" name="access" autocomplete="off"></label><button class="primary">进入工作台</button></form><small id="xwarn" role="alert"></small><small>项目链接过期后，请联系项目经理获取新链接。</small></div></section>`
  let selected=''
  for(const b of el('xlogin').querySelectorAll('[data-login]'))b.onclick=()=>{
   selected=b.dataset.login
   for(const opt of el('xlogin').querySelectorAll('[data-login]')){opt.setAttribute('aria-pressed',String(b===opt));opt.classList.toggle('chosen',b===opt)}
   el('xwarn').textContent=''
   el('loginHint').textContent=selected==='申请'?'项目方专属链接或访问码':selected?selected+'评审专属链接或访问码':'访问码或专属链接'
   el('xlogin').elements.access.value=''
   el('xlogin').querySelector('button.primary').textContent=selected==='申请'?'进入项目方工作台':selected?'进入'+selected+'评审':'进入工作台'
  }
  el('xlogin').onsubmit=async ev=>{ev.preventDefault();const raw=ev.target.elements.access.value.trim()
   let key=raw
   if(raw.includes('#')){try{const u=new URL(raw);key=u.origin===location.origin?u.hash.slice(1):''}catch{key=''}}
   if(!/^[a-f0-9]{64}$/.test(key)){el('xwarn').textContent='请粘贴本站完整授权链接或访问码。';return}
   const requested=selected
   const r=await fetch('/state',{headers:{authorization:'Bearer '+key}})
   if(!r.ok){el('xwarn').textContent='入口失效或访问码不正确。';return}
   const state=await r.json()
   if(requested!==selected)return
   if(requested&&state.role!==requested){el('xwarn').textContent='该入口与所选身份不一致，请核对专属链接。';return}
   sessionStorage.setItem('access',key);location.replace('/')}
 }

 let qTools=[],qModule=''
 function qSummary(settings=false){
  const x=st().qcc
  if(!x)return ''
  const n=x.modules.filter(m=>m.count).length
  const count=x.modules.reduce((a,m)=>a+m.count,0)
  const controls=settings?btn('验证模块授权','qprobe')+`<details><summary>${x.configured?'更换或清除密钥':'配置企查查'}</summary>`+form('qccSet','保存密钥',field('企查查 API Key','key','','password','required autocomplete="new-password"'))+(x.configured?btn('断开连接','qremove'):'')+'</details>':btn('接口设置','settings')
  return `<section class="extcard qconnect"><div class="row"><h2>企查查 MCP</h2><span class="chip">${x.configured?`${n} / ${x.modules.length} 模块已授权`:'未连接'}</span><small>${count} 个可用工具</small></div><p>${!settings&&st().verification?.blocked?'样例仅在工作台内核对，已关闭企查查外发。':'单项工具用于补充检索，可能消耗积分。要自动比对主体，请使用页首的企业主体核查。'}<a href="https://agent.qcc.com/credits" target="_blank" rel="noreferrer">查看计费说明 ↗</a></p>
  <div class="qchoices">${x.modules.map(m=>settings?`<div><b>${esc(m.name)}</b><small>${esc(m.problem||(m.count?`${m.count} 个工具`:'待验证'))}</small></div>`:`<button type="button" ${!m.count||st().verification?.blocked?'disabled':''} data-ext="qmodule" data-id="${m.key}">${esc(m.name)} <small>${m.count?m.count+' 个工具':esc(m.problem||'未连接')}</small></button>`).join('')}</div>
  <div class="xactions">${controls}</div><small id="qmsg">${x.modules[0]?.at?'上次验证 '+time(x.modules[0].at):''}</small></section>`
 }
 const commonTitles={verify_company_accuracy:'企查查企业名称与信用代码校验',get_company_registration_info:'工商登记信息',get_company_profile:'企业概况',get_company_by_query:'按关键词查企业',get_judicial_documents:'司法裁判文书',get_company_risk_scan:'企业风险扫描',get_patent_info:'专利信息',get_international_patent:'国际专利',get_company_announcement:'企业公告',get_actual_controller:'实际控制人',parse_document:'解析公开文档',get_parse_result:'读取解析结果'}
 const qTitle=t=>commonTitles[t.name]||t.description.split(/[\n。；【]/)[0].trim().slice(0,46)||t.name
 function qFields(){
  const t=qTools[+el('qtool').value],schema=t.inputSchema||{},required=schema.required||[]
  const labels={name:'企业名称',searchKey:'企业全称或统一社会信用代码',role:'当事人角色',year:'年份',personName:'姓名',keyword:'关键词',query:'查询词',file_url:'公开文档 HTTPS 地址',wait:'等待返回结果',task_id:'解析任务号',status:'状态',patent_type:'专利类别'}
  let list=Object.entries(schema.properties||{}).filter(([k])=>k!=='userRequest'||required.includes(k)).map(([k,v])=>{
   const label=labels[k]||k,req=required.includes(k),name='q_'+k,values=v.enum?.length?v.enum:v.type==='boolean'?['true','false']:null
   return (values?`<label>${esc(label)}<select name="${esc(name)}" ${req?'required':''}><option value="">请选择</option>${values.map(a=>`<option value="${esc(a)}">${esc(a)}</option>`).join('')}</select></label>`:field(label+(req?' *':'（选填）'),name,'','text',req?'required':'') )+`<small>${esc((v.description||v.type||'').slice(0,185))}</small>`
  }).join('')
  el('qfields').innerHTML=`<small>${esc(t.description.slice(0,220))}</small>${list}`
  const spec=st().verification
  const key=el('qtool').form.elements.q_searchKey
  if(spec&&!spec.blocked&&key&&Object.values(verifyUI.ids).includes(t.name))key.value=spec.search
  if(spec&&!spec.blocked&&t.name==='verify_company_accuracy'&&/^[A-Z0-9]{18}$/.test(spec.code)){
   key.value=spec.code;el('qtool').form.elements.q_name.value=spec.org
  }
  el('qtool').form.elements.approved.checked=false
 }
 async function chooseQcc(k){
  qModule=k
  const first=({company:'get_company_registration_info',risk:'get_judicial_documents',ipr:'get_patent_info',operation:'get_company_announcement'})[k]
  qTools=(await api({action:'qccList',module:k})).tools.sort((a,b)=>Number(b.name===first)-Number(a.name===first))
  if(!qTools.length)throw Error('未找到已授权工具')
  const moduleTitle=st().qcc.modules.find(m=>m.key===k).name
  dialog('企查查 · '+moduleTitle,`<b>${esc(st().project)}</b><p>只提交主动填写的合法公开查询条件。请勿填写模拟企业信息、项目原件或未公开资料。</p>`+
   form('qccQuery','核对本次查询',`<label>选择工具<select id="qtool">${qTools.map((t,i)=>`<option value="${i}">${esc(qTitle(t))}</option>`).join('')}</select></label><div id="qfields"></div>`+confirmBox('已核对工具价格、账户积分和查询条件，允许本次调用并归档结果。')))
  qFields()
 }
 function lookupArgs(data){
  const t=qTools[+el('qtool').value],args={}
  for(const [name,p] of Object.entries(t.inputSchema.properties||{})){
   const text=data['q_'+name]?.trim()
   if(!text)continue
   try{args[name]=['integer','number','boolean','object','array'].includes(p.type)?JSON.parse(text):text}catch{throw Error('请检查 '+name+' 的输入格式')}
  }
  if(!Object.keys(args).length)throw Error('请填写公开查询条件。')
  if(!confirm(`即将向企查查提交「${qTitle(t)}」，可能消耗积分。\n${JSON.stringify(args,null,2)}\n确认仅执行一次？`))return null
  return {args,tool:t.name,module:qModule,approved:true,authorize:'one-manual-query',action:'qccQuery'}
 }


 function settings(){
  const c=st().config
  return head('接口设置','仅经理人可配置。密钥保存在服务主机，不回显，不进入项目导出。')+`<div class="xgrid">`+
  card('分析模型',form('model','保存模型设置',sel('服务','provider',Object.fromEntries(Object.keys(c.hosts).map(k=>[k,({ollama:'Ollama · 11439',ollamaDefault:'Ollama · 11434',bailian:'阿里云百炼',openai:'OpenAI',deepseek:'DeepSeek',enterprise:'企业网关'})[k]])),c.provider)+`<small id="hostline">${esc(c.hosts[c.provider])}</small>`+field('模型名称','model',c.model)+`<div id="cloudkeys" ${c.remote?'':'hidden'}>${field('API Key · 留空保留当前服务的密钥','key','','password','autocomplete="new-password"')}<label class="ack"><input name="consent" type="checkbox"> 允许明确选择的材料片段及相关经验发送给此服务</label></div>`)+btn('测试已保存的连接','probe')+`<p>${st().online?'线上 Ollama 指向服务器，无法直接连接你的 Mac。':'Ollama 在运行工作台的电脑上处理。'}调用外部模型前需逐次确认。</p>`)+
  qSummary(true)+card('免费公开核查 · 无需密钥','<p>在「项目档案」展开企业核查，按项目查询。企业登记参考 GLEIF 和深交所资料，司法与专利线索来自上市公司公告及 Europe PMC。官方原件需人工复核。</p>')+
  card('语音转写 · 浏览器内处理','<p>首次使用加载约 48 MB 的中文识别资源，可导入录音或直接录制。仅在保存草稿时将转写文本发到工作台，录音不上传。建议使用 Chrome。</p>')+
  card('企业 Agent · 按项目授权','<p>在「跟进与报告」创建专属 MCP 连接。外部助手只能读授权摘要、提出跟进草稿。可随时撤回，7 天自动到期。</p>')+'</div>'
 }



 function providerResult(x){
  const raw=x.body||''
  const labels={name:'名称',companyName:'企业名称',creditCode:'统一社会信用代码',operName:'法定代表人',registCapi:'注册资本',startDate:'成立日期',address:'地址',status:'状态',patentName:'专利名称',applicant:'申请人',caseNo:'案号',title:'标题',publishDate:'公开日期',total:'总计',message:'提示信息'}
  let visited=0
  function format(v,depth=0){
   if(v==null||v==='')return '<span>未列明</span>'
   if(typeof v!=='object')return esc(String(v).slice(0,750))
   if(depth>5||++visited>70)return '<small>更多内容见原始结果</small>'
   if(Array.isArray(v))return !v.length?'<small>本次未匹配记录，仍需核实。</small>':v.slice(0,8).map(t=>'<div class="qentry">'+format(t,depth+1)+'</div>').join('')+(v.length>8?'<small>已展示前 8 项</small>':'')
   const items=Object.entries(v)
   if(!items.length)return '<small>服务没有返回可读字段。</small>'
   return items.slice(0,22).map(([k,y])=>typeof y==='object'&&y?'<div class="qentry"><b>'+esc(labels[k]||k)+'</b>'+format(y,depth+1)+'</div>':'<div class="qline"><small>'+esc(labels[k]||k)+'</small><span>'+format(y,depth+1)+'</span></div>').join('')
  }
  let summary=''
  try{summary=format(JSON.parse(raw))}catch{}
  return (x.truncated?'<p class="xalert">结果过长，仅保留前 30000 字，请缩小检索范围。</p>':'')+
    (summary?'<div class="qresult">'+summary+'</div>':'')+
    '<details '+(summary?'':'open')+'><summary>检索条件和原始结果</summary><pre>'+esc(JSON.stringify(x.args||{},null,2))+'</pre><pre>'+esc(raw)+'</pre></details>'
 }
 function sourceGroup(x,i){
  const sources=x.sources||[{source:x.source,term:x.name,note:commonTitles[x.tool]||x.tool||'主体待复核',rows:[]}]
  return `<details ${i===0?'open':''}><summary>${esc(x.name)} · ${time(x.created)}</summary>`+
   (x.alerts||[]).map(a=>`<p class="xalert">${esc(a)}</p>`).join('')+
   sources.map(s=>`<div class="xcite"><b>${esc(s.source)} · ${esc(s.status||'待核对')}</b><small>${esc(s.term)}　${esc(s.note)}</small>`+
   s.rows.map(r=>`<div class="xresult"><a href="${esc(r.url)}" rel="noreferrer" target="_blank">${esc(r.title||'查看公开记录')} ↗</a>`+Object.entries(r).filter(([k,v])=>v&&!['url','title'].includes(k)).map(([k,v])=>`<small>${esc(k)}　${esc(v)}</small>`).join('')+'</div>').join('')+'</div>').join('')+(!x.sources?providerResult(x):'')+btn('登记跟进疑点','lookupnote',i)+'</details>'
 }
 function external(){
  const p=selectedPool(),isSample=!!st().verification?.blocked,name=isSample?'':p?.org||''
  const full=isSample?'':projectInput(),ip=full.match(/\b(?:CN|WO|EP|US)\s*\d{6,12}(?:[ABU]\d?)?\b/i)?.[0]||''
  const stock=full.match(/(?:股票|证券|上市)代码[：:\s]*(\d{6})/)?.[1]||''
  const links=[['国家企业信用信息公示系统','www.gsxt.gov.cn/index.html'],['中国执行信息公开网','zxgk.court.gov.cn/'],['裁判文书网','wenshu.court.gov.cn/'],['专利公布公告','epub.cnipa.gov.cn/'],['国家知识产权局','www.cnipa.gov.cn/']]
  return head('外部核查','本项目的核查证据和公开来源。')+verifyUI.panel(st())+`<div class="xgrid">`+
   card('免费公开查询',`<p>${isSample?'赛事样本不自动外发。可手动输入另外的公开查询条件。':'请先核对主体，清空不需要查询的字段。'}</p>`+
   form('lookup','查询免费公开来源',field('企业法定全称 · GLEIF','name',name,'text','maxlength="160"')+field('A 股证券代码 · 上市公司公告及深市公司概况','code',stock,'text','pattern="[0-9]{6}" placeholder="选填，6 位数字"')+field('专利公开号或英文标题词 · Europe PMC','pat',ip,'text','maxlength="80" placeholder="选填，例如 membrane filtration"')+
   confirmBox('确认只向对应来源提交以上已填写的公开检索词，结果保存到本项目。'))+
   `<small id="xlookupstate">登记号在工作台内比对。公告检索覆盖近期公开披露的诉讼、执行及专利等标题，专利题录以生命科学为主。</small><hr><h3>官方原件复核</h3><div class="xactions">${links.map(([n,u])=>`<a href="https://${u}" target="_blank" rel="noreferrer">${n} ↗</a>`).join('')}</div><small>官方页面可能需要人工验证。权属、执行和司法结论请以原件为准。</small>`+btn('记录人工核验依据','new','talk'))+
   '<div class="record-stack">'+qSummary()+card('项目查询记录 · 最近 '+st().lookups.length+' 条',st().lookups.map(sourceGroup).join('')||'<p>尚未查询。查询来源、时间和核查结果将按项目保留，仅项目经理可见。</p>')+'</div></div>'
 }
 let inflight=false,recorder=null,stream=null,audioFile=null
 function reviewQueue(s){
  const p=selectedPool(),pending=s.feed.filter(x=>x.decision?.risk&&!x.resolved)
  const alerts=p?managerChecks(p).checks.filter(x=>['diff','gap'].includes(x.level)):[]
  const n=s.lookups.length
  return `<div class="extcard xqueue"><h2>本项目待核对事项</h2><div class="xactions">${p?`<button onclick="pick(current,7)">跨材料异常与缺口 · ${alerts.length}</button>`:''}<button onclick="toolPage(6)">跟进疑点 · ${pending.length}</button><button onclick="verifyUI.open()">外部查询记录 · ${n}</button></div>`+
  [...pending.map(x=>[x.name,x.decision.risk]),...alerts.map(x=>[x.title,x.action])].slice(0,5).map(([t,a])=>`<details><summary>${esc(t)}</summary>${esc(a)}</details>`).join('')+
  (!s.model?`<p>当前可直接查看规则核查结果。接通模型后可按方向追加追问。</p>${btn('设置分析模型','settings')}`:'')+'</div>'
 }

 function timeline(){
  const s=st(),pending=s.feed.filter(x=>!x.decision),history=s.feed.filter(x=>x.decision?.kind==='跟进确认'),open=history.filter(x=>x.decision.risk&&!x.resolved),b=selectedBoard()||selectedPool()
  return head('跟进与报告','录音、报告和助手建议先进入草稿。单项确认不改变阶段、日期、红黄绿灯或评分。',btn('企业 Agent','agent'))+recordHead(selectedBoard())+
  `<div class="xgrid timeline-grid"><div class="record-stack">`+card('登记材料与跟进',`<div class="xactions">${btn('沟通纪要 / 录音','new','talk',true)}${btn('验证报告','new','report')}</div><p>同一份验证报告可记录技术达标情况和客户反馈。上传一次，分别核对，未勾选的内容保持不变。</p><h3>最近记录</h3>`+`<details><summary>沟通进展 · ${b.progress?'查看':pending.some(x=>x.lane==='talk')?'待确认':'待补充'}</summary><pre>${esc(b.progress||'暂无已确认的沟通进展')}</pre></details><details><summary>验证报告 · ${pending.some(x=>x.lane!=='talk')?'待确认':b.tr||b.mr?'查看':'待补充'}</summary><h3>技术验证</h3><pre>${esc(b.tr||'暂无已确认的技术指标')}</pre><h3>市场验证</h3><pre>${esc(b.mr||'暂无已确认的客户反馈')}</pre></details>`)+
  card('待确认 · '+pending.length,pending.map(x=>`<div class="xcite"><b>${lanes[x.lane]}　${esc(x.name)}</b><small>${x.fromLedger?'从阶段报告提取，待人工核对':esc(x.owner)+' · '+time(x.created)}</small>${btn('查看并确认','inspect',x.id,true)} ${btn('退回','discard',x.id)}</div>`).join('')||'<p>暂无待确认材料。</p>')+
  card('待处理疑点 · '+open.length,open.map(x=>`<div class="xcite"><b>${esc(x.name)}</b><pre>${esc(x.decision.risk)}</pre>${btn('登记处理依据','resolve',x.id)} ${btn('提炼经验','learn',x.id)}</div>`).join('')||'<p>确认时保留的疑点会出现在这里。</p>')+
  '</div>'+card('项目时间线 · '+(history.length+(b?.history?.length||0)),(history.map(x=>`<details><summary>${esc(x.name)} · ${lanes[x.lane]}</summary><small>${time(x.decision.created)} · ${esc(x.decision.who)}　${esc(x.decision.status||'')}</small><pre>${esc(x.decision.result)}</pre><p>后续行动　${esc(x.decision.next||'未记录')}</p><p>疑点　${esc(x.decision.risk||'无补充')}</p>${x.resolved?`<p>已处理 · ${esc(x.resolved.who+' · '+x.resolved.note)}</p>`:''}<small>更新前　${esc(x.decision.before||'无')}</small>${btn('查看原文','original',x.id)} ${btn('提炼经验','learn',x.id)}</details>`).join('')+timelineLog(selectedBoard()))||'<p>确认后可在这里追溯原文、变更前的内容和处理依据。</p>')+'</div>'
 }
 function dialog(title,body,wide=false){
  modal(esc(title),`<div class="extcard">${body}<p id="xerror" role="alert"></p></div>`,null,'',wide)
 }
 function create(lane,name='',text='',receipt=0){
  audioFile=null
  dialog(st().project+' · '+lanes[lane],form('draft','提取候选内容并存为草稿',
  (receipt?`<input type="hidden" name="receipt" value="${Number(receipt)}"><p>根据本项目已登记的原件提取，核对后再写入。原件仍可在材料与依据查阅。</p>`:'')+`<label ${receipt?'hidden':''}>选择材料（可选）<input id="xfile" type="file" accept=".pdf,.docx,.xlsx,.pptx,.txt,.csv${lane==='talk'?',audio/*':''}"></label>`+
  (lane==='talk'?`<label>沟通方式<select name="channel"><option>电话</option><option>线上会议</option><option>出差走访</option><option>现场会面</option><option>邮件</option><option>其他</option></select></label><div class="xactions">${btn('开始录音','record')}${btn('转写录音','transcribe')}</div><audio hidden controls id="xplayer"></audio><small>请先征得同意。录音仅在本页处理，关闭后不会保存音频。单段最长 10 分钟，专业术语和数字请对照回放。</small>`:'')+
  `<small id="xnotice">原件和文字将在保存草稿时归入当前项目，音频仅保留文字。</small>`+field('材料名称','name',name)+area('原文或已校正的转写','text',text,100000),lane),true)
  box.addEventListener('close',stopVoice,{once:true})
 }
 function stopVoice(){
  if(recorder?.state==='recording'){recorder.onstop=null;recorder.stop()}
  stream?.getTracks().forEach(t=>t.stop());stream=null;recorder=null
  if(el('xplayer')?.src)URL.revokeObjectURL(el('xplayer').src)
  audioFile=null
 }
 function setAudio(f){
  audioFile=f
  const p=el('xplayer')
  if(p.src)URL.revokeObjectURL(p.src)
  p.src=URL.createObjectURL(f);p.hidden=false
  box.querySelector('[name=name]').value=f.name;box.querySelector('[name=text]').value=''
  el('xnotice').textContent='可直接转写，或边听边校正。转写不会上传音频。'
 }
 async function record(b){
  if(recorder?.state==='recording'){recorder.stop();return}
  if(!navigator.mediaDevices||!window.MediaRecorder)throw Error('当前浏览器不支持录音，请选择录音文件。')
  const parts=[]
  stream=await navigator.mediaDevices.getUserMedia({audio:true})
  if(!box.open)return stopVoice()
  const r=recorder=new MediaRecorder(stream)
  r.ondataavailable=e=>parts.push(e.data)
  r.onstop=()=>{stream?.getTracks().forEach(t=>t.stop());b.textContent='开始录音';el('xfile').value='';setAudio(new File(parts,'会议录音 '+time(Date.now()),{type:r.mimeType}))}
  r.start();b.textContent='停止录音';setTimeout(()=>{if(r.state==='recording')r.stop()},595000)
 }
 async function transcribe(){
  if(!audioFile||recorder?.state==='recording')throw Error('请选择录音或先停止录制。')
  const note=el('xnotice'),out=box.querySelector('[name=text]')
  if(out.value&&!confirm('重新转写将替换当前文字，继续吗？'))return
  if(audioFile.size>64000000||el('xplayer').duration>601&&isFinite(el('xplayer').duration))throw Error('请分成 10 分钟、60 MB 以内的片段。')
  return decodeVoice(audioFile,note,out,()=>box.open)
 }
 async function decodeVoice(audioFile,note,out,alive){
  const ctx=new AudioContext({sampleRate:16000})
  let model
  try{
   note.textContent='正在解码录音…'
   const audio=await ctx.decodeAudioData(await audioFile.arrayBuffer())
   if(audio.duration>601)throw Error('单次请控制在 10 分钟内')
   note.textContent='正在加载中文语音识别资源，首次约 48 MB…'
   if(!window.Vosk)await new Promise((ok,no)=>{const js=document.createElement('script');js.src='/voice/vosk.js';js.onload=ok;js.onerror=()=>no(Error('未安装语音资源'));document.head.append(js)})
   model=await Promise.race([Vosk.createModel(location.origin+'/voice/cn-model.tar.gz',-1),new Promise((_,no)=>setTimeout(()=>no(Error('资源加载超时，请检查网络。')),120000))])
   note.textContent='正在浏览器内识别，请保留本页…'
   const rec=new model.KaldiRecognizer(audio.sampleRate),pcm=audio.getChannelData(0),result=[]
   rec.setWords(true)
   await new Promise((ok,no)=>{
    const timer=setTimeout(()=>no(Error('转写超时，请拆短录音。')),180000)
    let final=false,i=0
    const send=()=>{
     if(!alive()||!note.isConnected){clearTimeout(timer);no(Error('录音窗口已关闭'));return}
     if(i>=pcm.length){final=true;rec.retrieveFinalResult();return}
     const chunk=pcm.slice(i,i+audio.sampleRate*2)
     i+=chunk.length;rec.acceptWaveformFloat(chunk,audio.sampleRate)
    }
    rec.on('result',msg=>{
     const t=msg.result.text?.trim().replace(/(?<=[\u4e00-\u9fa5]) +(?=[\u4e00-\u9fa5])/g,'')
     if(t)result.push(t)
     if(final){clearTimeout(timer);ok()}else send()
    })
    rec.on('partialresult',()=>{note.textContent='已处理 '+Math.round(i/pcm.length*100)+'%';send()})
    send()
   })
   if(!result.length)throw Error('未识别到清晰人声，请核对录音或粘贴纪要。')
   out.value=result.join('\n');note.textContent='转写已完成，请核对术语、金额和责任人。'+(/腹侧|腹测|副测|复侧/.test(out.value)?'发现易错词，请回放核实是否为“复测”。':'')
  }finally{model?.terminate();await ctx.close()}
 }


 const find=id=>st().feed.find(x=>x.id===+id)
 async function inspect(id,only=false){
  const d=find(id),x=await api({action:'evidence',draft:d.id}),b=selectedBoard()||selectedPool(),kind=d.lane
  const source=`<div><h3>原文及定位</h3>${d.receipt?center.readOriginalBtn('阅读登记原件','previewExtra('+JSON.stringify('/file/'+d.receipt)+','+JSON.stringify(d.originalName)+')'):d.sourceId?sourceLink(d.sourceId,'','打开阶段报告原件'):d.upload?btn('打开原件','preview',id):''}<pre>${esc(x.text)}</pre></div>`
  if(only)return dialog(d.name,source,true)
  if(kind==='report'){
   const part=(key,title,prev)=>`<div class="vr-part"><label class="ack"><input type="checkbox" name="include_${key}" ${d[key]?'checked':''}> 写入${title}</label>${prev?'<details><summary>查看原记录</summary><pre>'+esc(prev)+'</pre></details>':''}${area('提取结果与依据',key,d[key],2000,false)}${sel('核对状态',key+'Status',Object.fromEntries(statuses.map(t=>[t,t])),b[key]||'阶段报告已收')}</div>`
   return dialog('验证报告 · '+d.name,`<div class="xgrid">${source}<div><h3>核对本次更新</h3><p>按原文勾选，未勾选的部分保留原记录。</p>`+
    form('accept','确认写入验证报告',part('tech','技术验证',b.tr)+part('market','市场验证',b.mr)+area('内部疑点','risk',d.risk,1000,false)+area('下一步','next',d.next,500,false)+field('复核人','who')+confirmBox('我已核对原文及所选内容'),d.id)+'</div></div>',true)
  }
  dialog(lanes[kind]+' · '+d.name,`<div class="xgrid">${source}<div><h3>仅更新${lanes[kind]}</h3><small>当前内容</small><pre>${esc(b[kind==='tech'?'tr':kind==='market'?'mr':'progress']||'暂无')}</pre>`+
   form('accept','确认写入'+lanes[kind],area('拟写入内容与依据','result',d.result,2000)+(kind==='talk'?'':sel('本项报告状态','status',Object.fromEntries(statuses.map(t=>[t,t])),b[kind]||'阶段报告已收'))+area('内部疑点（可删改，不自动变更灯色）','risk',d.risk,1000,false)+area('后续行动（记录在时间线）','next',d.next,500,false)+field('复核人','who')+confirmBox('已对照原文核实，仅更新本项'),d.id)+'</div></div>',true)
 }
 function knowledge(text,source){
  dialog('提炼为可复用的核查经验',`<p>先去除企业名称、人员和敏感数值。确认后会供其他项目分析参考。</p><pre>${esc(text)}</pre>`+
   form('note','确认加入知识库',sel('适用方向','topic',Object.fromEntries(st().topics.map((x,i)=>[i,x.name])))+area('适用条件和核查问题','text',text.replace(/行\s*\d+\s*/g,'').replace(/[0-9][0-9.,%]*/g,'某值').slice(0,320),320)+field('出处','source',source)+confirmBox('我已核对来源并脱敏，允许作为其他项目的分析参考')))
 }
 function agent(){
  const a=st().agent
  dialog('企业 Agent · '+st().project,(a?`<p>授权截止 ${time(a.expires)}　·　${a.publicData?'含免费检索':'仅摘要和草稿'}</p><pre>${esc(a.summary)}</pre>${btn('撤回授权','revoke')}`:'<p>尚未授权。只开放下方摘要以及提交建议草稿的能力，7 天后自动过期。</p>')+
   form('agentGrant',a?'替换旧授权并生成新连接':'生成本项目连接','<label class="ack"><input type="checkbox" name="publicData"> 可选，额外允许助手提交公开检索词查询免费来源</label>'+area('允许助手读取的摘要','summary',a?.summary||'',1800)+confirmBox('已核对授权内容。生成新连接会立即停用旧连接。')))
 }
 function modelApproval(){
  const c=st().config
  if(!c?.remote)return ''
  if(!confirm('将本次所选文字片段及匹配的已核经验发往 '+c.hosts[c.provider]+' 的 '+c.model+' 模型，可能计费，是否继续？'))throw Error('已取消外部分析')
  return c.provider+'/'+c.model
 }
 async function refresh(){dirty=false;await suiteAPI.update();suiteAPI.render();drawSide(screen)}
 async function event(k,id,b){
  if(verifyUI.busy)throw Error('正在核对主体，请等待结果。')
  if(k==='new')return create(id)
  if(k==='signout'){sessionStorage.removeItem('access');location.replace('/');return}
  if(k==='settings')return setTimeout(()=>toolPage(9),0)
  if(k==='record')return record(b)
  if(k==='transcribe')return transcribe()
  if(k==='qmodule')return chooseQcc(id)
  if(k==='qprobe'){
   el('qmsg').textContent='正在读取授权模块，不提交项目材料…'
   await api({action:'qccProbe'});await refresh();return toast('连接状态已更新')
  }
  if(k==='qremove'){
   if(confirm('确认清除当前工作台的企查查密钥？')){await api({action:'qccSet',remove:true});await refresh()}return
  }
  if(k==='agent')return agent()
  if(k==='inspect'||k==='original')return inspect(id,k==='original')
  if(k==='preview'){const x=find(id);return previewExtra('/original/'+x.upload,x.name)}
  if(k==='lookupnote'){
   const x=st().lookups[+id]
   const records=x.sources?.map(z=>z.source+' · '+z.status+' · '+z.rows.map(r=>r.title).slice(0,3).join('、')).join('\n')||x.body||''
   return create('talk','外部核查 · '+x.name,'待核实 · '+time(x.created)+'，请对照官方记录。\n'+records.slice(0,1700))
  }
  if(k==='resolve')return dialog('登记疑点处理',form('resolve','保存处理依据',field('处理人','who')+area('核实结果与依据','note','',600),id))
  if(k==='learn'){let d=find(id);return knowledge(d.decision.risk||d.decision.result,st().pid+' · 跟进记录 '+id)}
  if(k==='consult'){const x=st().opinions[+id];return knowledge(x.note,st().pid+' · '+x.role+'会阅意见 '+st().round)}
  if(k==='expert'){let x=st().ballots[+id];return knowledge(x.意见,st().pid+' · '+x.评审角色+'评审 '+st().round)}
  if(k==='learnAI'){const [n,i]=id.split('_');const x=st().memo.find(x=>x.id===+n)?.data.items[i];if(x)return knowledge(x.question,st().pid+' · '+x.ref)}
  if(k==='probe'){
   if(st().config.remote&&!confirm('发送一次不含项目材料的测试请求，可能产生少量费用。继续吗？'))return
   await api({action:'probe',consent:true});return toast('已验证模型连接')
  }
  if(k==='discard'||k==='revoke'){
   if(!confirm(({discard:'退回该草稿？已确认内容不会改变。',revoke:'立即撤回企业 Agent 连接？'})[k]))return
   await api({action:k==='discard'?k:'agentGrant',clear:true,draft:+id})
   box.close();await refresh()
  }
 }
 async function submit(f){
  const b=Object.fromEntries(new FormData(f)),kind=f.dataset.extform,id=f.dataset.id
  let action=kind
  b.approved=!!b.approved
  if(kind==='model'){
   b.part=kind;b.consent=!!b.consent;action='configure'
  }
  if(kind==='draft'){
   if(recorder?.state==='recording')throw Error('请先停止录音')
   const file=el('xfile').files[0]
   if(file&&!audioFile){b.upload=await storeOriginal(file);b.name=file.name}
   if(id==='talk'&&b.channel)b.name='【'+b.channel+'】'+b.name
   b.lane=id
  }
  if(kind==='note')b.topic=+b.topic
  if(kind==='lookup'){if(![b.name,b.code,b.pat].some(x=>x?.trim()))throw Error('请至少填写一个公开检索条件');el('xlookupstate').textContent='正在分别查询已填写的公开条件…'}
  if(kind==='agentGrant')b.publicData=b.publicData==='on'
  if(kind==='accept'||kind==='resolve'){await saveQueue;b.revision=managerState.revision;b.draft=+id}
  const payload=kind==='qccQuery'?lookupArgs(b):{...b,action}
  if(!payload)return
  const r=await api(payload)
  if(kind==='qccSet'){f.reset();await api({action:'qccProbe'})}
  if(kind==='accept'){
   const p=r.board?selectedBoard():selectedPool()
   Object.assign(p,r.item);managerState.revision=r.revision
  }
  if(box.open)box.close()
  if(!el('suite').hidden)await refresh();else await suiteAPI.update()
  if(r.token){box.addEventListener('close',()=>box.replaceChildren(),{once:true});return dialog('请单独交给获授权的实施人员',`<p>仅本次显示。选择 Streamable HTTP，访问令牌放在 Authorization 请求头。请勿共享经理人入口。</p><pre>${esc(location.origin+'/mcp/'+scopeId)}\nAuthorization: Bearer ${esc(r.token)}</pre><p>project_brief 读取授权摘要，propose_update 提交草稿。若勾选公开数据，还可调用 public_records。</p>`)}
  if(kind==='draft'){if(screen!==12){inflight=false;await toolPage(6)}return inspect(r.id)}
  if(kind==='qccQuery'||kind==='lookup'){
   const item=el('suite').querySelector('.record-stack .extcard:last-child')
   item?.scrollIntoView({block:'start',behavior:'smooth'})
   toast('已保存到当前项目。请核对主体及原始结果。')
   return
  }
  toast(kind==='accept'?'已更新所选内容，其他字段保持原样。':kind==='note'?'已加入行业与产业链知识库':'已保存')
 }
 async function handle(fn,b){
  if(inflight)return
  inflight=true;if(b)b.disabled=true
  if(el('xerror'))el('xerror').textContent=''
  try{await fn()}catch(e){const msg=e.message||'操作失败';if(box.open&&el('xerror'))el('xerror').textContent=msg;else{if(el('xlookupstate'))el('xlookupstate').textContent=msg;toast(msg)}}
  finally{inflight=false;if(b)b.disabled=false}
 }
 document.addEventListener('click',ev=>{
  const b=ev.target.closest('[data-ext]')
  if(b)handle(()=>event(b.dataset.ext,b.dataset.id,b),b)
 })
 document.addEventListener('submit',ev=>{
  if(!ev.target.dataset.extform)return
  ev.preventDefault();ev.stopImmediatePropagation();handle(()=>submit(ev.target),ev.submitter)
 },true)
 document.addEventListener('change',ev=>{
  const b=ev.target
  if(b.id==='qtool')qFields()
  if(b.name==='provider'){
   el('cloudkeys').hidden=b.value.startsWith('ollama')
   el('hostline').textContent=st().config.hosts[b.value]
   b.form.elements.key.value=''
   b.form.elements.model.value=({ollama:'qwen3:4b-instruct',ollamaDefault:'qwen3:4b-instruct',bailian:'qwen-plus',openai:'gpt-4.1-mini',deepseek:'deepseek-chat'})[b.value]||''
  }
  if(b.id==='xfile'&&b.files.length)handle(async()=>{
   const f=b.files[0],t=b.form.elements.text
   t.value='';audioFile=null
   if((f.type.startsWith('audio/')||/\.(m4a|wav|mp3|ogg|webm|aac)$/i.test(f.name))&&el('xplayer'))return setAudio(f)
   if(f.size>25*1024*1024)throw Error('附件不能超过 25 MB')
   b.form.elements.name.value=f.name
   const rows=await extractFile(f)
   t.value=rows.map(([k,v])=>k+'　'+v).join('\n')
   if(t.value.length>100000)throw Error('内容超过 10 万字，请先分段。')
   el('xnotice').textContent='已提取 '+rows.length+' 条原文，请检查项目归属和定位。'
  },b)
 })
 return {create,decodeVoice,access,reviewQueue,external,settings,timeline,compare,rubric,reasons,modelApproval,btn,get busy(){return inflight}}

})()


const $=s=>document.getElementById(s),app=$('app'),box=$('box'),proof=$('proof')
const e=t=>String(t??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
const btn=(s,a,c='')=>`<button type="button" class="${c}" onclick="${e(a)}">${s}</button>`,link=(s,a)=>btn(s,a,'link'),prime=(s,a)=>btn(s,a,'primary')
const chip=(s,c='')=>`<span class="chip ${c}">${e(s)}</span>`,small=s=>`<small>${s}</small>`,row=s=>`<div class="row">${s}</div>`,push=s=>`<div class="push row">${s}</div>`,info=s=>`<div class="info">${s}</div>`,panel=s=>`<div class="panel">${s}</div>`,h=s=>`<h2>${s}</h2>`,title=s=>`<h1>${s}</h1>`,sub=s=>`<span class="sub">${s}</span>`
const input=(k,s,v='',type='text',attr='required')=>`<label>${s}<input name="${k}" type="${type}" value="${e(v)}" ${attr}></label>`,area=(k,s,v='',req='required')=>`<label>${s}<textarea name="${k}" ${req}>${e(v)}</textarea></label>`
function select(k,s,options,v){return `<label>${s}<select name="${k}" required>${options.map(o=>{let [a,b]=Array.isArray(o)?o:[o,o];return `<option value="${e(a)}" ${v==a?'selected':''}>${e(b)}</option>`}).join('')}</select></label>`}
const tabs=(a,n,f)=>`<div class="tabs">${a.map((s,i)=>btn(s,f(i),n===i?'active':'')).join('')}</div>`
const tbl=(a,body)=>`<table><thead><tr>${a.map(t=>`<th>${t}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table>`,tr=(a,act='')=>`<tr ${act?'onclick="'+act+'"':''}>${a.map(t=>`<td>${t}</td>`).join('')}</tr>`
function toast(s){$('toast').textContent=s;$('toast').hidden=false;clearTimeout(window.tm);window.tm=setTimeout(()=>$('toast').hidden=true,4800)}
function modal(s,body,fn,submit='保存',wide=false,el=box){
 el.className=wide?'wide':''
 el.innerHTML=`<div class="row top">${h(s)}${push(btn('关闭 ×',el.id+'.close()'))}</div>`+(fn?`<form>${body}<div class="actions"><button class="primary">${submit}</button></div></form>`:body)
 if(fn)el.querySelector('form').onsubmit=async ev=>{
 ev.preventDefault();let form=ev.currentTarget,v=Object.fromEntries(new FormData(form))
 try{if([...form.querySelectorAll('[required]')].some(x=>!x.value.trim()))throw Error('请完整填写必填项')
 if(await fn(v,form)!==false){el.close();save();render()}}catch(err){alert(err.message)}}
 if(!el.open)el.showModal();el.scrollTop=0
}
const fname=i=>files[i].path.split('/').at(-1)
function view(i,n=-1){
 const k=n>=0?Object.keys(files[i].rows)[n]:''
 return readOriginal(i,k)
}
function evs(s,print=false){
 if(s?.startsWith('@'))return s.split(' ').map(x=>attachmentRef(x,print)).join('')
 return refs(s).map(([i,k])=>print?`<div class="cite"> ${'#'+i+' '+e(fname(i).slice(0,7))} · ${e(k)}</div>`:btn(`${e(docTitle(i))} · ${e(k.split('!').at(-1))} ↗`,`view(${i},${Object.keys(files[i].rows).indexOf(k)})`,'evi')).join('')
}
const tone=p=>p.fresh&&!p.verified?'':grade(p)==='C'?'red':grade(p)==='待补充'||grade(p)==='待复议'?'gold':p.final?'green':''
const light=p=>chip({red:'● 红灯',gray:'缺日期',green:'● 绿灯',gold:'● 黄灯'}[lamp(p).tone],lamp(p).tone)
let screen=0,current=0,part=0,filter=0,group=0,query=''

function go(i){
 if(window.staffManager&&i===17)return toast('经理专属入口只显示本人工作台。')
 if(!allowSwitch())return
 if(i===2){boardGroup=-1;boardStyle=0}
 if(!projectScreens.includes(i))scopeId=''
 screen=i;filter=0;query='';group=0;render();scrollTo(0,0)
}
function render(){
 if(screen>=6&&screen<=15&&screen!==13){mainMode(false);drawSide(screen);suiteAPI.show(screen-6,navigation).catch(err=>toast(err.message));return}
 navigation++
 mainMode(true)
 drawSide(screen)
 if(projectScreens.includes(screen)&&!scopeId){app.innerHTML=pickProjectPage(screen);return}
 if([0,16,17,18].includes(screen)){center.paint();return}
 if(screen===19){app.innerHTML=home();return}
 if(screen===13){app.innerHTML=library();return}
 if(screen===5&&!selectedPool()){app.innerHTML=boardDetail();center.receipts();return}
 app.innerHTML=[home,inbox,board,projectLibrary,lab,detail][screen]()
 if(screen===5&&selectedPool())verifyUI.loadSummary(selectedPool())
 if(screen===3||screen===5)center.receipts()
}
function pick(i,t=6){
 if(!center.allowed(db.pool[i]?.id))return toast('此项目由其他经理负责。')
 if(!allowSwitch())return
 current=i;scopeId=db.pool[i].id;part=t;go(5)
}

// Avoid inline writes to 'part', which browsers resolve to the clicked element's DOMTokenList.
function showProjectTab(index){
 part=index
 render()
 const strip=app.querySelector('.tabs')
 if(strip&&strip.getBoundingClientRect().top<0)strip.scrollIntoView({block:'start'})
}
function facts(p,print=false){
 return tbl(['类别','申报与核查结果'],p.facts.map(([k,t,r])=>tr([chip(k,k==='实测'?'green':k==='未测'?'gold':'gray'),e(t)+'<br>'+evs(r,print)])).join(''))
}
function risks(p,print=false){
 return p.risks.map(([n,l,t,r])=>`<div class="rule item">${chip(l,['否决','重点'].includes(l)?'red':['未知','补件','复核'].includes(l)?'gold':'green')}　${small(n?'资格项 '+n+' · '+names[n-1]:'独立跟踪')}<p>${e(t)}</p>${evs(r,print)}</div>`).join('')+
 ''
}
function equipment(a){return a.map(([k,id,name,unit,s,limit,state,plan,c])=>`<div class="rule item"><b>${id}　${e(name)}</b>　${chip(state,id.startsWith('X')?'gold':'')} ${small(unit)}<p>${e(s)}。${e(limit)}</p>${small(e(plan)+'　·　用券 '+e(c))}</div>`).join('')}
function detail(){
 let p=db.pool[current],i=current
 let menu=tabs(['项目摘要','要素与原文','尽调核查 '+p.risks.length,'实验与中试','资格与补件','盲评与确认','留痕','跨材料核查'],part===7?7:(part+1)%7,j=>`showProjectTab(${j===7?7:(j+6)%7})`)
 let main=[
 ()=>h('申报要素')+sub('先看团队实际测到了什么，再看目标。点击浅蓝色文件名可以查看对应原文。')+facts(p)+calcBlock(p)+`<h3>关联原件 · ${p.docs.length+p.extras.length} 份</h3>`+p.docs.map(j=>link(e(fname(j)),'view('+j+')')).join('<br>')+attachments(p),
 ()=>row(h('交叉核验')+chip(p.fresh?'本项目原件与本地样例 · 未联网':'赛事模拟资料 · 未联网','gray'))+sub('把申报说法与其他资料逐条对照。「尽调核查」后的数字是核对条数，包含已排除的疑点。')+crossNotice(p)+`<h3>工商主体与人员</h3>`+e(p.org)+'　'+e(p.lead)+'<br>'+(p.reg?evs(p.reg+':行10'):'工商待核')+`<h3>初始风险与排除依据</h3>${p.extras.length&&p.docs.length?info('已收到增量材料。以下保留原始判断，最新结果见「资格与补件」和「留痕」。'):''}`+(p.id==='MN-2026-102'?info('<b>为什么能参评，还要复测？</b><br>有样卷和检测数据，说明评审有依据。R22 这卷膜中部剥离力为 13.6，边缘为 16.4 g/25mm，超过 15 的上限。能参评不代表产品已合格。<br>'+evs('8:A7:H 8:A9:H')):'')+(p.fresh?risks(p)+localPanel(p)+metricsView(p.measures,m=>evs(m.ref)):risks(p)+`<h3>按原表复算</h3>${calcBlock(p,true)}<h3>主体底档命中</h3>`+searchResults(p.code,20)),
 ()=>h('建议实验路径')+sub('中试是把实验室样品放大到小规模试生产。下方列出要做的测试、中心能做的项目和需外部协作的部分。')+info(e(p.plan))+(p.fresh?equipmentPanel(p):'')+`<h3>行业口径</h3>`+e(p.bench)+' '+(p.docs.length?evs('106:第'+p.bp+'页'):'')+`<h3>工位限制与排期 · 仅供拟排</h3>`+equipment(gear.filter(x=>p.gear.split(' ').includes(x[1]))),
 ()=>gatePanel(p),()=>votePanel(p),()=>h('项目记录')+sub('这里记录谁在什么时候改了资格、补了材料或确认了结论。')+historyList(p)+attachments(p),()=>summaryTab(p)+(!p.fresh&&p.ai?'<h3>本机核对草稿</h3>'+suiteAPI.analysisCard(p.ai):'')
 ,()=>crossPage(p)][part]()
 let idRef=p.key?btn('收件簿 ↗',`view(4,${Object.keys(files[4].rows).indexOf(p.key)})`,'link'):''
 return row(link('← 初筛尽调','go(1)')+push(btn('导出摘要','printDigest(current)')+prime('导出评估单',`report(${i})`)))+
 `<div class="casehead">${small(e(p.org)+'　·　'+e(p.code)+'　·　'+e(p.time)+'　'+idRef)}</div>`+verifyUI.summary(p)+menu+
 `<div class="grid">${panel(main)}<div class="side">${panel(row(`<span class="round">${p.track}</span>`+h(p.track==='待核'?'待核实':p.track==='I'?'早期验证':'中试放大')+small(p.trl?'建议成熟度 '+p.trl:'材料未说明成熟度'))+`<h3>自报成熟度 ${e(p.self)}</h3><p>${e(p.why)}</p>`+info(situation(p))+
 (p.final?finalBlock(p):prime(!p.verified?'复核资格 →':qualify(p)==='待补充'?'接收补件 →':'进入评审与确认 →',!p.verified?'gateForm()':qualify(p)==='待补充'?'supplement()':'showProjectTab(4)')))}
 ${panel(h(p.final?'已确认的后续安排':'建议下一步')+`<p>${e(p.final?.task||p.task)}</p><hr>`+small('团队 · '+e(p.lead))+'<br>'+small('服务与投资分开决策，不自动配置资金。')+`<div class="actions">${btn('项目方预览',`preview(1,${i})`)}${selectedBoard()?btn('登记材料','toolPage(2)'):btn('追加材料','supplement()')}</div>${row(btn('设备与底档','go(3)')+btn('三方评审','toolPage(3)')+link('合同与补件','toolPage(2)'))}`)}</div></div>`
}
function historyList(p){return p.history.map(s=>`<div class="rule">${e(s)}</div>`).join('')||info('暂无新增记录')}
function attachments(p){return p.extras.map((x,i)=>(x.upload?'<button class="docitem" onclick="openExtra('+db.pool.indexOf(p)+','+i+')"><i>附件</i><b>'+e(x.name)+'</b><span>阅读 ↗</span></button>':'')+`<details><summary>${e(x.name)} · ${e(x.time)}</summary><pre>${e(x.text)}</pre></details>`).join('')}
function searchResults(q,limit=55){
 if(!q)return ''
 let hits=[]
 for(let [i,f] of Object.entries(files)){
  if(i<28||i>106)continue
  let found=byFile(i).map(([k,s],n)=>[k,s,n]).filter(([k,s])=>s.toLowerCase().includes(q.toLowerCase()))
  if(!found.length)continue
  let [k,s,n]=found[0],pos=s.toLowerCase().indexOf(q.toLowerCase())
  hits.push(`<div class="rule">${link(e(fname(i)),`view(${i},${n})`)}　${chip(found.length+' 处','gray')}${sub(e(k)+' · '+e(s.slice(Math.max(0,pos-22),pos+85)))}</div>`)
 }
 return sub('匹配 '+hits.length+' 份底档，展示每份首个命中。仅为线索，须核主体与角色。')+hits.slice(0,limit).join('')
}
function library(){
 return row(title('公共设备与资料')+small('演练工位，仅供初选'))+panel(row(`<input id="search" class="search" placeholder="输入设备或工艺" value="${e(query)}" onkeydown="if(event.key==='Enter')doSearch()">`+prime('检索','doSearch()')+link('清空',"query='';render()"))+equipment(gear.filter(a=>a.join(' ').toLowerCase().includes(query.toLowerCase()))))
}
function doSearch(){query=$('search').value.trim();render()}

function calcBlock(p,open=false){
 if(p.fresh)return metricsView(p.measures,m=>evs(m.ref))
 const a=recompute(p)
 if(!a.length)return small('增量项目请人工核对数值与附件。');return '<details '+(open?'open':'')+'><summary>团队关联与原表复算 · '+a.length+' 项</summary>'+a.map(([k,v,r])=>'<div class="rule">'+chip(k)+' '+e(v)+'<br>'+evs(r)+'</div>').join('')+'</details>'
}

function statusNote(p){
 if(p.fresh&&!p.verified)return '原件已归档，待人工核对资格'
 if(p.final)return '已确认处置意见'
 if(qualify(p)==='否决')return p.verified?'已停评，等负责人确认':'有否决依据，先人工核实'
 if(qualify(p)==='待补充')return '尚缺第 '+p.q.flatMap((x,i)=>x==='?'?[i+1]:[]).join('、')+' 项材料'
 if(!p.verified)return '先核资格，再等三人评分'
 if(grade(p)==='待评')return `已收到 ${p.votes.length} / 3 票`
 return grade(p)==='待复议'?'分歧较大，暂停定级':'请负责人确认'
}
function workbenchGuide(){modal('工作台使用说明',info('导入同一项目的材料并核对归属，在跨材料核查中查看原件及差异。经理复核资格后即可正式送评。三票收齐后，负责人确认评级及资源安排，再一键转入验证看板。'))}


const sections=['工作总览','初筛尽调','验证看板','设备与底档','评审规则','项目档案','材料分析','行业与产业链','合同与补件','三方评审','资方授权','投后跟进','跟进与报告','公共设备与资料','企业核对记录','接口设置','项目进展','中心主任','资料全库','项目总览']
const glyph=[
'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
'M6 3h10l3 3v4M6 3H4v18h9M8 8h6M8 12h3M20 16a4 4 0 1 1-8 0 4 4 0 0 1 8 0m-1 3 3 3',
'M3 5h18v15H3z M9 5v15 M15 5v15 M5 9h2 M11 12h2 M17 8h2',
'M3 5h7l2 3h9v12H3z M7 13h10 M7 16h6',
'M5 4h14v17H5z M9 2v4h6V2z M8 13l3 3 5-6',
'M5 3h10l4 4v14H5z M14 3v5h5 M8 12h8 M8 16h6','M11 3Q11 11 3 12Q11 13 11 21Q12 13 20 12Q12 11 11 3zM19 2v5m-2.5-2.5h5',
'M12 6Q7 3 2 5v15q6-2 10 0 4-2 10 0V5q-5-2-10 1v14',
'M4 5h16v16H4zM8 3h8v5H8z M8 12h8M8 16h6',
'M14 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M3 20c0-9 14-9 14 0M17 4q6 3 0 7m1 3q4 2 3 6',
'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
'M3 4v16h18M6 15l5-6 4 3 6-8M16 4h5v5']
const icon=i=>`<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="${glyph[i]}"/></svg>`
const mainMode=k=>{el('app').hidden=!k;el('suite').hidden=k}

var scopeId=''
let navigation=0,dirty=false,activeSection=0
const projectScreens=[3,5,6,8,9,10,11,12,14,16]
function allowSwitch(){
 if(suiteAPI.busy||extrasUI.busy||verifyUI.busy){toast('正在处理当前项目，请完成后再切换。');return false}
 if(dirty&&!confirm('当前表单尚未提交。放弃填写内容并切换吗？')){
  return false
 }
 dirty=false;return true
}
el('suite').addEventListener('input',ev=>{if(ev.target.closest('form'))dirty=true})
function drawSide(key){
 activeSection=key
 const scoped=projectScreens.includes(key)
 center.nav(key)
 window.projectChat?.mount()
 el('context').innerHTML=(inDemo()?'<div class="practicebar"><b>独立演练区</b><span>这里的项目不计入中心台账</span><button onclick="leavePractice()">返回中心工作台 →</button></div>':'')+(scoped&&scopeId?scopeBar(key):'')+
 ([7,18].includes(key)?`<div class="c-subnav">${btn('资料全库','go(18)',key===18?'on':'')}${btn('共享知识库','toolPage(1)',key===7?'on':'')}</div>`:'')
}
let inviteRequest=0
async function roleMenu(only='',saved=scopeId){
 const seq=++inviteRequest,nav=navigation
 const valid=()=>seq===inviteRequest&&nav===navigation&&saved&&center.allowed(saved)&&(only==='申请'||saved===scopeId)
 await saveQueue
 if(!valid())return
 let links
 try{links=await suiteAPI.api('/roles',null,saved)}catch(err){if(valid())toast(err.message);return}
 if(!valid())return
 const project=db.board.find(p=>p.id===saved)||db.pool.find(p=>p.id===saved)
 if(!project)return
 const rows=links.filter(x=>only==='review'?x.round:only?only===x.role:true)
 modal((only==='review'?'三方评审登录 · ':only==='申请'?'项目方登录 · ':'项目角色 · ')+e(project.name),small(e(saved)+'　·　仅向对应人员单独提供。入口将在本次服务周期内失效，最长 12 小时。')+
 rows.map(({role,name,url,round})=>`<div class="c-share"><a class="rolelink" target="_blank" rel="noopener noreferrer" href="${safe(url)}"><b>${round?e(role)+'评审登录':role==='申请'?'打开项目方工作台':e(name)}　↗</b><div>${round?'仅本轮 '+round+' · 查看所选材料，独立提交'+role+'意见':role==='申请'?'接收中心文件、主动交材料、响应补件与整改':'只读本项目限时开放的摘要'}</div></a><button type="button" onclick="center.copy(this)">复制入口</button></div>`).join('')+
 (only==='申请'?'<p>把入口复制给本项目的联系人。对方可以直接打开，也可以在首页选「项目方」后粘贴链接。</p>'+btn('去补件收发',`box.close();chooseProject(${JSON.stringify(saved)},8)`):'')+
 (!links.some(x=>x.round)&&(!only||only==='review')?roles.map((n,i)=>'<div class="c-share"><b>'+n+'评审</b><span>'+['样品与工艺','市场与客户','资金与权属'][i]+' · 待送评</span></div>').join('')+info('选定本项目可见材料并确认送评后，系统生成三个独立登录链接。未通过资格复核时可先会阅材料。')+prime('选择材料并送评','box.close();toolPage(3)'):''))
}
async function toolPage(i){
 if(window.staffManager&&i===9)return toast('请由中心管理员配置接口。')
 if(!center.allowed(scopeId))return toast('此验证项目由其他经理负责。')
 if(!allowSwitch())return
 const seq=++navigation
 screen=i+6
 if(i===1||i===9)scopeId=''
 mainMode(false);drawSide(i+6);scrollTo(0,0)
 if(!scopeId&&i!==1&&i!==9){mainMode(true);el('app').innerHTML=pickProjectPage(i+6);selectForTool(i+6,seq);return}
 el('suite').innerHTML='正在加载…'
 try{await saveQueue;if(seq===navigation)await suiteAPI.show(i,seq)}catch(err){
  if(seq!==navigation)return
  const pane=el('suite')
  pane.textContent=err.message
  const retry=document.createElement('button')
  if(/当前项目不存在/.test(err.message)){
   pane.textContent='服务器上还没有这个编号的项目。请先同步台账，按项目名称查找，确认未建档后再导入。'
   retry.textContent='重新同步工作台';retry.onclick=()=>location.reload()
  }else{retry.textContent='重新加载';retry.onclick=()=>toolPage(i)}
  pane.append(retry)
 }
}
async function syncBallots(){
 try{
 const id=scopeId,round=suiteAPI.state.round
 const st=await suiteAPI.api('/state'),p=selectedPool()
 if(scopeId!==id||st.pid!==id||st.round!==round||p?.id!==id||!st.canSync||p.track!==st.track||st.mode!=='score')throw Error('项目、资格或轮次已更改，请刷新。')
 if(!p.verified||qualify(p)!=='通过'||p.final||p.votes.length||st.ballots.length!==3||st.ballots.some(v=>v.项目编号!==id))throw Error('请核实评审资格和本轮三份选票。')
 applyVotes(st.ballots);audit(p,'取回三方评分 · 轮次 '+st.round);save();pick(db.pool.indexOf(p),4)
 }catch(e){alert(e.message)}
}

async function startDesk(){
 const st=await suiteAPI.update()
 el('who').textContent=st.name
 if(st.role!=='经理'){
  mainMode(false);document.body.classList.add('visitor');el('crumb').innerHTML='<b>上海湾区先进膜材概念验证中心</b>　/　'+safe(st.name)
  el('roletools').innerHTML='<button data-op="reload">'+(st.role==='申请'?'刷新收件':'刷新')+'</button>'+extrasUI.btn('退出','signout')
  await suiteAPI.show(3)
  return
 }
 Object.assign(window,await suiteAPI.api('/catalog'))
 await loadProtected(['engine','intake','ui','review','board','home','projects','fresh','records','center'])
 await loadProtected(['assistant']).catch(()=>console.warn('本次服务需重启后才能使用项目助手。'))
 for(const p of db.pool)if(p.modelPending){p.modelPending=false;p.modelError='上次分析中断，请在「材料分析」里重新运行。'}
 center.mount();go(0)

}
startDesk().catch(err=>{mainMode(true);if(!sessionStorage.getItem('access')||/权限|启动|入口|轮次/.test(err.message))extrasUI.access();else el('app').textContent=err.message})

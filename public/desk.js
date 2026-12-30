
const sections=['工作总览','初筛尽调','验证看板','设备与底档','评审规则','项目档案','材料分析','行业与产业链','合同与补件','三方评审','资方授权','投后跟进','跟进与报告','公共设备与资料','外部核查','接口设置']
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
const projectScreens=[3,5,6,8,9,10,11,12,14]
function allowSwitch(){
 if(suiteAPI.busy||extrasUI.busy||verifyUI.busy){toast('正在处理当前项目，请完成后再切换。');return false}
 if(dirty&&!confirm('当前表单尚未提交。放弃填写内容并切换吗？')){
  if(el('scopePicker'))el('scopePicker').value=scopeId
  return false
 }
 dirty=false;return true
}
el('suite').addEventListener('input',ev=>{if(ev.target.closest('form'))dirty=true})
function drawSide(key){
 activeSection=key
 const parts=[['全局工作',[0,1,2]],['项目工作',[5,12,14,3,6,9,8,10,11]],['中心资源',[13,7,4,15]]]
 el('sideLinks').innerHTML=parts.map(([h,ids])=>`<small>${h}</small>`+ids.map(n=>`<button class="${key===n?'selected':''}" onclick="${n===13?'openCommon()':n===5?'chooseProject(scopeId,5)':n>5?'toolPage('+(n-6)+')':'go('+n+')'}">${icon(({12:11,13:3,14:1,15:4})[n]??n)}${sections[n]}${n===1||n===2?`<em>${n===1?db.pool.length:db.board.length}</em>`:''}</button>`).join('')).join('')
 const scoped=projectScreens.includes(key)
 el('crumb').innerHTML=`<b>${scoped?'项目工作':[13,7,4,15].includes(key)?'中心资源':'全局工作'}</b>　 /　${sections[key]}`
 el('status').innerHTML=suiteAPI.state.config?.remote?'外部模型已配置':suiteAPI.state.model?'●　本机模型可用':'规则提取可用'
 el('roletools').innerHTML=`<button class="link" onclick="toolPage(9)">接口设置</button> <button class="link" onclick="workbenchGuide()">使用帮助</button>`+(scoped&&scopeId?'　<button onclick="roleMenu()">项目角色 ↗</button>':'')
 el('roletools').innerHTML+=extrasUI.btn('退出','signout')
 el('context').innerHTML=scoped&&scopeId?scopeBar(key):''
}
async function roleMenu(only=''){
 const saved=scopeId;await saveQueue;let links;try{links=await suiteAPI.api('/roles')}catch(err){toast(err.message);return}
 if(!saved||saved!==scopeId)return
 const rows=links.filter(x=>only==='review'?x.round:only?only===x.role:true)
 modal('项目角色 · '+e(activeProject().name),small(e(scopeId)+'　·　仅向对应人员单独提供。入口将在本次服务周期内失效，最长 12 小时。')+
 rows.map(({role,name,url,round})=>`<a class="rolelink" target="_blank" rel="noopener noreferrer" href="${safe(url)}"><b>${e(name)}　↗</b><div>${round?'仅本轮 '+round+' · 查看所选材料，独立提交'+role+'意见':role==='申请'?'仅向当前项目提交材料，查看补件通知':'只读本项目限时开放的摘要'}</div></a>`).join('')+
 (!links.some(x=>x.round)&&!only?info('三位评审的入口会在本项目送评后生成。')+btn('准备送评','box.close();toolPage(3)'):''))
}
async function toolPage(i){
 if(!allowSwitch())return
 const seq=++navigation
 screen=i+6
 if(i===1||i===9)scopeId=''
 mainMode(false);drawSide(i+6);scrollTo(0,0)
 if(!scopeId&&i!==1&&i!==9){mainMode(true);el('app').innerHTML=pickProjectPage(i+6);selectForTool(i+6,seq);return}
 el('suite').innerHTML='正在加载…'
 try{await saveQueue;if(seq===navigation)await suiteAPI.show(i,seq)}catch(err){if(seq===navigation)el('suite').textContent=err.message}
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
  el('roletools').innerHTML='<button data-op="reload">刷新</button>'+extrasUI.btn('退出','signout')
  await suiteAPI.show(3)
  return
 }
 Object.assign(window,await suiteAPI.api('/catalog'))
 for(const n of ['engine','intake','ui','review','board','home','projects','fresh']){
  await new Promise((done,fail)=>{const script=document.createElement('script');script.src='/'+n+'.js';script.onload=done;script.onerror=fail;document.body.append(script)})
 }
 for(const p of db.pool)if(p.modelPending){p.modelPending=false;p.modelError='上次分析中断，请在「本机分析」里重新运行。'}

 go(0)

}
startDesk().catch(err=>{mainMode(true);if(!sessionStorage.getItem('access')||/权限|启动|入口|轮次/.test(err.message))extrasUI.access();else el('app').textContent=err.message})


async function leavePractice(){
 if(!allowSwitch())return
 await saveQueue
 if(saveError)return
 db=workbooks;scopeId='';current=0;staged=[];go(0)
}
const originalHistory=()=>''
function recordHead(b){
 if(!b)return ''
 const i=db.board.indexOf(b)
 return `<section class="progress-card">
  <div class="record-by">${light(b)}<b>${e(stages[stage(b.m)])}</b> · ${e(b.owner)}<span class="push">${btn('更新进度','manage('+i+')')}</span></div>
  <div class="record-grid"><div><small>当前任务</small><h3>${e(b.job)}</h3><p>${e(b.progress)}</p></div>
  <div><small>指标与卡点</small><h3>${e(b.metrics)}</h3><p>${e(b.risk)}</p></div>
  <div><small>下一步交付</small><h3>${e(b.task)}</h3><p>${e(b.need==='无'?'暂无协调事项':b.need)}</p></div></div>
  <div class="record-by">${link('设备与底档','go(3)')}</div>
 </section>`
}
function timelineLog(b){
 if(!b)return ''
 return (b.history||[]).map(x=>`<div class="record-note">${e(x)}</div>`).join('')+originalHistory(b)
}
function recentWork(){return ''}

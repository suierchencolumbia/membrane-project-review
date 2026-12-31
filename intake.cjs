'use strict'
const {createHash}=require('node:crypto')
// A queued browser can be several revisions behind. Allocate only while holding
// the write lock, append to the latest row, and never accept a client workspace.
module.exports=function createIntake({db,managerState,startData,check}){
 return function intake({project:p,practice=false,requestId,sourceMode='contest'},staff){
  check(typeof practice==='boolean'&&/^[a-f0-9-]{36}$/i.test(requestId||''),'请重新打开建档窗口。',400)
  check(p&&typeof p.org==='string'&&p.org.trim()&&typeof p.name==='string'&&p.name.trim()&&p.fresh&&
    !p.verified&&!p.final&&!p.key&&!p.votes?.length&&Array.isArray(p.q)&&p.q.every(x=>x==='?')&&
    Array.isArray(p.extras)&&p.extras.length&&Array.isArray(p.docs)&&!p.docs.length,'新申报信息不完整，请核对主件和附件。',400)
  if(staff)check(!practice&&p.coordinator===staff,'请使用本人名下的项目入口。')
  check(['real','contest'].includes(sourceMode),'请核对关联资料的来源。',400)
  p.sourceMode=!practice&&process.env.MJ_CONTEST!=='1'&&sourceMode==='real'?'real':'contest'
  p.source=p.sourceMode==='real'?'真实企业申报':'赛事 / 模拟申报'
  const ids=new Set(p.extras.map(x=>x.upload))
  check(ids.size===p.extras.length&&[...ids].every(Number.isSafeInteger),'请核对上传清单。',400)
  const hash=x=>createHash('sha256').update(x).digest('hex')
  const original=db.prepare('SELECT original FROM uploads WHERE id=?')
  for(const doc of p.extras){
   const file=original.get(doc.upload)
   check(file&&doc.sha===hash(file.original),'原件未能核对，请重新选择该文件。',400)
  }
  const identity=x=>JSON.stringify([x.org,x.name,x.extras.map(d=>[d.upload,d.sha])])
  db.exec('BEGIN IMMEDIATE')
  try{
   const row=managerState(),data=row.body?JSON.parse(row.body):structuredClone(startData)
   const ws=practice?(data.practice??={pool:[],board:[],batch:null,nextNo:1,review:{}}):data
   const old=ws.pool.find(x=>x.intakeKey===requestId)
   if(old){
    check(identity(old)===identity(p)&&(!staff||staff===old.coordinator),'这次建档已完成，请在项目列表核对。',409)
    db.exec('COMMIT')
    return {id:old.id,revision:row.revision,data,repeated:true}
   }
   const hashes=new Set(p.extras.map(x=>x.sha))
   const duplicate=ws.pool.find(x=>x.name===p.name&&x.org===p.org||x.extras?.some(d=>hashes.has(d.sha)))
   check(!duplicate,'项目或原件已有档案 '+(duplicate?.id||'')+'，请在已建项目中补件。',409)
   let n=ws.nextNo||(practice?1:107)
   const id=i=>(practice?'DEMO-2026-':'MN-2026-')+String(i).padStart(3,'0')
   const used=new Set([...ws.pool,...ws.board].map(x=>x.id))
   while(used.has(id(n)))n++
   check(Number.isSafeInteger(n)&&n<=999,'本年度项目编号已用完。',409)
   p.id=id(n);p.intakeKey=requestId
   ws.nextNo=n+1;ws.pool.push(p)
   ws.batch='最近受理 '+p.id+' · '+p.name+'，已归入 '+p.extras.length+' 份原件。'
   const body=JSON.stringify(data),revision=row.revision+1
   check(Buffer.byteLength(body)<30000000,'档案过大，尚未建档，请联系管理员。',413)
   db.prepare('INSERT OR REPLACE INTO workspace(id,revision,body) VALUES(1,?,?)').run(revision,body)
   db.exec('COMMIT')
   return {id:p.id,revision,data}
  }catch(e){db.exec('ROLLBACK');throw e}
 }
}

'use strict'
const {isDeepStrictEqual:same}=require('node:util')
const byId=rows=>new Map(rows.map(x=>[x.id,x]))
const canSee=(p,b,staff)=>!staff||(b?b.owner:p?.coordinator)===staff
function scopeData(data,staff){
 if(!staff)return data
 const board=byId(data.board)
 const visible=data.pool.filter(p=>canSee(p,board.get(p.id),staff))
 const owned=data.board.filter(b=>b.owner===staff)
 const ids=new Set([...visible,...owned].map(p=>p.id))
 return {pool:visible,board:owned,nextNo:data.nextNo,dataVersion:data.dataVersion,batch:null,
  review:Object.fromEntries(Object.entries(data.review||{}).filter(([k])=>ids.has(k)))}
}
// Personal links submit a partial workbook. Merge only known rows in the
// staff member's scope; a missing row must never mean "delete".
function mergeBoard(prev,data,staff,actor,check){
 if(!actor)return data
 const before=byId(prev.board),pool=byId(prev.pool)
 const owned=scopeData(prev,actor)
 const changes=byId(data.board)
 check(changes.size===data.board.length,'验证看板项目编号重复。',400)
 for(const item of data.board){
  const old=before.get(item.id)
  if(old&&old.owner!==actor){
   check(!staff&&same(item,old),'只能更新本人负责的验证项目。')
   continue
  }
  check(item.owner===actor,'请由中心主任调整验证项目的负责人。')
  if(!old)check(pool.has(item.id)&&(!pool.get(item.id).coordinator||pool.get(item.id).coordinator===actor),'不能把其他经理的项目转入个人看板。')
 }
 if(!staff){
  check(prev.board.every(x=>changes.has(x.id)),'看板已更新，请刷新后再操作。',409)
  return data
 }
 const fresh=byId(data.pool),mine=byId(owned.pool)
 check(fresh.size===mine.size&&fresh.size===data.pool.length&&data.pool.every(x=>mine.has(x.id)&&x.coordinator===mine.get(x.id).coordinator),'只能保存自己负责的项目，转交请联系主任。')
 check(owned.board.every(x=>changes.has(x.id)),'部分在管项目缺失，请刷新后再操作。',409)
 return {...prev,pool:prev.pool.map(x=>fresh.get(x.id)||x),
   board:[...data.board.filter(x=>!before.has(x.id)),...prev.board.map(x=>changes.get(x.id)||x)]}
}
module.exports={canSee,scopeData,mergeBoard}

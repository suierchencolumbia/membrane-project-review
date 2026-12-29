const dims={I:['技术创新性','技术可行性','市场潜力','团队能力','验证必要性'],II:['技术指标与成熟度','工程化与产能方案','市场与客户验证','经济性与资金','团队与组织','知识产权与合规']}
const weights={I:[20,30,25,15,10],II:[25,20,20,15,10,10]}
const roles=['技术','产业','投资'],gates={Y:'通过',N:'否决','?':'待补充'},stages=['申报与初筛','立项评估','方案与立项','实施与管控','验收转化']
const keyOf=v=>v.评审角色
function score(track,votes=[]){
 const ds=dims[track],seen=new Set(),ids=new Set(),totals=[],scores=[]
 for(let v of votes){
  if(!ds||!v||!roles.includes(keyOf(v))||seen.has(keyOf(v))||(v.评审代号&&ids.has(v.评审代号)))throw Error('角色或评审代号重复，或角色无效')
  seen.add(keyOf(v));if(v.评审代号)ids.add(v.评审代号)
  let vals=ds.map(d=>v.单项分?.[d])
  if(Object.keys(v.单项分||{}).length!==ds.length||vals.some(x=>typeof x!=='number'||!Number.isInteger(x*2)||x<0||x>10))throw Error('各维度需齐全，限 0–10 分，步长 0.5')
  totals.push(vals.reduce((n,x,i)=>n+Math.round(x*weights[track][i]),0));scores.push(vals)
 }
 if(totals.length<3)return {result:'待评',count:votes.length}
 const sum=totals.reduce((a,b)=>a+b),diff=Math.max(...totals)-Math.min(...totals)
 const bases=[track==='I'?1:0,2].map(i=>scores.reduce((n,v)=>n+v[i],0))
 const result=diff>200?'待复议':sum<1950?'C':sum>=2400&&bases.every(x=>x>=21)?'A':'B'
 return {result,totals:totals.map(n=>n/10),avg:sum/30,range:diff/10,base:bases.map(x=>x/3),count:3}
}
module.exports={dims,score,roles,weights}

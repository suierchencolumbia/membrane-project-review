async function loadProtected(names){
 const headers={Authorization:'Bearer '+sessionStorage.getItem('access')}
 const result=await Promise.all(names.map(async n=>{
  const r=await fetch('/'+n+'.js',{headers})
  if(!r.ok)throw Error('请使用当前授权入口进入工作台')
  return r.text()
 }))
 for(const [i,code] of result.entries()){
  const script=document.createElement('script')
  script.textContent=code+'\n//# sourceURL='+names[i]+'.js'
  document.body.append(script)
  script.remove()
 }
}
if(sessionStorage.getItem('access'))loadProtected(['stage-review','work','desk']).catch(()=>extrasUI.access())
else extrasUI.access()


'use strict'
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),child=require('node:child_process')
const {settings}=require('./connectors.cjs')
const {extract}=require('./progress.cjs')
test('技术、市场与项目编号隔离',()=>{
 const raw='行1 雾度实测1.3%\n行2 客户已签收样品\n行3 下周安排复测'
 assert.doesNotMatch(extract(raw,'tech','A').result,/客户/)
 assert.match(extract(raw,'market','A').risk,/采购/)
 assert.throws(()=>extract('MN-2026-122 市场报告','market','MN-2026-121'))
})
test('免费来源逐项报告异常，不把查询失败当作无记录，登记号在本地比对',async t=>{
 const free=require('./free.cjs')
 const seen=[]
 t.mock.method(global,'fetch',async url=>{
  seen.push(String(url))
  if(String(url).includes('gleif.org'))return Response.json({data:[{attributes:{entity:{legalName:{name:'测试公司'},registeredAs:'A'.repeat(18)},lei:'LEI',registration:{status:'ACTIVE'}}}]})
  if(String(url).includes('eastmoney'))return Response.json({data:{list:[{title:'诉讼公告',codes:[{stock_code:'300001'}],art_code:'X'}]}})
  if(String(url).includes('europepmc'))return Response.json({resultList:{result:[]}})
  throw Error('未连接')
 })
 const x=await free.lookup({name:'测试公司',code:'300001',pat:'membrane'})
 assert.deepEqual(x.sources.map(t=>t.status),['返回候选','查询未完成','返回候选','未匹配'])
 assert.match(free.compare(x,{org:'测试公司',code:'B'.repeat(18)})[0],/不符/)
 assert(!seen.some(x=>x.includes('B'.repeat(18))))
 await assert.rejects(free.lookup({code:'123'}))
})
test('模型与凭据设置脱敏、切换供应商清理旧密钥',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'models-'))
 try{
 const s=settings(dir)
 s.write({part:'model',provider:'deepseek',model:'test',key:'examplevalue',consent:true})
 assert(!JSON.stringify(s.status()).includes('examplevalue'))
 assert.throws(()=>s.write({part:'model',provider:'bailian',model:'test',consent:true}))
 s.write({part:'model',provider:'ollama',model:'test'})
 assert(!s.status().modelKey)
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
})
test('独立数据库检查项目权限、跟进、企业 Agent 与三方盲评',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'memtest-')),port=43000+Math.floor(Math.random()*15000)
 const srv=child.spawn(process.execPath,['--no-warnings',path.join(__dirname,'server.cjs')],{env:{...process.env,MJ_DIR:dir,MJ_PORT:port,MJ_ORIGIN:''},stdio:'ignore'})
 t.after(async()=>{
  if(srv.exitCode===null&&srv.signalCode===null){const stopped=require('node:events').once(srv,'exit');srv.kill();await stopped}
  fs.rmSync(dir,{recursive:true,force:true})
 })
 const file=path.join(dir,'打开工作台.html')
 for(let i=0;i<100&&!fs.existsSync(file);i++)await new Promise(r=>setTimeout(r,50))
 const token=fs.readFileSync(file,'utf8').match(/#([a-f0-9]+)/)[1]
 const id='MN-2026-922',other='MN-2026-923'
 async function go(url,data,key=token,pid=id,code=200){
  const r=await fetch('http://127.0.0.1:'+port+url,{method:data?'POST':'GET',headers:{authorization:'Bearer '+key,'content-type':'application/json',...(pid?{'x-project':pid}:{})},body:data?JSON.stringify(data):undefined})
  const x=await r.json();assert.equal(r.status,code,x.error||'状态不符');return x
 }
 const p={id,track:'I',trl:2,verified:true,q:Array(5).fill('Y'),votes:[],name:'测试',history:[]}
 const board={id:other,tr:'技术原值',mr:'市场原值',gate:'M2',flag:'正常',task:'原计划',m:4,market:'已交付',history:[]}
 await go('/snapshot',{revision:0,data:{pool:[p],board:[board]}},token,'')
 const d=await go('/action',{action:'draft',lane:'tech',name:'报告',text:'行1 实测未通过'},token,other)
 const accept={action:'accept',draft:d.id,who:'测试',result:'实测未通过',risk:'重测',approved:true,status:'待复测',revision:1}
 await go('/action',accept,token,id,404)
 await go('/action',{...accept,revision:0},token,other,409)
 assert.equal(JSON.parse((await go('/catalog')).managerState.body).board[0].tr,'技术原值')
 const saved=await go('/action',accept,token,other)
 for(const k of ['mr','m','gate','flag','task','market'])assert.equal(saved.item[k],board[k])
 await go('/action',accept,token,other,409)
 const agent=(await go('/action',{action:'agentGrant',summary:'仅开放本句'})).token
 const mcp=(method,params={},pid=id,code=200)=>go('/mcp/'+pid,{jsonrpc:'2.0',id:2,method,params},agent,'',code)
 await mcp('initialize',{protocolVersion:'2025-06-18'})
 assert.equal((await mcp('tools/list')).result.tools.length,2)
 assert.equal((await mcp('tools/call',{name:'project_brief'})).result.content[0].text,'仅开放本句')
 await mcp('tools/list',{},other,401)
 await go('/state',null,agent,'',401)
 await mcp('tools/call',{name:'propose_update',arguments:{text:'下周复测',name:'派单建议'}})
 assert.equal((await go('/state')).feed[0].lane,'talk')
 assert.equal((await go('/catalog')).managerState.revision,2)
 await go('/action',{action:'agentGrant',clear:true})
 await mcp('tools/list',{},id,401)
 await go('/action',{action:'gate',mode:'score',items:[],checked:true,reason:'核对依据'})
 const roles=await go('/roles')
 for(const [i,r] of roles.slice(0,3).entries()){
  const k=r.url.split('#')[1],v={action:'vote',round:r.round,declare:true,vals:Array(5).fill([5,8,9][i]),note:'假设意见'}
  await go('/action',v,k,id,400)
  await go('/action',{action:'draft'},k,id,403)
  await go('/state',null,k,other,403)
  for(let j=0;j<5;j++)Object.assign(v,{['why'+j]:'样品数量不足，建议补全。',['ref'+j]:'brief',['loc'+j]:'第1项'})
  await go('/action',v,k,id)
  const own=await go('/state',null,k)
  assert(!own.ballots&&!own.feed&&!own.config)
  if(i<2)assert.equal((await go('/state')).ballots.length,0)
 }
 const x=await go('/state')
 assert.equal(x.result.result,'待复议');assert.equal(x.ballots.length,3)
 assert.equal(x.ballots[0].逐项依据.技术创新性.位置,'第1项')
})


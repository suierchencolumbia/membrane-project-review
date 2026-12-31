'use strict'
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn}=require('node:child_process'),{once}=require('node:events'),{DatabaseSync}=require('node:sqlite')

test('经理 REST：真实 HTTP、项目筛选、草稿隔离和原件原子归档',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mem-api-')),port=43000+Math.floor(Math.random()*15000)
 const srv=spawn(process.execPath,['--no-warnings',path.join(__dirname,'server.cjs')],{env:{...process.env,MJ_DIR:dir,MJ_PORT:port,MJ_ORIGIN:'',MJ_OPEN:'0'},stdio:'ignore'})
 t.after(async()=>{if(srv.exitCode===null&&srv.signalCode===null){const stopped=once(srv,'exit');srv.kill();await stopped};fs.rmSync(dir,{recursive:true,force:true})})
 const launch=path.join(dir,'打开工作台.html'), base='http://127.0.0.1:'+port
 for(let i=0;i<100&&!fs.existsSync(launch);i++)await new Promise(r=>setTimeout(r,30))
 const token=fs.readFileSync(launch,'utf8').match(/#([a-f0-9]{64})/)[1]
 const a='MN-2026-921', b='MN-2026-922'
 async function call(url,{data,key=token,status=200,pid}={}){
  const form=data instanceof FormData
  const r=await fetch(base+url,{method:data===undefined?'GET':'POST',headers:{...(key?{Authorization:'Bearer '+key}:{}),...(data!==undefined&&!form?{'Content-Type':'application/json'}:{}),...(pid?{'X-Project':pid}:{})},body:data===undefined?undefined:form?data:JSON.stringify(data)})
  const j=await r.json();assert.equal(r.status,status,JSON.stringify(j));return j
 }
 const counts=()=>{const db=new DatabaseSync(path.join(dir,'archive.sqlite'),{readOnly:true});try{return ['uploads','entries'].map(table=>db.prepare('select count(*) AS n from '+table).get().n)}finally{db.close()}}
 const pool=[{id:a,name:'膜材甲',short:'联调甲',org:'甲测试有限公司',code:'911111111111111111',lead:'李测试',track:'II',trl:4,q:['?'],extras:[],votes:[]},{id:b,name:'膜材乙',org:'乙测试有限公司',lead:'陈测试',q:['Y'],votes:[]}]
 const board=[{id:a,name:'膜材甲',owner:'王经理',m:4,flag:'正常',plan:'2026-12-01',forecast:'2026-12-16',tech:'已交付',market:'未开始',risk:'设备排期',need:'协调测试',history:[]}]
 await call('/snapshot',{data:{revision:0,data:{pool,board}}})
 await call('/api/v1/health',{key:null,status:401})
 assert.equal((await call('/api/v1/health')).total,2)
 const roles=await call('/roles',{pid:a}), guest=roles.find(x=>x.role==='申请').url.split('#')[1]
 await call('/api/v1/projects',{key:guest,status:403})
 const spec=await call('/openapi.json');assert.equal(spec.openapi,'3.0.3');assert.ok(spec.paths['/api/v1/todos'])
 const todos=(params={})=>call('/api/v1/todos?'+new URLSearchParams(params))
 assert.equal((await todos()).total,2)
 const todoPage=await todos({owner:'王经理',limit:1,offset:1});assert.equal(todoPage.total,2);assert.equal(todoPage.count,1);assert.equal(todoPage.items[0].project_id,a);assert.equal(todoPage.items[0].due_date,null)
 assert.equal((await todos({id:b})).count,0)
 assert.equal((await todos({todo_type:'coordination'})).items[0].detail,'协调测试')
 await call('/api/v1/todos?todo_status=done',{status:400})
 await call('/api/v1/todos',{key:guest,status:403})
 for(const [k,v] of Object.entries({q:'联调甲',code:a,org:'甲测试',credit_code:pool[0].code,leader:'李测试',owner:'王经理',project_manager:'李测试',status:'红灯',stage:'M4',track:'II',trl:'4',verified:'false'})){
  const result=await call('/api/v1/projects?'+new URLSearchParams({[k]:v,...(k==='verified'?{q:'联调甲'}:{})}));assert.equal(result.count,1,k);assert.equal(result.items[0].project_id,a,k)
 }
 assert.equal((await call('/api/v1/projects?project_manager='+encodeURIComponent('李测试')+'&manager_strict=true')).count,0)
 assert.equal((await call('/api/v1/projects?pool=pool')).count,2)
 assert.equal((await call('/api/v1/project/info?'+new URLSearchParams({q:'膜材'}),{status:409})).candidates.length,2)
 await call('/api/v1/project/info?id=missing',{status:404})
 await call('/api/v1/project/progress',{status:400})
 const info=await call(`/api/v1/projects/${a}/info`);assert.equal(info.basic.org,pool[0].org);assert.equal(info.state_subset.report_status.tech,'已交付')
 const progress=()=>call(`/api/v1/projects/${a}/progress`)
 assert.equal((await progress()).progress.deviation_days,15)
 assert.equal((await progress()).focus.coordination_needed,'协调测试')
 const minutes='/api/v1/project/minutes', attachment={name:'纪要.txt',base64:Buffer.from('下周安排验证').toString('base64')}
 const before=counts()
 await call(minutes,{data:{id:a,text:'旧版草稿',revision:99},status:409})
 for(const dry_run of [true,'true'])assert.equal((await call(minutes,{data:{id:a,dry_run,attachment}})).status,'dry_run')
 await call(minutes,{data:{id:a,dry_run:'maybe',attachment},status:400})
 await call(minutes,{data:{id:a,dry_run:true,text:`涉及其他项目 ${b}`,attachment},status:400})
 await call(minutes,{data:{id:a,text:`涉及其他项目 ${b}`,attachment},status:400})
 await call(minutes,{data:{q:'膜材',text:'纪要'},status:409})
 assert.deepEqual(counts(),before)
 const form=new FormData();form.set('file',new Blob(['客户沟通：下周验证']),'会议记录.txt');form.set('dry_run','false')
 const saved=await call(`/api/v1/projects/${a}/minutes`,{data:form,status:201})
 assert.equal(saved.status,'draft');assert.ok(saved.upload_id)
 assert.equal((await (await fetch(base+'/original/'+saved.upload_id,{headers:{Authorization:'Bearer '+token}})).text()),'客户沟通：下周验证')
 const body={id:a,draft_id:saved.draft_id,approved:true,revision:1,who:'测试经理',result:'下周安排验证'}
 let post=await progress();assert.equal(post.focus.pending_draft_risks[0].id,saved.draft_id);assert.equal(post.progress.weekly_progress,null)
 await call('/api/v1/minutes/confirm',{data:{...body,id:b},status:404})
 await call('/api/v1/minutes/confirm',{data:{...body,revision:0},status:409})
 assert.equal((await todos({todo_status:'pending_review'})).items[0].draft_id,saved.draft_id)
 assert.equal((await call('/api/v1/minutes/confirm',{data:{...body,risk:'等检测复核',next:'补检测原件'}})).status,'confirmed')
 assert.equal((await todos({todo_status:'pending_review'})).total,0)
 const issue=(await todos({todo_type:'unresolved_issue'})).items[0];assert.equal(issue.detail,'等检测复核');assert.equal(issue.next_action,'补检测原件')
 await call('/action',{pid:a,data:{action:'resolve',draft:saved.draft_id,who:'测试经理',note:'检测原件已核对'}})
 assert.equal((await todos({todo_type:'unresolved_issue'})).total,0)
 post=await progress();assert.match(post.progress.weekly_progress,/下周安排/);assert.equal(post.progress.warning_light,'红');assert.equal(post.progress.tech_report_status,'已交付');assert.equal(post.progress.market_report_status,'未开始');assert.equal(post.focus.pending_draft_risks.length,0)
})

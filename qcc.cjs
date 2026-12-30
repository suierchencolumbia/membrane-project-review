'use strict'
const fs=require('node:fs'),path=require('node:path')
const {error}=require('./connectors.cjs')
const types={company:'工商登记',risk:'司法风险',ipr:'知识产权',operation:'经营动态',history:'工商历史',executive:'高管与任职',regulation:'法律法规',case:'司法案例',tender:'招投标',trademark:'商标',document:'公开文档解析'}
function decode(s,id){
 const pieces=s.trim().startsWith('{')?[s]:s.split(/\r?\n\r?\n/).map(b=>b.split(/\r?\n/).filter(l=>l.startsWith('data:')).map(l=>l.slice(5)).join('\n'))
 for(const p of pieces){if(!p.trim())continue;let item;try{item=JSON.parse(p)}catch{continue}
  if(item.id!==id)continue
  if(+item.error?.code===300012)throw error('此账号未获该模块授权',403)
  if(item.error||item.result?.isError)throw error('服务未完成查询，请核对权限、可用积分和参数。',502)
  if(item.result)return item.result
 }
 throw error('服务未返回匹配的结果，不能据此认定无风险。',502)
}
async function qcc(type,key,tool,args){
 if(!Object.hasOwn(types,type))throw error('请选择工商、司法或知识产权')
 if(!key)throw error('请先在接口设置中配置企查查密钥。',409)
 let sid='',version='2025-06-18',id=0
 const endpoint='https://agent.qcc.com/mcp/'+type+'/stream'
 async function rpc(method,params,notify=false){
  const n=++id
  const r=await fetch(endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(18000),headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream',Authorization:'Bearer '+key,...(sid?{'Mcp-Session-Id':sid}:{}),...(n>1?{'MCP-Protocol-Version':version}:{})},body:JSON.stringify({jsonrpc:'2.0',...(notify?{}:{id:n}),method,params})})
  if(!r.ok)throw error([401,403].includes(r.status)?'密钥或模块授权无效，请检查企查查控制台。':'企查查连接失败，HTTP '+r.status,502)
  sid=r.headers.get('mcp-session-id')||sid
  if(notify){await r.body?.cancel();return}
  let s='';const decoder=new TextDecoder()
  for await(const chunk of r.body){s+=decoder.decode(chunk,{stream:true});if(s.length>1500000)throw error('结果过大，请缩小范围')
   if(/text\/event-stream/.test(r.headers.get('content-type'))&&/\r?\n\r?\n/.test(s)){try{return decode(s,n)}catch(e){if(!e.message.startsWith('服务未返回'))throw e}}
  }
  return decode(s+decoder.decode(),n)
 }
 version=(await rpc('initialize',{protocolVersion:version,capabilities:{},clientInfo:{name:'membrane-review',version:'2.0'}})).protocolVersion||version
 await rpc('notifications/initialized',{},true)
 let all=[],cursor
 for(let page=0;page<6;page++){const x=await rpc('tools/list',cursor?{cursor}:{});all.push(...x.tools);cursor=x.nextCursor;if(!cursor)break}
 const catalog=all.filter(t=>t.annotations?.destructiveHint!==true&&!/(create|delete|send|upload|subscribe|update|remove|addTask)/i.test(t.name)).map(t=>({name:t.name,description:String(t.description||'').slice(0,400),inputSchema:t.inputSchema}))
 if(!tool)return catalog
 const t=catalog.find(t=>t.name===tool)
 if(!t||!args||Array.isArray(args)||typeof args!=='object'||JSON.stringify(args).length>3000||Object.keys(args).some(k=>!Object.hasOwn(t.inputSchema.properties||{},k))||t.inputSchema.required?.some(k=>args[k]==null||args[k]===''))throw error('请按企查查工具要求填写查询条件')
 const x=await rpc('tools/call',{name:tool,arguments:args})
 return x.structuredContent??x.content?.filter(c=>c.type==='text').map(c=>{try{return JSON.parse(c.text)}catch{return c.text}})??[]
}

module.exports={types,qcc}
function provider(dir){
 const secret=path.join(dir,'qcc.token'),store=path.join(dir,'qcc-catalog.json')
 const read=()=>fs.existsSync(secret)?fs.readFileSync(secret,'utf8').trim():''
 let cache=fs.existsSync(store)?JSON.parse(fs.readFileSync(store)):{}
 let checking=false,busy=false
 function status(){
  return {configured:!!read(),modules:Object.entries(types).map(([key,name])=>({key,name,count:cache[key]?.tools?.length||0,at:cache[key]?.at,problem:cache[key]?.problem||''}))}
 }
 async function refresh(){
  const token=read()
  if(!token)throw error('尚未配置连接')
  if(checking||busy)throw error('正在检查连接，请稍候',409)
  checking=true
  try{
   const keys=Object.keys(types),next={}
   for(let i=0;i<keys.length;i+=3){
    await Promise.all(keys.slice(i,i+3).map(async k=>{
     const at=new Date().toISOString()
     try{
      const tools=await qcc(k,token)
      if(JSON.stringify(tools).includes(token))throw error('服务返回了无效数据')
      next[k]={at,tools}
     }catch(e){next[k]={at,problem:e.status?e.message:'网络异常，请稍后重试'}}
    }))
   }
   fs.writeFileSync(store+'.tmp',JSON.stringify(next),{mode:0o600})
   fs.renameSync(store+'.tmp',store)
   cache=next
   return status()
  }finally{checking=false}
 }
 function list(k){
  if(!Object.hasOwn(types,k)||!read()||!cache[k]?.tools)throw error('该模块尚未授权或未验证')
  return cache[k].tools
 }
 async function query(b,interpret){
  if(b.authorize!=='one-manual-query'||b.approved!==true)throw error('需要项目经理确认本次查询及积分使用',403)
  const t=list(b.module).find(t=>t.name===b.tool)
  if(!t||!b.args||typeof b.args!=='object'||!Object.keys(b.args).length)throw error('请核实查询条件')
  if(b.module==='document'&&b.tool==='parse_document'){
   const url=new URL(b.args.file_url)
   if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||url.hostname==='localhost'||/^\d|^\[/.test(url.hostname))throw error('仅允许公开 HTTPS 文档，不接受内部文件或签名链接。')
  }
  if(checking||busy)throw error('上一请求未完成，请勿重复操作',409)
  busy=true
  try{
   const token=read()
   const data=await qcc(b.module,token,b.tool,b.args)
   const text=JSON.stringify(data,null,2).replaceAll(token,'[已隐藏]')
   return {name:String(b.args.searchKey||b.args.keyword||b.args.query||types[b.module]).slice(0,160),source:'企查查 · '+types[b.module],verification:interpret?.(JSON.parse(text)),tool:b.tool,args:b.args,body:text.slice(0,30000),truncated:text.length>30000}
  }finally{busy=false}
 }
 function set(b){
  if(busy||checking)throw error('请等待查询结束')
  if(b.remove===true)fs.rmSync(secret,{force:true})
  else{
   const token=String(b.key||'').trim().replace(/^Bearer\s+/i,'')
   if(!/^[A-Za-z0-9._-]{12,500}$/.test(token))throw error('密钥格式错误')
   fs.writeFileSync(secret+'.tmp',token,{mode:0o600});fs.renameSync(secret+'.tmp',secret)
  }
  cache={};fs.rmSync(store,{force:true});return status()
 }
 return {list,query,status,refresh,set}
}
module.exports.provider=provider

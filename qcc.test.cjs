'use strict'
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {provider}=require('./qcc.cjs')
test('验证模块仅列工具，手动单次确认后才允许查询',async t=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'verify-mcp-'))
 t.after(()=>fs.rmSync(temp,{recursive:true,force:true}))
 const q=provider(temp),key='only-for-offline-unit-testing'
 let calls=0
 t.mock.method(global,'fetch',async(url,opt)=>{
  assert.match(url,/^https:\/\/agent\.qcc\.com\/mcp\/[a-z]+\/stream$/)
  const {id,method}=JSON.parse(opt.body)
  assert.equal(opt.headers.Authorization,'Bearer '+key)
  if(!id)return new Response(null,{status:202})
  let result={protocolVersion:'2025-06-18'}
  if(method==='tools/list'){
   if(url.includes('/history/'))return Response.json({id,error:{code:300012}})
   result={tools:[{name:'get_company_registration_info',description:'示例',inputSchema:{properties:{searchKey:{type:'string'}},required:['searchKey']}},{name:'delete',inputSchema:{}}]}
  }
  if(method==='tools/call'){calls++;result={content:[{type:'text',text:JSON.stringify({name:'模拟返回',snippet:key})}]}}
  return new Response('data: '+JSON.stringify({id,result})+'\n\n',{headers:{'Content-Type':'text/event-stream'}})
 })
 q.set({key})
 const check=await q.refresh()
 assert.equal(check.modules.filter(m=>m.count===1).length,10)
 assert.equal(calls,0)
 const payload={module:'company',tool:'get_company_registration_info',args:{searchKey:'模拟查询'}}
 await assert.rejects(q.query(payload))
 Object.assign(payload,{authorize:'one-manual-query',approved:true})
 await assert.rejects(q.query({...payload,args:{wrong:'模拟'}}))
 await assert.rejects(q.query({...payload,module:'history'}))
 assert.equal(calls,0)
 const result=await q.query(payload)
 assert.equal(calls,1)
 assert.match(result.body,/模拟返回/)
 assert(!JSON.stringify([check,result]).includes(key))
 q.set({remove:true})
 assert(!q.status().configured)
})

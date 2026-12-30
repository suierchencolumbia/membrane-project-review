
'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const {registration,lineItems,create,types}=require('./verification.cjs')
const p={id:'MN-2026-107',org:'同一甲公司',code:'123456789012345678',extras:[]}
const company={企业名称:p.org,统一社会信用代码:p.code,登记状态:'存续'}
test('核查同一记录的全称和代码，不能把不同公司字段拼到一起',()=>{
 assert.equal(registration([company],p).state,'match')
 assert.equal(registration({data:{result:[{companyName:p.org,creditCode:p.code}]}},p).state,'match')
 assert.equal(registration({args:company},p).state,'unknown')
 assert.equal(registration([{企业名称:p.org},{统一社会信用代码:p.code}],p).state,'unknown')
 assert.equal(registration({企业名称:p.org},p).state,'unknown')
 assert.equal(registration({...company,企业名称:'另一家公司'},p).state,'conflict')
 assert.equal(registration({...company,统一社会信用代码:'823456789012345678'},p).state,'conflict')
})
function scenario(project,record=company){
 const log=[],calls=[],obj={p:project,id:project.id},items={company:record,risk:[{案号:'案-123',当事人角色:'原告'}],ipr:[{公开号:'CN1000123A',专利权人:'第三方'}]}
 const provider={list:k=>[{name:types[k][0]}],async query(b,parse){
  calls.push(b)
  if(record===null)throw Error('offline')
  return {verification:parse(items[b.module])}
 }}
 const app=create({provider,files:{},entries:()=>log,ext:{action:()=>({id:55})},projectData:()=>obj,save(id,kind,owner,data){log.unshift({...data,id:log.length+1,kind});return log.length}})
 const get=()=>app.status(obj)
 const send=(payload={})=>{
  const {version,current,search}=get()
  return app.run(obj,{version,current,search,action:'verifyRun',requestId:'test-example-001',modules:['company','risk','ipr'],approved:true,authorize:'verify:company,risk,ipr',...payload})
 }
 return {log,calls,get,send}
}
test('未确认、模拟项目、检索词替换或过期页面均不可外发',async()=>{
 for(const [subject,options] of [[p,{approved:false}],[{...p,key:'档案行'},{}],[{...p,org:'模拟有限公司'},{}],[p,{search:'另一公司'}],[p,{version:'stale'}]]){
  const x=scenario(subject);await assert.rejects(x.send(options));assert.equal(x.calls.length,0)
 }
})
test('主体信息有冲突、缺证、失败时不追加司法或专利查询',async()=>{
 for(const v of [{...company,企业名称:'乙企业'}, {}, null]){
  const x=scenario(p,v)
  const r=await x.send()
  assert.deepEqual(r.skipped,['risk','ipr'])
  assert.equal(x.calls.length,1)
  assert.notEqual(x.get().parts.company.state,'match')
  await assert.rejects(x.send({action:'verifyReview',decision:'核对完成',reason:'必须先比对两项',who:'测试'}))
 }
})
test('单批按授权顺序执行，重复提交被阻止。核查、补证和换材料分离',async()=>{
 const project=structuredClone(p),x=scenario(project)
 await x.send()
 assert.deepEqual(x.calls.map(c=>c.module),['company','risk','ipr'])
 x.calls.forEach(c=>assert.deepEqual(c.args,{searchKey:p.code}))
 assert.match(x.get().parts.ipr.items[0].ownerCheck,/不同/)
 assert.equal(x.get().parts.risk.items[0].who,'原告')
 await assert.rejects(x.send())
 await x.send({action:'verifyReview',decision:'待补证',who:'项目经理',reason:'请补交实施许可原件'})
 assert.equal(x.get().review.draft,55)
 project.extras.push({upload:99})
 assert(!x.get().review&&!x.get().parts.company)
 assert.equal(x.get().history.length,1)
})
test('补录缺号会使旧结果过期，保留原档案',async()=>{
 const x=scenario({...p,code:'待补充'})
 await x.send()
 assert.equal(x.get().parts.company.state,'unknown')
 await x.send({action:'verifyFill',code:p.code,who:'项目经理',reason:'根据补交的营业执照第一页'})
 assert.equal(x.get().search,p.code)
 assert(!x.get().parts.company)
})


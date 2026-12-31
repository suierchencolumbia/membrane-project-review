'use strict'
const {locate,intent,extract}=require('./public/assistant.js')
const {suggest}=require('./chat-local.cjs')
const assert=require('node:assert/strict'),test=require('node:test')
const a='MN-2026-378', b='MN-2026-405',records=[{id:a,short:'测试材料',name:'测试项目甲'},{id:b,name:'测试项目乙'}]
test('项目助手支持语音数字、名称、编号、追问及新建项目',()=>{
 for(const q of ['378现在进展如何','MN-2026-378的风险','三七八号项目','三百七十八号项目','测试项目甲的回执','测试材料怎样','今天跟378沟通了'])assert.equal(locate(q,records,b).id,a)
 for(const q of ['复测时间呢','签约 405 万元','收到 405 份报告','R405 的进度'])assert.equal(locate(q,records,a).id,a)
 assert.ok(locate('999号项目沟通了',records,a).error)
 assert.ok(locate('378和405项目',records,a).error)
 assert.ok(locate('测试材料、测试项目乙',records).error)
})
test('疑问句和否定指令不触发进度预览，跟进提取保留原话',()=>{
 for(const q of ['今天沟通了什么','今天跟客户沟通了吗','今天不要更新进展','刚才说的是否已经确认','现在进度怎么样，有哪些风险？'])assert.notEqual(intent(q),'note')
 const text='今天和客户沟通了，收到样品，报告未提交，下周三由技术组补交材料。'
 assert.equal(intent(text),'note')
 const v=extract(text)
 assert.equal(v.result,text);assert.equal(v.risk,'报告未提交');assert.match(v.next,/下周三/)
 assert.equal(extract('今天和客户沟通了下周三提交报告').next,'下周三提交报告')
})
test('项目研判只允许本机模型，证据必须来自项目记录',async()=>{
 const obj={p:{summary:'已送样'}}
 const c={status:()=>({remote:false,model:'mock'}),available:async()=>true,ask:async()=>({content:JSON.stringify({index:1,ask:'是否有客户签章？'})})}
 assert.equal((await suggest(c,obj,'研判')).source.text,'已送样')
 const remote={status:()=>({remote:true}),available:()=>assert.fail('不应调用外部服务')}
 assert.equal((await suggest(remote,obj,'研判')).available,false)
 c.ask=async()=>({content:'{"index":51,"ask":"越界"}'})
 assert.equal((await suggest(c,obj,'研判')).available,false)
})

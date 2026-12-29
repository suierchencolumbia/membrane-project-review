
const {test}=require('node:test'),assert=require('node:assert/strict')
const {crossAudit}=require('./public/cross.js')
const file=(name,rows)=>({name,rows:rows.map((s,i)=>['财务 行'+(i+1),s])})
const finance=(revenue=4800,margin='45%')=>file('年度财务.xlsx',['项目 ｜ 单位 ｜ 2028年','营业收入 ｜ 万元 ｜ '+revenue,'营业成本 ｜ 万元 ｜ 2880','毛利率 ｜ % ｜ '+margin,'销售单价 ｜ 元/㎡ ｜ 4.5','销量 ｜ 万㎡ ｜ 1000'])
const pitch=file('商业计划书.pptx',['2028 年预计营业收入 0.52 亿元。','A 轮计划融资 1800 万元，出让 12%，投后估值 1.5 亿元。'])
const prod=(n=2)=>file('产能.xlsx',['产线数量 ｜ '+n+' ｜ 条','幅宽 ｜ 1250 ｜ mm','线速 ｜ 14 ｜ m/min','年运行时间 ｜ 4800 ｜ h','良率 ｜ 85%'])
const at=(checks,title)=>checks.find(t=>t.title.includes(title))
test('Revise one source and recompute gross margin and quantity x price',()=>{
 const checks=crossAudit([finance(),pitch])
 assert.match(at(checks,'毛利率').detail,/5 个百分点/)
 assert.match(at(checks,'收入预测').detail,/400 万元/)
 assert.match(at(checks,'销量与收入').detail,/4,500/)
 assert.equal(at(crossAudit([finance(4800,'40%')]),'毛利率').level,'ok')
 assert.equal(at(crossAudit([finance(4500)]),'销量与收入').level,'ok')
 assert.equal(at(crossAudit([finance(5200),pitch]),'收入预测').level,'ok')
})
test('Capacity follows actual line count, width units and price',()=>{
 const c=at(crossAudit([finance(),prod()]),'排产')
 assert.match(c.detail,/944.4 万元/)
 assert.deepEqual(new Set(c.sources.map(x=>x.doc)),new Set([0,1]))
 assert.equal(at(crossAudit([finance(),prod(4)]),'排产').level,'ok')
 assert.equal(at(crossAudit([finance(),prod(0)]),'排产'),undefined)
})
test('Column layout and currency unit conversion',()=>{
 const f=file('预测.xlsx',['年份 ｜ 营业收入（元） ｜ 营业成本（元） ｜ 毛利率','2028年 ｜ 52000000 ｜ 26000000 ｜ 50%'])
 assert.equal(at(crossAudit([f,pitch]),'收入预测').level,'ok')
 assert.equal(at(crossAudit([f]),'毛利率').level,'ok')
})
test('No cross-period or foreign currency comparisons',()=>{
 for(const line of ['2027 年收入 500 万元','2028 年上半年收入 800 万元','2028 年营业收入 800 万美元']){
 assert.equal(at(crossAudit([finance(),file('BP.txt',[line])]),'收入预测'),undefined)
 }
})
test('Do not conflate different financing rounds or unfamiliar terms',()=>{
 const variant=round=>file('投资条款.txt',[round+'拟融资 1200 万元，出让 10%，投后估值 12000 万元。'])
 assert.equal(at(crossAudit([pitch,variant('B轮')]),'口径不一致'),undefined)
 assert.equal(at(crossAudit([pitch,variant('A轮')]),'口径不一致').level,'diff')
 assert.equal(at(crossAudit([pitch,variant('')]),'轮次待确认').level,'gap')
 assert.equal(at(crossAudit([file('条款.txt',['A轮融资 1500 万元，出让10%，包含老股转让。'])]),'估值复算'),undefined)
})
test('Different clients, missing sample, additional receipt and order evidence are distinct',()=>{
 const bp=file('BP.txt',['客户名称：甲厂','客户已签收批次 ZJ-101、ZJ-102。','已取得正式采购订单，预计次年交付。'])
 const receipt=file('客户回执.txt',['客户名称：甲厂','签收样品 ZJ-101，仅供试用，不构成采购订单。'])
 const another=name=>file('补充回执.txt',['客户名称：'+name,'已签收批次 ZJ-102。'])
 assert.match(at(crossAudit([bp,receipt,another('乙厂')]),'样品批次').detail,/未覆盖 ZJ-102/)
 assert.equal(at(crossAudit([bp,receipt,another('甲厂')]),'样品批次').level,'ok')
 assert.equal(at(crossAudit([bp,receipt]),'订单缺少').level,'gap')
 assert.equal(at(crossAudit([receipt]),'订单缺少'),undefined)
})
test('A reviewer granted only one file cannot see excluded evidence',()=>{
 const report=crossAudit([pitch])
 assert.ok(report.every(c=>c.sources.every(s=>s.name===pitch.name)))
 assert.equal(at(report,'收入预测'),undefined)
})


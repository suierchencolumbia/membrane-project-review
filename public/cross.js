// All evidence comes from the files passed in. The caller enforces project and grant scope.
function crossAudit(docs){
 const out=[],periods=new Map(),plants=[],claims=[],receipts=[],funding=[],sales=[],tested=[]
 const fmt=n=>Number(n.toFixed(4)).toLocaleString('zh-CN',{maximumFractionDigits:4})
 const norm=x=>String(x??'').normalize('NFKC').replace(/(\d),(?=\d{3}(?:\D|$))/g,'$1').replace(/\s+/g,'').replace(/平方米|平米|m2/gi,'㎡')
 const add=(area,level,title,detail,action,refs)=>{
 const sources=[...new Map(refs.flat(3).filter(Boolean).map(r=>[r.doc+':'+r.idx,r])).values()]
 if(!out.some(x=>x.title===title&&x.detail===detail&&x.sources[0]?.doc===sources[0]?.doc))out.push({area,level,title,detail,action,sources})
 }
 const money=(v,u)=>v*({'亿':10000,'亿元':10000,'万元':1,'万':1,'千元':.1,'元':.0001}[u]??NaN)
 const foreign=s=>/美元|美金|港币|欧元|港元|USD|HKD|外币|\$/i.test(s)
 const yr=s=>norm(s).match(/20\d{2}年度?|20\d{2}$|第[一二三四五六七八九十\d]+年/)?.[0]?.replace(/[一二三四五六七八九十]/g,c=>'一二三四五六七八九十'.indexOf(c)+1).replace(/^(20\d\d)(?:年度?)?$/,'$1年')
 const rnd=s=>norm(s).match(/(?:Pre-?)?[A-H]\d*\+?轮|天使轮|种子轮|战略轮|第[一二三四五六七八九\d]+轮/i)?.[0]?.toUpperCase()
 const partial=s=>/季度|Q[1-4]|上半年|下半年|年\d+月/.test(s)
 const types={
 margin:/^(?:销售|综合|营业)?毛利率$/,profit:/^(?:销售|营业)?毛利(?:额)?$/,
 cost:/^(?:营业|主营业务|销售|生产|总)成本$/,rev:/^(?:营业总收入|营业收入|营收|收入|销售收入|主营业务收入|销售额)(?:预测|目标)?$/,
 qty:/^(?:销售面积|销量|销售量|出货量)$/,price:/^(?:销售单价|售价|平均单价|单价|销售均价|均价)$/,
 lines:/^(?:.{0,10}(?:线|机台)(?:数量|条数|台数|数)|产线)$/,width:/^(?:有效|净|有效净|设备)?(?:幅宽|宽幅|膜宽)$/,
 speed:/^(?:运行|稳定|生产|设计|平均)?(?:线速|车速|线速度|走膜速度)$/,hours:/^(?:全年|年|年度|单线年).*(?:工时|时长|小时数|小时|时间)$/,
 yield:/^(?:综合|成品|可售|合格)*(?:可售率|良率|成品率|合格率|收率)$/,
 amount:/^(?:本轮|本次|拟|目标|计划)*(?:股权)?融资(?:金额|额|规模|需求|目标)?$/,stake:/^(?:本轮|拟)?(?:出让|让渡|稀释)(?:股权|股份)?(?:比例)?$|^股权比例$/,post:/^投后估值$/,pre:/^投前估值$/
 }
 const type=s=>Object.keys(types).find(k=>types[k].test(norm(s).replace(/\(.*/,'').replace(/^(?:预计|预测)/,'')))
 const unit=s=>norm(s).match(/\(([^()]+)\)/)?.[1]||''
 const cv=(k,t,u,fallback)=>{
 const m=norm(t).replace(/^\(([\d.]+)\)$/,'-$1').match(/^([+-]?\d+(?:\.\d+)?)(.*)$/)
 if(!m)return null
 const v=+m[1];u=m[2]||norm(u)
 if(['amount','rev','profit','cost','pre','post'].includes(k)){
 if(foreign(u||fallback))return null
 return money(v,(u||fallback).match(/亿元|万元|千元|元/)?.[0])
 }
 if(['margin','stake','yield'].includes(k))return u==='%'?v:(!u||/比例|小数/.test(u))&&Math.abs(v)<=1?v*100:null
 if(k==='price')return /^元\/㎡$/.test(u)?v:null
 if(k==='qty')return u==='万㎡'?v:u==='㎡'?v/10000:null
 if(k==='lines')return /^(?:条|台|套|条线)?$/.test(u)&&Number.isInteger(v)?v:null
 if(k==='hours')return /^(?:小时|时|h)(?:\/年)?$/i.test(u)?v:null
 if(k==='width')return /^(米|m)$/.test(u)?v:/^(毫米|mm)$/.test(u)?v/1000:null
 if(k==='speed')return /^(?:米|m)\/(?:分钟|min|分)$/i.test(u)?v:null
 return null
 }
 function put(obj,k,v,r){
 if(!k||!Number.isFinite(v))return
 if(obj[k]&&obj[k].v!==v)obj.ambiguous=true
 else obj[k]={v,r}
 }
 for(const [doc,file] of docs.entries()){
 const lines=file.rows.map(([key,text],idx)=>({idx,doc,key,text:String(text).slice(0,650),name:file.name}))
 const receipt=/签收|回执|确认函|到样|收样|接收单|收货单/.test(file.name)||lines.slice(0,4).some(x=>/收样回执|样卷接收回执|客户签收单/.test(x.text))
 const bp=/商业计划|BP|路演|申请|融资|项目介绍|预测|申报|计划书|推介/i.test(file.name)||/\.pptx$/i.test(file.name)
 const rec={ids:[],refs:[]}
 let group,table,mu,unitRef,plant,round,client='',fin
 const flush=()=>{if(fin&&[fin.amount,fin.stake,fin.pre,fin.post].some(Number.isFinite))funding.push(fin);fin=null}
 for(const r of lines){
 if(/批注|删除/.test(r.key))continue
 const key=r.key.replace(/(?:\s*行\s*\d+|![A-Z]+\d+:[A-Z]+\d+)$/,'').replace(/^段\s*\d+$/,'正文')
 if(group!==key){
 flush();group=key;table=null;mu='';unitRef=null;round=rnd(group)
 plant={doc,group};plants.push(plant)
 }
 const cells=r.text.split(/\s*[｜|\t]\s*/),head=norm(cells[0]),s=norm(r.text)
 const annual=y=>{
 const id=[doc,key,y].join('#')
 if(!periods.has(id))periods.set(id,{doc,y,group})
 return periods.get(id)
 }
 if(/^(?:单位|金额单位|币种|报表单位|人民币|金额均以|以下金额)/.test(s)&&!s.includes('单价')){mu=s.match(/亿元|万元|千元|元/)?.[0]||'';if(foreign(s))mu='外币';unitRef=r}
 if(/^(?:客户名称|收样单位|客户单位|客户简称|客户)[:|]/.test(s))client=s.replace(/^[^:|]+[:|]+/,'').split(/[,。;|]/)[0]
 if(/融资轮次|轮次[:|]/.test(s)||rnd(s)&&s.length<14)round=rnd(s)
 if(cells.length>=2){
 const years=cells.map(x=>/^(?:20\d{2}(?:年度|年)?|第[一二三四五六七八九十\d]+年)(?:预测|预计|E|实际)?$/i.test(norm(x))?yr(x):null)
 const labels=cells.map(type),pi=cells.findIndex(x=>/^(?:年度|年份|期间|会计期|项目年度)$/.test(norm(x)))
 if(years.slice(1).some(Boolean)&&!years[0]&&!labels[0]){table={years,unit:cells.findIndex(x=>norm(x)==='单位'),r};continue}
 if(pi!==-1&&labels.filter(Boolean).length>=2){table={pi,labels,cells,r};continue}
 const k=labels[0]
 if(table?.labels&&years[table.pi]){
 const a=annual(years[table.pi])
 table.labels.forEach((t,j)=>{if(t)put(a,t,cv(t,cells[j],unit(table.cells[j]),mu),[table.r,unitRef,r])})
 continue
 }
 if(k&&table?.years){
 table.years.forEach((y,j)=>{if(y)put(annual(y),k,cv(k,cells[j],cells[table.unit]||unit(head),mu),[table.r,unitRef,r])})
 continue
 }
 if(k){
 const p=/^(?:万元|亿元|元|条|台|m|米|mm|小时|h|%|m\/min|元\/㎡|万㎡|比例)$/.test(norm(cells[1]))?2:1
 const val=cv(k,cells[p],unit(head)||cells[p===2?1:2],mu)
 if(['amount','stake','pre','post'].includes(k)&&Number.isFinite(val)){
 fin??={doc,round,refs:[]};fin[k]=val;fin.refs.push(r);continue
 }
 if(['width','lines','hours','speed','yield','price'].includes(k)){put(plant,k,val,[r]);continue}
 }
 if(/按可售面积取两位|面积保留两位/.test(s))plant.roundArea=r
 }
 if(!foreign(s)&&/融资|募资|增资|出让|让渡|投前|投后/.test(s)&&!/已完成|上一轮|上轮|历次|历史融资|累计融资/.test(s)){
 const a=s.match(/(?:融资|募资|增资)(?:金额|总额|额|计划|需求|规模|目标|人民币|约|为|达|拟|[:|]){0,5}([\d.]+)(亿元|万元|千元|元|万|亿)/)
 const b=s.match(/(?:出让|让渡|稀释|股权比例|释放|占股)(?:的|股份|股权|比例|约|为|[:|]){0,5}([\d.]+)%/)||s.match(/([\d.]+)%(?:股权|股份)/)
 const label=rnd(s)||round
 if(a||b||/投前|投后/.test(s)){
 if(fin&&(a&&fin.amount||label&&fin.round&&label!==fin.round))flush()
 fin??={doc,round:label,refs:[]};fin.round=label||fin.round
 if(a)fin.amount=money(+a[1],a[2])
 if(b)fin.stake=+b[1]
 for(const [k,m] of [['pre','投前'],['post','投后']]){
 const v=s.match(new RegExp(m+'(?:估值|价值|为|约|人民币|[:|]){0,5}([\\d.]+)(亿元|万元|千元|元|万|亿)'))
 if(v)fin[k]=money(+v[1],v[2])
 }
 if(/老股|可转债|债转股|股权转让|混合融资|分期交割/.test(s))fin.complex=true
 fin.refs.push(r)
 }
 }
 if(bp&&!foreign(s)&&!partial(s)){
 for(const m of s.matchAll(/(20\d{2}年度?|第[一二三四五六七八九十\d]+年)[^年度。;]{0,15}?(?:营业收入|营收|销售收入|销售额|收入)(?:预测|计划|达到|预计|约|为|目标|[:|]){0,4}([\d.]+)(亿元|万元|千元|元|万|亿)/g)){
 sales.push({y:yr(m[1]),v:money(+m[2],m[3]),r})
 }
 }
 const ids=[...new Set((r.text.toUpperCase().match(/(?:[A-Z]{1,10}[-_])?[A-Z]{1,6}[-_]?\d{1,6}(?:[-_][A-Z0-9]{1,5})?/g)||[]).filter(x=>!/^(?:TRL|PPT|ISO|GB|PET|Q|BP|P|M|O|T|F)\d/.test(x)))]
 if(ids.length&&/批次|送样|样卷|样品|卷号|签收|已收|收样|试用|检测|实测|测试/.test(group+s)){
 if(receipt&&!/未收|未签收|未送达/.test(s)){rec.ids.push(...ids);rec.refs.push(r)}
 else if(!receipt&&/已(?:完成)?(?:客户)?(?:签收|验收|送样|收样)|客户已(?:经)?(?:收到|接收|收样|认可|通过)|均已(?:签收|送达)|已全部签收/.test(s))claims.push({ids,r,client})
 else if(!receipt&&/实测|检测|样卷|测试/.test(group)&&cells.length>1)tested.push({ids:[ids[0]],r})
 }
 if(receipt&&/不构成.{0,6}(采购|订单|合同)|仅供.{0,6}(试用|测试|打样)|未下单|尚未.{0,5}(采购|验收|下单)|仅确认收样/.test(s))rec.limited=r
 if(bp&&!receipt&&s.split(/[,。;]/).some(v=>/已签(?:订|署)?(?:正式)?(?:采购)?订单|已下单|已取得.{0,9}订单|已获.{0,8}订单|已签约采购|已确认订单/.test(v)&&!/未签|尚未|预计|意向|拟签|若已/.test(v)))claims.push({order:true,r,client})
 }
 flush()
 if(receipt)receipts.push({...rec,client})
 }


 const validPlants=plants.filter(p=>p.width||p.hours||p.lines||p.speed||p.yield)
 const refs=(p,keys)=>keys.map(k=>p[k]?.r).flat().filter(Boolean)
 const diff=(a,b,t=.01)=>Math.abs(a-b)>t+1e-8
 const required=['lines','width','speed','hours','yield']
 const paramNames=['产线数','有效幅宽','车速','年运行小时','良率']
 const activeYears=[...periods.values()].filter(a=>a.rev&&!a.ambiguous&&!/产能上限|满产上限/.test(a.group))
 for(const a of periods.values()){
 const y=a.y
 if(a.ambiguous){
 add('财务','gap',y+'有多组参数','同一期间有重名且不同值的指标。','请按产品和情景拆分财务表。',refs(a,['rev','qty','price','cost']));continue
 }
 const revenue=a.rev?.v,cost=a.cost?.v
 if(a.rev&&a.qty&&a.price){
 const should=a.qty.v*a.price.v,wrong=diff(revenue,should)
 add('财务',wrong?'diff':'ok',y+'销量与收入',fmt(a.qty.v)+' 万㎡ × '+fmt(a.price.v)+' 元/㎡ = '+fmt(should)+' 万元，报表为 '+fmt(revenue)+' 万元。',wrong?'核对含税口径、其他产品收入及平均售价。':'按表内量价复算一致。',refs(a,['qty','price','rev']))
 }
 if(a.rev&&a.cost&&a.profit){
 const gross=revenue-cost,wrong=diff(gross,a.profit.v)
 add('财务',wrong?'diff':'ok',y+'毛利额',fmt(revenue)+' − '+fmt(cost)+' = '+fmt(gross)+' 万元，报表为 '+fmt(a.profit.v)+' 万元。',wrong?'核对成本结转和报表计算范围。':'收入减营业成本与所列毛利一致。',refs(a,['rev','cost','profit']))
 }
 if(a.rev&&a.cost&&a.margin&&revenue>0){
 const gross=(revenue-cost)/revenue*100,wrong=diff(a.margin.v,gross,.05)
 add('财务',wrong?'diff':'ok',y+'毛利率','（'+fmt(revenue)+' − '+fmt(cost)+'）÷ '+fmt(revenue)+' = '+fmt(gross)+'%，表内为 '+fmt(a.margin.v)+'%'+(wrong?'，相差 '+fmt(Math.abs(a.margin.v-gross))+' 个百分点。':'。'),wrong?'核对营业成本、毛利公式和百分比格式。':'按收入与成本复算一致。',refs(a,['rev','cost','margin']))
 }
 if(a.rev)for(const b of sales.filter(x=>x.y===y&&x.r.doc!==a.doc)){
 const wrong=diff(b.v,revenue)
 add('财务',wrong?'diff':'ok',y+'收入预测','项目介绍为 '+fmt(b.v)+' 万元，财务表为 '+fmt(revenue)+' 万元'+(wrong?'，相差 '+fmt(Math.abs(b.v-revenue))+' 万元。':'。'),wrong?'请确认是否同一版预算、产品范围及含税口径。':'两份材料同年度数值一致。',[b.r,...a.rev.r])
 }
 }
 for(const p of validPlants){
 const missing=paramNames.filter((_,i)=>!(p[required[i]]?.v>0))
 if(p.ambiguous||missing.length||p.hours.v>8784||p.yield.v>100){
 add('产能','gap','产能参数需核实',missing.length?'缺少可用的'+missing.join('、')+'。':'存在多组参数，或年工时、良率超出可计算范围。','请列明每条产线的幅宽、车速、年工时、良率与计量单位。',refs(p,required));continue
 }
 const [n,w,s,h,g]=required.map(k=>p[k].v)
 const raw=n*w*s*60*h*(g/100)/10000
 const area=p.roundArea?+raw.toFixed(2):raw
 const formula=n+' 条 × '+w+' m × '+s+' m/min × 60 × '+h+' h × '+g+'% ÷ 10,000 = '+fmt(area)+' 万㎡/年。'
 const base=[...refs(p,required),p.roundArea]
 const yearOnSheet=yr(p.group)
 const comparable=activeYears.filter(a=>!yearOnSheet||a.y===yearOnSheet)
 if(!comparable.length||validPlants.length>1&&!yearOnSheet){
 add('产能','gap','年可售面积测算',formula,'请确认生产线和预测收入是否对应同一产品、同一年度。',base);continue
 }
 for(const a of comparable){
 const price=a.price||p.price
 if(!price||price.v<=0){add('产能','gap','缺少可比单价',formula,'请提供对应年度销售单价，单位为元/㎡。',base);continue}
 const max=area*price.v,over=a.rev.v-max
 add('产能',over>.01?'diff':'ok',a.y+'现有排产能否支撑收入',formula+'按 '+fmt(price.v)+' 元/㎡，年收入上限约 '+fmt(+max.toFixed(2))+' 万元，预测 '+fmt(a.rev.v)+' 万元。'+(over>.01?'差额 '+fmt(+over.toFixed(2))+' 万元。':''),over>.01?'请补充扩线投产时间、外协产量或其他收入来源，确认售价和工时。':'按所列条件，预测未超过测算上限。仍需核实投产时间和订单。',[base,price.r,a.rev.r])
 }
 }
 const amount=v=>v==null?'未列金额':fmt(v)+' 万元'
 const describe=f=>amount(f.amount)+(f.stake!=null?'、出让 '+fmt(f.stake)+'%':'')
 for(const [i,a] of funding.entries()){
 if(a.amount>0&&a.stake>0&&a.stake<100&&!a.complex){
 const post=a.amount*100/a.stake,pre=post-a.amount
 const bad=a.post!=null&&diff(a.post,post,.5)||a.pre!=null&&diff(a.pre,pre,.5)
 add('融资',bad?'diff':a.post!=null||a.pre!=null?'ok':'info',(a.round||'本轮')+'估值复算',describe(a)+'。按纯增资且比例为投后持股估算，投后 '+fmt(post)+' 万元，投前 '+fmt(pre)+' 万元。'+(a.post!=null?'原文投后 '+amount(a.post)+'。':'')+(a.pre!=null?'原文投前 '+amount(a.pre)+'。':''),'请核对投前、投后及老股转让安排。',a.refs)
 }
 for(const b of funding.slice(i+1)){
 if(a.round&&b.round&&a.round!==b.round)continue
 if(a.round&&a.round===b.round)continue
 const common=['amount','stake','pre','post'].filter(k=>a[k]!=null&&b[k]!=null)
 if(!common.length||!common.some(k=>diff(a[k],b[k])))continue
 const same=a.round&&a.round===b.round
 const val=x=>describe(x)+(common.includes('post')?'，投后 '+amount(x.post):'')+(common.includes('pre')?'，投前 '+amount(x.pre):'')
 add('融资',same?'diff':'gap',same?a.round+'融资口径不一致':'融资轮次待确认',val(a)+'；另一处为 '+val(b)+'。','请核对轮次、文件版本和最新条款，确认是否同时有效。',[a.refs,b.refs])
 }
 }
 for(const key of new Set(funding.map(x=>x.round).filter(Boolean))){
 const set=funding.filter(x=>x.round===key)
 const differences=[['amount','融资金额'],['stake','出让比例'],['post','投后估值'],['pre','投前估值']].filter(([k])=>new Set(set.map(x=>x[k]).filter(Number.isFinite)).size>1)
 if(!differences.length)continue
 const label=x=>(x.refs[0].key.startsWith('备注')?'演讲备注':x.refs[0].key.startsWith('幻灯片')?'BP 正文':x.refs[0].name.replace(/\.[^.]+$/,''))+' '+describe(x)+(x.post!=null?'、投后 '+amount(x.post):'')+(x.pre!=null?'、投前 '+amount(x.pre):'')
 add('融资','diff',key+'融资口径不一致',set.map(label).join('。')+'。','请核对'+differences.map(d=>d[1]).join('、')+'，确认采用哪一版条款。',set.map(f=>f.refs))
 }
 const tasks=claims.slice()
 if(!claims.some(x=>x.ids)&&tested.length&&receipts.length)tasks.push({ids:[...new Set(tested.flatMap(x=>x.ids))],r:tested.map(t=>t.r).slice(0,8),tested:true})
 for(const c of tasks){
 const rs=receipts.filter(t=>!t.client||!c.client||t.client===c.client)
 if(c.order){
 const limited=rs.filter(t=>t.limited)
 if(limited.length||!rs.length)add('客户','gap','订单缺少成交依据',limited.length?'申报材料提及已获订单，所附回执仅能证明收样或试用。':'申报材料声称已有订单，缺少可关联的回执。','请索取独立的采购订单、签章合同及交付记录，不能以回执证明成交。',[c.r,limited.map(t=>t.limited)])
 continue
 }
 const seen=new Set(rs.flatMap(x=>x.ids)),missing=c.ids.filter(x=>!seen.has(x))
 add('客户',missing.length?'gap':'ok','样品批次与客户回执',(c.tested?'检测表列出 ':'申报列出 ')+c.ids.join('、')+'。'+(missing.length?'当前回执未覆盖 '+missing.join('、')+'。':'回执覆盖全部所列编号。'),missing.length?'请补充对应批次的签收或试用记录。缺少回执不代表未送样。':'收样与性能验收应分别确认。',[c.r,rs.flatMap(x=>x.refs).slice(0,10)])
 }
 if(!activeYears.length&&!out.some(x=>x.area==='财务'))add('财务','gap','缺少可复算的年度数据','未识别到带明确期间和金额单位的营业收入。','请补充原财务表，标明年度、收入、成本、毛利率及单位。',[])
 if(!funding.length)add('融资','info','未定位融资条款','没有找到明确的融资金额或股权比例。','如有融资计划，请提供轮次、金额和股权比例。',[])
 if(!tasks.length)add('客户','info','待补客户佐证','未定位可比较的客户订单或样品编号。','如有送样，请保留批号、客户名称及回执。',[])
 return out.sort((a,b)=>['diff','gap','ok','info'].indexOf(a.level)-['diff','gap','ok','info'].indexOf(b.level))
}
if(typeof module!=='undefined')module.exports={crossAudit}


function crossView(checks,link,print=false){
 const status={diff:['数值不一致','red'],gap:['需核实','gold'],info:['提示','gray'],ok:['相符','green']}
 const html=checks.map(c=>{
 const [word,tone]=status[c.level]
 return `<article class="crossCard item" data-kind="${c.level}"><div class="row"><span class="chip ${tone}">${word}</span><b>${safe(c.title)}</b><small>${safe(c.area)}</small></div><p>${safe(c.detail)}</p><div class="crossNext">${safe(c.action)}</div><div class="crossRefs">${c.sources.map(link).join(' ')}</div></article>`
 }).join('')
 const count=(t)=>checks.filter(x=>x.level===t).length
 const header=`<h2>跨材料核查</h2><p>发现 ${count('diff')} 项数值不一致，${count('gap')} 项需核实，${count('ok')} 项相符。测算结果只适用于所列假设。</p>`
 if(print)return header+html
 return `<div class="crossWrap">${header}<div class="crossList">${html}</div></div>`
}
function managerChecks(p){
 const docs=[...p.extras.map(x=>({name:x.name,rows:assetRows(x),upload:x.upload})),...p.docs.map(id=>({name:fname(id),rows:byFile(id),id}))]
 return {docs,checks:crossAudit(docs)}
}
function crossPage(p,print=false){
 const {docs,checks}=managerChecks(p)
 const link=r=>{
 const f=docs[r.doc]
 if(f.upload)return attachmentRef('@'+f.upload+'_'+r.idx,print)
 return print?`<span class="cite">${safe(f.name)} · ${safe(r.key)}</span>`:sourceLink(f.id,r.key)
 }
 const scope=`<div class="scopeText">对照 ${docs.length} 份项目材料。可点击依据回看原件。收入与产能按同一年度、同一产品口径估算。融资未注明轮次时，先确认版本再作判断。</div>`
 return (print?'':row(btn('导出核查报告','printCross()')+btn('追加材料','supplement()'))+scope)+crossView(checks,link,print)
}
function printCross(){
 const p=db.pool[current]
 printDoc(`<div class="sheet crossPrint"><b>上海湾区先进膜材概念验证中心　/　内部复核</b><h1>${e(p.name)}</h1><p>${e(p.id)}　${e(p.org)}</p>`+crossPage(p,true)+'</div>','跨材料核查-'+p.id)
}
function crossNotice(p){
 const {checks}=managerChecks(p)
 const important=checks.filter(x=>['diff','gap'].includes(x.level))
 const top=important[0]
 return `<div class="auditBanner"><div><b>跨材料核查　${important.length} 项待看</b><p>${top?e(top.title)+' · '+e(top.detail):'查看财务复算、融资条件和客户回执的依据。'}</p></div>${btn('查看核算依据 →','showProjectTab(7)')}</div>`
}


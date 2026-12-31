
// All data below are extracted from the current intake or the centre's local reference files.
const assetRows=x=>x.rows||x.text.split('\n').map((l,i)=>{const k=l.indexOf('　');return k>0?[l.slice(0,k),l.slice(k+1)]:['行 '+(i+1),l]})
const freshRef=(f,i)=>'@'+f.upload+'_'+i
function attachmentRef(x,print){
 const [num,idx]=x.slice(1).split('_').map(Number)
 const p=db.pool.find(p=>p.extras.some(f=>f.upload===num))
 const f=p?.extras.find(t=>t.upload===num)
 if(!f)return ''
 const k=assetRows(f)[idx]?.[0]||''
 return print?`<span class="cite">${e(f.name)} · ${e(k)}</span>`:btn(`${e(f.name)} · ${e(k)} ↗`,`previewLine(${num},${idx})`,'evi')
}
function previewLine(id,i){
 const f=db.pool.flatMap(p=>p.extras).find(t=>t.upload===id)
 if(f)return previewExtra('/original/'+id,f.name,assetRows(f)[i])
}
function identity(rows){
 const t=rows.map(x=>x[1]).join('\n').replace(/[｜|]/g,'：')
 const find=r=>t.match(r)?.[1]?.trim()||''
 const org=find(/(?:申报主体|申请单位|申报单位|申报企业|企业名称|单位全称|公司名称|项目公司|申报公司|公司全称)[ \t：:]*\n?[ \t]*([^：:\n，；]{2,70}?(?:有限公司|有限责任公司|合伙企业[（(][^）)]+[）)]))/)||find(/(?:申报主体|申请单位|申报单位|申报企业|企业名称|单位全称|公司名称|团队名称)[ \t：:]+([^：:\n，；]{2,60})/)||find(/([\u4e00-\u9fff（）]{3,40}有限公司)/)
 const code=find(/(?:统一社会信用代码|统一信用代码|社会信用代码|信用代码)[ ：:\t]*\n?\s*([a-zA-Z0-9]{18})(?![a-zA-Z0-9])/i)||find(/(?:统一社会信用代码|信用代码|团队代号|统一信用代码|团队编号)[ ：:\t]*([A-Za-z0-9_\-]{3,40})/)||find(/\b(9[0-9A-Z]{17})\b/)
 const name=find(/(?:项目全称|项目名称|申报项目|课题名称)[ ：:\t]+([^：:\n，；]{2,96})/)
 const lead=find(/(?:项目负责人|负责人|团队带头人|法定代表人|项目经理)[ ：:\t]+([^\s，：:、；]{2,28})/)
 const trl=find(/(?:TRL|技术成熟度|技术就绪度)[ :：\t\-为第]*(?:TRL[ \-]*)?([1-9])\b/i)
 return {org,code:code.toUpperCase(),name,lead,trl}
}
const gearTerms={
 P01:/双螺杆|水下造粒|母粒改性/,P02:/共挤吹膜|吹膜中试|三层吹塑/,P03:/共挤流延|三层流延|流延成膜/,P04:/压延/,P05:/狭缝涂布|涂布|微凹版|热风干燥|UV\s*固化/i,O01:/雾度|透光率|光学透过率/,O02:/AOI|表面缺陷|晶点|划痕检测/i,M01:/抗拉强度|拉伸强度|断裂伸长|拉力试验/,M02:/剥离力|剥离强度|剥离试验/,M03:/摩擦系数|动摩擦|静摩擦/,M04:/湿热老化|湿热试验|恒温恒湿/,E01:/高阻计|表面电阻|表面电阻率/,T01:/差示扫描|DSC/i,T02:/热重分析|TGA/i,
 F01:/孔径分布|孔径分析|毛细流动/,F02:/泡点|完整性测试/,F03:/纯水通量|纯水渗透|常压气体渗透/,F04:/液体过滤台|水系过滤|水处理|水相过滤|液体过滤试验/,F05:/氦检漏|氦质谱/,X01:/金属.{0,16}烧结|不锈钢.{0,12}烧结|高真空烧结/,X02:/激光焊接|激光精密焊接/,X03:/电化学钝化/,X04:/气溶胶|凝结核粒子|颗粒计数/,X05:/痕量杂质|ICP-MS|GC-MS/i,X06:/NMP|N-甲基吡咯烷酮/i,X07:/电镜|FE-SEM|扫描电子显微镜/i,X08:/固体核磁/,X09:/光电子能谱|XPS/i
}
function gearFor(records){
 const text=records.map(v=>v.t).join('\n').replace(/(?:不含|无|禁用|不使用|不涉及|未使用|不采用)\s*NMP/gi,'')
 const nmp=/NMP|N-甲基吡咯烷酮/i.test(text)
 const width=text.match(/(?:有效)?(?:幅宽|宽幅|膜宽)[约为 ：:]*(\d+(?:\.\d+)?)\s*(mm|毫米|m|米)/i)
 const mm=width?Number(width[1])*(/^(米|m)$/i.test(width[2])?1000:1):null
 const picks=[],blocks=[]
 for(const [,id,name,unit,use,limit] of gear){
 const re=gearTerms[id],r=records.find(v=>re?.test(v.t)||v.t.includes(name)||(/设备|工位|仪器|中试线/.test(v.t)&&new RegExp('(?:^|[^A-Za-z0-9_-])'+id+'(?![A-Za-z0-9_-])').test(v.t)))
 if(!r||id==='X06'&&!nmp)continue
 let reason=''
 if(nmp&&['F04','P05'].includes(id))reason='介质含 NMP，中心台账明确拒收'
 if(id==='P03'&&mm!=null&&(mm>1600||mm<800))reason='申报幅宽 '+mm+' mm 超出设备 800–1600 mm 的有效范围'
 if(id==='F03'&&/高压天然气|电子特气|高压混气/.test(text))reason='必须区分普通渗透和高压或特气需求，暂不推荐'
 if(id==='X06'&&!/浆液|过滤|正极/.test(text))continue
 const item={id,name,unit,limit,ref:r.ref,why:reason||r.t.match(re)?.[0]||id}
 ;(reason?blocks:picks).push(item)
 }
 return {picks,blocks}
}
function localChecks(p){
 const hit=(a,b,match)=>{
 let res=[]
 for(let id=a;id<=b;id++)for(const [key,t] of byFile(id))if(match(t)){res.push({id,key});break}
 return res
 }
 const code=p.code.toUpperCase(),real=/^[A-Z0-9]{18}$/.test(code)&&!/^DEMO/.test(code),org=p.org
 const who=s=>(real&&s.toUpperCase().includes(code))||(org.length>=5&&s.includes(org))
 const company=hit(28,59,who)
 p.reg=company.find(({id})=>{const v=Object.values(files[id].rows).join(' ');return real&&v.includes(code)&&v.includes(org)})?.id||null
 return [['工商登记',company],['司法涉诉',hit(79,99,who)],['行政合规',hit(100,102,who)],['专利权属',hit(66,78,who)],['经营与资助',hit(60,65,who).concat(hit(103,105,who))]].map(([label,hits])=>({label,hits,method:real?'单位全称 / 信用代码':'单位全称'}))
}

function describeResult(m){
 const unit=m.metric.match(/[（(](%|％|μm|mm|MPa|nm|LMH|g\/25mm)[)）]/)?.[1]
 const suffix=t=>unit&&/\d$/.test(t)?t+unit:t
 const metric=unit?m.metric.replace(/[（(][^（）()]+[)）]$/,''):m.metric
 const extra=m.target.normalize('NFKC').match(/^(≤|>=|≥|<=)\s*(\d+(?:\.\d+)?)%?$/)
 const gap=extra&&m.ok===false&&(unit==='%'||m.value.endsWith('%'))?'，'+(['≤','<='].includes(extra[1])?'高出上限':'低于下限')+' '+Number(Math.abs(parseFloat(m.value)-Number(extra[2])).toFixed(6))+' 个百分点':''
 return `${m.sample==='实测'?'':m.sample+' 的'}${metric}实测 ${suffix(m.value)}，目标 ${suffix(m.target)}${gap}`
}
function fundingGap(t){
 const budget=t.match(/(?:建设期预算|项目预算|总投资)\s*([0-9.]+)\s*万元/)
 const amounts=Array.from(t.matchAll(/(?:自有资金|已实缴资金|到账资金|已获贷款)\s*([0-9.]+)\s*万元/g),m=>+m[1])
 if(!budget||!amounts.length||!amounts.every(Number.isFinite))return ''
 const total=Number(amounts.reduce((s,x)=>s+x,0).toFixed(4)),diff=Number((+budget[1]-total).toFixed(4))
 return `本行列明的资金合计 ${total} 万元，预算 ${budget[1]} 万元。${diff>0?'如无其他来源，尚差 '+diff+' 万元。':''}请核对是否重复计算。`
}

function analyzeFresh(p){
 let rows=[],measures=[]
 for(const f of p.extras){
 const rs=assetRows(f)
 rows.push(...rs.map(([k,t],i)=>({k,t,ref:freshRef(f,i)})).filter(r=>!/删除|批注/.test(r.k)))
 measures.push(...measureRows(rs).map(m=>({...m,ref:[freshRef(f,m.i),m.goalIndex!=null?freshRef(f,m.goalIndex):null].filter(Boolean).join(" ")})))
 }
 const first=(pattern)=>rows.find(r=>pattern.test(r.t))
 const field=(re)=>{for(const row of rows){const m=row.t.match(re);if(m)return {...row,t:m[1].trim()}}}
 const sector=field(/(?:膜材细分领域|产品方向|膜材类型|所属领域|细分领域|行业领域)[：:｜\s]+([^｜\n]{2,56})/)
 const labels=['新能源膜','水处理膜','分离膜','包装膜','光学膜','保护膜','过滤膜','阻隔膜','电池隔膜','功能膜']
 const kind=sector?.t||labels.find(l=>p.name.includes(l))||'领域待核对'
 const process=first(/制备工艺|工艺路线|工艺[：:｜]|涂布|流延|共挤|烧结|纺丝|拉伸成膜|相转化|喷涂|复合成膜/)
 const usage=first(/产品用于|应用场景|主要应用|本项目旨在|本项目开发|用于.{1,34}(处理|分离|包装|过滤|保护|制造)/)
 const customer=first(/已签收|仅供.{0,10}试用|不构成采购|已收样|已试用|已下单/)||first(/签收|收样|订单|试用报告|采购合同|客户验证|下游验证|送样|试装/)
 const funds=first(/^预算[：:｜]|建设期.{0,8}(预算|资金|投入)|总投资|项目预算|自筹资金|自有资金|资金安排|融资需求/)
 const ip=first(/权属|职务成果|许可协议|专利|知识产权|独立研发/)
 const tech=first(/TRL|技术就绪度|技术成熟度|样品试制|小试阶段/i)
 const equip=first(/设备需求|实验与中试设备|所需设备|试验设备/)
 const group=gearFor(rows),wrong=measures.filter(m=>m.ok===false),undecided=measures.filter(m=>m.ok===null)
 const unique=(a)=>[...new Set(a)].filter(Boolean)
 const refsFor=a=>unique(a.map(m=>m.ref)).slice(0,5).join(' ')
 const fact=(label,r)=>r?[label,r.t.slice(0,480),r.ref]:[label,'材料中未定位，待补充','']
 const factGoal=first(/目标|要求达到|拟达到|限值|技术要求/),factReal=first(/实测|检测结果|测试数据|初测|测试值/)
 const facts=[['膜材领域',kind,sector?.ref||''],fact('用途',usage),fact('工艺',process),fact('成熟度',tech),
 measures.length?['目标',unique(measures.map(m=>m.metric+' '+m.target)).slice(0,10).join('，'),refsFor(measures)]:fact('目标',factGoal),
 measures.length?['实测',unique(measures.map(m=>m.metric)).slice(0,10).map(v=>v+' '+measures.filter(m=>m.metric===v).map(m=>m.value).slice(0,12).join(' / ')).join('，'),refsFor(measures)]:fact('实测',factReal),
 fact('客户',customer),fact('资金',funds),fact('权属',ip)]
 if(equip)facts.push(fact('所需设备',equip))
 p.facts=facts;p.sector=kind;p.measures=measures;p.recommend=group;p.localHits=localChecks(p)
 const risks=[]
 const risk=(n,status,msg,ref='')=>risks.push([n,status,msg,ref])
 for(const m of wrong.slice(0,8))risk(p.track==='II'?6:1,'重点',`${describeResult(m)}。请对照原始记录复核取样与测试条件，安排复测。`,m.ref)
 if(!measures.length)risk(1,'复核','暂未识别可直接对照的指标和实测值。请按同一测试方法、单位和批次复核。',factReal?.ref||factGoal?.ref)
 else if(undecided.length)risk(1,'复核',`${undecided.length} 个结果缺少明确的比较条件，请核对单位、限值和实测值。`,refsFor(undecided))
 for(const x of group.blocks)risk(1,'重点',x.id+' '+x.name+'　'+x.why+'。请确认外协或调整方案。',x.ref)
 if(customer){
 const signed=/签收|送样|收样|试用|试装/.test(customer.t)
 risk(0,'复核',signed?'先核对客户是否实际试用、出具评价及签订采购合同。样品交接不能证明成交。':'核对交易主体、签章、验收和付款条件。',customer.ref)
 }else risk(0,'未知','尚未定位客户试用或交易材料，建议补充样品反馈。')
 risk(2,ip?'复核':'未知',ip?'材料包含权属说明。请核实成果持有人、许可范围及权利限制。':'未定位权属证明，请补专利或成果归属文件。',ip?.ref)
 if(p.track==='II'||funds)risk(p.track==='II'?8:0,funds?'复核':'未知',funds?fundingGap(funds.t)+'核对建设期资金能否按期动用，检查出资和到账凭证。':'尚未定位资金安排或覆盖依据。',funds?.ref)
 if(!p.reg)risk(0,'未知','本地赛事样例未能用代码及全称确认企业身份。请核对登记证明，不能据此判断主体存在异常。')
 p.risks=risks;if(!p.manualGear)p.gear=group.picks.map(x=>x.id).join(' ')
 const primary=wrong[0],summary=primary?describeResult(primary):undecided.length?undecided.length+' 项缺少可比条件，需核对目标、单位或测试值':measures.length?`${measures.length} 个实测值中，${measures.filter(m=>m.ok).length} 个在范围内`:'先核对实测数据和目标'
 p.summary=summary;p.fresh=true
 p.overview=[usage?.t||p.name+'，申报领域为'+kind+'。',tech?.t?`申报材料记载 ${tech.t.replace(/^技术成熟度[：:｜\s]+/,'').replace(/[。.]$/,'')}。`:'成熟度待核。',summary+'。',primary?'建议先复测该项。':'',customer&&/已签收|收样|送样/.test(customer.t)?'已有送样或收样记录，仍需核实客户评价。':''].join('')
 p.task=[wrong.length?'复测超范围指标':'核验检测原件',group.blocks.length?'另行确认受限工艺':'核对工位与排期',!ip?'补权属证明':'复核权属',customer?'索取客户评价':'补客户验证材料'].join('，')+'。'
 p.why=(p.trl?'按申报信息暂列成熟度 '+p.trl+'。':'未能识别成熟度，请按样品阶段选择。')+'资格项需要经理人逐项复核，不能用设备匹配或单项测试代替。'
 p.plan=(group.picks.length?'根据材料推荐 '+group.picks.map(x=>x.id+' '+x.name).join('、')+'。':'没有找到足够的工位线索，请核对设备要求后手动关联。')+group.blocks.map(x=>x.id+' '+x.why+'。').join('')
 p.bench='对照试样尺寸、介质、环境和测试标准。当前以本项目目标为准，行业基准需技术专家确认。'
 p.hints=[/TRL|样件|样卷|试制/i,/权属|职务成果|专利|知识产权/,/财政资助|重复资助|政府补贴/,/真实性|真实承诺|签署承诺/,/投入.{0,8}月|转化意愿|核心成员|团队组成/,/可交付|实测|试样/,/产业化|实施主体/,/建设期|出资|预算/].map(re=>first(re)||null)
 return p
}


function statusFor(x){const id=identity(x.rows);return {...id,weight:[id.org,id.name,id.trl,id.lead].filter(Boolean).length}}
function newSource(i){
 const a=staged[i],d=statusFor(a)
 const old=db.pool.findIndex(p=>p.code&&p.code===d.code||p.org===d.org)
 const related=staged.map(statusFor).filter(x=>x.org&&x.org===d.org&&/^[A-Z0-9]{18}$/.test(x.code))
 const candidates=[...new Set(related.map(x=>x.code))]
 if(!d.code&&candidates.length===1)d.code=candidates[0]
 const suggested=d.name||a.file.name.replace(/\.[^.]+$/,'')
 const declaredFiles=staged.map(statusFor)
 const inputs=staged.map((z,j)=>{
 const data=declaredFiles[j],matched=(data.code&&data.code===d.code)||(data.org&&data.org===d.org)
 const conflict=(data.name&&d.name&&data.name!==d.name)||(data.code&&d.code&&data.code!==d.code)||(data.org&&d.org&&data.org!==d.org)
 const state=j===i?'主申报文件':conflict?'主体或项目名不同，请单独建档':matched?'匹配到同一主体':'请确认是否属于本项目'
 return `<label class="filetick"><input type="checkbox" name="partfile" value="${j}" ${j===i||matched&&!conflict?'checked':''} ${j===i||conflict?'disabled':''}><span>${e(z.file.name)}${sub(state+'　·　'+z.rows.length+' 条记录')}</span>${j!==i?btn('改作主件',`newSource(${j})`,'link'):chip('主件')}</label>`
 }).join('')
 modal('核对新申报',`<div class="intakegrid"><div><h3>本次归入的文件</h3>${inputs}<p class="fine">请核对主体。无对应关系的附件需要手动勾选。已勾选的文件将一起用于提取、核查和设备匹配。</p>`+
 detailsForFile(a)+`<h3>已有项目补件</h3>`+select('target','仅将主件作为既有项目的补件',[['-1','选择已有项目'],...db.pool.map((x,j)=>[j,x.id.slice(-3)+'　'+x.short])],old)+btn('转到补件复核',`existingExtra(${i})`)+`</div><div><h3>申报信息</h3>`+
 input('name','项目名称',suggested)+input('org','申报单位或团队',d.org)+input('code','信用代码或团队代号（可后补）',d.code,'text','')+input('lead','项目负责人（可后补）',d.lead,'text','')+
 select('trl','申报技术成熟度',[['0','未识别，暂不分轨'],...[1,2,3,4,5,6,7,8,9].map(n=>[n,'TRL '+n+(n===2||n===3?' · 早期验证':n===4||n===5?' · 中试放大':' · 需复核范围')])],d.trl||0)+input('who','受理人','项目经理人')+(window.staffManager?select('coordinator','内部跟进人',[window.staffManager],window.staffManager):input('coordinator','内部跟进人（可输入姓名，留空待分配）',center.me(),'text','maxlength="80" list="managers"')+'<datalist id="managers">'+center.people().map(n=>'<option value="'+e(n)+'"></option>').join('')+'</datalist>')+
 `<div class="verify-tip"><b>建档时核查企业</b>
 ${inDemo()||suiteAPI.state.contestOnly?'<p>赛事演示 · 只核对本地资料，关闭外部调用。</p>':`<label>材料来源<select name="sourceMode"><option value="contest">赛事 / 模拟材料 · 本地核查</option><option value="real">真实企业 · 自动调用企查查 MCP</option></select></label>
 <small>真实企业仅发送信用代码或企业全称。工商信息一致后自动查司法、专利，最多 3 次，可能扣积分。请确认已获授权。模拟材料不会外发。</small>`}
 ${candidates.length>1?'<p>识别到多个信用代码，请拆分核对后再提交。</p>':''}</div>`+
 `<label class="filetick"><input type="checkbox" name="local" ${suiteAPI.state.config?.remote?'disabled':suiteAPI.state.model?'checked':'disabled'}><span>同时用本机模型生成复核问题（云模型需在材料分析中手动运行）${sub(suiteAPI.state.model?'后台运行，先看自动摘要和原表对照。':'模型未连接，仍会生成摘要和规则核查。')}</span></label></div></div><div id="intakeStatus"></div>`,
 async(v,f)=>{
 const chosen=[i,...new FormData(f).getAll('partfile').map(Number).filter(j=>j!==i)]
 const incoming=chosen.map(j=>staged[j])
 if(db.pool.some(p=>p.org===v.org.trim()&&p.name===v.name.trim()))throw Error('同名项目已经建档。请使用左侧补件复核。')
 if(incoming.some(t=>t.file.size>25*1024*1024))throw Error('单份材料须在 25 MB 以内。')
 if(incoming.some(t=>db.pool.some(p=>p.extras.some(z=>z.sha&&z.sha===t.sha))))throw Error('这些材料中有已归档的原件。请检查已有项目或取消重复勾选。')
 const track=+v.trl>3?'II':+v.trl?'I':'待核'
 let p={coordinator:v.coordinator.trim(),name:v.name.trim(),org:v.org.trim(),short:v.org.trim().replace(/(?:有限责任公司|股份有限公司|有限公司)$/,'').slice(0,16)||v.org.trim(),code:v.code.trim().toUpperCase()||'待补充',lead:v.lead.trim()||'待补充',self:d.trl||'未识别',track,trl:+v.trl,q:Array(track==='II'?8:5).fill('?'),time:stamp(),source:'现场申报',verified:false,docs:[],extras:[],votes:[],history:[],feedback:'',bp:null}
 const submit=f.querySelector('button.primary'),msg=el('intakeStatus')
 if(submit.disabled)return false
 const lock=[...box.querySelectorAll('button,input,select')].filter(x=>!x.disabled)
 const prevent=ev=>ev.preventDefault()
 lock.forEach(x=>x.disabled=true)
 box.addEventListener('cancel',prevent)
 msg.setAttribute('role','status')
 saving++
 const practice=inDemo()
 try{
 await saveQueue
 if(saveError)throw Error('有其他更改尚未保存，请先处理保存提示。')
 for(const z of incoming){
 el('intakeStatus').textContent='正在归档 '+z.file.name
 const text=lineText(z.rows)
 if(text.length>800000)throw Error('文本过长，请拆分为较小的申报文件。')
 // Retrying the same submission reuses its uploaded originals.
 z.uploadId??=await storeOriginal(z.file,'')
 p.extras.push({upload:z.uploadId,name:z.file.name,sha:z.sha,time:stamp(),text,rows:z.rows})
 }
 analyzeFresh(p)
 audit(p,`${v.who} 受理 ${p.extras.length} 份原件，自动提取 ${p.measures.length} 个实测项，推荐 ${p.recommend.picks.length} 个工位。`)
 msg.textContent='正在保存项目，请稍候…'
 f.dataset.intakeKey??=crypto.randomUUID()
 if(v.local)p.modelPending=true
 await saveQueue
 if(saveError)throw Error('请先处理其他未保存的修改。')
 const saved=await suiteAPI.api('/project-intake',{project:p,practice,sourceMode:v.sourceMode||'contest',requestId:f.dataset.intakeKey},'')
 const next=practice?saved.data?.practice:saved.data
 const index=next?.pool?.findIndex(x=>x.id===saved.id&&x.intakeKey===f.dataset.intakeKey)
 if(!(index>=0)||!Number.isSafeInteger(saved.revision))throw Error('未收到建档回执，请重试核对。')
 Object.assign(workbooks,saved.data)
 managerState.revision=saved.revision
 db=practice?workbooks.practice:workbooks
 current=index;p=db.pool[index];scopeId=p.id;part=6;screen=5
 staged=staged.filter(z=>!incoming.includes(z))
 }catch(err){
 msg.setAttribute('role','alert')
 msg.textContent=(err instanceof TypeError||err instanceof SyntaxError?'网络连接中断，未能确认保存结果。':err.message+' ')+'表单和已上传附件保留在本页，可直接重试。'
 msg.style.color='#a63620'
 submit.textContent='重试建档'
 msg.scrollIntoView({block:'nearest'})
 return false
 }finally{
 saving--
 box.removeEventListener('cancel',prevent)
 lock.forEach(x=>x.disabled=false)
 }
 // Acknowledge the server record before rendering it or doing any scoped reads.
 box.close()
 render()
 toast('项目 '+p.id+' 已建档，已归入 '+p.extras.length+' 份材料。')
 if(v.local&&p.modelPending)autoCheck(p)
 scrollTo(0,0)
 return false
 },'建立档案并生成初筛',true)
}
function detailsForFile(a){return `<details><summary>查看主件文字与表格</summary><pre>${e(lineText(a.rows).slice(0,30000))}</pre></details>`}
function existingExtra(i){
 const j=Number(box.querySelector('[name=target]').value)
 if(j<0)return alert('请先选择补件所属的项目。')
 box.close();supplement(staged[i].file,db.pool[j])
}
function projectOriginalText(p){
 const limit=Math.floor(40500/p.extras.length)
 return p.extras.map(x=>x.name+'\n'+x.text.slice(0,limit)).join('\n').slice(0,42000)
}
async function autoCheck(p){
 await saveQueue
 const revision=p.extras.length
 try{
 if(saveError)throw Error('本机归档未完成。')
 const data=projectOriginalText(p)
 const response=await suiteAPI.api('/action',{action:'analysis',topicName:p.id+' '+p.name.slice(0,110),snippet:data},p.id)
 const state=await suiteAPI.api('/state',null,p.id)
 if(p.extras.length===revision)p.ai=state.memo.find(x=>x.id===response.id)
 }catch(error){p.modelError=error.message}
 finally{
 p.modelPending=false;save()
 if(scopeId===p.id&&screen===5&&part===6){
 const slot=el('aiProgress')
 if(slot)slot.outerHTML=freshModel(p)
 if(el('autoStatus'))el('autoStatus').textContent=modelLabel(p)
 }else if(scopeId===p.id&&screen===6&&!suiteAPI.busy){
 suiteAPI.show(0,navigation).catch(()=>{})
 }
 }
}
function modelLabel(p){
 return p.modelPending?'本机正在复核…':p.ai?.data?.items?.length?'查看本机追问 · '+p.ai.data.items.length+' 条 ↓':p.modelError?'本机复核未完成 ↓':'材料分析 ↓'
}
function freshModel(p){
 return `<div id="aiProgress"><h3>本机模型复核</h3>`+(p.ai?suiteAPI.analysisCard(p.ai):sub(p.modelPending?'正在后台分析，先核对上方指标。':p.modelError?'未完成 · '+e(p.modelError):'可在「材料分析」中追加核查。'))+(p.modelPending?'':btn('按方向继续追问','caseAI()'))+'</div>'
}
function localPanel(){return info('公开版不含企业底档。请另行核对主体、专利和资金凭证。')}
function equipmentPanel(p){
 const rec=p.recommend
 if(!rec.picks.length&&!rec.blocks.length)return info('暂未从材料中识别到设备需求。请到「设备与底档」手动选择工位。')
 return `<h3>为什么匹配这些设备</h3>`+tbl(['建议','工位与依据','使用限制'],[...rec.picks,...rec.blocks].map(x=>tr([chip(rec.blocks.includes(x)?'受限':x.id.startsWith('X')?'外协':'候选',rec.blocks.includes(x)?'red':x.id.startsWith('X')?'gold':'green'),e(x.id+' '+x.name)+sub(e(x.why))+evs(x.ref),e(x.limit)])).join(''))+small('根据当前材料与中心工位台账匹配。人工关联记录及排期见「设备与底档」。')
}


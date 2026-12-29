async function fileHash(f){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await f.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('')}
async function known(f){
 let sha=await fileHash(f)
 return Object.values(files).findIndex(x=>x.sha===sha)
}
async function readLines(f){const id=await known(f);return id<0?extractFile(f):byFile(id)}
const lineText=lines=>lines.map(([r,s])=>r+'　'+s).join('\n')
async function parseUpload(f){let lines=await readLines(f);if(!lines.length)throw Error('无可识别文字');return lineText(lines)}
function choose(cb,folder=false,accept='',multi=true){
 let a=$(folder?'folder':'pick');a.value='';a.accept=accept;a.multiple=multi
 a.onchange=async()=>{if(a.files.length)try{await cb([...a.files])}catch(err){alert(err.message)}}
 a.click()
}

function intake(){
 modal('导入项目材料',`<p>选择申报书和随附的检测记录、回执。系统会先识别主体，再由你确认哪些文件归入同一个项目。</p><div class="actions">${prime('选择一个或多个文件','choose(importBatch)')}${btn('选择文件夹','choose(importBatch,true)')}</div>`+
 (staged.length?btn('继续核对 '+staged.length+' 份材料','batchResult([],[],true)'):'')+info('支持带文字的 PDF、Word、PPT、Excel、CSV、TXT 等。扫描件需先转成文字。文件仅在这台电脑上处理。')+
 btn('载入演练项目','openDemo()'))
}
let staged=[]
async function importBatch(list){
 let ids=[],failed=[],seen=new Set();staged=[]
 const status=el('box')
 for(const f of list.filter(x=>!x.name.startsWith('.')&&!x.name.startsWith('~$'))){
 try{
 status.innerHTML=`<h2>正在读取申请材料</h2><p>${e(f.name)}</p>`
 if(f.size>25*1024*1024)throw Error('单份材料超过 25 MB')
 const sha=await fileHash(f)
 if(seen.has(sha)){failed.push(f.name+' · 同内容已跳过');continue}
 seen.add(sha)
 const id=-1
 if(id>=0){ids.push(id);continue}
 const stored=db.pool.find(p=>p.extras.some(x=>x.sha===sha))
 if(stored){failed.push(f.name+' · 已归入 '+stored.id);continue}
 const rows=await extractFile(f)
 staged.push({file:f,rows,sha})
 }catch(err){failed.push(f.name+' · '+err.message)}
 }
 staged.sort((a,b)=>statusFor(b).weight-statusFor(a).weight)
 if(staged.length&&!failed.length&&!ids.length)return newSource(0)
 batchResult(ids,failed,true)
}

function batchResult(ids,failed,fresh=false){
 if(!fresh)staged=[]
 let unique=[...new Set(ids)],s=unique.filter(i=>i<22)
 let items=db.pool.slice(0,6).map((p,i)=>{
 let match=p.docs.filter(x=>s.includes(x))
 return {p,i,match}
 }).filter(x=>x.match.length)
 db.batch=`本次识别 ${s.length} 份来件，关联 ${items.length} 项，其他底档 ${unique.length-s.length} 份，增量 ${staged.length} 份，失败 ${failed.length} 份。相同内容不重复建项。`
 save()
 modal('导入核对结果',info(e(db.batch))+tbl(['项目','已匹配 / 全档','状态'],items.map(({p,i,match})=>tr([link(p.id+' · '+p.short,`box.close();pick(${i})`),match.length+' / '+p.docs.length,match.length===p.docs.length?'齐备':'关联已有档案'])).join(''))+small('表中按提交文件统计，进入项目查看完整快照。')+(s.includes(3)?link('查看分项说明','view(3)'):'')+
 staged.map((x,i)=>`<div class="rule">${e(x.file.name)}　${link('作为主件建档',`newSource(${i})`)}</div>`).join('')+failed.map(x=>`<p>${e(x)}</p>`).join('')+`<div class="actions">${prime('进入初筛尽调','box.close();go(1)')}</div>`)
}
function reportFile(){choose(async ([f])=>{
 let id=-1
 if([108,109].includes(id))return applyStage(db.board.findIndex(x=>x.id.endsWith(id===108?'204':'206')),id)
 let s=await parseUpload(f),p=db.board.find(x=>s.includes(x.id))
 if(!p)throw Error('未找到在库编号，请检查阶段报告')
 const cuts=s.split('\n'),find=pat=>cuts.filter(t=>pat.test(t)).slice(0,6).join('\n')
 modal('核对阶段报告 · '+p.id,info('新报告按关键词定位候选段，请核对技术评审要求、指标与责任人后写入。')+`<details><summary>报告全文</summary><pre>${e(s)}</pre></details>`+area('tr','技术摘要',find(/技术验证|实测|中断|稳定性|未测/))+area('mr','市场摘要',find(/市场|客户|试用/))+input('task','下一步',p.task)+select('flag','状态',['正常','待协调','拟中止','卡点未解'],p.flag)+input('who','核对人'),async v=>{
 const upload=await storeOriginal(f);(p.reports??=[]).push({upload,name:f.name});p.tr=v.tr;p.mr=v.mr;p.task=v.task;p.flag=v.flag;p.tech=p.market='阶段报告已收';audit(p,`${v.who} 核对 ${f.name}`);filter=0
 },'写入台账')
},false,'.docx,.pdf,.txt',false)}



async function openDemo(){
 if(!allowSwitch())return
 const names=['01_水性阻隔膜项目BP.pptx','02_年度财务预测与生产底稿.xlsx','03_客户签收回执.txt','04_融资条款摘要.txt']
 const data=await Promise.all(names.map(async(name,i)=>{
 const res=await resource('/demo/'+i)
 return new File([await res.blob()],name)
 }))
 const hash=await fileHash(data[0])
 const match=db.pool.findIndex(p=>p.extras.some(x=>x.sha===hash))
 if(match!==-1)return pick(match,7)
 modal('演练项目',small('正在载入四份虚构材料…'))
 await importBatch(data)
}


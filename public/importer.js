
// Parse the same bytes for the case manager and for an authorized reviewer.
async function extractFile(file){
 const ext=file.name.split('.').pop().toLowerCase()
 const rows=[],push=(k,v)=>{const s=String(v||'').normalize('NFC').trim();if(s)rows.push([k,s])}
 const cells=(k,arr)=>{if(arr.some(x=>String(x).trim()))push(k,arr.map(x=>String(x).trim().replace(/\s+/g,' ')).join(' ｜ '))}
 if(['docx','pptx','xlsx'].includes(ext)){
 const archive=await JSZip.loadAsync(file)
 const xml=async key=>{
 const entry=archive.file(key)
 if(!entry)return null
 return new DOMParser().parseFromString(await entry.async('string'),'application/xml')
 }
 const nodes=(x,tag)=>x?Array.from(x.getElementsByTagNameNS('*',tag)):[]
 const txt=(x,t='t')=>nodes(x,t).map(a=>a.textContent).join('')
 if(ext==='xlsx'){
 const shared=nodes(await xml('xl/sharedStrings.xml'),'si').map(x=>txt(x)),wb=await xml('xl/workbook.xml')
 const sheetMap=Object.fromEntries(nodes(await xml('xl/_rels/workbook.xml.rels'),'Relationship').map(n=>[n.getAttribute('Id'),n.getAttribute('Target')]))
 const styles=await xml('xl/styles.xml'),fmts=Object.fromEntries(nodes(styles,'numFmt').map(n=>[n.getAttribute('numFmtId'),n.getAttribute('formatCode')]))
 const style=nodes(nodes(styles,'cellXfs')[0],'xf').map(n=>n.getAttribute('numFmtId'))
 for(const [j,t] of nodes(wb,'sheet').entries()){
 const xmlPath=sheetMap[t.getAttribute('r:id')]||'worksheets/sheet'+(j+1)+'.xml'
 const name=t.getAttribute('name')+(t.getAttribute('state')?.includes('idden')?'（隐藏）':'')
 for(const r of nodes(await xml(xmlPath.startsWith('/')?xmlPath.slice(1):'xl/'+xmlPath),'row')){
 const arr=[]
 for(const c of nodes(r,'c')){
 const col=(c.getAttribute('r')||'').replace(/\d/g,''),num=[...col].reduce((s,v)=>26*s+v.charCodeAt(0)-64,0)-1
 const k=c.getAttribute('t'),v=nodes(c,'v')[0]?.textContent,fmt=style[+(c.getAttribute('s')||0)]
 let val=k==='s'?shared[+v]:k==='inlineStr'?txt(c):v??(nodes(c,'f').length?'公式未缓存':'')
 if(v!=null&&v!==''&&(!k||k==='n')&&(['9','10'].includes(fmt)||fmts[fmt]?.includes('%')))val=+(+v*100).toFixed(8)+'%'
 if(num>255)continue
 while(arr.length<num)arr.push('')
 arr.push(val||'')
 }
 cells(name+' 行'+r.getAttribute('r'),arr)
 }}
 }else{
 const word=ext==='docx'
 const keys=Object.keys(archive.files).filter(k=>word?['word/document.xml','word/comments.xml'].includes(k):/^ppt\/(?:slides\/slide|notesSlides\/notesSlide)\d+\.xml$/.test(k)).sort((a,b)=>a.localeCompare(b,'en',{numeric:true}))
 for(const key of keys){
 const doc=await xml(key)
 if(key.includes('comments')){nodes(doc,'comment').forEach((x,i)=>push('批注 '+i,txt(x)));continue}
 let itemNo=key.match(/\d+/)?.[0]
 if(key.includes('notesSlides')){
 const rel=await xml('ppt/notesSlides/_rels/notesSlide'+itemNo+'.xml.rels')
 const slide=nodes(rel,'Relationship').find(n=>n.getAttribute('Type')?.endsWith('/slide'))?.getAttribute('Target')
 itemNo=slide?.match(/slide(\d+)\.xml/)?.[1]||itemNo
 }
 const label=word?'':(key.includes('notesSlides')?'备注 ':'幻灯片 ')+itemNo
 const tables=nodes(doc,'tbl')
 const done=new Set()
 for(const [i,p] of nodes(doc,'p').entries()){
 let table=p.parentElement
 while(table&&table.localName!=='tbl')table=table.parentElement
 if(table){
 if(!done.has(table)){
 done.add(table)
 nodes(table,'tr').forEach((tr,k)=>cells(label+'表'+(1+tables.indexOf(table))+' 行'+(k+1),nodes(tr,'tc').map(c=>txt(c))))
 for(const del of nodes(table,'del'))push('表格删除记录',txt(del,'delText'))
 }
 continue
 }
 const ref=label||'段 '+(i+1)
 push(ref,txt(p))
 if(word)for(const kind of ['del','ins'])for(const change of nodes(p,kind))push(ref+(kind==='del'?' · 删除 ':' · 插入 ')+change.getAttribute('w:id'),txt(change,kind==='del'?'delText':'t'))
 }
 }
 }
 }else if(ext==='pdf'){
 const pdf=await pdfLib.getDocument({data:await file.arrayBuffer(),isEvalSupported:false}).promise
 try{for(let i=1;i<=pdf.numPages;i++){
 const page=await pdf.getPage(i)
 let value='',last
 const flush=()=>{push('第 '+i+' 页',value);value='';last=null}
 for(const item of (await page.getTextContent()).items){
 if(!item.str.trim())continue
 if(last&&Math.abs(last.transform[5]-item.transform[5])>Math.max(4,item.height*.65))flush()
 const dx=last?item.transform[4]-last.transform[4]-last.width:0
 value+=(dx>Math.max(12,item.height*1.2)?' ｜ ':dx>1.5?' ':'')+item.str
 last=item
 }
 flush()
 }}finally{await pdf.destroy()}
 }else{
 if(!['txt','md','eml','csv','html','htm','json','log','xml'].includes(ext))throw Error('暂不支持该格式，请改用带文字的 PDF 或 Office 文件。')
 let text=await file.text()
 if(ext==='eml'){
 const [head,...body]=text.split(/\r?\n\r?\n/);text=body.join('\n\n')
 if(/encoding:\s*base64/i.test(head))text=new TextDecoder().decode(Uint8Array.from(atob(text.trim()),c=>c.charCodeAt(0)))
 }
 if(/^html?$/.test(ext))text=text.replace(/<(style|script)[^>]*>[\s\S]*?<\/\1>/gi,'').replace(/<[^>]*>/g,' ')
 text.split(/\r?\n/).forEach((line,i)=>ext==='csv'?cells('数据 行'+(i+1),csvCells(line)):push('行 '+(i+1),line))
 }
 if(!rows.length)throw Error('未找到可读取的文字。请检查扫描件或补充文字版。')
 return rows
}
function finiteSample(x){
 const m=String(x??'').normalize('NFKC').trim().match(/^([-+]?\d+(?:\.\d+)?)\s*(%|μm|mm|nm|MPa|g\/25mm|LMH|°C)?$/i)
 return m?{n:+m[1],u:m[2]||''}:null
}
function compareSample(limit,val){
 const goal=String(limit).normalize('NFKC').replace(/\s+/g,'').replace(/不低于|至少|不少于/g,'≥').replace(/不超过|至多|不高于/g,'≤')
 const num=finiteSample(val)
 if(!num)return null
 const bounds=goal.match(/^(-?\d+(?:\.\d+)?)(?:-|~|–|至|—)(-?\d+(?:\.\d+)?)(.*)$/)
 const tolerance=goal.match(/^(\d+(?:\.\d+)?)±(\d+(?:\.\d+)?)(.*)$/)
 const relation=goal.match(/^(>=|<=|>|<|≥|≤|=)(-?\d+(?:\.\d+)?)(.*)$/)
 const test=bounds||tolerance||relation
 if(!test||!/^(%|μm|mm|nm|MPa|g\/25mm|LMH|°C)?$/i.test(test[3])||num.u&&test[3]&&num.u!==test[3])return null
 const n=num.n,threshold=+test[2]
 if(bounds)return +bounds[1]<=threshold?n>=+bounds[1]&&n<=threshold:null
 if(tolerance)return Math.abs(n- +test[1])<=threshold+1e-10
 return ({'>':n>threshold,'<':n<threshold,'=':n===threshold,'>=':n>=threshold,'<=':n<=threshold,'≥':n>=threshold,'≤':n<=threshold})[test[1]]
}
function measureRows(rows){
 let schema=null,context='',out=[]
 const split=text=>text.split(/\s*[|｜\t]\s*/)
 for(const [i,[key,t]] of rows.entries()){
 const group=key.replace(/\s*行\s*\d+$/,'')
 if(group!==context||/删除|批注/.test(key)){schema=null;context=group}
 if(/删除|批注/.test(key))continue
 let arr=split(t)
 if(arr.length===1&&/\s+/.test(t))arr=t.trim().split(/\s{2,}/)
 const goal=arr.findIndex(s=>/^(?:目标|设计目标|技术要求|限值|判定标准|控制范围|合格标准|要求值)(?:值|上限|下限|范[围圍]|区间|要求|标准|指标)?(?:[（(][^()（）]+[)）])?$/.test(s.trim()))
 const name=arr.findIndex(s=>/指标|性能|测试项|检测项|参数|项目名称|测量项/.test(s))
 if(arr.length>2&&(goal>=0||name>=0)&&arr.some(x=>/实测|检测值|测量值|样品|样卷|批次|试样|测试结果|第.+[卷批]|^[A-Z]\d*$|^R\d+/i.test(x))){
 const sample=arr.findIndex(x=>/^(?:批次|批号|试样|样品|样卷|卷号|样本)(?:号|编号|名称|标识)?$/.test(x))
 const unit=arr.findIndex(x=>/单位/.test(x))
 const pos=name!==-1?name:0
 const measured=arr.some(x=>/实测|检测值|测量值|测试结果/.test(x))
 const columns=arr.map((v,j)=>j).filter(j=>![pos,unit,goal,sample].includes(j)&&/实测|检测值|测量值|样品|样卷|批次|试样|第.+[卷批]|测试结果|^[A-Z]\d*$|^R\d+/i.test(arr[j]))
 if(columns.length){schema={goal,name:pos,unit,headers:arr,columns,sample:measured?sample:-1};continue}
 }
 if(arr.length<2)schema=null
 if(schema&&arr.length>2){
 const {goal,name,unit,headers,columns,sample}=schema
 const metric=arr[name],target=arr[goal]||'未给出'
 if(!metric||!columns.some(j=>/\d/.test(arr[j]||'')))continue
 for(const j of columns){
 const u=(arr[unit]||metric.match(/[（(]([^()（）]+)[）)]$/)?.[1]||'').normalize('NFKC')
 const a=arr[j]||'缺测',shownMetric=metric+(unit>=0&&arr[unit]?'（'+arr[unit]+'）':'')
 const incompatible=u&&[a,target].some(v=>{const m=v.normalize('NFKC').match(/\d\s*(%|μm|mm|nm|MPa|g\/25mm|LMH|°C)$/i);return m&&m[1]!==u})
 out.push({metric:shownMetric,target,sample:arr[sample]||headers[j],value:a,ok:incompatible?null:compareSample(target,a),i,key})
 }
 }else{
 for(const s of t.split(/[。；;]/)){
 const m=s.match(/([\u4e00-\u9fffA-Za-z]{2,14})[：:\s]*(?:目标值?|要求|限值|标准)\s*[为：:]?\s*((?:≥|≤|>=|<=|>|<|不超过|不低于|不高于)?\s*\d+(?:\.\d+)?(?:\s*[-–~至]\s*\d+(?:\.\d+)?)?\s*(?:%|％|μm|mm|nm|MPa|LMH)?)\s*[,，、 ]*(?:实测值?|检测值|测得|实际值?)\s*[为：:]?\s*(\d+(?:\.\d+)?\s*(?:%|％|μm|mm|nm|MPa|LMH)?)/)
 if(m)out.push({metric:m[1],target:m[2].trim(),sample:'实测',value:m[3].trim(),ok:compareSample(m[2],m[3]),i,key})
 }
 }
 }
 // Some applicants provide a measured line followed by a target line without a comparator.
 if(!out.length){
 const single=rows.map(([key,t],i)=>({key,t,i,m:t.match(/^(实测值?|目标值?|检测值)[：:｜\s]+.*?([\u4e00-\u9fff]{2,12})\s*([≤≥]?\s*\d+(?:\.\d+)?)\s*(%|％|μm|nm|mm|MPa|LMH|L\/\([^)]+\))\s*[，。]?$/)})).filter(v=>v.m)
 for(const {key,i,m} of single.filter(v=>!v.m[1].startsWith('目标'))){
 const goals=single.filter(v=>v.m[1].startsWith('目标')&&v.m[2]===m[2]&&v.m[4]===m[4])
 if(goals.length!==1)continue
 const target=goals[0].m[3].trim()
 out.push({metric:m[2]+'（'+m[4]+'）',sample:'实测',target,value:m[3].trim(),ok:compareSample(target,m[3].trim()),i,key,goalIndex:goals[0].i})
 }
 }
 return out
}
function metricsView(measures,source){
 const escape=sf=>safe(sf)
 if(!measures?.length)return ''
 return `<div class="measurebox"><h3>目标与实测对照</h3><div class="scroll"><table><thead><tr><th>指标</th><th>样品</th><th>目标</th><th>实测</th><th>对照结果</th>${source?'<th>依据</th>':''}</tr></thead><tbody>${measures.map(m=>`<tr class="${m.ok===false?'miss':''}"><td>${escape(m.metric)}</td><td>${escape(m.sample)}</td><td>${escape(m.target)}</td><td>${escape(m.value)}</td><td><span class="chip ${m.ok===false?'red':m.ok?'green':'gray'}">${m.ok===false?'超出范围':m.ok?'范围内':'待核对'}</span></td>${source?'<td>'+source(m)+'</td>':''}</tr>`).join('')}</tbody></table></div></div>`
}


async function inspectAssigned(root,role,items){
 const place=root.querySelector('.assignedInsight')
 if(!place)return
 const interest={
  技术:['工艺与测试',/工艺|测试条件|试制|样卷|检测方法|实测/],
  产业:['客户与量产',/签收|试用|采购|订单|验收|需求方|量产|产能|客户|收样|送样/],
  投资:['资金与权属',/资金|权属|出资|收入|股东|专利|融资|预算|成果|投资/]
 }[role]
 const out=[],granted=[]
 for(const item of items){
 const [kind,id]=item.key.split(':')
 if(!['doc','extra'].includes(kind))continue
 if(!place.isConnected)return
 try{
 const res=await resource('/'+(kind==='extra'?'original':'file')+'/'+id)
 const rows=await extractFile(new File([await res.blob()],item.name))
 granted.push({name:item.name,rows,kind,id})
 const notes=rows.filter(([k,t])=>!/批注|删除/.test(k)&&interest[1].test(t)&&t.length>=9).slice(0,5)
 const table=role==='技术'?metricsView(measureRows(rows)):'' 
 if(notes.length||table)out.push(`<div class="reviewFacts"><b>${safe(item.name)}</b>`+notes.map(([k,t])=>`<p><small>${safe(k)}</small>${safe(t.slice(0,300))}</p>`).join('')+table+'</div>')
 }catch{out.push('<p>'+safe(item.name)+' 暂不能自动解析，请查看原件。</p>')}
 }
 if(granted.length&&role!=='技术'){
 const report=crossAudit(granted).filter(c=>role==='产业'?c.area==='客户':c.area!=='客户')
 if(report.length)out.unshift(crossView(report,r=>{
 const f=granted[r.doc],addr='/'+(f.kind==='extra'?'original':'file')+'/'+Number(f.id)
 return `<button type="button" class="evi" data-name="${safe(f.name)}" data-key="${safe(r.key)}" data-text="${safe(f.rows[r.idx][1])}" onclick="previewExtra('${addr}',this.dataset.name,[this.dataset.key,this.dataset.text])">${safe(f.name)} · ${safe(r.key)} ↗</button>`
 }))
 }
 place.innerHTML='<h3>'+interest[0]+' · 所选原件摘录</h3>'+(out.join('')||'所选材料里没有找到直接依据，请核对原文。')
}


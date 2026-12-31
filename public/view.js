
const el=id=>document.getElementById(id)
const safe=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
if(location.hash.length>1){sessionStorage.setItem('access',location.hash.slice(1));history.replaceState(null,'','/')}
async function resource(url,project=scopeId){
 const res=await fetch(url,{headers:{...(project?{'X-Project':project}:{}),Authorization:'Bearer '+sessionStorage.getItem('access')}})
 if(!res.ok)throw Error((await res.json()).error||'未获得此资料的阅读权限')
 return res
}
function fileSave(data,name){
 let a=document.createElement('a');a.href=URL.createObjectURL(data);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
let opened,zoom=1,reading=0,seq=0
const srcName=i=>files[i].path.split('/').pop()
const docTitle=i=>window.documentNames?.[i]||srcName(i).replace(/\.\w+$/,'').slice(0,23)
function letter(n){return n>=26?letter(Math.floor(n/26)-1)+String.fromCharCode(65+n%26):String.fromCharCode(65+n)}
function gridDoc(rows,head,focus){
 const width=Math.max(...rows.map(t=>t[1].length))
 return `<div class="sheetpane"><table><thead><tr><th>行</th>${Array.from({length:width},(_,j)=>`<th>${letter(j)}</th>`).join('')}</tr></thead><tbody>${rows.map(([k,v])=>`<tr class="${k===focus?'focusrow':''} ${head.includes(k)?'headrow':''}"><th>${safe(k)}</th>${v.map(x=>`<td>${safe(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
}
function sheetTab(n){
 const v=opened,g=v.g[n],lines=g.rows.map(([k,t])=>[k.split('!').pop().match(/\d+/)?.[0]||k,t.split(' ｜ ')])
 const header=lines.find(x=>x[1].filter(a=>a.trim()).length>=3)
 el('reading').innerHTML=`<div class="tabs">${v.g.map((z,i)=>`<button class="${n===i?'active':''}" onclick="sheetTab(${i})">${safe(z.name)}${v.id===8&&i===3?' · 原表隐藏':''}</button>`).join('')}</div>`+gridDoc(lines,[header?.[0]],v.key?.startsWith(g.name+'!')?v.key.split('!').pop().match(/\d+/)?.[0]:'')
 const tr=el('reading').querySelector('.focusrow')
 if(tr)tr.closest('.sheetpane').scrollTop=Math.max(0,tr.offsetTop-160)
}
async function pdfPage(n,z=zoom){
 const v=opened,rc=++reading
 if(!v?.pdf)return
 const pg=Math.max(1,Math.min(v.pdf.numPages,n));v.pg=pg;zoom=Math.min(2.5,Math.max(.6,z))
 el('rbar').innerHTML=`<button onclick="pdfPage(${pg-1})" ${pg<=1?'disabled':''}>上一页</button> <label><input type="number" min="1" max="${v.pdf.numPages}" value="${pg}" onchange="pdfPage(+this.value)"> / ${v.pdf.numPages} 页</label> <button onclick="pdfPage(${pg+1})" ${pg===v.pdf.numPages?'disabled':''}>下一页</button><button onclick="pdfPage(${pg},zoom-.2)">缩小</button>${Math.round(zoom*100)}%<button onclick="pdfPage(${pg},zoom+.2)">放大</button>`
 const page=await v.pdf.getPage(pg)
 if(rc!==reading||v!==opened)return
 const cn=document.createElement('canvas'),w=Math.round(Math.min(1050,Math.max(300,el('reading').clientWidth-30))*zoom),vp=page.getViewport({scale:1.55*w/page.getViewport({scale:1}).width})
 cn.width=Math.round(vp.width);cn.height=Math.round(vp.height);cn.style.width=w+'px'
 await page.render({viewport:vp,canvasContext:cn.getContext('2d')}).promise
 if(rc===reading&&opened===v){el('reading').replaceChildren(cn);el('reading').scrollTop=0}
}
async function readOriginal(id,k='',pageNo=0){
 const r=el('reader'),f=files[id]
 if(!f)return
 const name=srcName(id),ext=name.split('.').pop().toLowerCase(),rows=Object.entries(f.rows),pid=++seq
 if(opened?.pdf)opened.pdf.destroy().catch(()=>{})
 opened={id,key:k,name};zoom=1
 const quote=k&&f.rows[k]
 r.innerHTML=`<div class="rdhead row"><div><b>${safe(name)}</b><small>${safe(k||'原始档案')}　·　${['docx','pptx'].includes(ext)?'版式预览，修订和备注请对照摘录与原件':ext==='xlsx'?'按原工作表显示，完整格式与公式见原件':ext==='html'?'模拟网页的静态阅读版，链接和脚本已停用':'本机资料'}</small></div><div class="push row"><button onclick="downloadRaw(${id})">下载原件 ↓</button><button onclick="reader.close()">关闭 ×</button></div></div>`+
 (quote?`<details class="readerQuote" ${quote.length<440&&ext!=='xlsx'?'open':''}><summary>查看定位摘录　${safe(k)}</summary><pre>${safe(quote)}</pre></details>`:'')+`<div id="rbar" class="row"></div><div id="reading">正在打开原件…</div>`
 if(!r.open)r.showModal()
 try{
 if(['docx','pptx','pdf'].includes(ext)){
 const data=await (await resource('/read/'+id)).arrayBuffer()
 if(pid!==seq)return
 const doc=await pdfLib.getDocument({data,isEvalSupported:false}).promise
 if(pid!==seq){doc.destroy();return}
 opened.pdf=doc

 if(ext==='docx'&&k&&quote&&doc.numPages>1){
   const clean=x=>x.replace(/[^\u4e00-\u9fff0-9A-Za-z]/g,'')
   const s=clean(quote).slice(0,12)
   if(s.length>=4)for(let n=1;n<=doc.numPages;n++){
    const text=(await (await doc.getPage(n)).getTextContent()).items.map(x=>x.str).join('')
    if(pid!==seq)return
    if(clean(text).includes(s)){pageNo=n;break}
   }
 }

 const found=k.match(/(?:幻灯片|备注|第)\s*(\d+)/)
 await pdfPage(pageNo||+(found?.[1]||1))
 }else if(ext==='xlsx'){
 const sheets=[...new Set(rows.map(([key])=>key.split('!')[0]))]
 opened.g=sheets.map(name=>({name,rows:rows.filter(([key])=>key.startsWith(name+'!'))}))
 sheetTab(Math.max(0,sheets.findIndex(x=>k.startsWith(x+'!'))))
 }else if(ext==='html'){
 const data=await (await resource('/raw/'+id)).text()
 if(pid===seq)renderSnapshot(data,k,quote)
 }else if(['log','xml','json'].includes(ext)){
 const lines=(await (await resource('/raw/'+id)).text()).split(/\r?\n/)
 if(pid!==seq)return
 el('reading').innerHTML='<div class="logview">'+lines.map((v,i)=>'<div class="'+(k==='行'+(i+1)?'focusrow':'')+'"><small>'+(i+1)+'</small><code>'+safe(v)+'</code></div>').join('')+'</div>'
 el('reading').querySelector('.focusrow')?.scrollIntoView({block:'center'})
 }else if(ext==='csv'){
 const lines=rows.map(([key,s])=>[key,csvCells(s)]);el('reading').innerHTML=gridDoc(lines,[lines[0][0]],k)
 const tr=el('reading').querySelector('.focusrow');if(tr)tr.scrollIntoView({block:'center'})
 }else{
 el('reading').innerHTML=`<div class="papertext">${rows.map(([key,s])=>`<div ${key===k?'class="focusrow"':''}><small>${safe(key)}</small>${safe(s)}</div>`).join('')}</div>`
 el('reading').querySelector('.focusrow')?.scrollIntoView({block:'center'})
 }
 }catch(err){if(pid===seq)el('reading').innerHTML='预览未加载，可下载原件。'+safe(err.message)}
}
async function downloadRaw(i){try{fileSave(await (await resource('/raw/'+i)).blob(),srcName(i))}catch(err){alert(err.message)}}
el('reader').onclose=()=>{seq++;if(opened?.pdf)opened.pdf.destroy().catch(()=>{});opened=null;el('reader').innerHTML=''}
function sourceLink(id,key='',name='',page=0){
 const n=Object.keys(files[id].rows).indexOf(key)
 return `<button type="button" class="evi" onclick="readOriginal(${id},Object.keys(files[${id}].rows)[${n}],${page})">${safe(name||docTitle(id))} ↗</button>`
}


async function storeOriginal(file,project=scopeId){
 const result=await fetch('/original',{method:'POST',headers:{...(project?{'X-Project':project}:{}),Authorization:'Bearer '+sessionStorage.getItem('access')},body:file})
 const x=await result.json()
 if(!result.ok)throw Error(x.error)
 return x.id
}
function openExtra(n,i){const x=db.pool[n].extras[i];return previewExtra('/original/'+x.upload,x.name)}
async function previewExtra(addr,name,mark,project=scopeId){
 const r=el('reader'),pid=++seq
 opened={name};zoom=1
 r.innerHTML=`<div class="rdhead row"><div><b>${safe(name)}</b><small>项目原件　·　Office 文件提供文字和数据预览，版式见下载原件</small></div><div class="push row"><button id="getextra" disabled>下载原件 ↓</button><button onclick="reader.close()">关闭 ×</button></div></div><div id="rbar" class="row"></div><div id="reading">正在打开…</div>`
 if(!r.open)r.showModal()
 try{
 const f=new File([await (await resource(addr,project)).blob()],name)
 if(seq!==pid)return
 el('getextra').disabled=false;el('getextra').onclick=()=>fileSave(f,name)
 if(/\.pdf$/i.test(name)){
 const pdf=await pdfLib.getDocument({data:await f.arrayBuffer(),isEvalSupported:false}).promise
 if(seq!==pid){pdf.destroy();return}
 opened.pdf=pdf
 return await pdfPage(+(mark?.[0]?.match(/第\s*(\d+)/)?.[1]||1))
 }
 const lines=await extractFile(f)
 if(seq!==pid)return

 if(/\.xlsx$|\.csv$/i.test(name)){
 const groups=new Map()
 for(const [k,v] of lines){
 const [sheet,idx]=k.split(/ 行(?=\d+$)/)
 if(!groups.has(sheet))groups.set(sheet,[])
 groups.get(sheet).push([sheet+'!'+idx,v])
 }
 opened.g=Array.from(groups,([name,rows])=>({name,rows}))
 opened.key=mark?.[0]?.replace(/ 行(?=\d+$)/,'!')
 sheetTab(Math.max(0,opened.g.findIndex(g=>opened.key?.startsWith(g.name+'!'))))
 }else{
 const content=[]
 for(let i=0;i<lines.length;i++){
 const [k,t]=lines[i],table=k.match(/^(.*表\d+) 行\d+$/)
 if(table){
 const cells=[]
 while(i<lines.length&&lines[i][0].startsWith(table[1]+' 行')){
 const [key,v]=lines[i];cells.push(`<tr class="${key===mark?.[0]?'focusrow':''}">${v.split(' ｜ ').map(s=>`<td>${safe(s)}</td>`).join('')}</tr>`)
 i++
 }
 i--
 content.push(`<div class="scroll"><table class="nativeDoc"><tbody>${cells.join('')}</tbody></table></div>`)
 }else{
 const highlight=k===mark?.[0]&&t===mark?.[1]
 content.push(`<p class="${highlight?'focusrow':''}">${/幻灯片|备注|批注|删除/.test(k)?'<small>'+safe(k)+'</small>':''}${safe(t)}</p>`)
 }
 }
 el('reading').innerHTML=`<div class="papertext">${content.join('')}</div>`
 el('reading').querySelector('.focusrow')?.scrollIntoView({block:'center'})
 }

 }catch(e){if(pid===seq)el('reading').textContent='预览未能加载，可以下载原件。'+e.message}
}


function renderSnapshot(raw,key,quote){
 const tree=new DOMParser().parseFromString(raw,'text/html')
 const container=document.createElement('div');container.className='htmlpage'
 const tags=new Set('MAIN SECTION HEADER ARTICLE DIV P BR B EM STRONG H1 H2 H3 H4 SPAN A TR TD TH THEAD TBODY TFOOT TABLE UL OL LI SMALL CAPTION HR DL DT DD TIME I'.split(' '))
 const norm=x=>String(x||'').replace(/\s/g,'')
 let target
 function copy(node){
  if(node.nodeType===3)return document.createTextNode(node.textContent)
  if(!tags.has(node.tagName))return document.createTextNode('')
  const n=document.createElement(node.tagName==='A'?'span':node.tagName)
  for(const k of ['colspan','rowspan'])if(node.getAttribute(k))n.setAttribute(k,Math.min(50,+node.getAttribute(k)||1))
  for(const c of node.childNodes)n.appendChild(copy(c))
  if(!target&&quote&&norm(n.textContent).includes(norm(quote).slice(0,45)))target=n
  return n
 }
 for(const child of tree.body.childNodes)container.appendChild(copy(child))
 el('reading').replaceChildren(container)
 if(target){target.classList.add('focusrow');target.scrollIntoView({block:'center'})}
}
function csvCells(str){
 const out=[];let s='',quoted=false
 for(let i=0;i<str.length;i++){
 const c=str[i]
 if(c==='"'){if(quoted&&str[i+1]==='"'){s+='"';i++}else quoted=!quoted}
 else if(c===','&&!quoted){out.push(s);s=''}else s+=c
 }
 out.push(s);return out
}


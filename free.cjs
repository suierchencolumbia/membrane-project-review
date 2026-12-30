
'use strict'
const {error}=require('./connectors.cjs')
const names={entity:'GLEIF · 法人登记',stock:'深交所 · 公司概况',legal:'东方财富 · 上市公司公告',patent:'Europe PMC · 专利题录'}
const compact=n=>String(n||'').normalize('NFKC').replace(/\s+/g,'').toUpperCase()
const arg=(value,max)=>{if(typeof value!=='string'||value.trim().length>max||/[\u0000-\u001f]/.test(value))throw error('请检查查询条件');return value.trim()}
async function get(url){
 const res=await fetch(url,{signal:AbortSignal.timeout(12000),redirect:'error',headers:{Accept:'application/json'}})
 if(!res.ok)throw error('服务暂不可用')
 return res.json()
}
async function entity(name){
 const url=new URL('https://api.gleif.org/api/v1/lei-records')
 url.search=new URLSearchParams({'filter[entity.legalName]':name,'page[size]':'8'})
 const data=await get(url)
 const rows=data.data.map(({attributes:a})=>({title:a.entity.legalName.name,登记号:a.entity.registeredAs||'未披露',登记地:a.entity.jurisdiction,注册地址:[a.entity.legalAddress?.city,...(a.entity.legalAddress?.addressLines||[])].filter(Boolean).join(' '),LEI:a.lei,编码状态:a.registration.status,更新:a.registration.lastUpdateDate,url:'https://search.gleif.org/#/record/'+encodeURIComponent(a.lei)}))
 return {rows,note:'LEI 仅覆盖部分法人。编码状态和工商存续状态需分别核对。'}
}
async function stock(code){
 const url='https://www.szse.cn/api/report/index/companyGeneralization?secCode='+code
 const r=await get(url),x=r.data
 if(!x?.gsqc||x.agdm!==code)throw error('未获得匹配的公司档案')
 return {rows:[{title:x.gsqc,证券代码:x.agdm,简称:x.agjc,上市日期:x.agssrq,注册地:x.zcdz,行业:x.sshymc,url}],note:'深交所公开公司档案，仅支持深市 A 股。'}
}
async function legal(code){
 const r=await get('https://np-anotice-stock.eastmoney.com/api/security/ann?sr=-1&page_size=100&page_index=1&ann_type=A&stock_list='+code)
 if(!Array.isArray(r.data?.list))throw error('公告源异常')
 const all=r.data.list.filter(x=>x.codes?.some(y=>y.stock_code===code))
 const subject=all[0]?.codes.find(y=>y.stock_code===code)?.short_name
 const rows=all.filter(x=>/诉讼|仲裁|执行|司法|法院|裁定|判决|起诉|侵权|知识产权|专利|商标|冻结/.test(x.title+' '+(x.columns||[]).map(c=>c.column_name).join(' '))).slice(0,15).map(x=>({title:x.title,证券代码:code,公告日期:x.notice_date?.slice(0,10),分类:x.columns?.map(c=>c.column_name).join('、'),url:'https://data.eastmoney.com/notices/detail/'+code+'/'+encodeURIComponent(x.art_code)+'.html'}))
 return {rows,note:(subject?subject+' · ':'')+'对照该代码最近 '+all.length+' 条可用公告的标题和分类，最多列出 15 项。仅为披露线索，不覆盖全部司法案件或专利。'}
}
async function patent(q){
 const n=compact(q),isId=/^[A-Z]{2}\d{5,14}[A-Z]?\d?$/.test(n)
 if(!isId&&!/^[\p{L}0-9 -]{2,80}$/u.test(q))throw error('请输入公开专利号或标题词')
 const expr=isId?'EXT_ID:'+n.replace(/([0-9])[A-Z]\d?$/,'$1'):'TITLE:"'+q+'"'
 const url='https://www.ebi.ac.uk/europepmc/webservices/rest/search?'+new URLSearchParams({query:'SRC:PAT AND '+expr,format:'json',pageSize:'8'})
 const data=await get(url)
 return {rows:data.resultList.result.filter(x=>x.source==='PAT').map(x=>({title:x.title,专利号:x.id,发明人:x.authorString,年份:x.pubYear,url:'https://europepmc.org/article/PAT/'+encodeURIComponent(x.id)})),note:'生命科学相关专利题录，中文和国内覆盖有限。优先使用公开号或英文标题词。无法据此认定专利归属或有效性。'}
}
async function lookup(b){
 const name=arg(b.name||'',160),code=arg(b.code||'',6),pat=arg(b.pat||'',80),tasks=[]
 if(code&&!/^\d{6}$/.test(code))throw error('证券代码应为 6 位数字')
 if(name)tasks.push(['entity',name,entity])
 if(/^[03]/.test(code))tasks.push(['stock',code,stock])
 if(code)tasks.push(['legal',code,legal])
 if(pat)tasks.push(['patent',pat,patent])
 if(!tasks.length)throw error('请至少填写一项公开查询条件')
 const sources=await Promise.all(tasks.map(async([key,term,fn])=>{
  const base={key,source:names[key],term}
  try{
   const {rows,note}=await fn(term)
   return {...base,rows,note,status:rows.length?'返回候选':'未匹配'}
  }catch{return {...base,status:'查询未完成',rows:[],note:'请检查公开检索词与服务可用性，当前无法得出结论。'}}
 }))
 return {name:name||code||pat,args:{name,code,pat},sources}
}
function compare(x,p){
 const alerts=[]
 for(const source of x.sources){
  for(const row of source.rows){
   if(!['entity','stock'].includes(source.key))continue
   const org=compact(p?.org),credit=compact(p?.code)
   if(org&&org!==compact(row.title))alerts.push('候选主体“'+row.title+'”与项目申报单位不同，请核对是否是关联方、客户或同名企业。')
   if(org===compact(row.title)&&source.key==='entity'&&/^[0-9A-Z]{18}$/.test(credit)&&/^[0-9A-Z]{18}$/.test(compact(row.登记号)))alerts.push(credit===compact(row.登记号)?'申报单位名称与登记号均匹配。请再核对登记机关原件。':'申报名一致但登记号不符，需核实主体。')
  }
 }
 return [...new Set(alerts)].slice(0,3)
}
const tool={name:'public_records',description:'按公开公司全称、6位A股代码或专利公开号查免费公开线索，仅提交公开检索条件，不传档案。',inputSchema:{type:'object',properties:{name:{type:'string',maxLength:160},code:{type:'string',maxLength:6},pat:{type:'string',maxLength:80}},additionalProperties:false}}
module.exports={lookup,compare,tool}


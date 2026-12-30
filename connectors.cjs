'use strict'
const fs=require('node:fs'), path=require('node:path')
const modelHosts={ollama:'http://127.0.0.1:11439',ollamaDefault:'http://127.0.0.1:11434',deepseek:'https://api.deepseek.com/v1',bailian:'https://dashscope.aliyuncs.com/compatible-mode/v1',openai:'https://api.openai.com/v1'}
if(process.env.MJ_MODEL_BASE&&/^https:\/\/[a-z0-9.-]+(:\d+)?(\/[\w.-]+)*$/i.test(process.env.MJ_MODEL_BASE))modelHosts.enterprise=process.env.MJ_MODEL_BASE
const error=(message,status=400)=>Object.assign(new Error(message),{status})
const isLocal=p=>p==='ollama'||p==='ollamaDefault'
function settings(dir){
 const file=path.join(dir,'integrations.json')
 const read=()=>fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):{provider:'ollama',model:'qwen3:4b-instruct'}
 const status=()=>{const c=read();return {provider:c.provider,model:c.model,hosts:modelHosts,remote:!isLocal(c.provider),modelKey:!!c.modelKey}}
 function write(b){
  const c=read()
  const key=t=>{t=String(t||'').trim().replace(/^Bearer\s+/i,'');if(!/^[!-~]{5,2048}$/.test(t))throw error('请检查密钥格式');return t}
  if(b.part==='model'){
   if(!Object.hasOwn(modelHosts,b.provider)||!/^[-\w.:/]{1,120}$/.test(b.model))throw error('请核对服务及模型名')
   c.modelKey=isLocal(b.provider)?'':b.key?key(b.key):c.provider===b.provider?c.modelKey:''
   if(!isLocal(b.provider)&&(!c.modelKey||!b.consent))throw error('请填写对应平台密钥，并确认允许传输选定片段')
   c.provider=b.provider;c.model=b.model
  }else throw error('未知设置')
  fs.writeFileSync(file+'.tmp',JSON.stringify(c),{mode:0o600});fs.renameSync(file+'.tmp',file)
  return status()
 }
 async function available(){
  const c=read()
  if(!isLocal(c.provider))return Boolean(c.modelKey)
  try{const r=await fetch(modelHosts[c.provider]+'/api/tags',{redirect:'error',signal:AbortSignal.timeout(1800)});return (await r.json()).models.some(x=>x.name===c.model||x.name===c.model+':latest')}catch{return false}
 }
 async function ask(messages,form,approved){
  const c=read(),local=isLocal(c.provider)
  if(!local&&approved!==c.provider+'/'+c.model)throw error('请先确认本次分析的数据发送范围')
  const opts=local?{format:form,keep_alive:'5m',options:{num_ctx:8192,num_predict:900,temperature:0,seed:11}}:{response_format:{type:'json_object'},temperature:0,max_tokens:1500}
  const r=await fetch(modelHosts[c.provider]+(local?'/api/chat':'/chat/completions'),{method:'POST',redirect:'error',headers:{'content-type':'application/json',...(!local?{Authorization:'Bearer '+c.modelKey}:{})},body:JSON.stringify({model:c.model,stream:false,messages,...opts}),signal:AbortSignal.timeout(150000)})
  if(!r.ok)throw error('模型调用失败，HTTP '+r.status+'，请检查密钥、额度与模型名')
  const data=await r.json()
  return {model:c.model,content:local?data.message?.content:data.choices?.[0]?.message?.content}
 }
 return {read,status,write,available,ask}
}
module.exports={settings,error}

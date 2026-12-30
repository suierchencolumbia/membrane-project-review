'use strict'
// Decrypt the two authenticated archives into a new, private directory.
// No input from an extraction path or the key is sent over the network.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),c=require('node:crypto'),{execFileSync}=require('node:child_process')
process.umask(0o077)
const [out,explicit]=process.argv.slice(2)
if(!out)throw Error('用法：node restore-backup.cjs <全新的输出目录> [密钥文件路径]')
const keyfile=explicit||path.join(os.homedir(),'Library','Application Support','先进膜材概念验证中心-V10','膜材项目赛事备份-20261230.key')
if(!fs.existsSync(keyfile))throw Error('请提供独立保存的备份密钥文件。')
const key=fs.readFileSync(keyfile)
const dest=path.resolve(out)
if(dest===__dirname||dest.startsWith(__dirname+path.sep))throw Error('请将恢复目录放在仓库以外。')
if(fs.existsSync(dest))throw Error('请选择一个不存在的目录，避免覆盖原有工作。')
const buffers=[]
for(const name of ['dataset','workbench']){
 const folder=path.join(__dirname,'backup',name)
 const parts=fs.readdirSync(folder).filter(f=>/^\d{3}\.bin$/.test(f)).sort()
 const raw=Buffer.concat(parts.map(f=>fs.readFileSync(path.join(folder,f))))
 const dec=c.createDecipheriv('aes-256-gcm',key,raw.subarray(0,12))
 dec.setAAD(Buffer.from('membrane-v1/'+name))
 dec.setAuthTag(raw.subarray(-16))
 try{buffers.push(Buffer.concat([dec.update(raw.subarray(12,-16)),dec.final()]))}
 catch{throw Error('备份校验失败，请检查密钥与文件完整性。')}
}
fs.mkdirSync(dest,{mode:0o700})
for(const buf of buffers)execFileSync('tar',['-xzf','-','-C',dest],{input:buf})
const src=path.join(dest,'workbench'),root=path.join(dest,fs.readdirSync(dest).find(f=>f.endsWith('选手测试数据包')))
const docs=JSON.parse(fs.readFileSync(path.join(src,'data.js'),'utf8').slice(12,-1))
const base=path.join(src,'sources')
fs.mkdirSync(base,{recursive:true})
for(const [id,f] of Object.entries(docs)){
 const original=path.resolve(root,f.path)
 if(!original.startsWith(root+path.sep)||!/^\d+$/.test(id))throw Error('文件路径有误')
 const raw=fs.readFileSync(original)
 if(c.createHash('sha256').update(raw).digest('hex')!==f.sha)throw Error('原件校验失败 '+id)
 fs.writeFileSync(path.join(base,id+path.extname(f.path)),raw,{mode:0o600})
}
console.log('已校验并恢复 '+Object.keys(docs).length+' 份原件。独立工作台位于 '+src+' 。首次使用请指定新的 MJ_DIR。')

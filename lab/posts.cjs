// The offline build and the writing room share one Markdown reader. Only
// YAML front matter is interpreted, never executable gray-matter engines.
const fs = require('node:fs')
const path = require('node:path')
const yaml = require('yaml')
const md = require('./manuscript.cjs')
const {createHash} = require('node:crypto')
const digest = value => createHash('sha256').update(value).digest('hex')
const postId = file => digest(file.normalize('NFC')).slice(0,24)
const mediaName = /^[a-f0-9]{64}\.(png|jpg|webp|gif|avif)$/
const mime = {png:'image/png',jpg:'image/jpeg',webp:'image/webp',gif:'image/gif',avif:'image/avif'}
function day(value) {
 const date = String(value ?? '')
 if(/^\d{4}-\d{2}-\d{2}$/.test(date)){
  const ms=Date.parse(date)
  return Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,10)===date ? date : ''
 }
 if(/^\d{4}-\d\d-\d\d[T ]/.test(date)&&Number.isFinite(Date.parse(date)))return new Date(date).toISOString().slice(0,10)
 return ''
}
function parse(source) {
 const raw=source.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')
 const header=raw.match(/^---[ \t]*\n([\s\S]*?)^---[ \t]*(?:\n|$)/m)
 if(!header||header.index!==0)return {data:{},body:raw}
 const doc=yaml.parseDocument(header[1],{schema:'core',uniqueKeys:true})
 if(doc.errors.length||doc.warnings.length)throw Error('无法读取文章属性，请检查开头的 YAML 格式')
 const data=doc.toJS({maxAliasCount:0})??{}
 if(typeof data!=='object'||Array.isArray(data))throw Error('文章属性需使用键值格式')
 return {data,body:raw.slice(header[0].length)}
}
function serialize({data,body}) {
 return '---\n'+yaml.stringify(data,{lineWidth:0})+'---\n'+body
}
function files(dir, ext='.md', prefix=''){
 if(!fs.existsSync(dir))return []
 return fs.readdirSync(dir,{withFileTypes:true}).flatMap(entry=>{
  if(entry.isSymbolicLink()||entry.name.startsWith('.'))return []
  const part=prefix+entry.name
  if(entry.isDirectory())return files(path.join(dir,entry.name),ext,part+'/')
  return entry.isFile()&&part.endsWith(ext)?[part]:[]
 }).sort()
}
function listTags(input){
 return (Array.isArray(input)?input:typeof input==='string'?input.split(/[,，]/):[])
  .map(tag=>String(tag).trim()).filter(Boolean)
}
function readMedia(dir, name){
 if(!mediaName.test(name))throw Error('图片文件名无效')
 const file=path.join(dir,name)
 if(!fs.existsSync(file)||fs.lstatSync(dir).isSymbolicLink()||!fs.lstatSync(file).isFile())throw Error('找不到配图 '+name.slice(0,12)+'，请重新插入')
 return fs.readFileSync(file)
}
function render(entry,loadImage){
 const {data,body}=entry
 const date=day(data.published)
 if(!date||!String(data.title||'').trim())throw Error('请补全标题和发布日期')
 function resolve(src){
  if(!src||/^(?:https?:\/\/|data:image\/(?:png|gif|jpeg|webp);base64,)/i.test(src))return src
  const name=src.replace(/^\.?\/?media\//,'')
  if(!mediaName.test(name))throw Error('找不到本地图片「'+src.slice(0,80)+'」，请连同图片一起导入或重新插入')
  return 'data:'+mime[name.split('.').pop()]+';base64,'+loadImage(name).toString('base64')
 }
 const html=md.render(body,{resolve})
 const post={id:postId(entry.file),title:String(data.title),date,category:String(data.category||'未分类'),
  tags:listTags(data.tags),featured:data.featured===true,html}
 if(data.description)post.description=String(data.description)
 if(data.cover)post.cover=resolve(String(data.cover))
 if(data.yuyu===true)post.yuyu=true
 if(data.deskAt)post.deskAt=Number(data.deskAt)||0
 if(/^#[a-f\d]{6}$/i.test(data.spine))post.spine=data.spine
 return post
}
function articles(entries,loadImage){
 return entries.filter(e=>!e.data.draft).map(e=>{
  try{return render(e,loadImage)}catch(err){throw Error(e.file+' · '+err.message)}
 }).sort((a,b)=>b.date.localeCompare(a.date))
}
function published(dir){
 const entries=files(dir).map(file=>({file,...parse(fs.readFileSync(path.join(dir,file),'utf8'))}))
 return articles(entries,name=>readMedia(path.join(dir,'media'),name))
}
module.exports={day,parse,serialize,files,listTags,digest,postId,articles,published,readMedia,mediaName,mime}

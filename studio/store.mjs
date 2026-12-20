import fs from 'node:fs'
import path from 'node:path'
import {randomBytes} from 'node:crypto'
import {zipSync} from 'fflate'
import posts from '../lab/posts.cjs'
import builder from '../lab/build.cjs'

const {digest,postId,files,parse,serialize,listTags,day,articles,mediaName,readMedia}=posts
const uid=()=>randomBytes(6).toString('hex')
const read=file=>fs.readFileSync(file,'utf8')
const today=()=>new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10)
export class Problem extends Error {
 constructor(message,status=400){super(message);this.status=status}
}
export function ensure(ok,message,status){if(!ok)throw new Problem(message,status)}
function text(value,limit,name){
 ensure(typeof value==='string'&&value.length<=limit&&!value.includes('\0'),name+'格式不对或长度超过 '+limit+' 个字符')
 return value
}
function fields(data,body){
 return {title:String(data.title??''),category:String(data.category??'未分类'),
  description:String(data.description??''),published:day(data.published??data.date),
  tags:listTags(data.tags),featured:data.featured===true,yuyu:data.yuyu===true,
  spine:/^#[a-f\d]{6}$/i.test(data.spine)?data.spine:'',
  cover:typeof data.cover==='string'?data.cover:'',body}
}
function normalize(input,original={}){
 const data={...original}
 for(const [name,limit,label] of [['title',220,'标题'],['category',64,'分类'],['description',1500,'摘要'],['published',10,'日期']]){
  data[name]=text(input[name]??'',limit,label)
 }
 ensure(!data.published||day(data.published),'请输入有效日期')
 ensure(Array.isArray(input.tags)&&input.tags.length<=40,'最多添加 40 个标签')
 data.tags=[...new Set(input.tags.map(t=>text(t,64,'标签').trim()).filter(Boolean))]
 data.featured=!!input.featured
 if(!data.featured)delete data.deskAt
 if(input.yuyu)data.yuyu=true
 else delete data.yuyu
 if(input.spine){
  ensure(/^#[0-9a-f]{6}$/i.test(input.spine),'书脊颜色无效')
  data.spine=input.spine
 }else delete data.spine
 if(input.cover){
  data.cover=text(input.cover,2048,'封面')
  ensure(/^https?:\/\//i.test(data.cover)||mediaName.test(data.cover.replace(/^\.?\/?media\//,'')),'请上传封面图片')
 }else delete data.cover
 delete data._studioBase
 delete data.draft
 return {data,body:text(input.body,2_000_000,'正文')}
}
function plain(entry){
 const data={...entry.data}
 delete data._studioBase
 return {data,body:entry.body}
}
function atomic(file,bytes){
 fs.mkdirSync(path.dirname(file),{recursive:true})
 const tmp=path.join(path.dirname(file),'.studio-'+uid()+'.tmp')
 try{
  fs.writeFileSync(tmp,bytes,{flag:'wx',mode:0o600,flush:true})
  fs.renameSync(tmp,file)
 }finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp)}
}
// Nothing becomes public until the full reader, including all local media,
// builds successfully. Restore previous files if any replacement fails.
function commit(files){
 const previous=new Map()
 try{
  for(const [file,bytes] of files){
   const before=fs.existsSync(file)?fs.readFileSync(file):null
   if(bytes===null){
    if(!before)continue
    fs.unlinkSync(file)
   }else atomic(file,bytes)
   previous.set(file,before)
  }
 }catch(error){
  for(const [file,before] of [...previous].reverse()){
   if(before===null)fs.unlinkSync(file)
   else atomic(file,before)
  }
  throw error
 }
}
function fileStem(value){
 const safe=path.basename(value).normalize('NFC').replace(/\.(?:markdown|md|txt)$/i,'')
  .replace(/[^\p{L}\p{N}_-]+/gu,'-').replace(/^-+|-+$/g,'')
 return Array.from(safe).slice(0,48).join('')||today().replaceAll('-','')+'-'+uid().slice(0,6)
}
function imageFormat(b){
 if(b.subarray(0,8).toString('hex')==='89504e470d0a1a0a')return 'png'
 if(b[0]===255&&b[1]===216&&b[2]===255)return 'jpg'
 if(/^GIF8[79]a/.test(b.toString('ascii',0,6)))return 'gif'
 if(b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP')return 'webp'
 if(/^ftypavi[fs]/.test(b.toString('ascii',4,12)))return 'avif'
 throw new Problem('图片格式不支持，请用 PNG、JPEG、WebP、GIF 或 AVIF')
}
export function createStore(root,options={}){
 const source=path.join(root,'src/content/posts'),state=path.join(root,'.writing-room')
 const drafts=path.join(state,'drafts'),trash=path.join(state,'trash'),history=path.join(state,'history')
 const media=path.join(source,'media'),output=path.join(root,'lab/index.html')
 const uploads=path.join(state,'media')
 for(const dir of [state,drafts,trash,history,source,media,uploads]){
  fs.mkdirSync(dir,{recursive:true,mode:0o700})
  ensure(fs.realpathSync(dir)===path.resolve(dir),'写作室目录不能指向其他位置')
 }
 let shell
 const build=options.build??(entries=>(shell??=builder.createBuilder())(entries))
 const shelves=[['original',source],['draft',drafts],['trash',trash]]
 const ids=new Map()
 // A single save only needs the public, draft and recycled copies of one
 // manuscript. Re-read those files so external edits always affect its revision.
 function identify(file){
  if(!ids.has(file))ids.set(file,postId(file))
  return ids.get(file)
 }
 function inspect(dir,file){
  const full=path.join(dir,file)
  const raw=read(full)
  let parsed
  try{parsed=parse(raw)}catch(error){throw new Problem(file+' · '+error.message)}
  return {...parsed,file,raw,full,hash:digest(raw),time:Math.round(fs.statSync(full).mtimeMs)}
 }
 function scan(only){
  const rows=new Map()
  for(const [key,dir] of shelves){
   for(const file of files(dir)){
    const id=identify(file)
    if(only&&only!==id)continue
    const row=rows.get(id)??{file,id}
    row[key]=inspect(dir,file);rows.set(id,row)
   }
  }
  for(const row of rows.values()){
   row.entry=row.trash??row.draft??row.original
   row.live=!!row.original&&!row.original.data.draft
   row.revision=digest(JSON.stringify([row.original?.hash,row.draft?.hash,row.trash?.hash]))
   const base=row.draft?.data._studioBase
   row.conflict=(base!==undefined&&base!==(row.original?.hash??''))||!!(row.trash&&row.original)
  }
  return rows
 }
 function info(row,full=true){
  const {id,file,live,entry,revision,conflict}=row
  const result=fields(entry.data,entry.body)
  if(!full)delete result.body
  return {...result,id,file,revision,conflict,modified:entry.time,live,
   status:row.trash?'trash':!live?'draft':row.draft?'changed':'live',
   liveTitle:live?String(row.original.data.title):'',liveYuyu:live&&row.original.data.yuyu===true,
   liveFeatured:live&&row.original.data.featured===true,deskAt:row.original?.data.deskAt||0}
 }
 function get(id,rows=scan(id),revision){
  const row=rows.get(id)
  ensure(row,'找不到这篇文章',404)
  if(revision!==undefined)ensure(revision===row.revision,'文章已在别处修改，请先下载当前内容或另存副本，再重新载入。',409)
  return row
 }
 function list(query=''){
  const q=query.trim().toLowerCase()
  return [...scan().values()].filter(r=>!q||r.entry.raw.toLowerCase().includes(q)).map(r=>info(r,false))
   .sort((a,b)=>Number(b.status==='draft'||b.status==='changed')-Number(a.status==='draft'||a.status==='changed')
    ||(a.status==='live'&&b.status==='live'?b.published.localeCompare(a.published):0)||b.modified-a.modified)
 }
 function snapshot(row,why,entry=row.entry){
  const dir=path.join(history,row.id)
  const last=files(dir).at(-1)
  if(last&&why==='auto'&&last.includes('-auto-')&&Date.now()-Number(last.split('-')[0])<120000)return
  if(last&&digest(read(path.join(dir,last)))===entry.hash)return
  const stamp=Math.max(Date.now(),(Number(last?.split('-')[0])||0)+1)
  atomic(path.join(dir,stamp+'-'+why+'-'+uid()+'.md'),entry.raw)
 }
 function revisions(id){
  get(id)
  const dir=path.join(history,id)
  return files(dir).reverse().map(name=>{
   const {data,body}=parse(read(path.join(dir,name)))
   const [ts,why]=name.split('-')
   return {name,ts:Number(ts),why,title:String(data.title||''),chars:body.trim().length}
  })
 }
 function version(id,name){
  const dir=path.join(history,id)
  ensure(files(dir).includes(name),'没有找到这个历史版本',404)
  return inspect(dir,name)
 }
 function draftBytes(entry,base=''){
  return serialize({body:entry.body,data:{...entry.data,draft:true,_studioBase:base}})
 }
 function create(input={}){
  const stem=fileStem(text(input.name??'',300,'文件名'))
  const taken=new Set(shelves.flatMap(([,dir])=>files(dir)).map(file=>file.toLowerCase().normalize('NFC')))
  let file=stem+'.md',k=1
  while(taken.has(file.toLowerCase()))file=stem+'-'+(++k)+'.md'
  let entry={data:{},body:''}
  if(input.source!==undefined){
   try{entry=parse(text(input.source,2_000_000,'导入文件'))}
   catch(e){throw new Problem(e.message)}
   const d=entry.data
   if(!d.title){
    const h=entry.body.match(/^\s*#\s+(.+?)[ \t]*(?:\n|$)/)
    d.title=h?h[1]:stem
    if(h)entry.body=entry.body.slice(h[0].length).replace(/^\n/,'')
   }
   if(d.published&&!day(d.published))throw new Problem('发布日期无效，请使用 YYYY-MM-DD')
   delete d.deskAt
   delete d._studioBase
   // Importing should never reassign the visitor's reading selection.
   delete d.yuyu
  }
  const values=fields(entry.data,entry.body)
  values.published||=today()
  const doc=normalize({...values,...input.copy},entry.data)
  atomic(path.join(drafts,file),draftBytes(doc))
  return info(get(postId(file)))
 }
 function save(id,input,manual=false){
  const row=get(id,scan(id),input.revision??'')
  ensure(!row.trash,'请先从回收站恢复文章')
  const doc=normalize(input,row.entry.data)
  if(serialize(doc)===serialize(normalize(fields(row.entry.data,row.entry.body),row.entry.data)))return info(row)
  snapshot(row,manual?'save':'auto')
  atomic(path.join(drafts,row.file),draftBytes(doc,row.draft?.data._studioBase??row.original?.hash))
  return info(get(id))
 }
 function image(name){
  ensure(mediaName.test(name),'无效的图片名',404)
  if(fs.existsSync(path.join(media,name)))return readMedia(media,name)
  ensure(fs.existsSync(path.join(uploads,name)),'找不到配图 '+name.slice(0,12)+'，请重新插入',404)
  return readMedia(uploads,name)
 }
 function render(entries,changes){
  // Only images used by the final reader belong in the public source tree.
  // Preview uses the same resolver and never commits its pending changes.
  function load(name){
   const file=path.join(media,name)
   const bytes=image(name)
   if(!fs.existsSync(file)){
    changes.set(file,bytes)
    changes.set(path.join(uploads,name),null)
   }
   return bytes
  }
  try{return build(articles(entries.sort((a,b)=>a.file<b.file?-1:a.file>b.file?1:0),load))}
  catch(e){if(e.code)throw e;throw new Problem('无法生成病房 · '+e.message)}
 }
 function release(row,rows,action){
  const doc=normalize(fields(row.entry.data,row.entry.body),row.entry.data)
  const isPreview=action==='preview'
  const keep=action==='publish'||isPreview
  if(keep){
   doc.data.title=doc.data.title.trim()
   doc.data.category=doc.data.category.trim()||'未分类'
   if(isPreview){
    doc.data.title||='未命名手稿'
    doc.data.published||=today()
   }
   ensure(doc.data.title&&day(doc.data.published),'请填写标题和发布日期')
   if(!isPreview)ensure(doc.body.trim(),'请先写一点正文')
   if(doc.data.featured&&!row.original?.data.featured)doc.data.deskAt=Date.now()
  }
  const changes=new Map(),entries=[]
  for(const other of rows.values()){
   if(other.id===row.id||!other.live)continue
   const current=plain(other.original)
   if(keep&&doc.data.yuyu&&current.data.yuyu){
    delete current.data.yuyu
    if(!isPreview){
     snapshot(other,'switch',other.original)
     const bytes=serialize(current)
     changes.set(other.original.full,bytes)
     if(other.draft&&!other.conflict){
      const draft=plain(other.draft)
      delete draft.data.yuyu
      changes.set(other.draft.full,draftBytes(draft,digest(bytes)))
     }
    }
   }
   entries.push({...current,file:other.file})
  }
  if(keep)entries.push({...doc,file:row.file})
  const html=render(entries,changes)
  if(isPreview)return html
  const publicFile=path.join(source,row.file)
  if(row.original)snapshot(row,action,row.original)
  if(row.draft)snapshot(row,action)
  if(keep)changes.set(publicFile,serialize(doc))
  else changes.set(publicFile,null)
  const draftFile=path.join(drafts,row.file)
  if(action==='unpublish')changes.set(draftFile,draftBytes(doc))
  else changes.set(draftFile,null)
  if(action==='trash')changes.set(path.join(trash,row.file),draftBytes(doc))
  changes.set(output,html)
  commit(changes)
 }
 function action(id,input){
  const rows=scan(),row=get(id,rows,input.revision??'')
  const op=input.action
  if(op==='restore'){
   ensure(row.trash&&!row.original&&!row.draft,'同名文章已存在或不在回收站内')
   commit(new Map([[path.join(drafts,row.file),draftBytes(plain(row.trash))],[row.trash.full,null]]))
  }else if(op==='discard'){
   ensure(row.draft&&row.original&&!row.trash,'没有可撤销的草稿')
   snapshot(row,'discard')
   fs.unlinkSync(row.draft.full)
  }else if(op==='version'){
   ensure(!row.trash&&!row.conflict,'请先恢复文章或处理文件冲突')
   const previous=version(id,input.name)
   snapshot(row,'restore')
   atomic(path.join(drafts,row.file),draftBytes(plain(previous),row.original?.hash))
  }else if(op==='publish'||op==='trash'||op==='unpublish'){
   ensure(!row.trash&&!row.conflict,'磁盘上的原稿已发生变化，请另存副本后再处理。',409)
   ensure(op!=='unpublish'||row.live,'文章还未发布')
   if(op==='trash'&&!row.original){
    snapshot(row,'trash')
    commit(new Map([[path.join(trash,row.file),row.draft.raw],[row.draft.full,null]]))
   }else release(row,rows,op)
  }else throw new Problem('未知操作')
  return info(get(id))
 }
 function preview(id){
  const rows=scan(),row=get(id,rows)
  ensure(!row.trash,'请先恢复文章')
  return release(row,rows,'preview')
 }
 function upload(bytes){
  const name=digest(bytes)+'.'+imageFormat(bytes)
  const full=path.join(uploads,name)
  if(!fs.existsSync(full)&&!fs.existsSync(path.join(media,name)))atomic(full,bytes)
  return 'media/'+name
 }
 function download(id){
  const row=get(id)
  return serialize(plain(row.entry))
 }
 function archive(id){
  const parts=Object.create(null),assets=new Set()
  function add(file,doc){
   const value=serialize(plain(doc))
   parts[file]=Buffer.from(value)
   for(const m of value.matchAll(/media\/([a-f0-9]{64}\.(?:png|jpg|webp|gif|avif))/g))assets.add(m[1])
  }
  if(id){
   const row=get(id)
   add(path.basename(row.file),row.entry)
  }else{
   for(const row of scan().values()){
    if(row.original)add('published/'+row.file,row.original)
    if(row.draft)add('drafts/'+row.file,row.draft)
    if(row.trash)add('trash/'+row.file,row.trash)
   }
   for(const file of files(history))add('history/'+file,inspect(history,file))
  }
  for(const name of assets)parts['media/'+name]=[image(name),{level:0}]
  return zipSync(parts,{level:4})
 }
 return {state,output,list,create,save,action,preview,upload,archive,download,revisions,
  get:id=>info(get(id)),media:image,
  version:(id,name)=>{get(id);const v=version(id,name);return fields(v.data,v.body)}}
}

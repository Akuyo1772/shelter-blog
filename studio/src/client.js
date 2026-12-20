import {wordDraft} from './word.js'
import {unzipSync} from 'fflate'

export async function request(path,data){
 const options=data===undefined?{}:{method:'POST',headers:{'X-Writing-Room':'1',
  'Content-Type':data instanceof Blob?'application/octet-stream':'application/json'},
 body:data instanceof Blob?data:JSON.stringify(data)}
 let response
 try{response=await fetch(path,options)}
 catch{throw Error('未连接到写作室，请检查本地服务是否仍在运行。')}
 const result=await response.json()
 if(!response.ok)throw Object.assign(Error(result.error||'操作失败，请重试'),{status:response.status})
 return result
}
export async function upload(file){
 if(!file||file.size>32*1024**2)throw Error('图片过大，请选择小于 32 MB 的图片。')
 let blob=file
 if(!/\.gif$/i.test(file.name)&&file.type!=='image/gif'){
  const image=await createImageBitmap(file).catch(()=>null)
  if(!image)throw Error('图片无法读取，请换一张 PNG、JPEG 或 WebP 图片。')
  const ratio=Math.min(1,2300/Math.max(image.width,image.height))
  if(ratio<1||file.size>2200000){
   const canvas=document.createElement('canvas')
   canvas.width=Math.max(1,Math.round(image.width*ratio))
   canvas.height=Math.max(1,Math.round(image.height*ratio))
   canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height)
   const version=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.9))
   if(version&&(ratio<1||version.size<blob.size))blob=version
  }
  image.close()
 }
 return (await request('/api/media',blob)).src
}
export const imageName=name=>/\.(png|jpe?g|webp|gif|avif)$/i.test(name)
export const articleName=name=>/\.(md|markdown|txt|docx|doc)$/i.test(name)
export const shortDate=d=>d?d.replaceAll('-','.'):'未设置日期'
export const dateTime=ts=>new Intl.DateTimeFormat('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(ts)
export const statusText={draft:'草稿',changed:'待更新',live:'已发布',trash:'已回收'}
export const charCount=text=>Array.from((text||'').replace(/!\[[^\]]*\]\([^)]+\)/g,'').replace(/[\s*~#_\x60>|]/gu,'')).length
export function downloadText(name,content){
 const url=URL.createObjectURL(new Blob([content],{type:'text/markdown;charset=utf-8'}))
 const a=document.createElement('a');a.download=name;a.href=url;a.click()
 setTimeout(()=>URL.revokeObjectURL(url),2000)
}

function unpack(buffer){
 let total=0,n=0
 const entries=unzipSync(new Uint8Array(buffer),{filter:file=>{
  if(!imageName(file.name)&&!articleName(file.name))return false
  if(/(^|\/)(?:\.|__MACOSX)/.test(file.name)||file.name.includes('\\'))return false
  total+=file.originalSize
  if(total>96*1024**2||++n>600)throw Error('压缩包展开后太大，请分批导入')
  return true
 }})
 return Object.entries(entries).map(([name,bytes])=>({path:name,file:new File([bytes],name.split('/').pop())}))
}
function cleanPath(name){
 const parts=[]
 for(const segment of name.replaceAll('\\','/').split('/')){
  if(!segment||segment==='.')continue
  if(segment==='..')parts.pop()
  else parts.push(segment)
 }
 return parts.join('/').normalize('NFC')
}
function byPath(items,src,doc){
 let name=src
 try{name=decodeURIComponent(src)}catch{}
 const relative=cleanPath(doc.path.slice(0,doc.path.lastIndexOf('/')+1)+name)
 const direct=items.find(i=>cleanPath(i.path)===relative)
 if(direct)return direct
 const same=items.filter(i=>i.file.name.normalize('NFC')===cleanPath(name).split('/').pop())
 return same.length===1?same[0]:null
}
async function prepareDocument(doc,images,cache){
 if(/\.docx$/i.test(doc.file.name))return wordDraft(doc.file,upload)
 if(/\.doc$/i.test(doc.file.name))throw Error('请用 Word 将旧版 .doc 另存为 .docx 后导入。')
 if(doc.file.size>6000000)throw Error('文件过大，请拆分文章后重试。')
 let source
 try{source=new TextDecoder('utf-8',{fatal:true}).decode(await doc.file.arrayBuffer()).replace(/\r\n?/g,'\n')}
 catch{throw Error('请先把文件另存为 UTF-8 编码。')}
 const missing=new Set()
 const front=source.match(/^---[ \t]*\n[\s\S]*?^---[ \t]*(?:\n|$)/m)
 const bodyAt=front?.index===0?front[0].length:0
 // Also accept local reference-style images, without touching examples in code fences.
 const refs=new Set(Array.from(source.matchAll(/!\[([^\]\n]*)\]\[([^\]\n]*)\]/g),m=>(m[2]||m[1]).toLowerCase()))
 const image=/(!\[[^\]\n]*\]\(\s*<?)([^>\n)]+)(>?[ \t]*\))/g
 const definition=/^([ \t]{0,3}\[([^\]]+)\]:[ \t]*<?)([^>\n]+)/i
 const cover=/^(cover:[ \t]*["']?)([^"'\n]+)(["']?)$/
 let pos=0,fence='',result=''
 async function replace(line,start,size){
  const ref=line.slice(start,start+size).replace(/\s+["'][^"']*["']\s*$/,'').trim()
  if(!ref||/^(?:[a-z]+:|\/\/)/i.test(ref))return line
  const item=byPath(images,ref,doc)
  if(!item){
   if(!/^media\/[a-f0-9]{64}\./.test(ref))missing.add(ref)
   return line
  }
  if(!cache.has(item))cache.set(item,upload(item.file))
  try{
   const url=await cache.get(item)
   return line.slice(0,start)+line.slice(start).replace(ref,url)
  }catch(e){throw Error(item.file.name+' · '+e.message)}
 }
 const lines=source.split('\n')
 for(const [i,line] of lines.entries()){
  let changed=line
  if(pos<bodyAt){
   const m=line.match(cover)
   if(m)changed=await replace(line,m[1].length,m[2].length)
  }else{
   const delimiter=line.match(/^ {0,3}(\x60{3,}|~{3,})/)?.[1]
   if(delimiter){
    if(!fence)fence=delimiter
    else if(delimiter[0]===fence[0]&&delimiter.length>=fence.length)fence=''
   }else if(!fence){
    const match=line.match(definition)
    if(match&&refs.has(match[2].toLowerCase()))changed=await replace(line,match[1].length,match[3].length)
    else if(line.includes('![')){
     for(const m of Array.from(line.matchAll(image)).reverse()){
      if((line.slice(0,m.index).match(/\x60/g)?.length??0)%2===1)continue
      changed=await replace(changed,m.index+m[1].length,m[2].length)
     }
    }
   }
  }
  result+=(i?'\n':'')+changed
  pos+=line.length+1
 }
 return {name:doc.file.name,source:result,missing:[...missing]}
}

export async function prepareImport(input){
 const all=[],prepared=[]
 for(const f of input){
  if(/\.zip$/i.test(f.name)){
   if(f.size>64*1024**2){prepared.push({name:f.name,error:'压缩包过大，请分批导入。'});continue}
   try{
    const entries=unpack(await f.arrayBuffer())
    if(entries.some(i=>/^history\/[a-f0-9]{24}\//.test(i.path))){
     throw Error('这是写作室完整备份。请解压后选择要导入的文章和 media 目录里的配图。')
    }
    all.push(...entries)
   }catch(e){prepared.push({name:f.name,error:/[\u4E00-\u9FFF]/.test(e.message)?e.message:'无法打开压缩包，请检查文件是否完整。'})}
  }else all.push({file:f,path:f.webkitRelativePath||f.name})
 }
 const docs=all.filter(a=>articleName(a.file.name))
 if(!docs.length&&!prepared.length)throw Error('请选择 Word (.docx)、Markdown、TXT 或包含文章的 ZIP 文件。')
 const images=all.filter(a=>imageName(a.file.name)),cache=new Map()
 for(const doc of docs){
  try{prepared.push(await prepareDocument(doc,images,cache))}
  catch(e){prepared.push({name:doc.file.name,error:e.message})}
 }
 return prepared
}

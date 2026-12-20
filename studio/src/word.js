import {unzipSync} from 'fflate'
import {stringify} from 'yaml'

const nodes=(el,name)=>Array.from(el.getElementsByTagNameNS('*',name))
const attr=(el,name)=>Array.from(el?.attributes??[]).find(a=>a.localName===name)?.value
const value=(el,name)=>attr(nodes(el,name)[0],'val')
const enabled=(el,name)=>nodes(el,name).some(n=>!['0','false','off'].includes(attr(n,'val')))
function xml(bytes){
 const text=new TextDecoder().decode(bytes)
 if(/<!DOCTYPE/i.test(text))throw Error('文档包含不支持的 XML 声明。')
 const doc=new DOMParser().parseFromString(text,'application/xml')
 if(nodes(doc,'parsererror').length)throw Error('无法解析 Word 正文，请用 Word 重新另存为 .docx。')
 return doc
}
function unpack(bytes){
 let total=0
 try{
  const files=unzipSync(new Uint8Array(bytes),{filter:f=>{
   if(!/^word\/(document\.xml|styles\.xml|_rels\/document\.xml\.rels|media\/[^/]+)$/.test(f.name))return false
   total+=f.originalSize
   if(total>96*1024**2)throw RangeError()
   return true
  }})
  if(files['word/document.xml'])return files
 }catch(e){if(e instanceof RangeError)throw Error('Word 文档解压后过大，请压缩配图后再试。')}
 throw Error('无法打开文档，请检查文件是否完整、未加密，并另存为 .docx。')
}
function escapeText(text){
 return text.replace(/[\\*_\x60\[\]<>~$|]/g,'\\$&').replace(/&(?=#?\w+;)/g,'&amp;')
}
export async function wordDraft(file,upload){
 if(file.size>64*1024**2)throw Error('Word 文档超过 64 MB，请压缩图片后再试。')
 const files=unpack(await file.arrayBuffer())
 const doc=xml(files['word/document.xml'])
 const styles=new Map(),pictures=new Map(),uploaded=new Map(),warnings=new Set()
 if(files['word/styles.xml']){
  for(const s of nodes(xml(files['word/styles.xml']),'style'))styles.set(attr(s,'styleId'),value(s,'name'))
 }
 const rels=files['word/_rels/document.xml.rels']
 if(rels)for(const rel of nodes(xml(rels),'Relationship')){
  const path=attr(rel,'Target')||''
  if(attr(rel,'TargetMode')!=='External'&&/^(?:\/word\/)?media\/[^/]+$/.test(path))
   pictures.set(attr(rel,'Id'),path.startsWith('/')?path.slice(1):'word/'+path)
 }
 let title=file.name.replace(/\.docx$/i,'')
 const paragraphs=[]
 for(const p of nodes(doc,'p')){
  if(p.getElementsByTagNameNS('*','p').length)warnings.add('请核对文本框中的内容')
  const id=value(p,'pStyle'),style=styles.get(id)||id||''
  const heading=style.match(/^(?:heading|标题)\s*([1-6])$/i)
  let line='',plain=''
  for(const r of nodes(p,'r')){
   if(r.closest('del,moveFrom')||r.parentElement?.localName==='del')continue
   let part=''
   for(const child of r.children){
    const name=child.localName
    if(name==='t'){part+=escapeText(child.textContent);plain+=child.textContent}
    if(name==='br'||name==='cr')part+='  \n'
    if(name==='tab')part+='　　'
    if(name==='drawing'||name==='pict'){
     const pic=nodes(child,'blip')[0]||nodes(child,'imagedata')[0]
     const path=pictures.get(attr(pic,'embed')||attr(pic,'id'))
     if(!path||!files[path]){warnings.add('部分图形或外链图片未导入');continue}
     try{
      if(!uploaded.has(path))uploaded.set(path,await upload(new File([files[path]],path.split('/').pop())))
      part+='![插图]('+uploaded.get(path)+')'
     }catch{warnings.add('请重新插入 '+path.split('/').pop())}
    }
   }
   if(!heading&&part.trim()&&!part.includes('\n')){
    const mark=(enabled(r,'b')?'**':'')+(enabled(r,'i')?'*':'')
    if(mark)part=part.replace(/^(\s*)(.*?)(\s*)$/u,(_,a,b,c)=>a+mark+b+mark+c)
   }
   line+=part
  }
  if(!line.trim())continue
  if(!paragraphs.length&&plain.trim()&&/^(title|标题)$/i.test(style)&&!line.includes('![')){
   title=plain.trim()
   continue
  }
  line=line.replace(/^([ \t]+)/,m=>'　'.repeat(Math.ceil(m.length/2)))
   .replace(/^([#>+-]|={3,}|-{3,})(?=\s|$)/,'\\$1').replace(/^(\d+)([.)])(?=\s)/,'$1\\$2')
  paragraphs.push((heading?'#'.repeat(Number(heading[1]))+' ':'')+line)
 }
 if(!paragraphs.length)throw Error('未找到可导入的正文。')
 if(nodes(doc,'footnoteReference').length||nodes(doc,'endnoteReference').length)warnings.add('脚注或尾注请手动补充')
 if(nodes(doc,'tbl').length)warnings.add('表格已转成普通段落')
 const source='---\n'+stringify({title,category:'小说'})+'---\n'+paragraphs.join('\n\n')
 return {name:file.name.replace(/\.docx$/i,'.md'),source,missing:[],warnings:[...warnings]}
}

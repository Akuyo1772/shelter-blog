import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {unzipSync,zipSync} from 'fflate'
import {createStore,Problem} from '../store.mjs'
import {prepareImport} from '../src/client.js'
import posts from '../../lab/posts.cjs'

const bytes=Buffer.from('89504e470d0a1a0a0000000d49484452','hex')
const txt=name=>fs.readFileSync(name,'utf8')
const fixtures={
 'one.md':'---\ntitle: 松风\npublished: 2026-02-02\ncategory: 随笔\ntags: [山, 石]\ncustom: 保留属性\n---\n初稿。\n',
 'notes/two.md':'---\ntitle: 雾\npublished: 2026-03-03\ncategory: 随笔\ntags: []\n---\n留在山谷里。\n'
}
function setup(t,build=JSON.stringify){
 const root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'writer-store-')))
 t.after(()=>fs.rmSync(root,{recursive:true,force:true,maxRetries:3}))
 const source=path.join(root,'src/content/posts')
 fs.mkdirSync(path.join(source,'notes'),{recursive:true})
 fs.mkdirSync(path.join(root,'lab'))
 for(const [file,data] of Object.entries(fixtures))fs.writeFileSync(path.join(source,file),data)
 const store=createStore(root,{build})
 fs.writeFileSync(store.output,JSON.stringify(posts.published(source)))
 const read=()=>JSON.parse(txt(store.output))
 const change=(doc,fields,manual=false)=>store.save(doc.id,{...doc,...fields},manual)
 const act=(doc,action,name)=>store.action(doc.id,{action,revision:doc.revision,name})
 const get=file=>store.get(posts.postId(file))
 return {root,store,source,change,act,get,read}
}

test('编辑与预览隔离草稿，发布保留原稿扩展属性，撤回和恢复均不会重新发布',t=>{
 const {store,source,change,act,get,read}=setup(t)
 const original=txt(store.output)
 let one=change(get('one.md'),{title:'山腰的风',body:'我的第一篇。'})
 const two=change(get('notes/two.md'),{body:'未完成的第二篇。'})
 assert.equal(one.status,'changed')
 assert.equal(store.list('未完成')[0].id,two.id)
 assert.equal(txt(path.join(source,'one.md')),fixtures['one.md'])
 assert.match(store.preview(one.id),/我的第一篇/)
 assert.doesNotMatch(store.preview(one.id),/未完成/)
 assert.ok(txt(store.output)===original)
 one=act(one,'publish')
 assert.equal(one.status,'live')
 assert.match(txt(path.join(source,'one.md')),/custom: 保留属性/)
 assert.doesNotMatch(txt(path.join(source,'one.md')),/_studioBase|draft:/)
 assert.equal(read().length,2)
 assert.match(read()[1].html,/我的第一篇/)
 assert.doesNotMatch(txt(store.output),/未完成/)
 assert.equal(act(two,'discard').body,'留在山谷里。\n')
 const history=store.revisions(one.id)
 const originalVersion=history.find(v=>v.title==='松风')
 assert.equal(store.version(one.id,originalVersion.name).body,'初稿。\n')
 one=act(one,'version',originalVersion.name)
 assert.equal(one.body,'初稿。\n')
 assert.match(read()[1].html,/我的第一篇/)
 one=act(one,'unpublish')
 assert.equal(one.status,'draft')
 assert.equal(read().length,1)
 one=act(one,'trash')
 assert.equal(one.status,'trash')
 assert.throws(()=>change(one,{body:'不允许'}),Problem)
 one=act(one,'restore')
 assert.equal(one.status,'draft')
 assert.equal(one.body,'初稿。\n')
 assert.equal(read().length,1)
 one=act(one,'publish')
 assert.equal(read().length,2)
 one=act(one,'trash')
 assert.equal(one.status,'trash')
 assert.equal(read().length,1)
 assert.equal(act(one,'restore').live,false)
})

test('导入保持为独立草稿，重复文件不会覆盖原文，不接受无内容发布',t=>{
 const {store,source,act}=setup(t)
 const input={name:'../one.md',source:'\ufeff# 你的稿件\r\n\r\n一行。'}
 const a=store.create(input),b=store.create(input)
 assert.equal(a.title,'你的稿件')
 assert.equal(a.body,'一行。')
 assert.equal(a.file,'one-2.md')
 assert.equal(b.file,'one-3.md')
 assert.equal(a.live,false)
 assert.equal(txt(path.join(source,'one.md')),fixtures['one.md'])
 assert.throws(()=>store.create({source:'---\npublished: 2026-02-30\n---\n错误日期'}),/日期/)
 assert.throws(()=>store.create({source:'---\ntitle: !!js/function fake\n---\n未知标签'}),Problem)
 assert.throws(()=>act(store.create(),'publish'),/标题/)
 assert.throws(()=>act(store.create({source:'# 空白'}),'publish'),/正文/)
 const extra=store.create({source:'---\ntitle: 另一篇\nyuyu: true\ndraft: false\n---\n文章'})
 assert.equal(extra.yuyu,false)
 assert.equal(extra.status,'draft')
 assert.equal(posts.published(source).length,2)
})

test('多窗口和外部修改发生冲突时拒绝覆盖，可另存副本和取回磁盘版本',t=>{
 const {store,source,get,change,act}=setup(t)
 const a=get('one.md'),b=get('one.md')
 const first=change(a,{body:'本机甲'})
 assert.throws(()=>change(b,{body:'本机乙'}),e=>e.status===409)
 assert.throws(()=>act(b,'publish'),e=>e.status===409)
 const copy=store.create({copy:{...b,body:'本机乙'}})
 assert.equal(copy.body,'本机乙')
 fs.writeFileSync(path.join(source,'one.md'),fixtures['one.md']+'磁盘修改')
 assert.throws(()=>act(first,'publish'),e=>e.status===409)
 const current=get('one.md')
 assert.equal(current.conflict,true)
 assert.equal(current.body,'本机甲')
 assert.throws(()=>act(current,'trash'),e=>e.status===409)
 assert.throws(()=>act(current,'publish'),e=>e.status===409)
 const resolved=act(current,'discard')
 assert.equal(resolved.conflict,false)
 assert.match(resolved.body,/磁盘修改/)
 assert.throws(()=>store.version(a.id,'../author.json'),e=>e.status===404)
})

test('生成失败或磁盘替换失败，病房、原稿和编辑中草稿恢复原状',t=>{
 let fail=true
 const {store,source,change,act,get}=setup(t,data=>{if(fail)throw Error('模拟生成错误');return JSON.stringify(data)})
 const doc=change(get('one.md'),{body:'准备发布'})
 const before=txt(store.output)
 assert.throws(()=>act(doc,'publish'),/模拟生成错误/)
 assert.equal(txt(store.output),before)
 assert.equal(txt(path.join(source,'one.md')),fixtures['one.md'])
 assert.equal(get('one.md').revision,doc.revision)
 fail=false
 const rename=fs.renameSync
 const m=t.mock.method(fs,'renameSync',(from,to)=>{
  if(to===store.output)throw Error('模拟磁盘写入错误')
  return rename(from,to)
 })
 assert.throws(()=>act(doc,'publish'),/模拟磁盘写入错误/)
 m.mock.restore()
 assert.equal(txt(store.output),before)
 assert.equal(txt(path.join(source,'one.md')),fixtures['one.md'])
 assert.equal(get('one.md').revision,doc.revision)
 assert.equal(act(doc,'publish').status,'live')
})

test('悠悠的书只保留一篇，预览不会改动他文，正式移交时保留对方的草稿',t=>{
 const {store,read,get,act,change}=setup(t)
 let a=act(change(get('one.md'),{yuyu:true,featured:true}),'publish')
 assert.equal(a.liveYuyu,true)
 a=change(a,{body:'修改还没有发布'})
 const b=change(get('notes/two.md'),{yuyu:true,featured:true,spine:'#316778'})
 const draft=JSON.parse(store.preview(b.id))
 assert.deepEqual(draft.filter(p=>p.yuyu).map(p=>p.id),[b.id])
 assert.equal(get('one.md').revision,a.revision)
 assert.equal(read().find(p=>p.yuyu).id,a.id)
 act(b,'publish')
 assert.deepEqual(read().filter(p=>p.yuyu).map(p=>p.id),[b.id])
 assert.equal(read()[0].spine,'#316778')
 assert.ok(read()[0].deskAt>0)
 const current=get('one.md')
 assert.equal(current.body,'修改还没有发布')
 assert.equal(current.conflict,false)
 assert.equal(current.yuyu,false)
 assert.doesNotMatch(txt(store.output),/修改还没有发布/)
})

test('仅在发布时转入所用图片，导出包携带配图，备份排除作者口令',t=>{
 const {store,act,read,source}=setup(t)
 const src=store.upload(bytes)
 assert.equal(store.upload(bytes),src)
 assert.throws(()=>store.upload(Buffer.from('<html></html>')),/图片格式/)
 const a=store.create({name:'云.md',source:'---\ntitle: 山间云雾\ncover: '+src+'\n---\n![景色]('+src+')\n\n<script>test()</script>'})
 assert.ok(store.media(src.slice(6)).equals(bytes))
 const unused=store.upload(Buffer.concat([bytes,Buffer.from('仅另一篇草稿引用')]))
 assert.match(store.preview(a.id),/data:image/)
 assert.ok(!fs.existsSync(path.join(source,src)))
 assert.ok(fs.existsSync(path.join(store.state,src)))
 assert.ok(unzipSync(store.archive(a.id))[src])
 const live=act(a,'publish')
 assert.ok(fs.existsSync(path.join(source,src)))
 assert.ok(!fs.existsSync(path.join(source,unused)))
 assert.ok(fs.existsSync(path.join(store.state,unused)))
 assert.match(posts.published(source).find(p=>p.id===a.id).html,/data:image/)
 const post=read().find(p=>p.id===live.id)
 assert.match(post.cover,/^data:image\/png;base64,/)
 assert.match(post.html,/<img src="data:image\/png;base64,/)
 assert.doesNotMatch(post.html,/<script>/)
 fs.writeFileSync(path.join(store.state,'author.json'),'secret')
 const single=unzipSync(store.archive(live.id))
 assert.deepEqual(Object.keys(single).sort(),[src,'云.md'])
 assert.doesNotMatch(store.download(live.id),/_studioBase/)
 assert.deepEqual(Buffer.from(single[src]),bytes)
 const all=unzipSync(store.archive())
 assert.ok(all['published/云.md']&&all[src])
 assert.ok(Object.keys(all).some(n=>n.startsWith('history/')))
 assert.ok(!Object.keys(all).some(n=>n.includes('author.json')))
 const bad=store.create({source:'![尚未上传](missing.png)'})
 const prev=txt(store.output)
 assert.throws(()=>act(bad,'publish'),/本地图片/)
 assert.equal(txt(store.output),prev)
})


test('ZIP 里的相对路径、中文图片、封面和同名图片能匹配，代码示例保持原样',async t=>{
 const src='media/'+'a'.repeat(64)+'.png'
 const md='---\r\ntitle: 图文\r\ncover: "配图/照片.png"\r\n---\r\n![照片.png](配图/照片.png "山野")\n\n![参照][A]\n\n[A]: 配图/照片.png\n\n~~~md\n![示例](配图/照片.png)\n~~~\n\n'+
  '\x60![片段](配图/照片.png)\x60\n\n![未选择的图片](缺少.png)'
 const zip=zipSync({'稿件/图文.md':Buffer.from(md),'稿件/配图/照片.png':bytes,'另一处/照片.png':Buffer.from('wrong'),
  '../逃逸.md':Buffer.from('不要导入'),'__MACOSX/._图文.md':Buffer.from('忽略')})
 let count=0
 t.after(()=>{delete globalThis.createImageBitmap})
 globalThis.createImageBitmap=async file=>{
  count++
  assert.deepEqual(Buffer.from(await file.arrayBuffer()),bytes)
  return {width:1,height:1,close(){}}
 }
 t.mock.method(globalThis,'fetch',async path=>{
  assert.equal(path,'/api/media')
  return Response.json({src})
 })
 const docs=await prepareImport([new File([zip],'稿件.zip')])
 assert.equal(docs.length,1)
 assert.equal(docs[0].name,'图文.md')
 assert.deepEqual(docs[0].missing,['缺少.png'])
 assert.ok(docs[0].source.includes('![照片.png]('+src+' "山野")'))
 assert.ok(docs[0].source.includes('[A]: '+src))
 assert.ok(docs[0].source.includes('cover: "'+src+'"'))
 assert.ok(docs[0].source.includes('![示例](配图/照片.png)'))
 assert.ok(docs[0].source.includes('![片段](配图/照片.png)'))
 assert.equal(count,1)
})

test('损坏的 ZIP、坏图和非 UTF-8 文件各自报错，其他手稿仍能导入',async t=>{
 t.after(()=>{delete globalThis.createImageBitmap})
 globalThis.createImageBitmap=async()=>{throw Error()}
 const docs=await prepareImport([
  new File(['bad zip'],'坏.zip'),new File(['![配图](坏图.png)'],'稿件.md'),new File(['broken'],'坏图.png'),
  new File([new Uint8Array([255,0,1])],'无法识别.txt'),new File(['文字'],'完好.txt')])
 assert.equal(docs.length,4)
 assert.match(docs[0].error,/压缩包/)
 assert.match(docs[1].error,/坏图/)
 assert.match(docs[2].error,/UTF-8/)
 assert.equal(docs[3].source,'文字')
})

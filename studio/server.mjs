import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {randomBytes,scrypt,timingSafeEqual} from 'node:crypto'
import {promisify} from 'node:util'
import {spawn} from 'node:child_process'
import {createStore,ensure,Problem} from './store.mjs'
import {buildStudio} from './build.mjs'
import posts from '../lab/posts.cjs'

const dir=fileURLToPath(new URL('.',import.meta.url))
const root=path.resolve(dir,'..')
const random=()=>randomBytes(32).toString('hex')
const derive=promisify(scrypt)
const cookieName='shelter_author'
const types={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',
 woff:'font/woff',woff2:'font/woff2',ttf:'font/ttf',...posts.mime}

async function body(req,bytes=false){
 const max=bytes?12*1024**2:10*1024**2
 let size=0
 const chunks=[]
 for await(const chunk of req){
  size+=chunk.length
  ensure(size<=max,bytes?'单张图片请控制在 12 MB 以内':'文件太大，请拆分后再导入',413)
  chunks.push(chunk)
 }
 const b=Buffer.concat(chunks)
 if(bytes)return b
 try{
  const value=JSON.parse(b.toString('utf8'))
  if(!value||typeof value!=='object'||Array.isArray(value))throw Error()
  return value
 }catch{throw new Problem('请求格式错误')}
}
function account(state){
 const file=path.join(state,'author.json')
 const sessions=new Map()
 const lifetime=14*86400
 let failures=[],changing=false
 function locked(){return fs.existsSync(file)}
 function current(req){
  const token=req.headers.cookie?.split(/;\s*/).find(k=>k.startsWith(cookieName+'='))?.slice(cookieName.length+1)
  if(!locked()||sessions.get(token)>Date.now())return true
  return false
 }
 function session(res,login){
  for(const [k,t] of sessions)if(t<=Date.now())sessions.delete(k)
  const token=login?random():''
  if(login)sessions.set(token,Date.now()+lifetime*1000)
  res.setHeader('Set-Cookie',cookieName+'='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+(login?lifetime:0))
 }
 async function verify(password){
  const {salt,key}=JSON.parse(fs.readFileSync(file,'utf8'))
  failures=failures.filter(time=>Date.now()-time<60000)
  ensure(failures.length<8,'请稍等一分钟再试',429)
  failures.push(Date.now())
  const got=await derive(password,salt,64)
  ensure(timingSafeEqual(got,Buffer.from(key,'hex')),'密码不正确',401)
  failures=[]
 }
 async function handle(req,res,action,input){
  if(action==='logout'){
   const token=req.headers.cookie?.split(/;\s*/).find(k=>k.startsWith(cookieName+'='))?.slice(cookieName.length+1)
   sessions.delete(token);session(res,false);return
  }
  ensure(!changing,'正在处理登录，请稍后再试',409)
  changing=true
  try{
   const password=input.password
   ensure(typeof password==='string'&&password.length<=256,'请输入有效的密码')
   if(action==='login'){
    ensure(locked(),'尚未设置密码')
    await verify(password)
   }else{
    ensure(current(req),'请先登录',401)
    ensure(password.length>=8,'密码至少需要 8 个字符')
    if(locked())await verify(String(input.previous??'').slice(0,256))
    const salt=random(),key=(await derive(password,salt,64)).toString('hex')
    const temporary=file+'.'+random()
    fs.writeFileSync(temporary,JSON.stringify({salt,key}),{mode:0o600,flag:'wx',flush:true})
    fs.renameSync(temporary,file)
    sessions.clear()
   }
   session(res,true)
  }finally{changing=false}
 }
 return {current,locked,handle}
}
export function createStudio(project=root){
 const store=createStore(fs.realpathSync(project))
 const auth=account(store.state)
 const server=http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https: http:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'")
  function send(type,content,status=200){
   res.writeHead(status,{'Content-Type':type})
   res.end(content)
  }
  function json(data,status=200){send('application/json; charset=utf-8',JSON.stringify(data),status)}
  function ward(html){
   res.setHeader('Content-Security-Policy',"default-src 'none'; frame-ancestors 'self'; img-src data: https: http:; script-src 'unsafe-inline' blob:; style-src 'unsafe-inline'; media-src data:; worker-src blob:; connect-src blob: data:; base-uri 'none'")
   send(types.html,html)
  }
  try{
   const host='127.0.0.1:'+server.address().port
   ensure(req.headers.host===host,'请从本机写作室地址打开',403)
   const url=new URL(req.url,'http://'+host)
   const route=url.pathname,post=req.method==='POST'
   ensure(req.method==='GET'||post,'请求方法不支持',405)
   if(!post&&route==='/room')return ward(fs.readFileSync(store.output))
   if(!post&&[ '/', '/app.js','/app.css' ].includes(route)||!post&&/^\/fonts\/[\w.-]+\.(ttf|woff2?)$/.test(route)){
    const asset=route==='/'?'index.html':route.slice(1)
    return send(types[asset.split('.').pop()],fs.readFileSync(path.join(dir,'dist',asset)))
   }
   const site=req.headers['sec-fetch-site']
   ensure(!site||site==='same-origin'||site==='none','请在本机写作室中操作',403)
   if(post){
    ensure(req.headers.origin==='http://'+host&&req.headers['x-writing-room']==='1','请重新打开写作室',403)
   }
   if(route==='/api/session'&&!post)return json({locked:auth.locked(),authorized:auth.current(req)})
   if(post&&['/api/login','/api/logout','/api/password'].includes(route)){
    await auth.handle(req,res,route.slice(5),await body(req))
    return json({locked:auth.locked(),authorized:route!=='/api/logout'})
   }
   ensure(auth.current(req),'请登录写作室',401)
   if(!post&&route.startsWith('/media/')){
    const name=route.slice(7)
    ensure(posts.mediaName.test(name),'没有找到图片',404)
    return send(types[name.split('.').pop()],store.media(name))
   }
   const preview=route.match(/^\/preview\/([a-f0-9]{24})$/)
   if(!post&&preview){
    // If rendering fails, let our own preview dialog read the JSON diagnostic.
    res.setHeader('Content-Security-Policy',"default-src 'none'; frame-ancestors 'self'; base-uri 'none'")
    return ward(store.preview(preview[1]))
   }
   if(!post&&route==='/api/posts')return json(store.list(url.searchParams.get('q')??''))
   if(post&&route==='/api/posts')return json(store.create(await body(req)))
   if(post&&route==='/api/media')return json({src:store.upload(await body(req,true))})
   function download(name,mime,data){
    res.setHeader('Content-Disposition',"attachment; filename*=UTF-8''"+encodeURIComponent(name))
    send(mime,data)
   }
   if(!post&&route==='/api/export')return download('写作室备份-'+new Date().toISOString().slice(0,10)+'.zip','application/zip',store.archive())
   const match=route.match(/^\/api\/posts\/([a-f0-9]{24})(?:\/(save|action|history|markdown|export|preview))?$/)
   if(match){
    const [,id,method]=match
    if(!post&&!method)return json(store.get(id))
    if(!post&&method==='history'){
     const name=url.searchParams.get('name')
     return json(name?store.version(id,name):store.revisions(id))
    }
    if(!post&&method==='markdown')return download(path.basename(store.get(id).file),'text/markdown; charset=utf-8',store.download(id))
    if(!post&&method==='export')return download(path.basename(store.get(id).file,'.md')+'.zip','application/zip',store.archive(id))
    if(!post&&method==='preview')return ward(store.preview(id))
    if(post&&method==='save'){
     const input=await body(req)
     return json(store.save(id,input,!!input.manual))
    }
    if(post&&method==='action')return json(store.action(id,await body(req)))
   }
   throw new Problem('没有找到请求的内容',404)
  }catch(error){
   if(!(error instanceof Problem))console.error(error)
   if(res.headersSent)return res.end()
   const msg=error instanceof Problem?error.message:'读写失败，请检查本机文件权限和磁盘空间后重试'
   json({error:msg},error.status??500)
  }
 })
 return server
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const port=Number(process.env.STUDIO_PORT??4187)
 const url='http://127.0.0.1:'+port+'/'
 const open=()=>{if(process.argv.includes('--open')&&process.platform==='darwin')spawn('open',[url],{stdio:'ignore'}).unref()}
 await buildStudio()
 const app=createStudio()
 app.on('error',async error=>{
  if(error.code==='EADDRINUSE'){
   const current=await fetch(url+'api/session').then(r=>r.json()).catch(()=>null)
   if(typeof current?.authorized==='boolean'){console.log('写作室已经运行在 '+url);open();return}
   console.error('端口正忙，请设置 STUDIO_PORT 后再启动。')
  }else console.error(error)
  process.exitCode=1
 })
 app.listen(port,'127.0.0.1',()=>{
  console.log('林间写作室已打开  '+url+'\n保持窗口开启。按 Control + C 停止服务。')
  open()
 })
}

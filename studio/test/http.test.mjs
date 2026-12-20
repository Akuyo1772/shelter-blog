import test from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import os from 'node:os'
import fs from 'node:fs'
import {createStudio} from '../server.mjs'

test('登录、退出、写入来源、备份权限和公开的病房页面相互独立',async t=>{
 const tmp=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'writer-http-')))
 fs.mkdirSync(path.join(tmp,'lab'))
 fs.writeFileSync(path.join(tmp,'lab/index.html'),'公开的病房')
 const server=createStudio(tmp)
 t.after(()=>{
  server.closeAllConnections()
  server.close()
  fs.rmSync(tmp,{recursive:true,force:true,maxRetries:3})
 })
 await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve))
 const base='http://127.0.0.1:'+server.address().port
 const get=(route,cookie='')=>fetch(base+route,{headers:{cookie}})
 const post=(route,data,cookie='',origin=base)=>fetch(base+route,{
  method:'POST',headers:{origin,cookie,'X-Writing-Room':'1'},body:JSON.stringify(data)})
 const cookieOf=res=>res.headers.get('set-cookie').split(';')[0]
 assert.deepEqual(await (await get('/api/session')).json(),{locked:false,authorized:true})
 assert.equal((await post('/api/posts',{},'','https://example.invalid')).status,403)
 assert.equal((await fetch(base+'/api/posts',{method:'POST',headers:{origin:base},body:'{}'})).status,403)
 const created=await (await post('/api/posts',{name:'一篇.md',source:'仅作者可读的初稿'})).json()
 assert.equal(created.status,'draft')
 assert.equal((await post('/api/password',{password:'short'})).status,400)
 const password='author-in-a-test'
 const locked=await post('/api/password',{password})
 assert.equal(locked.status,200)
 const cookie=cookieOf(locked)
 assert.match(locked.headers.get('set-cookie'),/HttpOnly; SameSite=Strict/)
 assert.doesNotMatch(fs.readFileSync(path.join(tmp,'.writing-room/author.json'),'utf8'),/author-in-a-test/)
 for(const route of ['/api/posts','/api/posts/'+created.id,'/api/export','/preview/'+created.id,'/api/posts/'+created.id+'/history']){
  assert.equal((await get(route)).status,401,route)
 }
 assert.equal(await (await get('/room')).text(),'公开的病房')
 assert.equal((await get('/.writing-room/author.json',cookie)).status,404)
 assert.equal((await get('/api/posts',cookie)).status,200)
 assert.equal((await get('/api/export',cookie)).headers.get('content-type'),'application/zip')
 assert.equal((await post('/api/password',{password,previous:'wrong'},cookie)).status,401)
 assert.equal((await post('/api/logout',{},cookie)).status,200)
 assert.equal((await get('/api/posts',cookie)).status,401)
 assert.equal((await post('/api/login',{password:'incorrect'})).status,401)
 const login=await post('/api/login',{password})
 assert.equal(login.status,200)
 const newCookie=cookieOf(login)
 assert.notEqual(newCookie,cookie)
 assert.equal((await get('/api/posts',newCookie)).status,200)
 const changed=await post('/api/password',{previous:password,password:'another-temporary-password'},newCookie)
 assert.equal(changed.status,200)
 assert.equal((await get('/api/posts',newCookie)).status,401)
 assert.equal((await get('/api/posts',cookieOf(changed))).status,200)
})

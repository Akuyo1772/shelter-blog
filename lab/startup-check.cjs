// Simulate fast input as soon as HTML is available. Include both offline
// fallbacks, and verify that a busy visitor cannot lose the first click.
const headless=require('./headless.cjs')
const assert=require('node:assert/strict')
const file=process.argv[2]||'index.html'
async function check(which,local=false){
 await headless(async({load,call,evaluate})=>{
  await call('Page.addScriptToEvaluateOnNewDocument',{source:`
   if(${local}){window.Worker=undefined;Uint8Array.fromBase64=undefined}
   window.started=[]
   if(window.Worker){
    const WorkerBase=window.Worker
    window.Worker=class extends WorkerBase{
     postMessage(task,...args){
      this.addEventListener('message',()=>started.push(task))
      super.postMessage(task,...args)
     }
    }
   }
   document.addEventListener('DOMContentLoaded',()=>{
    window.early=!document.querySelector('nav button')
    document.getElementById('${which}').click()
    if('${which}'==='direct')setTimeout(()=>{
     window.readFirst=document.querySelector('dialog.catalogue')?.open&&
      !document.querySelector('canvas')&&started.length===0
     document.getElementById('close').click()
    },350)
   })
  `})
  await load(file,'gate',390,844,2)
  const sleep=ms=>evaluate('new Promise(r=>setTimeout(r,'+ms+'))')
  assert(await evaluate('early'))
  if(!local)assert.deepEqual(await evaluate('started.sort()'),['figure','paint'])
  if(which==='direct'){
   assert(await evaluate('readFirst'),'3D setup started while reading')
   assert(await evaluate('document.getElementById("gate").classList.contains("live")'))
   await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]})
   await evaluate('document.getElementById("visit").click()')
  }
  for(let n=0;n<100;n++){
   if(await evaluate('document.getElementById("gate").hidden'))break
   await sleep(75)
  }
  assert(await evaluate('document.getElementById("gate").hidden&&location.hash==="#1"'))
  await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]})
  await evaluate("document.querySelector('nav button:nth-child(3)').click()")
  const gl=await evaluate('document.querySelector("canvas").getContext("webgl2").getError()')
  assert.equal(gl,0)
  await evaluate('document.getElementById("exit").click()')
  assert(await evaluate('!document.getElementById("gate").hidden&&location.hash==="#gate"'))
  console.log('Early',which,local?'without workers or native base64':'with workers','· phone entry and exit OK')
 })
}
;(async()=>{
 await check('direct')
 await check('visit',true)
})().catch(e=>{console.error(e);process.exitCode=1})

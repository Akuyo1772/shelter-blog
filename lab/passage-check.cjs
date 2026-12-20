// Real clock, targeting the spines and loose manuscripts by rendered position.
const assert=require('node:assert/strict')
const headless=require('./headless.cjs')
headless(async({load,call,evaluate})=>{
 await load('index.html','5')
 const motion=enabled=>call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:enabled?'no-preference':'reduce'}]})
 const pause=n=>evaluate('new Promise(resolve=>setTimeout(resolve,'+n+'))')
 async function until(condition){
  for(let tries=0;tries<90;tries++){
   if(await evaluate(condition))return
   await pause(75)
  }
  throw Error('Timeout: '+condition)
 }
 const click=selector=>evaluate('document.querySelector("'+selector+'").click()')
 const point=async(x,y)=>{
  for(const type of ['mouseMoved','mousePressed','mouseReleased'])await call('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1})
 }
 const escape=async()=>{
  for(const type of ['keyDown','keyUp'])await call('Input.dispatchKeyEvent',{type,key:'Escape',code:'Escape',windowsVirtualKeyCode:27})
 }
 const checkHome=()=>until('!document.body.classList.contains("taking")&&!document.querySelector("dialog").open&&document.querySelector("#skip").hidden')
 const ready=()=>until('document.querySelector("dialog").open&&!document.querySelector("dialog").inert&&document.querySelector("#skip").hidden')
 const taking=()=>until('document.body.classList.contains("taking")&&!document.querySelector("#skip").hidden')
 const checkArticle=async i=>{
  await ready()
  assert(await evaluate('document.querySelector("section h2").textContent===articles['+i+'].title'))
  assert(await evaluate('document.querySelector("dialog").scrollWidth<=innerWidth+1'))
 }
 const size=(width,height)=>call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false})
 const go=async n=>{await motion(false);await click('nav button:nth-child('+n+')');await motion(true)}
 await motion(true)
 await point(406,461);await taking()
 await checkArticle(0)
 await click('#close');await checkHome()
 await point(406,461);await taking();await pause(390);await escape();await checkHome()
 await point(586,457);await taking();await point(600,360);await checkArticle(1)
 assert.equal(await evaluate('document.querySelectorAll("article math").length'),2)
 await evaluate('document.querySelector("dialog").scrollTop=400')
 assert(await evaluate('document.querySelector("dialog").scrollTop>0'))
 await size(390,844)
 await escape();await checkHome()
 await point(337,527);await taking();await checkArticle(2)
 await click('#close');await point(180,420);await checkHome()
 console.log('Spines · complete, interrupted, skipped, returned, resized and selected on phone')
 await size(1100,680)
 await go(4)
 await point(752,458);await taking();await checkArticle(2)
 await click('section > button');await click('.item');await checkArticle(0)
 await escape();await checkHome()
 await point(585,417);await taking()
 await motion(false);await checkArticle(1)
 await click('#close');await checkHome()
 await go(3)
 await point(697,505);await taking();await ready()
 assert.equal(await evaluate('document.querySelectorAll(".item").length'),3)
 await click('.item');await checkArticle(0)
 await click('#close');await checkHome()
 assert(await evaluate('document.querySelector("canvas").getContext("webgl2").getError()===0'))
 console.log('Desk, catalogue, switching to reduced motion and sharing Yuyu’s book OK')
}).catch(e=>{console.error(e);process.exitCode=1})

const assert=require('node:assert/strict')
require('./headless.cjs')(async({load,call,evaluate})=>{
 await load('index.html','6')
 const click=s=>evaluate('document.querySelector("'+s+'").click()')
 async function shot(name){
  await evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))')
  if(process.env.OUT)require('fs').writeFileSync(process.env.OUT+'/'+name+'.png',Buffer.from((await call('Page.captureScreenshot',{format:'png'})).data,'base64'))
 }
 await click('#shade');await shot('shade')
 assert(await evaluate('document.querySelector("#shade").ariaPressed==="true"'))
 await click('nav button:nth-child(3)');await shot('seat')
 await click('#lamp');await shot('warm')
 await click('#shade');await shot('open')
 assert(await evaluate('document.querySelector("#shade").ariaPressed==="false"'))
}).catch(e=>{console.error(e);process.exitCode=1})

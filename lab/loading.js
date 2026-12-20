// The HTML reader works without WebGL. Defer the next construction step
// while a visitor is already reading, or while this tab is in the background.
const once=(target,event)=>new Promise(done=>target.addEventListener(event,done,{once:true}))
async function visible(){
 const reader=document.querySelector('dialog')
 while(document.hidden||reader.open){
  if(document.hidden)await once(document,'visibilitychange')
  else await once(reader,'close')
 }
}

export async function firstPaint(){
 if(document.readyState==='loading')await once(document,'DOMContentLoaded')
 await visible()
 await new Promise(done=>requestAnimationFrame(()=>setTimeout(done,0)))
 await visible()
}

// Queue ordinary tasks. A chain of boosted scheduler.yield continuations
// can run ahead of both worker startup messages until we await the result.
// MessageChannel also avoids the delay imposed on deeply nested timers.
let channel
const pending=[]
export async function pause(){
 if(!channel){
  channel=new MessageChannel()
  channel.port1.onmessage=()=>pending.shift()()
 }
 await new Promise(done=>{pending.push(done);channel.port2.postMessage(0)})
 await visible()
}

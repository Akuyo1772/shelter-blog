import {gsap} from 'gsap'
import {take} from './take.js'
const ease=(t,a,b)=>{
 const x=Math.min(1,Math.max(0,(t-a)/(b-a)))
 return x*x*(3-2*x)
}
let last=0

// One reversible timeline for pickup, reading, cancellation and return.
// The modal owns focus while it is visible. Escape during the approach
// reverses from the current page angle, even if the book is still closed.
export function passage({source,article,renderer,cam,draw,pose,read,done,still,dlg}){
 const item=source?.userData.pickup,chair=!source
 const duration=chair?1.65:item.kind==='desk'?1.84:2.02
 const skip=document.getElementById('skip')
 const state={t:0}
 const quick=performance.now()-last<17000&&last>0
 let tween,back=false,ready=false,ended=false
 const flight=source?take(source,article,renderer,cam,draw):null
 function surface(t){
  const frame=chair?pose(t,back):flight.render(t)
  const start=chair?.667:.796
  if(t<=start){
   if(dlg.open)dlg.close()
   return
  }
  if(!dlg.open)read(item?.index)
  const {style}=dlg
  const f=ease(t,start,chair?.945:.874)
  style.opacity=f
  if(chair){
   style.maskImage='radial-gradient(ellipse at 50% 57%,black '+(f*108)+'%,transparent '+(f*108+50)+'%)'
   style.transform='scale('+(1.05-f*.05)+')'
   return
  }
  const {x,y,width,height}=frame
  const scale=Math.min(1,width/Math.min(848,innerWidth),height/innerHeight)
  const edge=Math.max(0,(innerWidth-width/scale)*.5)
  style.clipPath='inset(0 '+edge+'px)'
  style.transform='translate('+(x-innerWidth/2)+'px,'+(y-innerHeight/2)+'px) scale('+scale+')'
 }
 function release(){
  dlg.style.removeProperty('opacity')
  dlg.style.removeProperty('clip-path')
  dlg.style.removeProperty('transform')
  dlg.style.removeProperty('mask-image')
  dlg.classList.remove('turning','onpaper')
  dlg.inert=false
 }
 function complete(){
  ready=true
  skip.hidden=true
  release()
  if(back){
   ended=true
   if(dlg.open)dlg.close()
   flight?.dispose()
   document.body.classList.remove('taking')
   still.removeEventListener('change',skipNow)
   skip.onclick=null
   last=performance.now()
   done()
  }else document.getElementById('close').focus({preventScroll:true})
 }
 function play(){
  tween?.kill()
  ready=false
  document.body.classList.add('taking')
  dlg.classList.add('turning')
  dlg.classList.toggle('onpaper',!chair)
  dlg.inert=true
  skip.hidden=false
  skip.focus({preventScroll:true})
  const length=back?state.t*(chair?1.23:.99):duration*(quick?.64:1)
  if(still.matches||length<.035)return skipNow()
  tween=gsap.to(state,{t:back?0:1,duration:length,ease:'none',onUpdate:()=>surface(state.t),onComplete:complete})
 }
 function skipNow(){
  if(ready||ended)return
  tween?.kill()
  state.t=back?0:1
  surface(state.t)
  complete()
 }
 function close(){
  if(back||still.matches){
   back=true;ready=false;skipNow()
  }else{back=true;play()}
 }
 function resize(){
  flight?.capture()
  if(!ready)surface(state.t)
 }
 skip.onclick=skipNow
 still.addEventListener('change',skipNow)
 surface(0)
 play()
 return {skip:skipNow,close,resize,playing:()=>!ready}
}

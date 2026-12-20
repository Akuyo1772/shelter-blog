import {pause} from './loading.js'
import {idleFrames} from './quality.js'
import * as T from 'three'
import {buildExterior} from './masonry.js'
import {warmup} from './prepare.js'
import {cloudCover,minerals} from './weather.js'
import {grounds} from './grounds.js'
import {garden} from './garden.js'
import {gsap} from 'gsap'

export async function courtyard(renderer,gate,quality){
 const scene=new T.Scene()
 const eye=new T.PerspectiveCamera(44,1,.065,156)
 scene.background=new T.Color(0xb5c4d0)
 scene.fog=new T.FogExp2(0xa6b9cb,.0165)
 scene.add(new T.HemisphereLight(0xd6e6ff,0xaba9a7,2.24))
 const sun=new T.DirectionalLight(0xffefde,1.68)
 sun.position.set(8,19,7);sun.target.position.set(-2,2,-10)
 sun.castShadow=true
 // Only the fixed architecture casts a shadow. The swaying leaves do not.
 sun.shadow.autoUpdate=false;sun.shadow.needsUpdate=true
 Object.assign(sun.shadow.camera,{left:-17,right:17,top:17,bottom:-17,near:.1,far:55})
 sun.shadow.mapSize.set(1536,1536)
 sun.shadow.bias=-.00016;sun.shadow.normalBias=.017
 scene.add(sun,sun.target)
 const clouds=cloudCover()
 clouds.wrapS=clouds.wrapT=T.RepeatWrapping
 clouds.repeat.set(6,2.6)
 const sky=new T.Mesh(new T.SphereGeometry(93,60,32),new T.MeshBasicMaterial({map:clouds,side:T.BackSide,fog:false}))
 scene.add(sky)
 await pause()
 const surfaces=await minerals()
 await pause()
 const b=buildExterior(scene,surfaces)
 await pause()
 await grounds(scene,b)
 await pause()
 const wind=await garden(scene,b)
 await pause()
 b.finish()
 quality.lights(scene)
 await warmup(renderer,scene,eye)
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const pointer=new T.Vector2(),tilt=new T.Vector2()
 let running=false,seconds=0
 const step={t:0}
 function render(){
  quality.observe(!running&&step.t>0&&step.t<1)
  wind(seconds+step.t*1.86)
  const a=innerWidth/innerHeight
  const tall=1-T.MathUtils.smoothstep(a,.57,1.32)
  const t=step.t,dx=tilt.x*(1-t),dy=tilt.y*(1-t)
  const lift=.293+.043*tall
  eye.aspect=a
  eye.fov=44+11*tall-5*t
  eye.position.set(dx*.104,1.14-dy*.041+.026*Math.sin(t*13)*Math.sin(t*Math.PI),5.397+tall*1.96-13.48*t)
  eye.rotation.set(T.MathUtils.lerp(lift,.082,t)-.004*dy,.004*dx,0)
  const offset=(.143-.14*tall)*(1-t)
  eye.setViewOffset(innerWidth,innerHeight,-innerWidth*offset,0,innerWidth,innerHeight)
  renderer.render(scene,eye)
 }
 const idle=idleFrames(()=>running,()=>quality.interval,delta=>{
  seconds+=delta
  tilt.lerp(pointer,1-Math.pow(.883,delta*20))
  render()
 })
 function refresh(){
  idle.stop()
  if(!running||document.hidden)return
  if(reduced.matches){tilt.set(0,0);pointer.set(0,0)}
  render();idle.start()
 }
 gate.onpointermove=e=>{
  if(!reduced.matches&&e.pointerType!=='touch')pointer.set(e.clientX/innerWidth*2-1,e.clientY/innerHeight*2-1)
 }
 gate.onpointerleave=()=>pointer.set(0,0)
 reduced.addEventListener('change',refresh)
 document.addEventListener('visibilitychange',refresh)
 function show(){
  step.t=0;running=true;renderer.shadowMap.needsUpdate=true
  gate.classList.add('live')
  refresh()
 }
 function stop(){
  running=false;idle.stop();renderer.shadowMap.needsUpdate=true
 }
 function cross(enter){
  stop()
  if(reduced.matches){enter();return}
  gate.classList.add('walking')
  gsap.to(step,{t:1,duration:1.86,ease:'sine.inOut',onUpdate(){
   render()
   gate.style.setProperty('--closing',T.MathUtils.smoothstep(step.t,.72,.976))
  },onComplete:enter})
 }
 return {render,show,cross,stop}
}

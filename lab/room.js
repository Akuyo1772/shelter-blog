import {quality,idleFrames} from './quality.js'
import {batchFixtures,visibility} from './visibility.js'
import {prepare,unpack,warmup,initialShadows} from './prepare.js'
import {pause,firstPaint} from './loading.js'
import {grove} from './grove.js'
import {pickTargets,primePicking} from './picking.js'
import {conversation} from './dialogue.js'
import motion from './greeting.cjs'
import {sunwash} from './sunwash.js'
import {sunlight,canopyMap} from './window-ray.js'
import {valley,dust} from './air.js'
import {windowlight} from './windowlight.js'
import {keepsake} from './keepsake.js'
import {autumn} from './autumn.js'
import {radio} from './radio.js'
import {atmosphere,daylight} from './atmosphere.js'
import {seat,yuyu} from './yuyu.js'
import {detail} from './details.js'
import {furnish} from './furnishings.js'
import {passage} from './passage.js'
import {courtyard} from './courtyard.js'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {gsap} from 'gsap'
const $=s=>document.querySelector(s),dlg=$('dialog'),page=$('section'),tip=$('#tip'),title=$('h1')
const gate=$('#gate'),visit=$('#visit'),stopRadio=radio($('#sound'))
const remember=(key,val)=>{try{if(val!==undefined)localStorage.setItem('ward.'+key,val);return localStorage.getItem('ward.'+key)}catch{return null}}
let noticeTimer
function notice(text){
 clearTimeout(noticeTimer);$('#notice').textContent=text
 noticeTimer=setTimeout(()=>$('#notice').textContent='',3500)
}
function clock(){
 const t=Math.max(0,Math.floor((Date.parse('2027-10-30T15:00:00+08:00')-Date.now())/1000))
 $('#days').textContent=Math.floor(t/86400)
 $('time').textContent=[3600,60,1].map(n=>String(Math.floor(t/n)%(n===3600?24:60)).padStart(2,'0')).join(':')
}
clock();setInterval(()=>{if(!gate.hidden)clock()},1000)
let query='',category='',trip
const holding=articles.findIndex(a=>a.yuyu)
const inHand=holding<0?undefined:holding
const searchIndex=new Map()
function element(tag,text,parent=page){
 const node=document.createElement(tag);node.textContent=text;parent.append(node);return node
}
function read(i){
 page.replaceChildren()
 dlg.classList.toggle('story',i!=null)
 dlg.classList.toggle('catalogue',i==null)
 dlg.setAttribute('aria-label',i==null?'书房目录':articles[i].title)
 if(i==null){
 element('h2','书房目录')
 const input=element('input','');input.type='search';input.placeholder='搜索标题、正文或标签';input.setAttribute('aria-label',input.placeholder);input.value=query
 const filters=element('div','');filters.className='filters'
 const results=element('div','')
 function update(){
 results.replaceChildren()
 articles.forEach((a,j)=>{
 if(category&&a.category!==category)return
 if(query.trim()){
  if(!searchIndex.has(a)){
   const template=document.createElement('template')
   template.innerHTML=a.html
   searchIndex.set(a,[a.title,a.category,a.description,...a.tags,template.content.textContent].join(' ').toLowerCase())
  }
  if(!searchIndex.get(a).includes(query.trim().toLowerCase()))return
 }
 const b=element('button','',results);b.className='item'
 element('span',a.date+'　/　'+a.category+'　 ·　'+a.tags.join('　'),b)
 b.append(a.title)
 if(a.description)element('small',a.description,b)
 b.onclick=()=>read(j)
 })
 if(!results.children.length)element('p','没有找到符合条件的手稿。',results)
 }
 for(const k of ['',...new Set(articles.map(a=>a.category))]){
 const b=element('button',k||'全部',filters);b.classList.toggle('active',category===k)
 b.onclick=()=>{category=k;for(const c of filters.children)c.classList.toggle('active',c===b);update()}
 }
 input.oninput=()=>{query=input.value;update()};update()
 }else{
 const a=articles[i]
 const imprint=element('div','林 间 手 记　　/　　'+String(i+1).padStart(2,'0'))
 imprint.className='imprint'
 element('h2',a.title)
 element('div',a.date.replaceAll('-',' . ')+'　 /　 '+a.category).className='byline'
 if(a.cover){
  const img=element('img','')
  img.className='story-cover';img.alt='';img.src=a.cover
 }
 element('article','').innerHTML=a.html
 const back=element('button','← 书房目录')
 back.onclick=()=>read();back.className='back'
 }
 if(!dlg.open)dlg.showModal()
 dlg.scrollTop=0
 $('#close').focus({preventScroll:true})
}
$('#direct').onclick=()=>read()
$('#read').onclick=()=>read()
function fail(e){
 document.body.classList.remove('arriving')
 console.error(e);gate.hidden=false;gate.classList.remove('live','walking');$('#error').textContent='病房加载失败，仍可直接阅读手稿。';visit.disabled=true
}
async function boot(){
const start=Number(location.hash.slice(1))-1
const named=Number.isInteger(start)&&start>=0&&start<6
const outside=location.hash==='#gate'||(!named&&remember('visited')!=='1')
if(!outside&&(!named||start===2)){
 gate.hidden=true
 document.body.classList.add('arriving')
}
let yard,opening,inYard=false,awaiting=false,paintRoom,pendingSize=false
function closeReading(){
 if(trip){
  // Recapture the background at the final size before the reverse flight.
  if(pendingSize)refresh(true)
  trip.close()
 }else dlg.close()
}
$('#close').onclick=closeReading
dlg.oncancel=e=>{e.preventDefault();closeReading()}
const requested=new URLSearchParams(location.search).get('post')
if(requested){
 const entry=articles.findIndex(a=>a.id===requested)
 read(entry<0?undefined:entry)
}
visit.onclick=()=>{awaiting=true;$('#error').textContent='正在准备病房…'}
await firstPaint()
const scene=new T.Scene(),cam=new T.PerspectiveCamera(50,1,.015,30)
scene.background=new T.Color(0xc5d8dc)
const renderer=new T.WebGLRenderer({antialias:true}),c=renderer.domElement
document.body.append(c)
const qualityMode=quality(renderer,remember)
// Reading uses HTML. Changes to the address bar, orientation or window
// should not reallocate a covered WebGL buffer on every resize event.
function refresh(returning=false){
 if(document.hidden||(!returning&&dlg.open&&!trip?.playing())){
  pendingSize=true;return
 }
 pendingSize=false
 qualityMode.resize()
 if(inYard)yard?.render()
 else if(trip)trip.resize()
 else paintRoom?.()
}
function resumeSize(){if(pendingSize)refresh()}
window.onresize=()=>refresh()
qualityMode.onChange(refresh)
document.addEventListener('visibilitychange',resumeSize)
dlg.addEventListener('close',resumeSize)
renderer.shadowMap.enabled=true;renderer.shadowMap.autoUpdate=false
renderer.shadowMap.type=T.PCFSoftShadowMap
async function displayYard(){
 inYard=true
 try{
  if(!yard){
   opening??=courtyard(renderer,gate,qualityMode)
   yard=await opening
  }
  if(inYard)yard.show()
 }catch(e){
  console.warn('Courtyard fallback',e)
  opening=null;inYard=false;yard?.stop();gate.classList.remove('live')
 }
}
if(outside){await pause();await displayYard()}
// Let the courtyard submit its first frame before competing with the
// character and wall workers. Returning visitors start them immediately.
const jobs=prepare()
const sky=new T.HemisphereLight();scene.add(sky)
const sun=new T.DirectionalLight();scene.add(sun)
const light=new T.PointLight(0xffedd4,1.55,6);light.position.set(1.6,2.42,-2);scene.add(light)
const names=['门口','绕帘','探病椅','书桌','书架','窗边']
async function init(g){
 scene.add(g.scene)
 const curtain=await furnish(g.scene,articles)
 await pause()
 const mood=await detail(g.scene,articles)
 const setWindow=windowlight(g.scene)
 await pause()
 // Once her seated pose is known, fit the sheet and quilt while the
 // worker finishes the moving locks and hands.
 const legs=seat(g.scene)
 await pause()
 const slide=await atmosphere(g.scene,legs)
 await pause()
 batchFixtures(g.scene)
 await pause()
 const head=await yuyu(g.scene,legs,jobs.figure)
 keepsake(g.scene)
 await pause()
 const maps=await jobs.paint
 grove(g.scene,maps?.valley)
 await pause()
 const day=sunlight()
 day.mask=canopyMap()
 daylight(scene,g.scene,renderer,sun,maps?.walls)
 await pause()
 const wind={value:0}
 const bookHeight={value:.83}
 sunwash(g.scene,wind,bookHeight,day)
 const season=autumn(g.scene,head,wind)
 valley(g.scene,day)
 const motes=dust(g.scene,wind,day)
 function idle(t){season(t);motes(t)}
 idle(0)
 const views=g.cameras.sort((a,b)=>a.name.localeCompare(b.name))
 head.userData.seat.copy(head.parent.worldToLocal(views[2].getWorldPosition(new T.Vector3())))
 views[2].lookAt(2.65,1.038,-3.375);views[2].fov=49
 views[3].position.set(1.16,1.395,-3.09)
 views[3].lookAt(1.16,.89,-3.855)
 views[3].fov=47
 views[4].rotateX(.065)
 views[4].fov+=4
 views[5].position.set(1.17,1.5,-3.43)
 views[5].lookAt(.965,1.77,-4.42)
 views[5].fov=51
 qualityMode.lights(scene)
 const render=visibility(g.scene,head,views[0],qualityMode)
 const still=matchMedia('(prefers-reduced-motion: reduce)')
 const cloth={t:0},toggle=$('#cloth')
 toggle.onclick=()=>{
 const t=toggle.dataset.open==='1'?0:1
 toggle.dataset.open=String(t);toggle.textContent=t?'合上床帘':'拉开床帘'
 // Both drapes receive shadows but neither casts them (see daylight).
 gsap.to(cloth,{t,duration:still.matches?0:.9,overwrite:true,onUpdate(){curtain(cloth.t);changed()}})
 }
 const lamp=$('#lamp'),clockLight={t:remember('warm')==='1'?1:0}
 const color=new T.Color()
 function ambient(){
   sky.intensity=(1.23+.05*clockLight.t)*(1-.21*day.shade.value)
 }
 function applyLight(t){
   day.set(t);setWindow(t);mood(t)
   const {x,y}=day.slope.value
   sun.position.copy(sun.target.position)
   sun.position.x+=4.6*x;sun.position.y+=4.6*y;sun.position.z-=4.6
   sun.color.set(0xfff5e4).lerp(color.set(0xffcd8c),t)
   sun.intensity=2.22+1.14*t
   sky.color.set(0xe0ecff).lerp(color.set(0xffede8),t)
   sky.groundColor.set(0xb8a29d).lerp(color.set(0xc6a498),t)
   ambient()
   light.color.set(0xffedd4).lerp(color.set(0xffc293),t)
   light.intensity=1.55+.7*t
   renderer.shadowMap.needsUpdate=true
 }
 function showMode(warm){
   document.body.classList.toggle('warm',warm)
   lamp.textContent=warm?'冷色':'暖色'
 }
 showMode(!!clockLight.t)
 applyLight(clockLight.t)
 lamp.onclick=()=>{
   const warm=!document.body.classList.contains('warm')
   remember('warm',warm?'1':'0');showMode(warm)
   gsap.to(clockLight,{t:+warm,duration:still.matches?0:.93,overwrite:true,ease:'sine.inOut',
    onUpdate(){applyLight(clockLight.t);changed()}})
 }
 
 const shade=$('#shade'),drape={t:0}
 shade.onclick=()=>{
  const closed=shade.getAttribute('aria-pressed')!=='true'
  shade.setAttribute('aria-pressed',String(closed))
  shade.textContent=closed?'拉开窗帘':'拉上窗帘'
  gsap.to(drape,{t:+closed,duration:still.matches?0:1.24,ease:'sine.inOut',overwrite:true,onUpdate(){
   slide(drape.t)
   day.shade.value=T.MathUtils.smoothstep(drape.t,.18,1)
   ambient();changed()
  }})
 }
 const targets=pickTargets(g.scene)
 await pause()
 await Promise.all([warmup(renderer,scene,cam),primePicking(targets)])
 function poseReader(time,blink,voice){
  const data=head.userData
  const expression=motion.pose(head,data.book,time,data.breath,data.tilt)
  bookHeight.value=.56+data.book.position.y-.102*Math.cos(data.book.rotation.x)
  expression.blink=Math.max(expression.blink,blink)
  voice?.(expression)
  data.expression(expression)
  data.drape()
  return data
 }
 // While the courtyard is visible its own shadow pass uses the renderer.
 // Entering from outside updates the room shadows during the transition.
 if(!outside){
  poseReader(0,0)
  await initialShadows(renderer,scene,cam)
 }
 let queued=false,dirty=false
 // Curtain, lighting and expression tweens can all advance in one tick.
 // Only render the final state. Book captures and immediate tests stay synchronous.
 function changed(){
  if(still.matches){draw();return}
  if(queued)return
  queued=true
  queueMicrotask(()=>{
   queued=false
   if(trip||inYard)return
   if(dlg.open||document.hidden){dirty=true;return}
   draw()
  })
 }
 function resume(){
  if(dirty&&!dlg.open&&!document.hidden&&!trip&&!inYard)draw()
 }
 dlg.addEventListener('close',resume)
 document.addEventListener('visibilitychange',resume)
 const buttons=names.map((n,i)=>{let b=document.createElement('button');b.textContent=n;b.onclick=()=>go(i);$('nav').append(b);return b})
 let index=0,drag,anim,yaw=0,pitch=0,fov=views[0].fov,seatWeight=0,deskWeight=0,shelfWeight=0
 let lookFrame=0,lastLook=-Infinity
 const gesture={time:0,blink:0}
 let share=0,greeting,eyelids
 const changing=[cloth,clockLight,drape],talk=$('#talk')
 let elapsed=0
 const resting=idleFrames(
  ()=>gate.hidden&&!inYard&&!trip&&(index!==4||yaw!==0||pitch!==0),
  ()=>talk.open?(qualityMode.eco?60:40):qualityMode.interval,
  delta=>{
   if(anim||drag||gsap.isTweening(changing))return
   elapsed+=delta;idle(elapsed)
   if(!greeting?.isActive()&&!eyelids?.isActive())draw()
  }
 )
 const speak=conversation(cues,remember,()=>{
  if(index!==2||anim||trip||dlg.open||!gate.hidden)return false
  greeting?.kill();eyelids?.kill();gesture.blink=0;tip.hidden=true
  function update(){renderer.shadowMap.needsUpdate=true;changed()}
  if(still.matches){gesture.time=2.1;update()}
  else greeting=gsap.to(gesture,{time:2.1,duration:.85,ease:'sine.inOut',onUpdate:update})
  return true
 },()=>{
  greeting?.kill()
  function update(){renderer.shadowMap.needsUpdate=true;changed()}
  if(still.matches){gesture.time=0;update()}
  else greeting=gsap.to(gesture,{time:0,duration:.86,ease:'sine.inOut',onUpdate:update})
 },still)
 function draw(){
 if(inYard)return
 // A concurrent light or curtain update already includes the latest look.
 if(lookFrame){cancelAnimationFrame(lookFrame);lookFrame=0}
 dirty=false
 qualityMode.observe(!trip&&!still.matches&&!drag&&(anim||greeting?.isActive()||gsap.isTweening(changing)))
 const data=poseReader(gesture.time,gesture.blink,speak)
 cam.aspect=innerWidth/innerHeight
 // Leave space below the book when it lowers. On tall displays the
 // optical centre shifts towards her without moving the visitor's chair.
 const aspect=cam.aspect,widen=Math.max(1,Math.min(1.48,16/9/aspect))
 const margin=Math.max(widen,1.134,Math.min(2.16,.88/aspect))
 // On wider screens the navigation occupies the bottom of the lap.
 // Reserve that space while keeping the visitor at the same eye point.
 const lap=seatWeight*T.MathUtils.smoothstep(aspect,1.14,1.56)
 const extra=lap*(.068+.035*(1-T.MathUtils.smoothstep(innerHeight,400,610)))
 // Keep all three spines and all three manuscripts inside phone screens.
 const objects=deskWeight*Math.max(0,Math.min(2.55,1.015/aspect)-widen)
              +shelfWeight*Math.max(0,Math.min(2.28,.79/aspect)-widen)
 const scale=T.MathUtils.lerp(widen,margin,seatWeight)*(1+extra)+objects
 cam.fov=2*Math.atan(Math.tan(fov*Math.PI/360)*scale)*180/Math.PI
 const shift=(seatWeight*(1-T.MathUtils.smoothstep(aspect,.78,1.32))*.27
    +(deskWeight*.045+shelfWeight*.056)*(1-T.MathUtils.smoothstep(aspect,.54,.9)))/scale
 const down=.5*extra/(1+extra)
 if(shift||down)cam.setViewOffset(innerWidth,innerHeight,shift*innerHeight,down*innerHeight,innerWidth,innerHeight)
 else if(cam.view?.enabled)cam.clearViewOffset()
 else cam.updateProjectionMatrix()
 if(share){
  // Frame the book in her hands without disturbing the visitor's free look.
  const m=cam.projectionMatrix.elements
  const point=data.book.getWorldPosition(new T.Vector3()).applyMatrix4(cam.matrixWorldInverse)
  const zoom=1+share*.68
  m[0]*=zoom;m[5]*=zoom
  m[8]=T.MathUtils.lerp(m[8],-m[0]*point.x/point.z,share)
  m[9]=T.MathUtils.lerp(m[9],-m[5]*point.y/point.z,share)
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
 }
 render(renderer,scene,cam,cloth.t===0)
 }
 new MutationObserver(draw).observe($("#sound"),{attributes:true,attributeFilter:["aria-pressed"]})
 paintRoom=draw
 function go(i,instant=false){
 $("#chat").hidden=i!==2
 if(anim){anim.kill();anim=null}
 drag=null;tip.hidden=true;yaw=pitch=0
 const via=(index===0||i===0)&&index!==1&&i!==1&&i!==index
 const from=cam.position.clone(),q=cam.quaternion.clone(),start=fov,v=views[i],framing=seatWeight
 const desk=deskWeight,shelf=shelfWeight
 const path=[from]
 if(via)path.push(views[1].position.clone())
 path.push(v.position.clone())
 const curve=new T.CatmullRomCurve3(path,false,'catmullrom',.25)
 if(i===2)remember('visited','1')
 history.replaceState(null,'','#'+(i+1));index=i;title.textContent='0'+(i+1)+'　'+names[i];buttons.forEach((b,k)=>b.classList.toggle('active',k===i))
 function update(t){
 seatWeight=T.MathUtils.lerp(framing,i===2?1:0,t)
 deskWeight=T.MathUtils.lerp(desk,i===3?1:0,t)
 shelfWeight=T.MathUtils.lerp(shelf,i===4?1:0,t)
 if(via)curve.getPoint(t,cam.position);else cam.position.lerpVectors(from,v.position,t)
 cam.quaternion.slerpQuaternions(q,v.quaternion,t);fov=T.MathUtils.lerp(start,v.fov,t)
 if(instant||still.matches)draw();else changed()
 }
 resting.start()
 if(instant||still.matches)return update(1)
 let state={t:0};anim=gsap.to(state,{t:1,duration:via?1.65:1,ease:'power2.inOut',onUpdate:()=>update(state.t),onComplete:()=>anim=null})
 }
 function atGate(){
 resting.stop()
 document.body.classList.remove('quiet')
 if(anim){anim.kill();anim=null}
 stopRadio();gate.hidden=false;gate.classList.remove('leaving','walking')
 gate.style.removeProperty('--closing')
 gate.inert=false
 if(!inYard)displayYard()
 document.querySelectorAll('header,nav,#controls,#tools,#read').forEach(o=>o.inert=true)
 history.replaceState(null,'','#gate');clock();visit.focus()
 }
 function enter(i,transition){
 inYard=false;yard?.stop()
 go(i,true)
 document.body.classList.remove('arriving')
 document.querySelectorAll('header,nav,#controls,#tools,#read').forEach(o=>o.inert=false)
 if(transition){
 gate.classList.add('leaving');setTimeout(()=>{if(gate.classList.contains('leaving')){gate.hidden=true;resting.start()}},570)
 notice('点击床帘拉开，或选择「绕帘」走到床边')
 }else{gate.hidden=true;resting.start()}
 }
 visit.onclick=()=>{
  if(gate.inert)return
  gate.inert=true
  if(inYard&&yard)yard.cross(()=>enter(0,true));else enter(0,true)
 }
 $('#exit').onclick=()=>{if(toggle.dataset.open==='1')toggle.click();atGate()}
 $('#quiet').onclick=()=>{document.body.classList.add('quiet');tip.hidden=true}
 if(outside)atGate();else enter(views[start]?start:2,false)
 if(awaiting){$('#error').textContent='';visit.click()}
 function blink(){
 if(gate.hidden&&!document.hidden&&!dlg.open&&!trip&&[1,2].includes(index)&&!anim&&!still.matches&&!greeting?.isActive()){
 eyelids=gsap.timeline({onUpdate:changed})
 .to(gesture,{blink:1,duration:.087,ease:'power2.in'})
 .to(gesture,{blink:0,duration:.135,delay:.03,ease:'power2.out'})
 }
 setTimeout(blink,3600+Math.random()*3900)
 }
 setTimeout(blink,4400)
 function pickUp(source){
  if(trip||dlg.open||anim)return
  const item=source?.userData.pickup
  const destination=source?item?.index:inHand
  if(still.matches||source&&!item){read(destination);return}
  for(const change of gsap.getTweensOf(changing))change.progress(1)
  greeting?.kill();eyelids?.kill();gesture.blink=0
  const from=gesture.time
  function pose(t,back){
   const lift=T.MathUtils.smoothstep(t,0,.73)
   gesture.time=T.MathUtils.lerp(back?0:from,1.92,lift)
   share=T.MathUtils.smoothstep(t,.39,.94)
   renderer.shadowMap.needsUpdate=true
   draw()
   const f=T.MathUtils.smoothstep(t,.66,1)
   return {x:innerWidth/2,y:innerHeight*(.56-.06*f),width:innerWidth*(.32+.68*f),height:innerHeight*(.3+.7*f)}
  }
  function done(){
   trip=null;share=0;gesture.time=0;renderer.shadowMap.needsUpdate=true;resting.start()
   draw()
  }
  trip=passage({source,article:articles[item?.index],renderer,cam,draw,pose,read:()=>read(destination),done,still,dlg})
 }
 const ray=new T.Raycaster()
 function hit(e){
 ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},cam)
 const o=ray.intersectObjects(targets,false)[0]?.object
 if(!o)return
 const n=o.name
 if(o.userData.post!=null){const k=o.userData.post;return [articles[k].title,()=>pickUp(o.parent)]}
 if(n.startsWith('Curtain'))return [toggle.textContent,()=>toggle.click()]
 if(n.startsWith('Open_book'))return [articles[inHand]?.title||'阅读手稿',()=>pickUp(null)]
 if(n.startsWith('Book'))return ['书架目录',()=>index===4?read():go(4)]
 if(n==='FrameLinen'||n==='FrameBand')return [shade.textContent,()=>shade.click()]
 if(index===2){
  for(let part=o;part;part=part.parent){
   if(part===head.parent||part===head.userData.legs)return ['和悠悠说话',()=>$('#chat').click()]
  }
 }
 if(n.startsWith('Radio'))return ['收音机',()=>$('#sound').click()]
 if(n==='Crow')return ['悠悠的画',()=>{
 dlg.className='';dlg.setAttribute('aria-label','第七张乌鸦')
 page.replaceChildren()
 element('h2','第七张乌鸦')
 element('article','今天总算画到它了。前六张都只画了半只，它就从窗台飞走了。')
 element('p','王冠是我后来添的。你可别告诉它。')
 element('p','—— 悠悠')
 dlg.showModal()
 }]
 if(n==='Lamp')return ['切换灯光',()=>$('#lamp').click()]
 if(n==='Forest')return ['窗边',()=>go(5)]
 let i=/^(Shelf|Side|Radio)/.test(n)?4:/^(Rail|Bed|Visitor|Blanket|Body|Face|Arm|Pillow|Hair|Mattress)/.test(n)?2:/^(Frame|Sill)/.test(n)?5:/^(Desk|Top|Leg)/.test(n)?3:-1
 if(i>=0)return [names[i],()=>go(i)]
 }
 let pending=0,hover
 function point(){
  pending=0
  if(anim||drag||trip||!gate.hidden||dlg.open)return
  const e=hover,h=hit(e)
  c.style.cursor=h?'pointer':'grab';tip.hidden=!h
  if(h){
   if(tip.textContent!==h[0])tip.textContent=h[0]
   tip.style.left=Math.min(innerWidth-240,e.clientX+12)+'px'
   tip.style.top=e.clientY+16+'px'
  }
 }
 function clearHover(){cancelAnimationFrame(pending);pending=0;tip.hidden=true}
 // Keep the camera current for hit testing but submit at most one new view
 // per display frame. A release before the frame must keep the final pose.
 function look(now,force=false){
  lookFrame=0
  if(!drag||anim||trip||inYard)return
  if(dlg.open||document.hidden){dirty=true;return}
  if(!force&&qualityMode.eco&&now-lastLook<30){lookFrame=requestAnimationFrame(look);return}
  lastLook=now
  draw()
 }
 c.onpointerleave=clearHover
 c.onpointerdown=e=>{if(anim||trip||drag)return;clearHover();c.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch}}
 c.onpointermove=e=>{
 if(anim||trip)return
 if(!drag){hover=e;if(!pending)pending=requestAnimationFrame(point);return}
 if(e.pointerId!==drag.id)return
 let dx=e.clientX-drag.x,dy=e.clientY-drag.y
 if(Math.hypot(dx,dy)<5&&!drag.moved)return
 drag.moved=true;yaw=drag.yaw+dx*.004;pitch=T.MathUtils.clamp(drag.pitch+dy*.003,-.78,.78);resting.start()
 cam.quaternion.copy(views[index].quaternion);cam.rotateOnWorldAxis(new T.Vector3(0,1,0),yaw);cam.rotateX(pitch)
 if(!lookFrame)lookFrame=requestAnimationFrame(look)
 }
 function release(e){
  if(!drag||e.pointerId!==drag.id)return
  if(lookFrame){cancelAnimationFrame(lookFrame);look(performance.now(),true)}
  const click=!drag.moved&&e.type==='pointerup'
  drag=null
  if(!click)return
  if(document.body.classList.contains('quiet')){document.body.classList.remove('quiet');return}
  const h=hit(e)
  if(h){tip.textContent=h[0];h[1]()}
 }
 c.onpointerup=c.onpointercancel=c.onlostpointercapture=release
 document.onkeydown=e=>{if(e.target.tagName==='SELECT'||$("#talk").open||!gate.hidden||e.metaKey||e.ctrlKey||e.altKey)return
 if(trip?.playing()){
  if(['Escape','Enter',' '].includes(e.key)){
   e.preventDefault()
   if(e.key==='Escape')trip.close();else trip.skip()
  }
  return
 }
 if(dlg.open)return
 if(index===2&&e.key.toLowerCase()==='t'&&!e.repeat)$('#chat').click()
 if(/^[1-6]$/.test(e.key))go(Number(e.key)-1)
 if(e.key.toLowerCase()==='h')document.body.classList.toggle('quiet')
 if(e.key==='Escape')document.body.classList.remove('quiet')
 if(e.key==='/'){e.preventDefault();read();$('dialog input').focus()}}
}
await pause()
const g=await new Promise((resolve,reject)=>new GLTFLoader().parse(unpack(model).buffer,'',resolve,reject))
await pause()
await init(g)
}
boot().catch(fail)

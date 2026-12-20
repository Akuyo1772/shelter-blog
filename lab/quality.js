import {gsap} from 'gsap'

// Keep DOM text at native resolution. Limit only the 3D drawing buffer.
// Budget is in physical pixels. High restores the old 2x ceiling.
const options={
 auto:{name:'自动',ratio:1.65,pixels:2550000,idle:16},
 high:{name:'高清',ratio:2,pixels:Infinity,idle:20},
 balanced:{name:'均衡',ratio:1.25,pixels:1800000,idle:14},
 eco:{name:'省电',ratio:1,pixels:990000,idle:9}
}

export function quality(renderer,remember){
 const canvas=renderer.domElement
 const saved=remember('quality')
 let mode=Object.hasOwn(options,saved)?saved:'auto'
 let level=0,last=0,slow=0,samples=0,fast=0,changed=-Infinity,elapsed=0
 const shadows=new Map()
 function adjustShadows(){
  for(const [shadow,full] of shadows){
   const size=mode==='eco'?(full>=1536?1024:256):full
   if(size===shadow.mapSize.x)continue
   shadow.mapSize.set(size,size)
   shadow.map?.dispose();shadow.map=null;shadow.needsUpdate=true
   renderer.shadowMap.needsUpdate=true
  }
 }
 function lights(scene){
  scene.traverse(o=>{if(o.isLight&&o.castShadow&&o.shadow)shadows.set(o.shadow,o.shadow.mapSize.x)})
  adjustShadows()
 }
 let redraw
 // WebGLRenderer restores its own state first. Neither renderer-level
 // nor per-light static shadows survive a discarded graphics context.
 canvas.addEventListener('webglcontextrestored',()=>{
  for(const shadow of shadows.keys())shadow.needsUpdate=true
  renderer.shadowMap.needsUpdate=true
  redraw?.()
 })
 const menus=['#tools','#gate'].map(selector=>{
  const label=document.createElement('label'),select=document.createElement('select')
  label.className='quality';label.textContent='画质'
  select.setAttribute('aria-label','画质')
  for(const [key,value] of Object.entries(options))select.add(new Option(value.name,key))
  select.value=mode
  select.onchange=()=>{
   mode=select.value
   remember('quality',mode)
   for(const m of menus)m.value=mode
   level=last=slow=samples=fast=elapsed=0;changed=-Infinity
   gsap.ticker.fps(mode==='eco'?30:60)
   adjustShadows()
   redraw?.()
  }
  label.append(select)
  document.querySelector(selector).append(label)
  return select
 })
 function resize(){
  const setting=options[mode],width=Math.max(1,innerWidth),height=Math.max(1,innerHeight)
  const limit=Math.sqrt(setting.pixels/(width*height))
  const ratio=Math.min(devicePixelRatio,setting.ratio,limit)*(.8**level)
  canvas.style.width=width+'px';canvas.style.height=height+'px'
  if(renderer.getPixelRatio()!==ratio||canvas.width!==Math.floor(width*ratio)||canvas.height!==Math.floor(height*ratio))
   renderer.setDrawingBufferSize(width,height,ratio)
 }
 // Only a continuously animated scene provides meaningful frame timing.
 // Retain evidence of fast frames between short movements. Long pauses,
 // irregular pointer events and a single slow frame do not lower quality.
 function observe(active){
  if(mode!=='auto')return
  if(!active||document.hidden){last=slow=samples=elapsed=0;return}
  const now=performance.now(),delta=now-last
  if(!last||delta>750||now-changed<750){
   last=now;slow=samples=elapsed=0
   return
  }
  if(delta<5)return
  last=now
  elapsed+=delta
  if(delta>31)slow++
  if(level)fast=delta<23?fast+1:Math.max(0,fast-3)
  if(++samples<12&&(samples<5||elapsed<510))return
  const next=slow>=samples*.6?Math.min(2,level+1):fast>=72?Math.max(0,level-1):level
  slow=samples=elapsed=0
  if(next===level)return
  level=next;fast=0;changed=now
  resize()
 }
 gsap.ticker.fps(mode==='eco'?30:60)
 resize()
 return {
  resize,observe,lights,
  onChange(fn){redraw=fn},
  get limited(){return mode==='eco'||level>0},
  get eco(){return mode==='eco'},
  get interval(){return 1000/options[mode].idle}
 }
}

// Sleep until the next useful frame, then align to display refresh. A hidden
// tab, a full-screen article and reduced motion all retire the loop entirely.
export function idleFrames(active,interval,update){
 const reduce=matchMedia('(prefers-reduced-motion: reduce)')
 const reader=document.querySelector('dialog')
 let frame=0,timer=0,last=0
 const awake=()=>!document.hidden&&!reduce.matches&&!reader.open&&active()
 function stop(){
  cancelAnimationFrame(frame);clearTimeout(timer)
  frame=timer=last=0
 }
 function tick(now){
  frame=0
  if(!awake())return
  const dt=last?now-last:interval()
  if(dt>=interval()-3){last=now;update(Math.min(125,dt)/1000)}
  start()
 }
 function start(){
  if(frame||timer||!awake())return
  const wait=interval()-(performance.now()-last)-13
  if(wait>5)timer=setTimeout(()=>{timer=0;frame=requestAnimationFrame(tick)},wait)
  else frame=requestAnimationFrame(tick)
 }
 function restart(){stop();start()}
 reader.addEventListener('close',start)
 document.addEventListener('visibilitychange',restart)
 reduce.addEventListener('change',restart)
 return {start,stop}
}

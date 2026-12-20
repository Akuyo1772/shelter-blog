// A browser can discard a background tab's graphics resources. Check the
// two stationary scenes, which cannot rely on an idle loop for recovery.
const assert=require('node:assert/strict')
const headless=require('./headless.cjs')
headless(async({load,evaluate,call})=>{
 await call('Page.addScriptToEvaluateOnNewDocument',{source:`
  window.framesDrawn=0
  const gl=WebGL2RenderingContext.prototype,clear=gl.clear
  gl.clear=function(mask){
   if(mask&this.COLOR_BUFFER_BIT&&!this.getParameter(this.DRAW_FRAMEBUFFER_BINDING))framesDrawn++
   return clear.call(this,mask)
  }
 `})
 await load(process.argv[2]||'index.html','3')
 const wait=ms=>evaluate('new Promise(r=>setTimeout(r,'+ms+'))')
 const capture=async()=>{await wait(200);return (await call('Page.captureScreenshot',{format:'png'})).data}
 const click=s=>evaluate('document.querySelector("'+s+'").click()')
 const size=(width,height)=>call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false})
 async function recover(place){
  const before=await capture()
  const restored=await evaluate(`new Promise(resolve=>{
   const c=document.querySelector('canvas'),gl=c.getContext('webgl2')
   const ext=gl.getExtension('WEBGL_lose_context')
   if(!ext)return resolve(false)
   const timer=setTimeout(()=>resolve(false),6000)
   c.addEventListener('webglcontextlost',()=>setTimeout(()=>ext.restoreContext(),130),{once:true})
   c.addEventListener('webglcontextrestored',()=>{clearTimeout(timer);resolve(true)},{once:true})
   framesDrawn=0;ext.loseContext()
  })`)
  assert(restored,place+' · context was not restored by browser')
  const after=await capture()
  const frames=await evaluate('framesDrawn')
  console.log(place,'· redraws on restore',frames,'· same screenshot',before===after)
  assert(frames>0,'missing redraw after WebGL restoration')
  assert(before===after,place+' · image changed on restoration')
  assert.equal(await evaluate('document.querySelector("canvas").getContext("webgl2").getError()'),0)
 }
 async function covered(button){
  await click(button)
  await wait(100)
  await evaluate('framesDrawn=0')
  for(const w of [950,750,410]){
   await size(w,760);await wait(80)
  }
  const covered=await evaluate('framesDrawn')
  await click('#close');await wait(150)
  const [width,height,draws]=await evaluate('(()=>{const c=document.querySelector("canvas");return [c.width,c.height,framesDrawn]})()')
  console.log(button,'· resize behind reader',covered,'· after close',width,height,draws)
  assert.equal(covered,0)
  assert.deepEqual([width,height],[410,760])
  assert(draws>=1)
  await size(1100,680);await wait(120)
 }
 await recover('chair')
 await covered('#read')
 await click('#exit')
 for(let i=0;i<80&&!await evaluate('document.getElementById("gate").classList.contains("live")');i++)await wait(75)
 await evaluate('document.querySelector(".digits").style.visibility="hidden"')
 await recover('gate')
 await covered('#direct')
}).catch(e=>{console.error(e);process.exitCode=1})

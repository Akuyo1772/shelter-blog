import {pause} from './loading.js'
import * as T from 'three'
import {gunzipSync} from 'three/addons/libs/fflate.module.js'

export function unpack(encoded){
 if(Uint8Array.fromBase64)return gunzipSync(Uint8Array.fromBase64(encoded))
 const raw=atob(encoded),bytes=new Uint8Array(raw.length)
 for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
 return gunzipSync(bytes)
}

function geometry({entries,morphs,index,relative,sphere,userData}){
 const attribute=a=>new T.BufferAttribute(a.array,a.itemSize)
 const g=new T.BufferGeometry()
 for(const [name,a] of entries)g.setAttribute(name,attribute(a))
 for(const [name,list] of morphs)g.morphAttributes[name]=list.map(attribute)
 g.setIndex(attribute(index))
 g.morphTargetsRelative=relative
 g.boundingSphere=new T.Sphere().copy(sphere)
 g.userData=userData
 return g
}

function restoreFigure({hair,hands}){
 for(const hand of Object.values(hands)){
  hand.geo=geometry(hand.geo)
  hand.paths=hand.paths.map(points=>new T.CatmullRomCurve3(points.map(p=>new T.Vector3().copy(p))))
 }
 return {hair:geometry(hair),hands}
}

function restorePaint(layers){
 // CanvasTexture handles Y orientation and premultiplied alpha consistently
 // with the synchronous path. A bitmaprenderer consumes the worker bitmap.
 for(const layer of [...layers.walls,...layers.valley]){
  const image=layer.canvas,canvas=document.createElement('canvas')
  canvas.width=image.width;canvas.height=image.height
  const ctx=canvas.getContext('bitmaprenderer')
  if(ctx)ctx.transferFromImageBitmap(image)
  else{canvas.getContext('2d').drawImage(image,0,0);image.close()}
  layer.canvas=canvas
 }
 return layers
}

// Workers are optional. Restricted file viewers and older browsers use
// the original procedural constructors for anything they cannot prepare.
export function prepare(){
 if(!window.Worker||typeof maker==='undefined')return {}
 let url
 try{url=URL.createObjectURL(new Blob([unpack(maker)],{type:'text/javascript'}))}
 catch{return {}}
 function run(task,restore){
  return new Promise((resolve,reject)=>{
   const worker=new Worker(url)
   const timer=setTimeout(()=>finish(),12000)
   function finish(data){
    clearTimeout(timer);worker.terminate()
    try{resolve(data&&restore(data))}catch(e){reject(e)}
   }
   worker.onerror=e=>{e.preventDefault();finish()}
   worker.onmessageerror=()=>finish()
   worker.onmessage=e=>finish(e.data)
   worker.postMessage(task)
  }).catch(e=>{console.warn('Preparing '+task+' locally',e)})
 }
 const figure=run('figure',restoreFigure)
 const paint=window.OffscreenCanvas&&window.Path2D?run('paint',restorePaint):undefined
 Promise.all([figure,paint]).then(()=>URL.revokeObjectURL(url))
 return {figure,paint}
}

// Overlap program compilation with uploads. Uploading all large canvases
// on the first render can otherwise block input for hundreds of milliseconds.
export async function warmup(renderer,scene,camera){
 const compiling=renderer.compileAsync(scene,camera)
 await pause()
 const maps=new Set(),shapes=new Set()
 scene.traverse(o=>{
  const m=o.material
  if(!m)return
  if(o.frustumCulled&&o.geometry&&!o.geometry.boundingSphere)shapes.add(o.geometry)
  for(const texture of [m.map,m.aoMap,m.gradientMap,m.userData.ink])if(texture)maps.add(texture)
 })
 let start=performance.now()
 for(const map of maps){
  renderer.initTexture(map)
  if(performance.now()-start>9){
   await pause();start=performance.now()
  }
 }
 // Compute the bounds in short batches while the GPU is busy instead of
 // scanning every new vertex in the first frame.
 for(const g of shapes){
  g.computeBoundingSphere()
  if(performance.now()-start>8){
   await pause();start=performance.now()
  }
 }
 await compiling
 await pause()
}

// The room has two static lights. Submit their depth passes in a separate
// task before the first colour frame. WebGLRenderer r180 exposes this pass
// on shadowMap. Other renderers can still do both on their first render.
export async function initialShadows(renderer,scene,camera){
 if(typeof renderer.shadowMap.render!=='function')return
 scene.updateMatrixWorld(true)
 const lights=[]
 scene.traverseVisible(o=>{if(o.isLight&&o.castShadow)lights.push(o)})
 renderer.shadowMap.needsUpdate=true
 renderer.shadowMap.render(lights,scene,camera)
 await pause()
}

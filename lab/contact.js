import {quiltEdge} from './quilt.js'
import * as T from 'three'

// Local occlusion is baked into a second UV channel on the existing
// furniture at load time. Nothing hovers above the surfaces or takes clicks.
// All measurements, including the contact width, are in room coordinates.
function surface(x0,z0,w,d,resolution){
 const canvas=document.createElement('canvas')
 canvas.width=Math.ceil(w*resolution);canvas.height=Math.ceil(d*resolution)
 const g=canvas.getContext('2d')
 g.fillStyle='#fff';g.fillRect(0,0,canvas.width,canvas.height)
 g.scale(canvas.width/w,canvas.height/d)
 g.translate(-x0,-z0)
 g.fillStyle='#000'
 function footprint(x,z,width,depth,angle,blur,strength,round=false){
   g.save()
   g.translate(x,z);g.rotate(-angle)
   g.filter='blur('+Math.max(.5,blur*resolution)+'px)'
   g.globalAlpha=strength
   if(round){
     g.beginPath();g.ellipse(0,0,width*.5,depth*.5,0,0,Math.PI*2);g.fill()
   }else g.fillRect(-width*.5,-depth*.5,width,depth)
   g.restore()
 }
 const ground=(x,z,w,d,angle=0,round=false,scale=1)=>{
   const s=Math.min(w,d)
   footprint(x,z,w+.044,d+.044,angle,.016+s*.12,.4*scale,round)
   footprint(x,z,w+.003,d+.003,angle,.003+s*.036,.94*scale,round)
 }
 const tex=new T.CanvasTexture(canvas)
 tex.flipY=false;tex.channel=1;tex.anisotropy=4
 const materials=new Map()
 const p=new T.Vector3()
 function attach(o){
   if(!materials.has(o.material)){
     const mat=o.material.clone()
     mat.aoMap=tex
     materials.set(o.material,mat)
   }
   o.material=materials.get(o.material)
   const geo=o.geometry=o.geometry.clone(),pos=geo.attributes.position
   const uv=new Float32Array(pos.count*2)
   for(let i=0;i<pos.count;i++){
     p.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld)
     uv[2*i]=(p.x-x0)/w;uv[2*i+1]=(p.z-z0)/d
   }
   geo.setAttribute('uv1',new T.BufferAttribute(uv,2))
 }
 return {footprint,ground,attach}
}

export function contacts(root){
 root.updateMatrixWorld(true)
 const floor=surface(0,-4.2,3.3,4.2,196)
 const top=surface(.60,-4.14,1.12,.56,1024)
 const bedside=surface(1.805,-4.075,.39,.45,1024)
 const bed=surface(2.295,-3.77,.95,2.1,296)
 const library=Array.from({length:4},()=>surface(0,-3.06,.34,1.78,480))
 root.traverse(o=>{
   if(!o.isMesh)return
   if(o.name==='Floor'||o.name==='Plank')floor.attach(o)
   if(o.name==='Top001')top.attach(o)
   if(o.name==='Top002')bedside.attach(o)
   if(o.name==='Mattress')bed.attach(o)
   if(/^Shelf(00[1-3])?$/.test(o.name)){
     const shelf=library[Math.round((o.position.y-.07)/.33)]
     shelf.attach(o)
   }
 })
 for(const [x,z,w,d,strength,blur] of [
   [2.77,-2.71,1,2.19,.77,.174],[1.16,-3.87,1.11,.64,.57,.142],
   [1.55,-3.86,.31,.49,.65,.05],[2,-3.85,.37,.405,.58,.074],
   [.17,-2.17,.43,1.8,.83,.072],[.255,-.55,.56,.96,.92,.049],
   [.03,-2.1,.09,4.2,.59,.048],[3.28,-2.1,.086,4.2,.61,.047],
   [1.65,-4.196,3.3,.094,.57,.056]
 ])floor.footprint(x,z,w,d,0,blur,strength)
 for(const x of [.64,1.68])for(const z of [-3.62,-4.1])floor.ground(x,z,.055,.055)
 for(const x of [1.845,2.155])for(const z of [-3.665,-4.035])floor.ground(x,z,.049,.051)
 for(const x of [2.32,3.22])for(const z of [-3.79,-1.65])floor.ground(x,z,.051,.051,0,true)
 for(const name of ['Visitor','Desk_chair']){
   const frame=root.getObjectByName(name)
   const {x,z}=frame.position
   floor.footprint(x,z,.51,.49,frame.rotation.y,.118,.49,true)
   for(const a of [-.194,.194])for(const b of [-.182,.182]){
     const p=frame.localToWorld(new T.Vector3(a,0,b))
     floor.ground(p.x,p.z,.036,.036,0,true)
   }
 }
 bed.footprint(2.8,-3.456,.77,.51,-.04,.061,.83,true)
 bed.footprint(2.77,-2.161,.946,1.041,0,.024,.74)
 bed.footprint(2.77,-3.166,.395,.368,-.28,.027,.82,true)
 bed.footprint(2.71,-3.075,.367,.49,-.32,.052,.58,true)
 for(const [x,z,d,w,yaw] of [[2.66,-3.024,.452,.153,-.31],[2.831,-2.976,.513,.155,-.206]]){
   bed.footprint(x,z,w,d,yaw,.023,.73,true)
   bed.footprint(x,z,w*.62,d*.78,yaw,.01,.86,true)
 }
 for(let i=-19;i<=19;i++){
   const x=.024*i,edge=-3.19+quiltEdge(x-.02)
   bed.footprint(2.77+x,edge+.177,.043,.355,0,.019,.66)
 }
 bedside.ground(2,-3.85,.089,.089,0,true)
 bedside.ground(2.087,-3.71,.078,.078,0,true)
 top.ground(.703,-4,.162,.162,0,true)
 top.ground(1.62,-4,.09,.09,0,true)
 top.ground(1.61,-3.82,.075,.075)
 top.footprint(1.207,-3.638,.138,.014,.22,.004,.92)
 top.footprint(.746,-3.789,.106,.147,.28,.0028,.86)
 root.children.filter(o=>o.name==='ManuscriptPile').forEach(o=>{
   const {x,z}=o.position,a=o.rotation.y
   top.footprint(x+.002,z+.005,.228,.323,a,.007,.94)
   top.footprint(x+.009,z+.009,.231,.33,a,.019,.46)
 })
 library.slice(0,3).forEach((shelf,i)=>{
   shelf.footprint(.128,-2.17,.316,1.78,0,.042,.68)
   shelf.footprint(.17,-2.17,.216,1.61,0,.009,.78)
   for(const o of root.children){
     if(!o.isGroup||o.children[0]?.name!=='BookBinding')continue
     const {x,y,z}=o.position
     if(Math.abs(.09+i*.33-y)<.003)shelf.ground(x-.094,z,.202,.063,0,false,.86)
   }
 })
 library[3].ground(.18,-2.36,.24,.407,0,false,.92)
}

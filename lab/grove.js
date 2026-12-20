import * as T from 'three'
import {cedars} from './cedars.js'

// Layers near the ground are broken by a pale valley behind the firs.
export function paintValley(make=()=>document.createElement('canvas')){
 const layers=[]
 let seed=37
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 function plane(w,h,y,z,draw,opaque=false){
 const canvas=make();canvas.width=2048;canvas.height=768
 const c=canvas.getContext('2d')
 draw(c)
 layers.push({canvas,w,h,y,z,opaque})
 }
 plane(82,52,4,-25,c=>{
 const sky=c.createLinearGradient(0,0,0,768)
 ;['#8ba9b9','#d6e0da','#f1e5c9','#9daeb2'].forEach((color,i)=>sky.addColorStop([0,.36,.49,1][i],color))
 c.fillStyle=sky;c.fillRect(0,0,2048,768)
 for(let j=0;j<3;j++){
 c.fillStyle=['#b7c4c2','#9aaeb0','#81999d'][j]
 c.beginPath();c.moveTo(0,768)
 for(let i=0;i<=2048;i+=2){
 const h=305+25*j+18*Math.sin(i*.021+j*1.8)+9*Math.sin(i*.045)+rand()*5
 c.lineTo(i,h)
 }
 c.lineTo(2048,768);c.fill()
 }
 },true)
 for(let layer=0;layer<2;layer++){
 plane(layer?17:31,layer?6.38:11.6,layer?-1.06:-1.77,layer?-6.12:-9.6,c=>{
 for(let i=0;i<276;i++){
 const x=rand()*2100,y=101+rand()*385+59*Math.cos(x*.015)
 const ochre=rand()<.24
 const colors=ochre?['#76544a','#a26d49','#bd895a','#d9af78']:['#364f55','#486566','#657c69','#86916a']
 for(let j=0;j<260;j++){
 const a=rand()*6.28,r=Math.sqrt(rand()),v=Math.sin(a)*r
 c.fillStyle=colors[Math.min(3,Math.floor(1.12-v+rand()*1.5))]
 c.beginPath();c.ellipse(x+Math.cos(a)*r*67,y+v*39,2+rand()*6,1+rand()*3,rand()*2-.9,0,6.29);c.fill()
 }
 }
 })
 }
 return layers
}

export function grove(root,layers=paintValley()){
 for(const {canvas,w,h,y,z,opaque} of layers){
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
 const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:!opaque,depthWrite:opaque}))
 mesh.position.set(1.6,y,z);mesh.name='Forest';root.add(mesh)
 if(opaque)cedars(root)
 }
}

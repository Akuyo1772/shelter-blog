import {pause} from './loading.js'
import {fitSheet} from './sheet.js'
import * as T from 'three'
import {quilt} from './quilt.js'
const {smoothstep,lerp}=T.MathUtils
const bell=x=>Math.exp(-x*x)
const sin=Math.sin,cos=Math.cos
// Thin broken threads, kept low contrast under oblique window light.
function flannel(){
 const c=document.createElement('canvas')
 c.width=c.height=256
 const g=c.getContext('2d')
 g.fillStyle='#dfd9cd'
 g.fillRect(0,0,256,256)
 for(let i=0;i<256;i+=4){
  g.fillStyle='#f6e9dc49'
  g.fillRect(i,0,1,256)
  g.fillStyle='#69564012'
  g.fillRect(0,i+1,256,1)
  for(let j=(i%8)/2;j<256;j+=4){
   g.fillStyle=sin(i*53+j*24)>0?'#6855421a':'#fff7e337'
   g.fillRect(j,i,2,1)
  }
 }
 const map=new T.CanvasTexture(c)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.repeat.set(7.4,8.2)
 map.colorSpace=T.SRGBColorSpace
 map.anisotropy=8
 return map
}

export async function bedding(root,legs){
 fitSheet(root,legs)
 await pause()
 const base=root.getObjectByName('Blanket'),oldPillow=root.getObjectByName('Pillow')
 oldPillow.visible=false
 base.removeFromParent()
 const wool=base.material.clone()
 wool.side=T.DoubleSide;wool.color.setHex(0xceaf89)
 const cream=wool.clone();cream.color.setHex(0xfff3dd)
 const cotton=new T.MeshStandardMaterial({color:0xece3dc,roughness:1,side:T.DoubleSide})
 const binding=cotton.clone();binding.color.setHex(0xd2c3b6)
 cream.map=wool.map=flannel()
 cream.roughness=wool.roughness=.99
 const seam=new T.MeshStandardMaterial({color:0xc6a88c,roughness:1})
 const thread=binding.clone()
 thread.color.setHex(0xbba593)
 function mesh(name,geo,mat){
 const o=new T.Mesh(geo,mat)
 o.name=name;root.add(o);return o
 }
 function fabric(name,n,m,fn,mat,tileU=1,tileV=1){
 const geo=new T.PlaneGeometry(1,1,n,m),{position,uv}=geo.attributes
 for(let i=0;i<position.count;i++){
 const u=uv.getX(i),v=uv.getY(i)
 position.setXYZ(i,...fn(u,v));uv.setXY(i,u*tileU,v*tileV)
 }
 geo.computeVertexNormals()
 return mesh(name,geo,mat)
 }
 function cord(name,fn,r,mat){
 const guide=new T.CatmullRomCurve3(Array.from({length:81},(_,i)=>new T.Vector3(...fn(i/80))))
 return mesh(name,new T.TubeGeometry(guide,128,r,6),mat)
 }
 // Knife-edge pillows with a sewn welt and short compression creases.
 function pillow(x,y,z,w,h,depth,angle,tilt){
 function point(u,v,side){
 const a=2*u-1,b=2*v-1
 const fullness=Math.max(0,(1-a*a)*(1-b*b))**.39
 const pinches=(.013*sin(29*a+5*b)+.008*sin(42*a-6*b))*b**6+
 (.012*cos(21*b+7*a)+.007*sin(32*b))*a**6
 const X=w*a*(1+.025*b*b),Y=h*b*(1+.052*a*a)+.011*sin(5*a+b)
 const Z=side*fullness*(depth+pinches*3)-.032*bell((a-.27)*2)*bell((b+.15)*1.8)
 const H=Y*cos(tilt)-Z*sin(tilt),D=Z*cos(tilt)+Y*sin(tilt)
 return [x+X*cos(angle)+D*sin(angle),y+H,z+D*cos(angle)-X*sin(angle)]
 }
 for(const d of [-1,1]){
 const cover=cotton.clone();cover.vertexColors=true
 const pillow=fabric('Pillow',66,44,(u,v)=>point(u,v,d),cover,.65,.44)
 const vertices=pillow.geometry.attributes.position,colors=[]
 for(let i=0;i<vertices.count;i++){
 const x=vertices.getX(i)-2.78,y=vertices.getY(i)-.854,z=vertices.getZ(i)+3.24
 const crease=.28*bell((y+.127)/.046)*bell((z+.21)/.19)
 const v=1-.54*bell(x/.258)*bell(y/.23)*bell(z/.31)-crease
 colors.push(v,v,v*.94+.06)
 }
 pillow.geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 }
 for(const edge of [0,1]){
 cord('PillowPiping',u=>point(u,edge,1),.0028,binding)
 cord('PillowPiping',v=>point(edge,v,1),.0028,binding)
 }
 }
 pillow(2.77,.627,-3.53,.377,.185,.138,-.05,-1.48)
 pillow(2.84,.79,-3.514,.372,.232,.129,-.14,-.39)
 const {panel,fold,roll,foot,side,lining}=quilt(legs)
 function world(fn){
  return (u,v)=>{
   const [x,y,z]=fn(u,v)
   return [legs.position.x+x,legs.position.y+y,legs.position.z+z]
  }
 }
 const lap=world(panel),turned=world(fold),edge=world(roll)
 const underside=world(lining),footEdge=world(foot)
 const liner=binding.clone()
 liner.color.setHex(0x998876)
 function cloth(n,m,fn,mat,l=1,k=1,turn=false){
  const obj=fabric('BlanketFold',n,m,fn,mat,l,k)
  if(!turn)return obj
  const {position,uv}=obj.geometry.attributes,shade=[]
  const facing=mat.clone()
  facing.vertexColors=true
  obj.material=facing
  for(let i=0;i<position.count;i++){
   const v=uv.getY(i)/k
   const c=1-.46*smoothstep(v,.43,1)
   shade.push(c,c,.96*c+.04)
  }
  obj.geometry.setAttribute('color',new T.Float32BufferAttribute(shade,3))
  return obj
 }
 await pause()
 cloth(144,128,lap,wool)
 await pause()
 cloth(144,24,turned,cream,1,.116)
 cloth(144,16,edge,cream,1,.075,true).geometry.name='Turnback'
 cloth(144,12,footEdge,wool,1,.074,true)
 cloth(144,64,underside,liner).geometry.name='Lining'
 await pause()
 for(const v of [.084,.909]){
  cord('BlanketSeam',u=>turned(u,v),.00168,binding)
  cord('BlanketSeam',u=>turned(u,v<.5?.123:.875),.00066,thread)
 }
 for(const v of [.905,.939])cord('BlanketSeam',u=>lap(u,v),.0025,seam)
 for(const u of [0,1]){
  const sideWool=world((v,t)=>side(u,v,t,false))
  const sideCream=world((v,t)=>side(u,v,t,true))
  cloth(128,14,sideWool,wool,1,.048,true)
  cloth(24,14,sideCream,cream,.116,.048,true)
  cord('BlanketSeam',v=>sideWool(v,.44),.0016,seam)
  cord('BlanketSeam',v=>sideCream(v,.44),.0016,binding)
 }
}

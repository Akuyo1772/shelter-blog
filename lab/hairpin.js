import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {temple} from './fringe.js'

const {sin,cos,PI,abs}=Math
const {lerp,smoothstep}=T.MathUtils
const V=(...a)=>new T.Vector3(...a)
const color=tint=>new T.Color(tint)

// Batch the small fittings. Vertex colours keep slim bright edges readable
// even when the brooch turns away from the window.
function batch(parent){
 const parts=[]
 function put(geo,tint){
  const pos=geo.attributes.position,colors=[]
  for(let i=0;i<pos.count;i++){
   const c=typeof tint==='function'?tint(i,geo.attributes):tint
   colors.push(c.r,c.g,c.b)
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.deleteAttribute('normal')
  geo.deleteAttribute('uv')
  parts.push(geo)
 }
 function finish(){
  const mesh=new T.Mesh(mergeGeometries(parts),new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
  mesh.name='BodyYuyu'
  parent.add(mesh)
  parts.forEach(p=>p.dispose())
 }
 return {put,finish}
}

function clips(head){
 const {put,finish}=batch(head)
 // Sweep both rails along the hair, lifting the upper one at the crossing.
 for(const [a,b,lift] of [
  [[.439,-.403],[.561,.29],0],
  [[.603,-.598],[.561,.29],0],
  [[.603,-.598],[.408,.313],2]
 ]){
  const rail=Array.from({length:14},(_,j)=>{
   const t=j/13,p=temple(lerp(a[0],b[0],t),lerp(a[1],b[1],t))
   return p.addScaledVector(V(.65,.1,.75),1+lift*sin(t*PI)).multiplyScalar(.001)
  })
  const tube=r=>new T.TubeGeometry(new T.CatmullRomCurve3(rail),24,r,8)
  put(tube(.00158).translate(-.00044,-.00076,-.00048),color(0x41364b))
  put(tube(.00108),(i,{normal})=>color(0xf5eaf1).multiplyScalar(.78+.25*normal.getY(i)))
  for(const p of [rail[0],rail.at(-1)])put(new T.SphereGeometry(.0018,12,8).translate(...p.toArray()),color(0xf5e9ef))
 }
 finish()
}

// Vanes are bowed over the temple. Their spines fan out in depth as
// well as in silhouette, so they still separate in profile.
export function hairpin(head){
 clips(head)
 const knot=new T.Group()
 knot.position.set(.155,.018,.076)
 head.add(knot)
 const {put,finish}=batch(knot)
 function patch(n,m,sample){
  const geo=new T.PlaneGeometry(1,1,m,n),p=geo.attributes.position
  put(geo,i=>{
   const [x,y,z,c]=sample(Math.floor(i/(m+1))/n,2*(i%(m+1))/m-1)
   p.setXYZ(i,x*.001,y*.001,z*.001)
   return c
  })
 }
 for(const [dx,dy,dz,width,tint,split] of [
  [16,111,-59,17,0x403750,[.31,.47,.71,.8]],
  [51,92,-76,15,0x484265,[.24,.37,.63,.77]],
  [76,65,-59,13,0x544f77,[.29,.58,.68,.87]],
  [65,41,-39,10,0x665e8b,[.42,.61,.74]]
 ]){
  const len=Math.hypot(dx,dy)
  patch(80,18,(t,u)=>{
   const s=sin(PI*t),slope=t-.062*abs(u)
   let notch=0
   for(let j=0;j<split.length;j++){
    const k=abs(slope-split[j]+(u<0?.038:0))
    notch+=Math.max(0,1-65*k)*(j%2?.72:.41)
   }
   const a=u*width*s**.81*(1-.72*notch*abs(u)**3)
   const c=color(tint).multiplyScalar(.81+.17*u+.09*sin(99*slope)+.16*t)
   if(abs(u)<.01)c.lerp(color(0xd4c3de),.21)
   if(abs(u)>.98)c.multiplyScalar(.36)
   c.multiplyScalar(1-.69*notch*abs(u))
   return [dx*t-9*s+a*dy/len,dy*t+5*s-a*dx/len,dz*t+6*s*(1-u*u)-.74*a,c]
  })
 }
 for(const d of [-1,1]){
  // A closed return fold gives each ribbon loop thickness.
  patch(52,18,(t,u)=>{
   const s=sin(t*PI),front=sin(2*PI*t)
   const c=color(0x423650).multiplyScalar(.68+.29*front+.21*cos(u*6+3*t))
   if(abs(u)>.97)c.multiplyScalar(.47)
   return [d*(s*((d>0?47:31)-4*u*u)+3*u),s*(1+u*15)+u*4+5*front,-8-d*34*s+12*front+3*s*cos(6*u),c]
  })
  patch(48,18,(t,u)=>{
   const s=sin(PI*t),width=6+6*s+2*t
   const c=color(0x3b3149).multiplyScalar(.93+.3*cos(4*u+t*7)+.09*d)
   if(abs(u)>.97)c.multiplyScalar(.4)
   return [t*(d>0?49:18)+s*19+u*width,-t*(d>0?97:133)+t**7*(7-9*abs(u)),
    -11-t*(d>0?124:91)-13*s+5*sin(t*6+d)-u*width*1.24+2*cos(5*u),c]
  })
 }
 put(new T.SphereGeometry(.013,20,12).scale(.89,1.08,.85),color(0x322a44))
 const metal=(i,{normal})=>color(0xada0b7).lerp(color(0xfff7ea),smoothstep(normal.getY(i)+.32*normal.getZ(i),.05,.93))
 function wire(points,r,c=metal){
  const curve=new T.CatmullRomCurve3(points.map(p=>V(...p).multiplyScalar(.001)))
  put(new T.TubeGeometry(curve,24,r*.001,7),c)
 }
 wire([[-11,-4,7],[-8,8,9],[0,12,10],[9,5,9],[6,-7,12],[1,-12,10],[-5,-7,9],[-11,-4,7]],1.14)
 wire([[-5,3,12],[0,8,13],[5,2,13],[0,-6,13],[-5,3,12]],.89)
 wire([[-7,4,10],[-19,5,9],[-26,-3,6],[-24,-9,6]],1.15)
 put(new T.SphereGeometry(.0035,10,8).scale(.76,1.35,1).translate(0,.001,.012),color(0x8378a7))
 put(new T.TorusGeometry(.003,.00078,7,16).translate(.002,-.011,.011),metal)
 finish()

 const pendant=new T.Group()
 pendant.position.set(.002,-.011,.011)
 knot.add(pendant)
 const drop=batch(pendant)
 for(let j=0;j<22;j++){
  const link=new T.TorusGeometry(.00196,.00048,6,12).scale(1,1.67,1)
  link.rotateY(j%2?.91:-.48).translate(.00053*sin(j*.28),-.004-j*.00553,0)
  drop.put(link,metal)
 }
 // A dark enamel inset inside a faceted silver lozenge.
 for(const [w,h,z,c] of [[9,17,0,0xd9ccda],[5.8,11.6,2.3,0x685d88],[3.9,8,4.2,0xe9e1ef]]){
  const geo=new T.OctahedronGeometry(1).scale(.001*w,.001*h,.003).translate(0,-.135,z*.001)
  geo.setIndex(Array.from({length:geo.attributes.position.count},(_,i)=>i))
  drop.put(geo,(i,{normal})=>color(c).multiplyScalar(.86+.53*normal.getY(i)-.48*normal.getX(i)))
 }
 drop.put(new T.SphereGeometry(.00135,12,8).translate(-.0006,-.134,.0069),color(0xfffaef))
 drop.finish()
 return pendant
}

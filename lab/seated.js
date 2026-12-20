import {settled} from './sheet.js'
import * as T from 'three'
import {surface,yarn} from './tailoring.js'
import {quiltEdge} from './quilt.js'

const {sin,cos,PI,exp}=Math
const {smoothstep,lerp}=T.MathUtils
const bell=x=>exp(-x*x)
const vec=(...p)=>new T.Vector3(...p)

// Coordinates in this group follow the bed, not the turned shoulders.
// The mattress is y=0. Cross-sections are in mm and give centre, radii,
// and rotation of the section at the ankle, heel and ball of the foot.
export function seated(root,fabric=yarn){
 const lower=new T.Group()
 lower.position.set(2.79,.54,-3.19)
 lower.name='BodySeated'
 root.add(lower)
 const cotton=fabric('#bbb3c9',true)
 cotton.userData.pinstripe=true
 cotton.vertexColors=true
 cotton.defines={...cotton.defines,TROUSERS:1,LAP_LIGHT:1}
 const sock=fabric('#ded7d6')
 const piping=new T.MeshStandardMaterial({color:0xede4db,roughness:1,side:T.DoubleSide})
 const shade=values=>new T.Float32BufferAttribute(values,3)

 // A broad flattened seat connects both thighs to the waist. Keep it
 // planted even when the upper body takes a breath.
 const hip=[]
 const seat=surface(lower,64,38,(u,v)=>{
  const a=2*PI*u,b=(v-.5)*PI
  const x=sin(a)*cos(b),z=cos(a)*cos(b),h=sin(b)
  const tone=.58+.36*smoothstep(v,.08,.7)
  hip.push(tone,tone,tone+.04)
  const dx=(179*x-7*z-6*h)*.001,dz=.151*z+.006
  return [dx,settled(dx,.091+.111*h,dz),dz]
 },cotton)
 seat.geometry.setAttribute('color',shade(hip))
 for(const d of [-1,1]){
  const right=d<0
  const steps=right?[
   [-72,94,-105,0,0],[-79,90,-62,75,81],[-93,90,24,93,96],
   [-125,96,123,93,97],[-162,118,231,88,85],[-187,153,343,78,75],
   [-202,171,420,71,72],[-203,161,473,70,70],[-202,124,566,69,66],
   [-191,87,668,64,63],[-172,63,774,57,57],[-160,60,830,58,57]
  ]:[
   [70,87,-64,0,0],[75,90,-17,81,86],[65,93,65,90,93],
   [42,91,153,88,93],[19,94,262,84,80],[1,104,373,75,72],
   [-6,117,476,69,69],[-8,109,533,69,65],[-3,92,611,71,68],
   [7,72,736,64,65],[20,59,837,57,55],[24,58,886,58,55]
  ]
  const track=rows=>new T.CatmullRomCurve3(rows.map(p=>vec(...p)),false,'catmullrom',.4)
  const shape=rows=>{
   const centres=track(rows.map(p=>p.slice(0,3)))
   const radii=track(rows.map(([,,,w,h,a=0])=>[w,h,a]))
   // The same cross-section is sampled for every angle and both seams.
   const sections=new Map()
   return v=>{
    if(!sections.has(v))sections.set(v,[centres.getPoint(v),radii.getPoint(v)])
    return sections.get(v)
   }
  }
  const leg=shape(steps)
  function trouser(u,v,extra=0){
   const [p,r]=leg(v)
   const a=2*PI*(u-.5)+.06*sin(v*10)*d
   const inner=-sin(a)*d
   const knee=bell((v-.544)/.084)
   const cuff=bell((v-.932)/.065)
   // Diagonal compression wrinkles deepen on the inner bend and
   // fade across the stretched crown of the knee.
   const crown=cos(a)
   const outer=-inner
   const hipFold=v-.324+.042*outer-.028*crown
   const bend=v-.47-.033*outer+.052*crown
   const tuck=(q,w)=>bell(q/w)-.65*bell((q-1.35*w)/(.84*w))
   const gathers=(
    4.3*tuck(hipFold,.019)+2.8*tuck(hipFold-.052+.038*crown,.014)
    +3.5*tuck(bend,.025)+2.1*tuck(bend+.047+.021*outer,.016)
   )*smoothstep(crown,-.82,.36)
   const fold=sin(v*23+5*a+d)*1.9+1.5*cos(a*9-v*16)+gathers+
    knee*(3.9*sin(66*v+3.5*cos(a+d))-1.1*cos(6*a))*(1-.53*crown)+
    cuff*(3.6*sin(133*v+1.6*sin(3*a))+2.1*sin(7*a))
   const ease=smoothstep(v,0,.09)
   const w=(fold+extra)*ease
   const x=(r.x+w)*sin(a)
   // Compress the raised fold beneath the resting left elbow.
   const elbow=right?0:bell((p.x+x-38)/52)*bell((p.z-253)/53)*smoothstep(crown,.45,.95)
   const y=p.y+(r.y+w)*cos(a)-3.65*elbow
   const z=p.z+ease*(3.2*sin(a*4+v*11)+2.4*sin(a+v*19))
   const tucked=1-.46*smoothstep(z*.001-quiltEdge((p.x+x)*.001),-.073,-.018)
   const contact=1-.38*bell((z-(right?94:159))/73)
   const edge=1-(right?.51:.38)*bell((z-(right?79:196)-49*crown)/35)
   const under=1-.26*bell((y-23)/41)*bell((z-115)/150)
   const sideSeam=bell((a-d*PI/2)/.052)
   const value=(.75+.25*crown+.018*fold+.039*gathers-.3*smoothstep(inner,.54,.98)-.136*sideSeam)*tucked*contact*edge*under*(1-.19*elbow)
    *(.58+.42*smoothstep(v,.17,.33))
   const dx=(p.x+x)*.001,dz=z*.001
   return [[dx,settled(dx,y*.001,dz),dz],Math.max(.19,value)]
  }
  const colors=[]
  const legMesh=surface(lower,76,144,(u,v)=>{
   const [p,c]=trouser(u,v)
   colors.push(c,c,c+.04)
   return p
  },cotton)
  const {uv}=legMesh.geometry.attributes
  for(let i=0;i<uv.count;i++)uv.setX(i,3*uv.getX(i))
  legMesh.geometry.setAttribute('color',shade(colors))
  const seam=cotton.clone()
  seam.vertexColors=false
  seam.color.setHex(0xc1b9c8)
  for(const offset of [-.009,.009]){
   surface(lower,3,144,(u,v)=>{
    const t=.12+.85*v,centre=.5+.25*d-.06*sin(t*10)*d/(2*PI)
    return trouser(centre+offset+.0032*(u-.5),t,1.14)[0]
   },seam)
  }
  for(const t of [.972,.994]){
   surface(lower,60,2,(u,v)=>trouser(u,t+.003*v,1)[0],piping)
  }
  // Turn the cuff inward to meet the sock. The sole is almost vertical
  // and each foot rolls outwards by a different amount at rest.
  const [x,y,z]=steps.at(-1)
  surface(lower,60,6,(u,v)=>{
   const [a,b,c]=trouser(u,1)[0]
   return [lerp(a,x*.001,.48*v),lerp(b,y*.001,.48*v),c-.006*v]
  },piping)
  const foot=shape([
   [0,57,-64,32,35,0],[0,53,-12,35,41,0],[0,48,28,38,48,.28],
   [1,55,60,38,50,.88],[1,79,76,37,43,1.3],
   [1,122,86,39,34,1.42],[2,161,94,44,31,1.47],
   [0,185,101,40,24,1.47],[-5,201,103,30,19,1.47],[-11,212,106,0,0,1.5]
  ])
  surface(lower,64,42,(v,u)=>{
   const [p,r]=foot(v)
   const a=u*PI*2,roll=right?.54:.41
   const w=sin(a)*r.x
   const h=p.y+cos(a)*r.y*cos(r.z)-46
   const dx=(x+d*(p.x+w*cos(roll)+h*sin(roll)))*.001
   const dz=(z+p.z-r.y*cos(a)*sin(r.z))*.001
   return [dx,settled(dx,(46+h*cos(roll)-w*sin(roll))*.001,dz),dz]
  },sock)
 }
 return lower
}

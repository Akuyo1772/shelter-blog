import * as T from 'three'
import {surface,yarn} from './tailoring.js'
import {pageDepth} from './binding.js'
import {handSkin,width,travel,gripFrame} from './hand.js'
const vec=(...v)=>new T.Vector3(...v)

// In book-local space the cover is at z=3.6 mm. The fingers curve
// round the fore-edge, flatten against the cover, then taper at the nails.
export function hands(half,d,fabric=yarn,prepared){
 const flesh=new T.MeshStandardMaterial({vertexColors:true,roughness:.85,side:T.DoubleSide})
 flesh.defines={HAND_LIGHT:1}
 // Work directly in each board's frame, in millimetres. The right
 // metacarpals wrap the lower corner, the left ones follow the fore-edge.
 const right=d<0
 const world=([x,y,z])=>[d*x*.001,y*.001,z*.001]
 const {centre,axis}=gripFrame(d)
 const wrist=vec(...world(centre))
 // Turn the oval opening with the wrist. The wider knitted end keeps
 // pointing along the forearm instead of forcing a straight cylindrical cuff.
 const forearm=vec(...(right?[-.36,-.71,-.61]:[.196,-.835,-.52])).normalize()
 const edge=vec(d,right?.48:.31,0)
 const frames=new Map()
 function frame(distance){
  if(frames.has(distance))return frames.get(distance)
  const bend=T.MathUtils.clamp(distance/58,0,1)
  const tangent=axis.clone().lerp(forearm,bend*(4-3*bend)).normalize()
  const side=edge.clone().addScaledVector(tangent,-tangent.dot(edge)).normalize()
  const normal=side.clone().cross(tangent).normalize()
  const point=wrist.clone().addScaledVector(axis.clone().lerp(forearm,bend*(2-bend)),distance*.001)
  const basis={tangent,side,normal,point}
  frames.set(distance,basis)
  return basis
 }
 function cuff(rows,material,rib,edging=false){
 const colors=[]
 material.vertexColors=true
 const band=surface(half,(rows.length-1)*4,rib?96:48,(t,u)=>{
 const q=t*(rows.length-1),i=Math.min(rows.length-2,Math.floor(q)),a=u*Math.PI*2
 const [distance,radius]=rows[i].map((v,k)=>T.MathUtils.lerp(v,rows[i+1][k],q-i))
 const r=(radius*(.89+.11*T.MathUtils.smoothstep(distance,5,54))+rib*Math.cos(22*a)+.33*Math.sin(7*a+d))*.001
 const {tangent,side,normal,point}=frame(distance)
 const depth=.824+.143*T.MathUtils.smoothstep(distance,-5,47)
 const tone=edging?1:1-(rib?.48:.66)*T.MathUtils.smoothstep(t,rib?.83:.61,1)
 colors.push(tone,tone,tone+.02)
 return point.clone().addScaledVector(tangent,(1.04*Math.sin(4*a+d)-1.6*Math.sin(a))*.001)
 .addScaledVector(side,r*Math.sin(a)).addScaledVector(normal,r*depth*Math.cos(a)).toArray()
 },material)
 band.geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 if(!edging){
  const {uv}=band.geometry.attributes
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*(rib?.6875:1),uv.getY(i)*.29)
 }
 }
 cuff([[82,26],[70,39],[56,44],[50,42],[40,38],[21,34],[8,33],[5,32],[7,27]],fabric('#473c59'),.79)
 cuff([[23,27],[4,29],[-4,28.8],[-7,27],[-5,23],[8,14]],fabric('#bbb3c9',true),0)
 const selvedge=new T.MeshStandardMaterial({color:0xded3c9,side:T.DoubleSide,roughness:.98})
 cuff([[-4.1,29.12],[-4.6,29.12],[-7.3,27],[-7,26.3]],selvedge,0,true)
 const {geo,paths}=prepared??handSkin(d,centre,axis)
 const skin=new T.Mesh(geo,flesh)
 skin.name='BodyYuyu'
 skin.userData.grip='skin'
 half.add(skin)
 // A narrow broken-colour silhouette, like the ink at the chin.
 const ink=new T.MeshBasicMaterial({color:0x693849,side:T.BackSide,transparent:true,opacity:.65,depthWrite:false})
 ink.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\ntransformed+=normal*.00053;')
 }
 const line=new T.Mesh(geo,ink)
 line.name='BodyYuyu'
 line.raycast=()=>{}
 half.add(line)
 const moving=[skin,line]
 const contact=new T.MeshBasicMaterial({color:0x321b29,vertexColors:true,transparent:true,opacity:.73,side:T.DoubleSide,depthWrite:false})
 // The paper and stamped cover pick up soft contact shadows. Apply
 // the same pressure as the skin so the penumbrae follow the pads.
 paths.forEach((curve,i)=>{
  const thumb=i===4
  const length=curve.getLength(),rgba=[],pressed=[]
  const shade=surface(half,36,16,(u,v)=>{
   const t=u*1.24,q=Math.min(t,1),p=curve.getPointAt(q),tangent=curve.getTangentAt(q)
   const gap=Math.max(0,(thumb?-p.z-25:p.z-3.6)-width[i]*.76)
   const spread=width[i]+2.45+.57*gap
   const across=(2*v-1)*spread
   const over=Math.max(0,t-1)*length
   const dist=Math.hypot(across,over)/spread
   const fade=1-T.MathUtils.smoothstep(dist,.17,1)
   const x=p.x+tangent.y*across+over*tangent.x
   const y=p.y-tangent.x*across+over*tangent.y-1.12-.28*gap
   const edge=thumb?158.8:163,bottom=thumb?97.8:101
   const clip=(1-T.MathUtils.smoothstep(x,edge-5,edge))*T.MathUtils.smoothstep(y,-bottom,-bottom+4)
   rgba.push(1,1,1,fade*clip/(1+.16*gap))
   function project(x,y){
    const sx=Math.min(x,edge)*.001
    return [d*sx,Math.max(-bottom,y)*.001,thumb?pageDepth(sx)-.00012:.00372]
   }
   const [dx,dy]=travel(right,i,q)
   pressed.push(...project(x-dx,y+dy))
   return project(x,y)
  },contact)
  shade.geometry.setAttribute('color',new T.Float32BufferAttribute(rgba,4))
  shade.raycast=()=>{}
  shade.userData.grip=thumb?'thumbShade':'coverShade'+i
  if(!right||i!==3){
   shade.geometry.morphAttributes.position=[new T.Float32BufferAttribute(pressed,3)]
   shade.updateMorphTargets()
   moving.push(shade)
  }
 })
 const anchor=frame(53).point.clone().applyQuaternion(half.quaternion)
 const book=half.parent
 const position=vec()
 const cuffPosition=()=>position.copy(anchor).applyQuaternion(book.quaternion).add(book.position)
 const rest=vec(d*.211,right?.28:.308,.23)
 const toTorso=new T.Quaternion()
 return (pressure,arm)=>{
 for(const mesh of moving)mesh.morphTargetInfluences[0]=pressure
 if(arm){
  // Both cuffs live on the boards. Undo chest rotation before driving
  // the distal sleeve rings, which are local to the breathing torso.
  const torso=arm.parent
  toTorso.copy(torso.quaternion).invert()
  cuffPosition().sub(torso.position).applyQuaternion(toTorso).sub(rest)
   .divideScalar(.035).toArray(arm.morphTargetInfluences)
 }
 }
}

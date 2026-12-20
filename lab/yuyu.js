import {pause} from './loading.js'
import {hairpin} from './hairpin.js'
import {reading,rest as readAngles} from './greeting.cjs'
import {portrait,sculpt,ears} from './portrait.js'
import {tresses} from './tresses.js'
import {seated} from './seated.js'
import {tailor} from './tailoring.js'
import {hands} from './grip.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {binding,leaves,bookmark} from './binding.js'
import * as T from 'three'
const V=(...a)=>new T.Vector3(...a)
export function seat(root){
 const scraps=[]
 root.traverse(o=>{if(/^(Body|Face|Hair|Hand|Arm|Open_book)/.test(o.name))scraps.push(o)})
 scraps.forEach(o=>o.removeFromParent())
 return seated(root)
}

export async function yuyu(root,legs,figure){
 function add(p,o,x,y,z){o.position.set(x,y,z);o.name='BodyYuyu';p.add(o);return o}
 const group=(p,...a)=>add(p,new T.Group(),...a)
 const girl=group(root,2.79,.56,-3.19);girl.rotation.y=-.86
 const head=group(girl,0,.668,.035);head.rotation.set(...readAngles)
 const ramp=new T.DataTexture(new Uint8Array([112,155,222,255]),4,1,T.RedFormat);ramp.needsUpdate=true
 const tone=color=>new T.MeshToonMaterial({color,gradientMap:ramp,side:T.DoubleSide})
 const gold=tone(0xd9b47e),paper=tone(0xffe9c6)
 function mesh(p,geo,m,...a){return add(p,new T.Mesh(geo,m),...a)}
 function line(p,m,r,...points){return mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(v=>V(...v))),24,r,8),m,0,0,0)}
 const face=sculpt(),smiling=sculpt(true),painting=portrait()
 const jaw=face.attributes.position.clone()
 for(let i=0;i<jaw.count;i++){
  const x=jaw.getX(i),y=jaw.getY(i)
  const amount=T.MathUtils.smoothstep(-y,.069,.11)*Math.exp(-((x/.062)**2))
  jaw.setY(i,y-.0036*amount)
  jaw.setZ(i,jaw.getZ(i)-.0009*amount)
 }
 face.morphAttributes.position=[smiling.attributes.position,jaw]
 face.morphAttributes.normal=[smiling.attributes.normal,face.attributes.normal.clone()]
 const skinPaint=new T.MeshStandardMaterial({map:painting.base,roughness:.92})
 skinPaint.userData.ink=painting.ink
 skinPaint.defines={PORTRAIT_LIGHT:1}
 const f=mesh(head,face,skinPaint,0,0,.014)
 const contour=new T.MeshBasicMaterial({color:0x644255,side:T.BackSide})
 const outline=mesh(head,face,contour,0,0,.014);outline.scale.copy(f.scale).multiplyScalar(1.012)
 const toHead=new T.Quaternion(),page=V(),visitor=V()
 head.userData.seat=V(-.176,.6,1.063)
 head.userData.expression=state=>{
 f.morphTargetInfluences[0]=outline.morphTargetInfluences[0]=state.smile
 toHead.copy(head.quaternion).invert()
 page.set(head.userData.scan||0,.002,-.026).applyQuaternion(book.quaternion).add(book.position)
 page.sub(head.position).applyQuaternion(toHead)
 visitor.copy(head.userData.seat).sub(head.position).applyQuaternion(toHead)
  f.morphTargetInfluences[1]=outline.morphTargetInfluences[1]=state.speech||0
 painting.update(state,page,visitor)
 }
 await pause()
 const torso=group(girl,0,0,0)
 head.userData.torso=torso
 await tailor(torso,paper,line)
 await pause()
 head.userData.legs=legs
 ears(head)
 const prepared=await figure
 tresses(head,prepared?.hair)
 const pendant=hairpin(head)
 const drape=head.userData.drape
 const grips=[],swingPose=new T.Euler(),gravity=new T.Quaternion()
 head.userData.drape=()=>{
 drape()
 grips[0](book.userData.pressure||0,torso.userData.arms[0])
 grips[1](book.userData.release||0,torso.userData.arms[1])
 const swing=head.userData.sway||0
 // Keep the chain hanging with gravity while its clasp follows the head.
 gravity.setFromEuler(swingPose.set(-.178-swing,0,.092+(head.userData.chain||0)))
 pendant.quaternion.copy(head.quaternion).invert().multiply(gravity)
 }
 await pause()
 const book=group(girl,0,reading.y,reading.z);book.rotation.x=reading.pitch
 function slab(p,m,x,y,z,w,h,l){const o=mesh(p,new RoundedBoxGeometry(w,h,l,2,.0014),m,x,y,z);o.name='Open_book';return o}
 const leather=tone(0x714948)
 for(let d of [-1,1]){
 await pause()
 const half=group(book,0,0,0);half.rotation.y=d*reading.fold
 slab(half,leather,d*.082,0,0,.164,.204,.007)
 leaves(half,d)
 const cover=mesh(half,new T.PlaneGeometry(.164,.204),binding(d===1),d*.082,0,.0036)
 cover.name='Open_book' 

 grips.push(hands(half,d,undefined,prepared?.hands[d]))
 }
 slab(book,leather,0,0,0,.016,.204,.012)
 for(let y of [-.09,-.08,.08,.09])slab(book,gold,0,y,.007,.017,.002,.001)
 bookmark(book)
 head.userData.book=book
 return head
}

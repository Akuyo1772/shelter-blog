import * as T from 'three'

const {smoothstep,clamp}=T.MathUtils
const {cos,sin,exp,abs}=Math
const bell=x=>exp(-x*x)

// Coordinates are relative to the seated figure. The height of the
// dressed mattress is shared by the fitted sheet, hips, cuffs and heels.
export function sheetLevel(x,z){
 const pressure=((x+.024)/.203)**2+((z-.013)/.162)**2
 const seat=-.027*exp(-.68*pressure**1.5)
 const thighs=-.008*bell((z-.166)/.14)*
  (bell((x+.075+.37*z)/.092)+bell((x-.081+.216*z)/.091))
 const heels=-.0043*(bell((x+.161)/.063)*bell((z-.845)/.107)+
    bell((x-.018)/.065)*bell((z-.89)/.105))
 // Loose cloth gathers on the unweighted side of the depression.
 const radial=bell((pressure-1.8)/1.05)
 const ridge=.0056*radial+.0032*bell((x+.234)/.055)*bell((z-.119)/.16)
 const rumple=bell((x+.293)/.153)*bell((z-.038)/.212)*(
   .0024*sin(53*z-21*x+2.7*sin(17*x))+.0018*sin(91*z+31*x+1.5*cos(21*z))+
   .0012*cos(118*z-47*x))+
   bell((x+.279)/.101)*(
    .004*bell((z-.07+.53*(x+.219))/.016)-.0028*bell((z-.095+.53*(x+.219))/.012)+
    .0028*bell((z+.039-.43*(x+.181))/.013))
 return seat+thighs+heels+ridge+rumple-.012*bell((z+.332)/.155)*bell(x/.32)
}

// Ease a soft volume down into the hollow, preserving the upper contours
// and leaving a broad contact patch instead of a single tangent point.
export function settled(x,y,z){
 const pressed=.0095*bell((z-.068)/.151)+.0035*bell((z-.88)/.085)
 const level=sheetLevel(x,z)
 const weight=1-smoothstep(y,0,.158)
 return Math.max(level+.00052,y+weight*level-pressed*(1-smoothstep(y,0,.062)))
}

export function fitSheet(root,legs){
 const mattress=root.getObjectByName('Mattress')
 const {x:cx,z:cz}=mattress.position.clone().sub(legs.position)
 // Concentrate the longitudinal rows under the seated figure. The
 // uncreased foot of the mattress needs substantially fewer samples.
 const geometry=new T.BoxGeometry(.95,.22,2.1,78,12,124)
 const {position,uv,normal}=geometry.attributes
 const p=new T.Vector3(),inner=new T.Vector3(),r=.029
 const points=new Map()
 for(let i=0;i<position.count;i++){
  p.fromBufferAttribute(position,i)
  const end=abs(p.z)>1.04999
  const boundary=Number(abs(p.x)>.47499)+Number(abs(p.y)>.10999)+Number(end)>1
  const row=Math.round((p.z+1.05)*124/2.1)
  p.z=row<=80?-1.05+row*.011:row<120?-.17+(row-80)*.029:1.05-(124-row)*.015
  // Round all twelve edges of the original mattress. Re-use its room
  // material and name so lighting, shadows and picking still work.
  inner.set(clamp(p.x,r-.475,.475-r),clamp(p.y,r-.11,.11-r),clamp(p.z,r-1.05,1.05-r))
  p.sub(inner).setLength(r).add(inner)
  const tension=smoothstep(p.y,.025,.1)
  const level=tension?sheetLevel(cx+p.x,cz+p.z):0
  const side=smoothstep(abs(p.x),.43,.472)
  const wave=sin(p.z*43+4*sin(p.z*16)+8*p.y)+.43*cos(p.z*79-13*p.y)
  p.y+=tension*level
  p.x+=side*.00059*wave*(1-smoothstep(p.y,.069,.105))
  position.setXYZ(i,p.x,p.y,p.z)
  if(boundary){
   const key=p.toArray().map(v=>Math.round(v*1e6)).join(',')
   if(!points.has(key))points.set(key,[])
   points.get(key).push(i)
  }
  const fx=abs(normal.getX(i)),fy=abs(normal.getY(i))
  uv.setXY(i,(fx?p.z:p.x)*4,(fy?p.z:p.y)*4)
 }
 geometry.computeVertexNormals()
 for(const indices of points.values()){
  if(indices.length<2)continue
  p.set(0,0,0)
  for(const i of indices)p.add(inner.fromBufferAttribute(normal,i))
  p.normalize()
  for(const i of indices)normal.setXYZ(i,p.x,p.y,p.z)
 }
 mattress.geometry=geometry
}

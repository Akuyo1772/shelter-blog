import * as T from 'three'
import {pageDepth} from './binding.js'

const {lerp,smoothstep,clamp}=T.MathUtils
const {sin,cos,PI,exp,max,min,abs}=Math
const vec=(...v)=>new T.Vector3(...v)
const bell=x=>exp(-x*x)
export const width=[6.67,6.94,6.45,5.63,10.5]
// Travel along the cover and lift of the proximal knuckle (mm).
// The right hand keeps the page. The other hand gathers slightly
// towards the fore-edge a moment later as the book settles.
const brace=[[2.6,-1.9,-.88],[1.1,-.65,-.42],[.55,.6,-.18],[0,0,0],[4.3,3.6,0]]
const relax=[[-2.55,-3.15,1.45],[-1.8,-1.23,.93],[-1.3,.4,.49],[-.86,.98,.35],[-2.4,-1.35,0]]
export function travel(right,i,t){
 const [dx,dy,lift]=(right?brace:relax)[i]
 const weight=smoothstep(t,.14,.56)
 const arch=smoothstep(t,.02,.36)*(1-smoothstep(t,.43,.70))
 return [dx*weight,dy*weight,lift*arch]
}

// Subdivide a closed control mesh. Shared edges get a single new vertex,
// including the webbing between adjacent fingers. Carry the skin tones,
// pressure falloff and nail coordinates through the same interpolation.
function refine({points,faces}){
 const nodes=points.map(()=>({faces:[],edges:[]}))
 const edges=new Map(),next=[],quads=[]
 const mix=(rows,weights)=>rows[0].map((_,j)=>{
  let sum=0
  for(let i=0;i<rows.length;i++)sum+=rows[i][j]*(weights?weights[i]:1/rows.length)
  return sum
 })
 const mid=faces.map(([indices])=>mix(indices.map(k=>points[k])))
 const n=points.length
 const boundary=faces.map(([indices],f)=>indices.map((a,i)=>{
  const b=indices[(i+1)%indices.length]
  const key=min(a,b)*n+max(a,b)
  if(!edges.has(key)){
   const edge={a,b,faces:[],id:n+faces.length+edges.size}
   edges.set(key,edge)
   const midpoint=mix([points[a],points[b]])
   nodes[a].edges.push(midpoint)
   nodes[b].edges.push(midpoint)
  }
  const edge=edges.get(key)
  edge.faces.push(mid[f])
  nodes[a].faces.push(mid[f])
  return edge.id
 }))
 nodes.forEach((node,i)=>{
  const v=node.faces.length
  next.push(v?mix([points[i],mix(node.edges),mix(node.faces)],[(v-3)/v,2/v,1/v]):points[i])
 })
 next.push(...mid)
 for(const e of edges.values()){
  if(e.faces.length!==2)throw Error('Open hand surface')
  next.push(mix([points[e.a],points[e.b],...e.faces]))
 }
 faces.forEach(([indices,part],f)=>{
  const ring=boundary[f]
  indices.forEach((v,i)=>quads.push([[v,ring[i],n+f,ring[(i+ring.length-1)%ring.length]],part]))
 })
 return {points:next,faces:quads}
}

// Measurements in millimetres in the plane of one cover. +X goes from
// the spine to the outer edge. +Z points out of the stamped cover.
// The back, thumb saddle and four fingers share one uninterrupted skin.
export function gripFrame(d){
 const centre=d<0?[209,-139,-9]:[228,-89,-9]
 const axis=vec(...(d<0?[-.515,-.775,-.383]:[.49,-.801,-.339])).normalize()
 return {centre,axis}
}

export function handSkin(d,centre,axis){
 const right=d<0
 const points=[],faces=[],paths=[]
 const vertex=(p,light,blush=0,nail=[0,0,0,0])=>{
  points.push([...p,light,blush,...nail])
  return points.length-1
 }
 function bridge(a,b,part=-1,skip=()=>false){
  for(let i=0;i<a.length;i++){
   const j=(i+1)%a.length
   if(!skip(i))faces.push([[a[i],b[i],b[j],a[j]],part])
  }
 }
 const rows=[]
 // Each section runs across the back from the index to the little
 // finger, then round the heel and back across the palm. Each entry
 // gives the centre and half thickness on the way to the knuckles.
 const stages=right?[
  [[219,-116,-5,5],[209,-123,-4,11],[201,-128,-4,13],[193,-134,-5,12],[186,-140,-6,5]],
  [[207,-97,-4,6],[200,-105,1,13],[193,-113,3,14],[182,-122,2,12],[172,-131,0,5]],
  [[200,-77,1,6],[191,-88,7,12],[180,-99,10.4,9.6],[168,-110,10.7,7.3],[158,-119,6,5]],
  [[190,-65,7,5],[181,-77,11,9],[169,-88,13,8],[158,-99,12.9,7.15],[148,-109,10,5]],
  [[181,-57,10,4.5],[171,-69,12.5,6.5],[160,-81,12.8,6.5],[149,-92,11.7,6],[140,-103,10,4.4]]
 ]:[
  [[240,-68,-8,5],[231,-74,-6,11],[222,-79,-4,13],[213,-84,-4,12],[205,-90,-6,5]],
  [[230,-53,-5,6],[220,-59,-1,13],[210,-64,3,14],[198,-71,4,12],[187,-79,3,5]],
  [[217,-30,1,6],[206,-39,7,12],[195,-48,9,11],[183,-59,9,10],[174,-71,7,5]],
  [[196,-14,7,5],[186,-25,11,9],[177,-36,11.5,8],[169,-49,11,8],[165,-62,9,5]],
  [[179,-5,10,4.5],[170,-18,12.4,6.5],[163,-31.5,12.7,6.5],[160,-45,11.7,6],[160,-58,10,4.5]]
 ]
 const toward=vec(d*axis.x,axis.y,axis.z).negate()
 const across=vec(1,right?.48:.31,0)
 across.addScaledVector(toward,-toward.dot(across)).normalize()
 const dorsal=across.clone().cross(toward)
 for(let row=0;row<stages.length+2;row++){
  const ring=[]
  for(let i=0;i<20;i++){
   if(row===3&&i>15&&i<19){ring.push(-1);continue}
   const j=i<=8?i:i===9?8:i===19?0:18-i
   const sign=i<=8?1:i===9||i===19?0:-1
   const span=1-j*.25
   const edge=Math.abs(span)
   const round=Math.sqrt(1-.86*span*span)
   const crease=j%2===0?1:0
   let v
   if(row<2){
    const a=row===0?-19:1
    v=vec(...centre).addScaledVector(toward,a)
     .addScaledVector(across,(sign?17.6:19.7)*span)
     .addScaledVector(dorsal,sign*round*13.65)
   }else{
    const section=stages[row-2]
    const k=min(3,Math.floor(j*.5))
    const [x,y,z,h]=section[k].map((q,l)=>lerp(q,section[k+1][l],j*.5-k))
    const knuckle=!crease&&row>=4&&sign>0
    const radial=1-smoothstep(row,2,6)
    v=vec(x+sign*3.5*radial,y-sign*2.1*radial,
      z+sign*h+(knuckle?2.14:0))
    if(!sign&&row<6){
     v.x+=span*1.65
     v.y+=span*2.1
    }
   }
   const shade=.41+.29*sign-.13*edge-.58*(1-smoothstep(row,1.2,2.88))+.14*(1-crease)*bell((row-4.92)/1.48)
   const tint=.04+.16*bell((row-5)/.83)*(1-crease)+.083*edge+.19*crease*bell((row-6)/1.05)
   ring.push(vertex(v.toArray(),shade,tint))
  }
  if(row)bridge(rows[row-1],ring,-1,i=>row>=3&&row<=4&&i>=15&&i<19)
  else faces.push([ring,-1])
  rows.push(ring)
 }
 const last=rows.at(-1)
 // The three short edges in the webs close both sides of the bifurcation.
 const webs=[19,2,4,6,9].map((k,i)=>{
  if(i===0||i===4)return last[k]
  const [x,y,z]=stages.at(-1)[i]
  return vertex([x+1.3,y-1.4,z],.09,.31)
 })
 const roots=[0,2,4,6].map((j,i)=>[
  last[j],last[j+1],last[j+2],webs[i+1],last[16-j],last[17-j],last[18-j],webs[i]
 ])
 // Follow the boundary of the opening on the thumb side of the palm.
 const saddle=[...rows[2].slice(15,20),rows[3][19],...rows[4].slice(15,20).reverse(),rows[3][15]]
 roots.push(saddle)
 // Lay out the proximal, middle and distal phalanges. The lower hand
 // cups a corner. Its little finger turns down, then in under the pages.
 const guides=right?[
  [[176,-63,11.5],[156,-50,16.6],[138,-36,11.7],[127,-31,7.6],[120,-29,5.6]],
  [[165.5,-75,12.7],[145,-62.7,17.1],[127,-52,11.5],[116,-48,7.6],[109,-46,5.6]],
  [[154.5,-86.5,12.3],[138,-78,15.8],[127,-72.7,11.4],[121,-69,7.5],[115,-67,5.6]],
  [[144.5,-97.5,11],[133,-102.5,12],[124,-107.8,4],[116,-103.3,-7],[110,-99.6,-17]],
  [[196,-96,-19],[181,-77,-23],[169,-65,-32],[154,-59,-34],[141,-57,-32],[131,-56,-29]]
 ]:[
  [[174.5,-11.5,11.2],[156,7,16.4],[141,16,11.9],[131,21,7.6],[125,24,5.6]],
  [[166.5,-25,12.5],[147,-8,17.8],[129,1,11.7],[118,6,7.8],[111,8,5.6]],
  [[161.5,-38,12.3],[145,-25,16.2],[131,-17,11.2],[121,-13,7.5],[115,-11,5.5]],
  [[160,-51.5,10.8],[148,-43,14.2],[138,-37,10.3],[133,-35,7.3],[128,-34,5.1]],
  [[212,-51,-19],[188,-34,-23],[170,-23,-31],[158,-18,-33],[149,-16,-31.5],[141,-15,-29]]
 ]
 for(let i=0;i<5;i++){
  const thumb=i===4,support=right&&i===3
  const path=new T.CatmullRomCurve3(guides[i].map(p=>vec(...p)))
  paths.push(path)
  const radius=width[i]
  const length=path.getLength()
  let previous=roots[i],phase=PI/4
  const count=previous.length
  const first=thumb?0:.13
  for(const t of [first,.24,.33,.398,.478,.59,.68,.742,.824,.895,.946,.985]){
   const dir=path.getTangentAt(t)
   const side=support?vec(-.26,1,0):vec(dir.y,-dir.x,0)
   side.addScaledVector(dir,-side.dot(dir)).normalize()
   const back=side.clone().cross(dir)
   if(support){
    const turn=-1.39*smoothstep(t,.19,.84)
    side.applyAxisAngle(dir,turn)
    back.applyAxisAngle(dir,turn)
   }
   const centre=path.getPointAt(t)
   if(thumb&&t===0){
    // Match the first ring to the saddle without twisting the thenar web.
    let a=0,b=0
    for(let j=0;j<count;j++){
     const r=vec(...points[previous[j]].slice(0,3)).sub(centre)
     const theta=2*PI*j/count,x=r.dot(side),y=r.dot(back)
     a+=x*cos(theta)+y*sin(theta)
     b+=y*cos(theta)-x*sin(theta)
    }
    phase=Math.atan2(b,a)
   }
   const pip=bell((t-.40)/.082),dip=bell((t-.715)/.069)
   const cap=clamp((t-.886)/.114,0,1)
   const pad=Math.sqrt(1-cap*cap)
   const r=radius*pad*(1.067-.277*t+.097*pip+.064*dip+.032*bell((t-.86)/.065))
   const ring=[]
   for(let j=0;j<count;j++){
    const a=j*2*PI/count+phase
    const radial=cos(a),high=sin(a),top=(thumb?-1:1)*high
    const p=centre.clone().addScaledVector(side,r*radial)
     .addScaledVector(back,r*high*(.89-.084*max(0,top)*smoothstep(t,.68,.9)))
    const light=.26+.63*top+.16*radial-.155*bell((t-first)/.14)-.15*bell((t-.397)/.032)-.1*bell((t-.698)/.032)
    const red=.047+.225*pip+.15*dip+.184*smoothstep(t,.77,1)+.12*abs(radial)
    const nail=[radial*pad,(length*(1-t)-1.7)/(thumb?11.3:8.9),top*pad,t]
    ring.push(vertex(p.toArray(),light,red,nail))
   }
   bridge(previous,ring,i)
   previous=ring
  }
  faces.push([previous.slice().reverse(),i])
 }
 const sub=refine(refine({points,faces}))
 const region=new Int8Array(sub.points.length).fill(-1)
 const indices=[]
 for(const [[a,b,c,e],part] of sub.faces){
  indices.push(...(d>0?[a,b,c,a,c,e]:[a,c,b,a,e,c]))
  if(part!==-1)region[a]=region[b]=region[c]=region[e]=part
 }
 const base=new T.Color(0xf9e2db),shade=new T.Color(0xa86d80),rose=new T.Color(0xcf848c)
 const samples=paths.map(path=>path.getSpacedPoints(16))
 const xyz=[],pressed=[],nails=[],color=[]
 sub.points.forEach(([x,y,z,light,red,s,t,h,u],k)=>{
  const i=region[k]
  if(i===4){
   const paper=pageDepth(x*.001)*1000-.09
   z=lerp(z,min(paper,z),smoothstep(164-x,0,5))
  }else if(i===3&&right){
   const edge=102.12-4*smoothstep(-z,3.72,9.7)
   y=lerp(y,min(y,-edge),smoothstep(10-z,0,5))
  }else if(i!==-1)z=max(z,3.72)
  const c=shade.clone().lerp(base,smoothstep(light,-.46,.97)).lerp(rose,red)
  // Soft occlusion in the narrow channels where fingers turn past
  // one another, strongest at the web and fading towards the nail.
  let ambient=0
  if(i>=0&&i<4){
   for(const neighbor of [i-1,i+1]){
    if(neighbor<0||neighbor>3)continue
    let dist=Infinity
    for(const p of samples[neighbor])dist=min(dist,(p.x-x)**2+(p.y-y)**2+(p.z-z)**2)
    ambient=max(ambient,1-smoothstep(Math.sqrt(dist)-width[neighbor],-1,9))
   }
  }
  const web=i>=0&&i<4?(1-smoothstep(u,0,.25))*abs(s):0
  const contact=i===4?1-smoothstep(abs(z-pageDepth(x*.001)*1000),0,4):
   (1-smoothstep(abs(z-3.6),0,4))*(1-smoothstep(x,162,169))
  const darkness=.27*ambient+.21*web+.26*contact
  color.push(c.r*(1-.75*darkness),c.g*(1-darkness),c.b*(1-.84*darkness))
  nails.push(s,t,h,u)
  xyz.push(d*x*.001,y*.001,z*.001)
  const [dx,dy,dome]=i<0?[0,0,0]:travel(right,i,u)
  const dz=i===4?pageDepth((x-dx)*.001)-pageDepth(x*.001):dome*.001
  pressed.push(d*(x-dx)*.001,(y+dy)*.001,z*.001+dz)
 })
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(color,3))
 geo.setAttribute('nail',new T.Float32BufferAttribute(nails,4))
 geo.setIndex(indices)
 geo.computeVertexNormals()
 const moved=new T.BufferGeometry()
 moved.setIndex(geo.index)
 moved.setAttribute('position',new T.Float32BufferAttribute(pressed,3))
 moved.computeVertexNormals()
 geo.morphAttributes.position=[moved.attributes.position]
 geo.morphAttributes.normal=[moved.attributes.normal]
 geo.userData.region=region
 return {geo,paths}
}

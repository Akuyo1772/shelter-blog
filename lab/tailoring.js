import {pause} from './loading.js'
import {sheetLevel} from './sheet.js'
import * as T from 'three'
const {sin,cos,PI,abs,exp}=Math
const {lerp,smoothstep}=T.MathUtils
const vec=(...v)=>new T.Vector3(...v)
function part(parent,geometry,material){
 const o=new T.Mesh(geometry,material)
 o.name='BodyYuyu';parent.add(o);return o
}
export function surface(p,n,m,fn,mat){
 const count=(n+1)*(m+1)
 const pos=new Float32Array(count*3),uv=new Float32Array(count*2)
 const ix=count>65535?new Uint32Array(n*m*6):new Uint16Array(n*m*6)
 const stripes=mat.userData.pinstripe
 let offset=0
 for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
  const u=i/n,v=j/m,k=i*(m+1)+j
  pos.set(fn(u,v),k*3)
  uv[k*2]=stripes?u:v;uv[k*2+1]=stripes?v:u
  if(i&&j){
   ix[offset++]=k-m-2;ix[offset++]=k-1;ix[offset++]=k
   ix[offset++]=k-m-2;ix[offset++]=k;ix[offset++]=k-m-1
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.BufferAttribute(pos,3))
 geo.setAttribute('uv',new T.BufferAttribute(uv,2))
 geo.setIndex(new T.BufferAttribute(ix,1));geo.computeVertexNormals()
 return part(p,geo,mat)
}
const swatches=new Map()
function fabricMap(base,striped){
 const key=base+':'+striped
 if(swatches.has(key))return swatches.get(key)
 const canvas=document.createElement('canvas');canvas.width=canvas.height=512
 const c=canvas.getContext('2d')
 c.fillStyle=base;c.fillRect(0,0,512,512)
 if(striped){
 for(let i=0;i<512;i+=64){
 c.fillStyle='#726b8e38';c.fillRect(i-1,0,6,512)
 c.fillStyle='#fdf0dece';c.fillRect(i,0,3.4,512)
 c.fillStyle='#f1e9f349';c.fillRect(i+32,0,1,512)
 }
 }else{
 c.lineCap='round'
 for(let i=0;i<512;i+=16){
 c.fillStyle='#17132b29';c.fillRect(i,0,2,512)
 c.fillStyle='#e0c4e816';c.fillRect(i+3,0,2,512)
 for(let j=-16;j<512;j+=16){
 for(let d of [-1,1]){
 c.lineWidth=3;c.strokeStyle=d===1?'#e1cef020':'#221a3129'
 c.beginPath();c.moveTo(i+8+d*5,j);c.quadraticCurveTo(i+8+d*5,j+9,i+8+d,j+15);c.stroke()
 }}}
 }
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 map.wrapS=map.wrapT=T.RepeatWrapping
 swatches.set(key,map)
 return map
}
export function yarn(base,striped=false){
 const cloth=new T.MeshStandardMaterial({map:fabricMap(base,striped),side:T.DoubleSide,roughness:1})
 cloth.defines={WARDROBE:1}
 return cloth
}
// Rings at the shoulder, elbow and wrist use explicit cross-section
// directions to keep the inside of a flexed elbow from folding over itself.
function sleeve(girl,d,knit){
 const low=d<0
 const rings=[
 [91,452,9,36,41,0],[124,443,6,48,67,0],[151,417,9,55,70,0],
 [165,384,11,58,71,0],
 [182,326,30,62,70,.26],[205,270,55,69,73,.68],
 [222,235,94,73,72,1.31],[227,239,141,69,68,1.94],
 [228,low?252:269,178,65,58,low?1.98:2.22],
 [220,low?269:295,211,53,48,low?2.06:2.26],
 [211,low?280:308,230,42,39,low?2.07:2.24],
 [206,low?285:314,242,12,12,2.08]]
 const tracks=[0,3].map(k=>new T.CatmullRomCurve3(rings.map(r=>vec(...r.slice(k,k+3))),false,'catmullrom',.39))
 const p=vec(),s=vec()
 let section
 const arm=surface(girl,84,72,(t,u)=>{
 if(section!==t){section=t;tracks[0].getPoint(t,p);tracks[1].getPoint(t,s)}
 const a=u*2*Math.PI
 const soft=Math.sin(Math.PI*t)
 const elbow=smoothstep(t,.34,.58)*(1-smoothstep(t,.63,.85))
 const gather=exp(-(((t-.76)/.11)**2))
 const fold=soft*(3.5*sin(5*a+3*t+d)+2.5*sin(9*a-6*t)+
  elbow*(3.6*sin(37*t+2.9*sin(a+d))+2.6*cos(47*t-2.2*cos(a*2)))+
  gather*(5.6*cos(32*t+2.5*sin(a-d))+2.8*sin(11*a-t*8)))
 // A canted shoulder seam blends the sleeve cap into the sloping yoke.
 const outer=Math.cos(a)
 const drop=(16*outer+7*outer*outer)*(1-T.MathUtils.smoothstep(t,.14,.36))
 const depth=(s.y+fold)*Math.sin(a)
 return [d*(p.x+(s.x+fold)*Math.cos(a))*.001,(p.y-drop+depth*Math.sin(s.z))*.001,(p.z+depth*Math.cos(s.z))*.001]
 },knit)
 // Offset the last sleeve rings by the actual displacement of their cuff.
 // Keep the elbows planted even while the two covers tilt asymmetrically.
 const g=arm.geometry
 g.morphTargetsRelative=true
 g.morphAttributes.position=[0,1,2].map(axis=>{
 const delta=new T.BufferAttribute(new Float32Array(g.attributes.position.count*3),3)
 for(let i=0;i<delta.count;i++){
 delta.setComponent(i,axis,.035*T.MathUtils.smoothstep(Math.floor(i/73)/84,.54,.94))
 }
 return delta
 })
 arm.updateMorphTargets()
 girl.userData.arms.push(arm)
}
// Continuous section from the skull base through the collarbones.
// Each row describes height, half width, front and back in millimetres.
function neckline(girl){
 const sections=[
 [602,42,64,-28],[565,37,59,-27],[537,34,55,-24],
 [518,35,57,-24],[501,42,65,-30],[487,51,83,-32],
 [467,52,103,-32],[438,43,126,-30],[401,30,133,-25]]
 const colors=[],skin=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true})
 const light=new T.Color(0xf6d9d0),shade=new T.Color(0xb37d86)
 const chest=surface(girl,48,80,(t,u)=>{
 const q=t*(sections.length-1),i=Math.min(sections.length-2,Math.floor(q))
 const [y,w,f,b]=sections[i].map((v,k)=>T.MathUtils.lerp(v,sections[i+1][k],q-i))
 const a=2*Math.PI*u,front=Math.cos(a),x=w*Math.sin(a),s=Math.abs(x)
 const clavicle=Math.exp(-(((y-484-s*.16)/3)**2))*Math.min(s/24,1)
 const tendon=Math.exp(-(((s-10-(y-481)*.32)/5)**2))*T.MathUtils.smoothstep(y,480,516)
 const z=(f+b+(f-b)*front)/2+Math.max(0,front)*(1.5*tendon+clavicle)
 const underChin=T.MathUtils.smoothstep(y,496+.18*x,526+.18*x)
 const value=.81-.58*underChin+.11*tendon+.18*clavicle-.16*x/w-.18*(1-front)
 const c=shade.clone().lerp(light,T.MathUtils.clamp(value,0,1))
 c.multiplyScalar(1-.115*clavicle-.135*exp(-(((y-475)/3)**2+(x/7)**2)))
 colors.push(c.r,c.g,c.b)
 return [x*.001,y*.001,z*.001]
 },skin)
 chest.geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
}
// Dressmaking coordinates below use millimetres. A shared drape profile
// lets the piped edge and the stripes follow the same folds as the fronts.
const metres=(...a)=>a.map(v=>v*.001)
function remap(obj,fn){
 const {uv}=obj.geometry.attributes
 for(let i=0;i<uv.count;i++)uv.setXY(i,...fn(uv.getX(i),uv.getY(i)))
 return obj
}
function seam(parent,fn,mat,r,line){
 const points=Array.from({length:31},(_,i)=>fn(i/30))
 return line(parent,mat,.001*r,...points)
}
function chest(x,y){
 const lap=1-smoothstep(y,61,190)
 const high=smoothstep(y,367,521)
 const fall=smoothstep(y,408,512)
 const fold=(3.3*sin(.122*x+.011*y)+2*sin(.211*x-.021*y))*(1-.58*high)
 const crease=lap*(6*sin(.057*y-.035*x)+3*cos(.118*y-.018*x))
 return 144+9*lap+3*sin(y*.022)-27*high-62*fall**2-
    (21+24*high)*(x/120)**2+fold+crease
}
// The open fronts turn onto the lap. The knee at her right is higher,
// so the front nearest the visitor falls further down the outer thigh.
// Use the same bend for the facing, ties, edge piping and button mounts.
function overLap(x,y,z,knit=false){
 if(y>252)return metres(x,y,z)
 const drop=1-smoothstep(y,0,252)
 const bunched=exp(-(((y-146)/58)**2))
 const front=smoothstep(z+.38*x,-17,129)
 const gather=front*(3.2*sin(.079*y+.043*x)+1.6*sin(.144*y-.059*x))*bunched
 const side=knit?smoothstep(-x,24,139):0
 const X=x*(1+drop*(knit?.119:.07))
 const Z=z+front*(drop*(knit?44+7*smoothstep(x,-50,0):45)+11*(1-smoothstep(y,0,81)))+gather
 const across=.6524*X-.7578*Z,along=.7578*X+.6524*Z
 // One corner folds down over the outside of the near thigh while
 // the other rides across the far thigh. Let the back pool on the sheet.
 const far=smoothstep(along,4,157)*(1-smoothstep(across,98,182))
 const over=knit?lerp(front*(1-side),far,smoothstep(x,0,54)):1
 // The shirt falls over the curved outer thigh, then disappears
 // behind the lower button. The far placket bridges the two thighs.
 const under=181-64*smoothstep(-x,10,74)-27*smoothstep(x,58,97)-11*exp(-(((x+22)/22)**2))
 const bridge=17*exp(-(((across+60)/38)**2))+10*exp(-(((across-49)/57)**2))
 const lift=over*(knit?lerp(161,184-bridge,smoothstep(x,-30,59)):under)
 const rest=lift*Math.max(0,1-y/252)**1.355
 const ground=knit?(1-over)**1.65*(1-smoothstep(y,0,135)):0
 const hollow=ground*(1000*sheetLevel(across*.001,along*.001)-30)
 const crease=ground*(3.9*sin(y*.162+x*.043)+2*sin(y*.227-z*.038))
 return metres(X,y+rest+hollow+crease+front*drop*2.1*cos(.063*x),Z+crease)
}
function tunic(girl,shirt,trim,line){
 // Under the top facing, both edges turn in towards the sternum.
 const front=(u,v)=>{
  const x=(u-.5)*208
  const y=lerp(22,Math.min(467,429+abs(x)*1.27),v)
  return overLap(x,y,chest(x,y)-57*smoothstep(abs(x),72,106))
 }
 const stripe=surface(girl,68,84,front,shirt)
 remap(stripe,(u,v)=>[u*1.28,v])
 const facing=shirt.clone()
 facing.userData.pinstripe=true
 const shadow=new T.MeshStandardMaterial({color:0x726681,roughness:1,side:T.DoubleSide})
 const stitch=new T.MeshStandardMaterial({color:0xede2d5,roughness:1,side:T.DoubleSide})
 // The double hem turns over the lap with the printed cotton.
 for(const v of [.004,.026])seam(girl,u=>front(u,v),stitch,v<.01?2:1,line)
 surface(girl,68,5,(u,v)=>{
  const [x,y,z]=front(u,0)
  return [x,y-.012*v,z-.006*v*v]
 },shadow)
 // The underlap terminates beneath the longer diagonal, which continues
 // into the vertical bound edge hidden partly by the cardigan.
 for(const d of [-1,1]){
  const upper=d===1
  const inner=[[35,514,9],[35,497,64],[27,470,105],[1,432,139],[-35,382,0],[-60,342,0],[-64,302,0]]
  const outer=[[53,490,7],[66,474,63],[84,454,102],[60,425,133],[21,368,0],[-24,308,0],[-79,237,0]]
  const tracks=[inner,outer].map(row=>new T.CatmullRomCurve3(row.map(p=>vec(...p)),false,'catmullrom',.36))
  function lapel(u,v){
   const t=v*(upper?1:.571+.121*u)
   const p=tracks[0].getPoint(t).lerp(tracks[1].getPoint(t),u)
   const x=d*p.x,y=p.y
   const fold=sin(PI*u)*(4+1.6*cos(13*t))
   const face=chest(x,y)+(upper?11:3.3)+fold+2*exp(-(((u-.13)/.13)**2))
   return metres(x,y,lerp(p.z+fold+(upper?3:0),face,smoothstep(t,.26,.495))-32*smoothstep(abs(x),71,100))
  }
  const band=surface(girl,24,64,lapel,facing)
  remap(band,(u,v)=>[.08+.28*u,v])
  for(const u of [0,1]){
   surface(girl,4,40,(w,v)=>{
    const [x,y,z]=lapel(u,v)
    return [x*(1-w*.09),y-w*.004,z-w*.023]
   },shadow)
   seam(girl,v=>lapel(u,v),trim,2.15,line)
   seam(girl,v=>lapel(u===0?.085:.92,v),stitch,.64,line)
  }
 }
 // Carry the band around the back of the neck. Match the end sections
 // of the two lapels so there are no exposed square corners in profile.
 function nape(u,v){
  const a=PI*v
  return metres(lerp(35,53,u)*cos(a),lerp(514,490,u)+2*sin(a),
   lerp(9,7,u)+sin(PI*u)*5.6+3*(1-v)-lerp(42,57,u)*sin(a))
 }
 const collar=surface(girl,18,44,nape,facing)
 remap(collar,(u,v)=>[.08+.28*u,v])
 seam(girl,v=>nape(0,v),trim,2.15,line)
 const edge=t=>{
  const y=302-264*t,x=-64+4*sin(PI*t)+4*sin(t*9)*t
  return overLap(x,y,chest(x,y)+9)
 }
 seam(girl,edge,trim,2,line)
 // Cotton ties extend from the overlap, resting against the striped fabric.
 const ribbon=(side,loop)=>{
  const pts=loop?[[-61,257],[-48,266],[-29,256],[-32,244],[-47,251],[-61,257]]:
   [[-62,256],[-51+side*6,230],[-46+side*12,201],[-47+side*15,172+side*14]]
  const path=new T.CatmullRomCurve3(pts.map(([x,y])=>vec(x,y,0)))
  surface(girl,32,6,(t,u)=>{
   const p=path.getPoint(t),a=path.getTangent(t)
   const w=(u-.5)*(loop?9:11)
   const x=p.x-a.y*w,y=p.y+a.x*w
   return overLap(x,y,chest(x,y)+11+1.2*cos(5*u)+(loop?7*sin(2*PI*t):2*sin(7*t+side)))
  },stitch)
 }
 ribbon(1,true);ribbon(-1,false);ribbon(1,false)
}

function cardigan(girl,knit,line){
 const facing=knit.clone(),rib=yarn('#514662')
 const seamMat=new T.MeshStandardMaterial({color:0x392f4c,roughness:1})
 const buttonMat=new T.MeshStandardMaterial({color:0xb69575,roughness:.68})
 const rim=new T.MeshStandardMaterial({color:0x856046,roughness:.68})
 const thread=new T.MeshBasicMaterial({color:0xe7ceaf})
 const disc=new T.CylinderGeometry(.011,.0105,.0038,32)
 const lip=new T.TorusGeometry(.0098,.0013,8,24)
 const hole=new T.SphereGeometry(.0017,10,8)
 // A continuous panel from the inner placket to the centre back on
 // each side. The lower rows compress against the mattress.
 const guide=new T.CatmullRomCurve3([
  [176,8,143],[185,45,153],[181,93,155],[166,168,150],
  [157,250,139],[162,330,128],[171,398,114],[159,448,103],
  [124,475,88],[85,496,75],[56,503,61]
 ].map(q=>vec(...q)),false,'catmullrom',.42)
 const s=vec()
 let section
 for(const d of [-1,1]){
  function body(t,u){
   if(section!==t){section=t;guide.getPoint(t,s)}
   const v=smoothstep(s.y,368,506)
   const opening=60+9*sin(t*4.68)+4*d*sin(t*7.6)+11*v-14*smoothstep(t,.797,.96)
   const inner=Math.min(s.x*.8,opening)
   const a=lerp(Math.asin(inner/s.x),PI,u)
   const fold=(4*sin(a*13+3*t)+2.7*cos(24*a-t*7)+
     5*sin(t*36+3*a+d)*(1-smoothstep(t,.1,.64)))*(1-.84*t**4)*(.34+.66*smoothstep(u,.08,.25))
   const x=(s.x+fold)*sin(a)
   const y=s.y-(1-cos(a))*(3+9*t)+3*sin(14*t+d)*(1-smoothstep(u,0,.5))-9*smoothstep(t,.944,1)
   const depth=(s.z+fold)*cos(a)-6+9*t
   const tuck=smoothstep(u,.059,.245)
   const z=lerp(chest(x,y)+19+fold,depth,tuck)
   return overLap(d*x,y,lerp(z,depth,smoothstep(t,.798,1))-38*smoothstep(t,.955,1),true)
  }
  // Narrow ribbing is cut across the grain of the cable-knit body.
  const panel=surface(girl,88,96,body,knit)
  remap(panel,(u,v)=>[u*.98,v*2.45])
  function band(t,u){
   const [x,y,z]=body(t,u*.094)
   const turn=.0045+.0025*sin(u*PI)+.0005*cos(u*18)
   return [x-d*.003*(1-u),y,z+turn]
  }
  const placket=surface(girl,88,18,band,facing)
  remap(placket,(u,v)=>[v*3.3,u*.24])
  for(const u of [0,1]){
   seam(girl,t=>band(t,u),seamMat,1.35,line)
   seam(girl,t=>band(t,u?.95:.05),knit,1.12,line)
  }
  surface(girl,88,6,(t,u)=>{
   const [x,y,z]=band(t,0)
   return [x+d*.008*u,y,z-.038*u]
  },rib)
  const hem=surface(girl,12,96,(t,u)=>{
   const [x,y,z]=body(.006+.095*t,u)
   return [x*1.018,y,z*1.027]
  },rib)
  remap(hem,(u,v)=>[u*1.6,v*.19])
  surface(girl,4,96,(t,u)=>{
   const [x,y,z]=body(0,u)
   return [x*(1.018-.09*t),y-.003*sin(PI*t),z*(1.027-.085*t)]
  },rib)
  for(const t of [.185,.33,.49,.64]){
   const mount=new T.Group()
   mount.position.set(...band(t,.48))
   const right=vec(...band(t,.51)).sub(vec(...band(t,.45))).normalize().multiplyScalar(d)
   const up=vec(...band(t+.005,.48)).sub(vec(...band(t-.005,.48))).normalize()
   const normal=right.clone().cross(up).normalize()
   mount.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(right,normal.clone().cross(right),normal))
   girl.add(mount)
   if(d>0){
    line(mount,seamMat,.00148,[-.009,0,.001],[0,.0005,.001],[.009,0,.001])
    continue
   }
   const button=part(mount,disc,buttonMat)
   button.position.z=.004;button.rotation.x=PI/2
   part(mount,lip,rim).position.z=.006
   for(const sign of [-1,1]){
    part(mount,hole,seamMat).position.set(sign*.003,0,.006)
    line(mount,thread,.00061,[-.003,0,.007],[0,sign*.0007,.0079],[.003,0,.007])
   }
  }
 }
}

export async function tailor(girl,trim,line){
 girl.userData.arms=[]
 neckline(girl)
 const knit=yarn('#554a67'),shirt=yarn('#bab1cb',true)
 shirt.userData.pinstripe=true
 tunic(girl,shirt,trim,line)
 await pause()
 cardigan(girl,knit,line)
 await pause()
 for(const d of [-1,1])sleeve(girl,d,knit)
}

import {reading,rest as readAngles,up as lookAngles} from './greeting.cjs'
import * as T from 'three'
import {fringe} from './fringe.js'

// Each guide knot stores head-local x, y, z and half-width in millimetres.
// Batch the locks into a single mesh. The lift, lag of the heavier sections
// and rebound of the loose tips are independent relative morph targets.
export function tresses(head,prepared){
 // The skull cap ends above the nape, independent of the falling hair.
 const cap=new T.SphereGeometry(1,72,48)
 const vertices=cap.attributes.position
 for(let i=0;i<vertices.count;i++){
 const x=vertices.getX(i),y=vertices.getY(i),z=vertices.getZ(i)
 const cut=T.MathUtils.smoothstep(-y,.22,.85)*(1-T.MathUtils.smoothstep(Math.abs(x),.31,.76))
 const ear=T.MathUtils.smoothstep(.028+.168*y,-.12,-.073)*
 (1-T.MathUtils.smoothstep(.028+.168*y,-.012,.045))*T.MathUtils.smoothstep(z,-.05,.34)
 vertices.setXYZ(i,(.151-.032*ear)*x,.028+.168*y+.101*cut,.146*z-.032-.02*cut)
 }
 cap.computeVertexNormals()
 const skull=new T.Mesh(cap,new T.MeshToonMaterial({color:0x433c57}))
 skull.name='BodyYuyu';head.add(skull)
 const {clamp}=T.MathUtils
 const geo=prepared??locks(head.quaternion)
 const hair=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}))
 hair.material.defines={YUYU_LOCKS:1}
 hair.name='BodyYuyu';head.add(hair)
 head.userData.drape=()=>{
 const data=head.userData, weights=hair.morphTargetInfluences
 weights[0]=clamp((readAngles[0]-head.rotation.x)/(readAngles[0]-lookAngles[0]),0,1)
 weights[1]=clamp((data.sway||0)*13,-1,1)
 weights[2]=clamp((data.rebound||0)+(data.breath||0)*36,-1,1)
 }
}

// Both levels share vertices, silhouette cross-sections and end points.
// Energy saver can skip interior rows without rebuilding any attributes.
export function lockIndex(grids,step=1){
 const count=grids.reduce((sum,[,n,m])=>sum+Math.ceil(n/step)*m*6,0)
 const list=new Uint32Array(count)
 let k=0
 for(const [base,n,m] of grids){
  for(let row=0;row<n;row+=step){
   for(let col=0;col<m;col++){
    const a=base+row*(m+1)+col
    const b=a+Math.min(step,n-row)*(m+1)
    list[k++]=a;list[k++]=a+1;list[k++]=b+1
    list[k++]=a;list[k++]=b+1;list[k++]=b
   }
  }
 }
 return new T.BufferAttribute(list,1)
}

export function locks(rotation){
 // Record the grid dimensions first. Allocate each final GPU buffer once
 // instead of growing seven large JS arrays and copying them afterwards.
 const grids=[],fill=[]
 let count=0
 function grid(n,m,write){
  grids.push([count,n,m])
  fill.push(write)
  count+=(n+1)*(m+1)
 }
 const {smoothstep,lerp}=T.MathUtils
 const {sin,cos,abs,exp,PI}=Math
 const scratch=new T.Vector3(),work=new T.Vector3(),source=new T.Vector3()
 const paint=new T.Color(),normal=new T.Vector3(0,0,1)
 const up=new T.Quaternion().setFromEuler(new T.Euler(...lookAngles))
 const invUp=up.clone().invert(),counter=invUp.clone().multiply(rotation)
 // The opened book makes a V in transverse section. Keep the front
 // strands on the page side with allowance for breathing and page curl.
 function clearPages(p,pose){
 if(p.y>-.07||p.z<.035)return
 const v=scratch.copy(p).applyQuaternion(pose)
 const blend=T.MathUtils.smoothstep(-v.y,.085,.157)*(1-T.MathUtils.smoothstep(Math.abs(v.x),.178,.221))
 const limit=reading.z-.035+Math.max(-.085,v.y+.668-reading.y)*Math.tan(reading.pitch)
 -(.043+Math.abs(v.x)*Math.tan(reading.fold))/Math.cos(reading.pitch)
 if(v.z>limit-.028){
 // Compress the bundle in depth without collapsing overlapping strands
 // onto a single coplanar surface.
 const gap=v.z-limit+.028
 v.z=T.MathUtils.lerp(v.z,limit-.028*Math.exp(-gap/.028),blend)
 p.copy(v.applyQuaternion(pose===up?invUp:gravity))
 }
 }
 // Fit the hanging locks against the front of the tilted cushion in
 // the seated pose. Preserve that support as the head lifts.
 const gravity=rotation.clone().invert()
 const rest=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),-.86).multiply(rotation)
 const toHead=rest.clone().invert()
 function support(p,back){
 const v=scratch.copy(p).applyQuaternion(rest)
 const weight=smoothstep(-v.y,.082,.26)
 // Ease into the cushion. Leave a little depth between adjacent locks
 // even when they are under the weight of the head.
 const limit=-.225-.12*v.x-.29*(v.y+.35)-.22*v.x*v.x
 const gap=.024*Math.log1p(exp((limit-v.z)/.024))*weight
 if(gap>.00001){
 v.z+=.77*gap
 v.x-=.26*gap
 p.copy(v.applyQuaternion(toHead))
 }
 // The cushion can push the tips towards the reader. Turn them back
 // over the shoulder blades and around the sleeve, keeping depth between
 // consecutive layers. Distances are relative to the base of the skull.
 const q=v.copy(p).applyQuaternion(rotation)
 const x=abs(q.x),drop=-q.y
 if(drop<.10)return
 const ease=(gap,radius)=>radius*Math.log1p(exp(gap/radius))
 if(back){
  const spine=.105+.048*smoothstep(drop,.147,.244)+.057*smoothstep(drop,.23,.49)
  const arc=.089*smoothstep(x,.02,.207)+.056*smoothstep(x,.206,.31)
  const arm=.106-.04*smoothstep(x,.176,.257)-.036*smoothstep(drop,.28,.46)
  const cloth=Math.max(spine-arc,arm)+.012*(1-smoothstep(x,.138,.2))
  q.z-=ease(q.z+cloth,.018)*smoothstep(drop,.071,.192)
 }else{
  const chest=.066+.094*(1-smoothstep(x,.092,.148))
  const cloth=chest*smoothstep(drop,.128,.254)
  q.z+=ease(cloth-q.z,.012)*(1-smoothstep(x,.161,.19))
 }
 p.copy(q.applyQuaternion(gravity))
 }
 const ink=new T.Color(0x251e36),blue=new T.Color(0x7884ba),gloss=new T.Color(0xa791bc)
 const crown=0x4e425f,mid=0x5d4e6d,dark=0x40374f,deep=0x2e283f
 // Coordinates for a broken band of light, painted across the grain.
 // The final highlight is shaded per fragment so it stays sharp in profile.
 function fibre(h,x,y,u,seed,visible,t,pen=1){
 const crest=110+4*sin(seed)-4*u+9*u*u+1.5*sin(u*19+seed)-.00053*x*x+11*exp(-(((abs(x)-61)/34)**2))
 const strength=.69+.29*sin(seed*2.7+u*3)
 fibres.setXYZ(h,u,(y-crest)/12,visible*strength)
 grain.setXYZ(h,t,seed,pen)
 }
 // Swept panels follow the skull from the part down past the occiput.
 // The broad silhouette stays smooth; only the fine overlapping tips split.
 const panels=17
 for(let k=0;k<panels;k++){
 const steps=48,ribs=16
 grid(steps,ribs,base=>{
  const angle=(k/(panels-1)-.5)*4.08
  const sway=Math.sin(k*4.67),length=2.09+.22*Math.cos(angle)+.15*sway
  for(let i=0;i<=steps;i++){
  const t=i/steps,f=t*length,taper=1-T.MathUtils.smoothstep(t,.74,1)
  for(let j=0;j<=ribs;j++){
  const h=base+i*(ribs+1)+j
  const u=2*j/ribs-1
  const a=angle+u*.184*taper+.085*Math.sin(f*2+sway)+.13*Math.sin(angle)*Math.sin(f*3)
  const relief=2.5+4*(1-u*u)*taper+1.2*sway
  const r=Math.sin(f)+.26*T.MathUtils.smoothstep(f,1.56,2.57)
  const x=(151+relief)*Math.sin(a)*r
  const y=28+(168+relief)*Math.cos(f)-5*(1-smoothstep(f,0,.73))
  const z=-32-(146+relief)*Math.cos(a)*r+36*(1-smoothstep(f,0,1.47))
  const tint=paint.set(k%3===1?mid:crown)
  tint.multiplyScalar(.78+.24*cos(u*2)+.045*sway)
  if(j===0||j===ribs)tint.lerp(ink,.68)
  if(j===3)tint.lerp(ink,.13)
  fibre(h,x,y,u,k*.81,.75*taper,t,.82)
  positions.setXYZ(h,x*.001,y*.001,z*.001)
  raised.setXYZ(h,0,0,0);lag.setXYZ(h,0,0,0);tips.setXYZ(h,0,0,0)
  colors.setXYZ(h,tint.r,tint.g,tint.b)
  }
  }
 })
 }
 function strand(color,knots,depth=.28,back=false){
 const path=new T.CatmullRomCurve3(knots.map(([x,y,z])=>new T.Vector3(x,y,z)))
 const fine=Math.max(...knots.map(p=>p[3]))<4
 const n=(knots.length-1)*(fine?7:10),m=fine?6:16
 const tint=new T.Color(color),seed=knots[1][0]*.42
 grid(n,m,base=>{
  const flyaway=knots.some(k=>k[1]>215)
  const hanging=knots.at(-1)[1]<-182
  for(let i=0;i<=n;i++){
  const t=i/n,f=t*(knots.length-1),k=Math.min(knots.length-2,Math.floor(f))
  // Interpolate width separately to avoid a polygonal break at each knot.
  const width=j=>knots[Math.max(0,Math.min(knots.length-1,j))][3]
  const q=f-k
  const w=Math.max(0,T.MathUtils.lerp(width(k),width(k+1),q)+
  .5*q*(1-q)*((1-q)*(2*width(k)-width(k-1)-width(k+1))+q*(2*width(k+1)-width(k)-width(k+2))))
  const center=path.getPoint(t),axis=path.getTangent(t).cross(normal).normalize()
  const roll=.11*sin(seed+t*6)+(hanging ? .51*sin(10*t+seed):0)
  for(let j=0;j<=m;j++){
  const h=base+i*(m+1)+j
  const a=2*Math.PI*j/m,u=Math.cos(a),v=Math.sin(a)
  const twist=hanging?1-.28*smoothstep(t,.43,.9)*sin(9*t+seed)**2:1
  const p=work.copy(center).addScaledVector(axis,u*w*twist)
  p.z+=w*(depth*v+roll*u-(back?.48*Math.sin(center.x/105):0)*u)
  // Pull the fringe back to the brow along the forehead curvature.
  if(!hanging && !flyaway && p.z>65 && p.y>-68){
  const blend=smoothstep(p.z,65,130)*smoothstep(p.y,-68,0)
  p.z-=blend*(12+10*smoothstep(p.y,45,125))
  }
  // Open a sight line below the fringe, keeping the temple locks behind the eye.
  const slide=smoothstep(abs(p.x),75,117)*exp(-(((p.y+29)/56)**2))
  p.z-=slide*15*smoothstep(p.z,42,83)
  // Sweep roots over a common dome. Keep a shallow part and let the
  // separate ribbons regain their volume as they approach the temples.
  if(!flyaway && knots[0][1]>90 && p.y>68){
  const radius=Math.hypot(p.x/165,(p.y-26)/177,(p.z+24)/166)
  const influence=smoothstep(p.y,68,161)
  const part=7*exp(-((p.x/19)**2))
  const relief=(back?-2.4:3.4)*v+1.7*sin(seed)-part-(back?4:0)
  const scale=lerp(1,(1+relief/177)/radius,.92*influence)
  p.x*=scale*(1+.035*influence)
  p.y=26+(p.y-26)*scale
  p.z=-24+(p.z+24)*scale
  }
  const c=paint.copy(tint)
  const outer=back?-v:v
  const lit=smoothstep(outer,.03,.46)
  const shade=smoothstep(outer,-.3,.6)
  const catchLight=smoothstep(-p.x,42,152)
  const split=(.52+.48*cos(seed+4*t+u))
  const length=smoothstep(-p.y,83,back?478:361)
  const blueTone=length*(.65+.28*split)
  if(hanging)c.lerp(blue,blueTone)
  c.multiplyScalar(.63+.28*shade+.064*u+.095*split)
  if(hanging && !fine){
  const curl=.5+.5*sin(15*t+seed+u)
  c.multiplyScalar(.71+.33*curl+.06*cos(j*2.7+seed))
  c.lerp(gloss,.13*curl*lit*(1-smoothstep(abs(u-.52),0,.19)))
  }
  if(!fine) {
  c.lerp(gloss,.1*catchLight*lit*smoothstep(u,.26,.95))
  c.lerp(ink,.57*(1-smoothstep(abs(outer),0,.27)))
  c.lerp(ink,.24*lit*(1-smoothstep(abs(u+.58),.02,.14)))
  c.lerp(gloss,.06*lit*(1-smoothstep(abs(u-.32),.02,.19)))
  }
  fibre(h,p.x,p.y,u,seed,(fine||flyaway?0:lit),t,fine?.15:1)
  colors.setXYZ(h,c.r,c.g,c.b)
  p.multiplyScalar(.001);if(hanging)support(p,back)
  const start=source.copy(p)
  clearPages(start,rotation)
  positions.setXYZ(h,start.x,start.y,start.z)
  if(hanging){
  const fall=-scratch.copy(p).applyQuaternion(rotation).y
  // The raised side of the head lifts the roots further. Spread that
  // displacement along the lock instead of making a hinge at the ear.
  const hold=smoothstep(fall,-.023,.274)
  p.lerp(scratch.copy(p).applyQuaternion(counter),hold)
  }
  clearPages(p,up)
  raised.setXYZ(h,p.x-start.x,p.y-start.y,p.z-start.z)
  const loose=smoothstep(t,.2,.97)
  const weight=hanging ? smoothstep(-start.y,.055,.198)*(back?.56:1) : 0
  const flick=flyaway ? loose : 0
  const fringe=(!hanging&&!flyaway?loose:0)
  const tail=weight*loose*(.66+.34*sin(seed))
  lag.setXYZ(h,.009*weight+.004*flick,.002*weight-.01*flick+.001*fringe,
   -.006*weight+.009*flick+.0022*fringe)
  tips.setXYZ(h,.011*tail+.006*flick+.001*fringe,.003*tail+.007*flick,
   .003*tail+.006*flick+.0012*fringe)
  }
  }
 })
 }
 // The bangs have an arched front, a darker return face and a shared
 // knife edge. Keep the clipped lock still as the loose ends respond.
 let panelIndex=0
 fringe((color,sample,pinned=false)=>{
  const seed=++panelIndex*2.073
  for(const back of [false,true]){
   const n=60,m=back?6:18
   grid(n,m,base=>{
    for(let i=0;i<=n;i++){
     const t=i/n,loose=pinned?0:smoothstep(t,.56,1)
     for(let j=0;j<=m;j++){
      const h=base+i*(m+1)+j
      const u=2*j/m-1,p=sample(t,u,back)
      const c=paint.set(color)
      c.multiplyScalar(1-.12*smoothstep(t,.34,.85)+.07*cos(u*4+seed))
      c.multiplyScalar(back?.55:.88+.11*sin(seed+u*2+t*7)+.065*u)
      c.lerp(ink,.41*smoothstep(abs(u),.83,1)+.19*smoothstep(t,.79,1))
      colors.setXYZ(h,c.r,c.g,c.b)
      fibre(h,p.x,p.y,u,seed,back?0:1,t)
      positions.setXYZ(h,p.x*.001,p.y*.001,p.z*.001)
      raised.setXYZ(h,0,0,0)
      lag.setXYZ(h,0,.001*loose,.0022*loose)
      tips.setXYZ(h,.001*loose,0,.0012*loose)
     }
    }
   })
  }
 },{mid,crown,dark})
 // Below the occiput use guides in the seated torso frame. This keeps
 // the long hair falling with gravity instead of extending the head's tilt.
 function cascade(col,roots,fall,depth,back=true){
 const rows=fall.map(([x,y,z,w])=>[...new T.Vector3(x,y,z).applyQuaternion(gravity).toArray(),w])
 strand(col,[...roots,...rows],depth,back)
 }
 // Stagger the lower layers. Each lock follows a different portion of
 // the rounded back, then separates into an S curve at the shoulder.
 for(let i=-5;i<=5;i++){
 const side=i<0?-1:1,a=i/5,arc=a*a,x=139*a,phase=i*2.36
 const curl=sin(phase),sweep=cos(phase)
 const end=-523+78*arc+26*curl
 cascade([deep,dark,crown,mid][(i+8)%4],[
 [x*.34,150,-72,7],[x*.79,92,-125+48*arc,18],[x,-15,-153+58*arc,27]
 ],[
 [x*1.02,-79,-168+66*arc,28],
 [x*1.16+12*curl,-181,-149+55*arc,31],
 [x*1.52+22*sweep,-286,-184+72*arc,26],
 [x*1.52+36*curl,-374,-177+84*arc,19],
 [x*1.67+29*sweep,end+42,-197+102*arc,10],
 [x*1.48-31*side+34*curl,end,-171+89*arc,0]
 ],.42)
 }
 for(let i=-4;i<=4;i++){
 const a=i/4,arc=a*a,x=147*a,q=sin(i*2.27),h=cos(i*2.27)
 const end=-381+28*arc-49*h
 const roots=[[x*.21,175,-67,2],[x*.64,128,-143+38*arc,17],
 [x*.95,38,-159+72*arc,21],[x,-42,-173+86*arc,24]]
 const trail=[
 [x*1.04+14*q,-103,-182+65*arc,23],
 [x*1.12-32*h,-174,-194+46*arc,20],
 [x*1.32+33*q,end+77,-204+58*arc,14],
 [x*1.22+19*h,end+24,-219+62*arc,6],
 [x*.92+46*h,end,-206+60*arc,0]]
 cascade(i%2?mid:crown,roots,trail,.32)
 if(i%2===0) cascade(dark,roots.map(([x,y,z])=>[x+8,y,z-6,1.1]),
 trail.map(([x,y,z,w],j)=>[x+11-5*j,y-10*j,z-9,w ? .94 : 0]),.43)
 }
 // The tuft grows from the part, broad at the bend and fine at the tip.
 strand(mid,[[2,191,5,6],[-11,223,20,5.4],[-67,243,36,4.4],[-141,221,37,3.5],[-198,157,30,2.7],[-208,112,32,2.1],[-194,99,39,1.2],[-180,104,43,0]],.51)
 for(const d of [-1,1]){
 const mirror=(col,pts,z)=>strand(col,pts.map(([x,y,b,w])=>[x*d,y,b,w]),z)
 mirror(dark,[[66,129,97,2],[101,56,89,6],[101,-21,102,7],[81,-66,103,4],[60,-71,110,0]])
 mirror(crown,[[57,151,89,1],[89,89,84,2],[122,7,80,1.3],[112,-62,87,1],[84,-86,87,0]])
 mirror(dark,[[18,181,40,1],[102,147,62,1.5],[153,59,41,1],[165,-42,d>0?-25:49,1],[145,-88,d>0?-35:73,0]])
 // The locks above the ears overlap the crown in profile. The lower
 // lengths fan apart beside the cardigan instead of clipping through it.
 for(let k=0;k<4;k++){
 const q=k/3,b=sin(1.51*k+d),s=cos(1.51*k+d)
 const x=151-18*q*q,behind=d>0?31*(1-q)**2:0
 cascade([crown,dark,mid,crown][k],[
 [d*53,169,2-52*q,3],[d*(123-27*q),119,25-115*q,18],
 [d*x,43,6-112*q,19],[d*(x+3*b),-28,10-107*q-behind,18]
 ],[
 [d*(151-17*q),-102,-19-105*q-behind*.83,19],[d*(182-19*q+9*b),-176,-67-66*q,22],
 [d*(216+20*s),-247,-69-64*q,19],[d*(229+26*b),-322,-61-75*q,16],
 [d*(249-22*s),-403+21*b,-57-70*q,11],[d*(242+22*b),-462+31*b,-71-68*q,6],
 [d*(220+31*s),-507+31*b,-57-71*q,0]
 ],.48)
 }
 mirror(mid,[[95,115,49,1],[144,46,63,2],[d>0?130:163,-56,71,2],[147,-135,95,1],[125,-166,126,0]])
 // Layer the tips over the cloth. Offsetting their radii and lengths
 // keeps the negative spaces open as the head rises.
 const flip=points=>points.map(([x,y,z,w])=>[x*d,y,z,w])
 const drape=(col,roots,fall,depth)=>cascade(col,flip(roots),flip(fall),depth,false)
 const root=[[79,124,54,4],[129,27,69,19],[d>0?116:131,-57,75,15]]
 // The tucked side follows the shoulder. The opposite side falls
 // further over the cardigan, splitting in two above the book.
 drape(dark,root,[
 [114,-128,72,15],[101,-191,89,17],[104+5*d,-243,118,16],
 [116,-279,127,13],[114,-307+9*d,133,8],[90,-332+18*d,145,0]],.31)
 drape(mid,[[98,99,66,2],[123,1,77,12],[d>0?109:121,-72,86,10]],[
 [108,-135,86,11],[95,-203,106,12],[105,-246,136,11],
 [118,-286+7*d,143,7],[119,-302+7*d,145,4],[105,-322+14*d,145,0]],.24)
 drape(crown,[[106,54,69,1],[119,-40,97,4]],[
 [105,-121,93,4],[90,-182,103,5],[94,-227,134,4],
 [118,-265+13*d,149,2],[124,-296+18*d,153,0]],.26)
 drape(crown,[[85,103,66,1],[121,-43,94,1.4]],[
 [100,-136,88,1.2],[83,-199,114,1.6],[97,-248,144,1.1],
 [105,-288,156,.8],[78,-326+21*d,151,0]],.54)
 drape(crown,[[99,111,26,3],[145,-16,d>0?-24:51,17]],[
 [155,-108,d>0?-12:42,17],[150,-174,57,16],[151+12*d,-228,77,14],
 [171,-272,88,11],[174,-310+7*d,88,6],[155,-341+13*d,86,0]],.34)
 drape(mid,[[103,104,36,1],[153,-34,d>0?-17:53,8]],[
 [161,-131,d>0?9:53,8],[179,-204,72,8],[195,-242,81,6],
 [191,-288+11*d,89,3],[173,-319+14*d,94,0]],.31)
 // Stagger the broad outer turns, leaving open air between them.
 for(let k=0;k<2;k++){
  const lift=53*k+13*d,x=32*k
  const ribbon=[
   [159,-92,d>0?-13:42,9],[182+x*.42,-165+lift*.18,43,12],
   [218+x,-232+lift*.48,67,10],[235+x,-283+lift*.75,80,8],
   [216+x,-316+lift,94,5],[186+x,-338+lift,95,0]]
  drape(k?mid:crown,[[109,111,6,2],[146,-21,d>0?-26:37,10]],ribbon,.31)
  drape(dark,[[113,104,12,1],[158,-18,d>0?-14:47,1.3]],
   ribbon.map(([x,y,z,w],j)=>[x+11+9*sin(j),y-13,z+7,w*.14]),.53)
 }
 const outside=[
  [168,-104,-36,11],[210,-190,-25,10],[269+7*d,-247,2,9],
  [302,-293-10*d,32,8],[304,-326,62,6],[295,-338,90,4],[283,-341,103,0]]
 drape(mid,[[95,88,-30,1],[141,25,-28,10]],outside,.29)
 drape(dark,[[114,87,-22,1],[150,10,-21,1.5]],
  outside.map(([x,y,z,w],j)=>[x+7+5*cos(j*1.3),y+9,z-3,w*.13]),.5)
 drape(crown,[[114,86,-30,2],[152,1,-40,9]],[
  [172,-106,-56,10],[224,-182,-47,10],[248,-257,-28,12],[297,-328,-4,10],
  [330,-374+8*d,-6,8],[334,-414+12*d,10,6],[323,-443+11*d,28,3],[306,-457+15*d,42,0]],.37)
 }
 // Fine disjoint strokes follow the taper without sealing the gaps.
 strand(crown,[[9,182,32,1],[54,127,127,6],[65,69,159,5],[82,30,142,2.8],[113,6,109,1.8],[147,2,74,0]])
 strand(dark,[[46,147,105,1],[61,97,152,1.15],[70,46,156,1.1],[96,11,136,.7],[125,-3,104,0]])
 strand(dark,[[-34,142,119,1],[-61,97,147,4],[-66,35,147,3],[-52,6,140,2],[-26,-11,135,0]])
 for(const d of [-1,1]){
  const mirror=pts=>pts.map(([x,y,z,w])=>[d*x,y,z,w])
  cascade(dark,mirror([[105,107,-48,8],[123,41,-35,17],[122,-23,-37,20]]),
    mirror([[111,-95,-58,22],[90,-168,-99,26],[84,-247,-126,13],[109,-356,-123,0]]),.67)
  cascade(crown,mirror([[122,91,-35,4],[139,23,-29,12],[130,-26,-18,17]]),
    mirror([[136,-94,-27,16],[125,-168,-84,16],[117,-237,-117,10],[146,-310,-129,0]]),.52)
 }
 strand(dark,[[114,122,37,2],[150,63,37,12],[159,9,0,12],[155,-35,-22,9],[142,-98,-31,6],[130,-150,-14,0]])
 strand(crown,[[82,133,85,1],[122,76,76,3],[148,23,47,4],[145,12,5,2],[139,1,-26,0]])
 strand(mid,[[-74,139,82,1],[-126,79,87,2],[-172,3,79,1.6],[-155,-56,77,1.1],[-123,-63,82,0]])
 strand(dark,[[-59,138,96,1],[-109,56,117,1.25],[-112,-6,111,1.1],[-92,-47,116,.8],[-64,-53,115,0]])
 strand(crown,[[-24,142,122,2],[-41,75,166,2.4],[-45,29,163,2.1],[-33,4,155,1.2],[-10,-21,138,0]])
 strand(mid,[[24,144,126,1],[38,85,165,1.9],[52,36,155,1.4],[72,16,139,.9],[93,8,123,0]])
 strand(dark,[[0,189,12,1],[-12,223,21,1],[-70,241,41,1.2],[-144,221,43,.85],[-187,179,44,0]])
 strand(mid,[[-59,147,92,2],[-94,84,138,2.3],[-90,37,138,1.4],[-81,2,129,1.1],[-64,-16,110,0]])
 strand(crown,[[-20,139,128,1],[-13,84,175,1.5],[8,31,171,1.1],[4,-8,152,.89],[-8,-23,138,0]])
 strand(dark,[[-13,162,94,1],[-28,105,161,1.5],[-19,48,173,1.6],[2,2,155,.8],[30,-19,140,0]])
 strand(mid,[[-3,184,26,1],[-72,167,88,4],[-142,105,102,3.3],[-182,29,98,2.5],[-173,-18,89,1.5],[-151,-27,92,0]])
 const attribute=()=>new T.BufferAttribute(new Float32Array(count*3),3)
 const positions=attribute(),colors=attribute(),grain=attribute(),fibres=attribute()
 const raised=attribute(),lag=attribute(),tips=attribute()
 fill.forEach((write,i)=>write(grids[i][0]))
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',positions)
 geo.setAttribute('color',colors)
 geo.setAttribute('grain',grain)
 geo.setAttribute('fibre',fibres)
 geo.morphTargetsRelative=true
 geo.morphAttributes.position=[raised,lag,tips]
 geo.userData.locks=grids
 geo.setIndex(lockIndex(grids))
 geo.computeVertexNormals()
 return geo
}

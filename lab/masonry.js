import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {glazing,canvasMap,seeded} from './weather.js'

const pi=Math.PI
const V=(...p)=>new T.Vector3(...p)
const Y=V(0,1,0)
const euler=new T.Euler(),scale=V(),pos=V(),normal=V(),v=V(),hue=new T.Color()
const orient=new T.Quaternion(),rotation=new T.Quaternion(),parent=new T.Matrix4()
const cube=new T.BoxGeometry(),ball=new T.SphereGeometry(1,20,12),face=new T.PlaneGeometry()
const ring=new T.TorusGeometry(1,.084,6,22)
const pipe=new T.CylinderGeometry(1,1,1,14)
const column=new T.CylinderGeometry(1,1,1,32)
const bevel=new RoundedBoxGeometry(1,1,1,1,.022)

// All masonry and metalwork is static. Batch by surface finish, using
// metre-based UVs for the weathering and per-vertex pigment for shading.
function builder(scene,surfaces){
 const buckets=new Map(),rand=seeded(108)
 const paint={flat:new T.MeshLambertMaterial({vertexColors:true})}
 for(const [name,map] of Object.entries(surfaces)){
  paint[name]=new T.MeshLambertMaterial({map,vertexColors:true})
 }
 paint.bright=new T.MeshBasicMaterial({vertexColors:true})
 const group=new T.Group();scene.add(group)
 parent.identity();orient.identity()
 function frame(x=0,y=0,z=0,angle=0){
  orient.setFromAxisAngle(Y,angle)
  parent.compose(pos.set(x,y,z),orient,scale.set(1,1,1))
 }
 function add(geo,material,color,x,y,z,w,h,d,rot){
  const mat=paint[material]||material
  if(!buckets.has(mat))buckets.set(mat,{position:[],normal:[],uv:[],index:[],color:[]})
  const dest=buckets.get(mat),base=dest.position.length/3
  hue.set(color)
  const a=geo.attributes
  scale.set(w,h,d);pos.set(x,y,z)
  rotation.identity()
  if(rot?.isQuaternion)rotation.copy(rot)
  else if(rot)rotation.setFromEuler(euler.set(...rot))
  const u=rand()*4,t=rand()*4
  const tile=({iron:.63,slate:1.53,plaster:1.49,wash:3.74})[material]
  const wash=material==='wash'||material==='plaster'
  for(let i=0;i<a.position.count;i++){
   v.fromBufferAttribute(a.position,i)
   const lift=v.y+.5
   normal.fromBufferAttribute(a.normal,i).divide(scale).normalize()
   let s=a.uv.getX(i),q=a.uv.getY(i)
   if(tile){
    const across=Math.abs(normal.x)>.55?d:w
    s=s*across/tile+u
    q=q*(Math.abs(normal.y)>.55?d:h)/tile+t
   }
   v.multiply(scale).applyQuaternion(rotation).add(pos).applyMatrix4(parent)
   normal.applyQuaternion(rotation).applyQuaternion(orient)
   dest.position.push(v.x,v.y,v.z)
   dest.normal.push(normal.x,normal.y,normal.z)
   dest.uv.push(s,q)
   const ambient=wash&&h>.7?(.7+.3*lift):1
   dest.color.push(hue.r*ambient,hue.g*ambient,hue.b*ambient)
  }
  if(geo.index)for(const i of geo.index.array)dest.index.push(base+i)
  else for(let i=0;i<a.position.count;i++)dest.index.push(base+i)
 }
 function box(...args){add(cube,...args)}
 function trim(...args){add(bevel,...args)}
 function panel(m,c,x,y,z,w,h,r){add(face,m,c,x,y,z,w,h,1,r)}
 function rod(m,c,a,b,r,wide=false){
  const p=V(...a),q=V(...b),mid=p.clone().lerp(q,.5),dir=q.sub(p)
  const length=dir.length(),turn=new T.Quaternion().setFromUnitVectors(Y,dir.normalize())
  add(wide?column:pipe,m,c,mid.x,mid.y,mid.z,r,length,r,turn)
 }
 function finish(){
  for(const [mat,data] of buckets){
   const geo=new T.BufferGeometry()
   for(const k of ['position','normal','uv','color'])geo.setAttribute(k,new T.Float32BufferAttribute(data[k],k==='uv'?2:3))
   geo.setIndex(data.index)
   const mesh=new T.Mesh(geo,mat);mesh.name='Hospital'
   mesh.receiveShadow=mesh.castShadow=!mat.isMeshBasicMaterial
   group.add(mesh)
  }
  buckets.clear()
 }
 return {frame,add,box,panel,trim,rod,finish}
}

function gate({frame,box,trim,add,rod,panel}){
 for(const sign of [-1,1]){
  const center=sign*2.126
  // The pillars and boundary walls don't share a flat face.
  frame(center,0,0)
  trim('plaster',0xd7dde2,0,2.24,0,.837,4.48,.883)
  trim('slate',0xd8d2bf,0,.525,0,.894,1.05,.93)
  trim('slate',0xaaa99d,0,.125,0,.986,.25,1.017)
  for(const [y,w,h,c] of [[1.052,.927,.077,0xb9b6ad],[4.358,.876,.123,0xb2ada3],[4.47,.95,.136,0xbdbdb2],[4.57,1.034,.096,0xe3dccc],[4.66,.919,.099,0xbdbbad],[4.742,.51,.088,0xb3afa0]]){
   trim('plaster',c,0,y,0,w,h,w+.04)
  }
  add(ball,'plaster',0xcccaba,0,4.953,0,.288,.288,.288)
  frame(sign*2.48,0,-.072,-sign*.912)
  box('plaster',0xbdbfc1,sign*5,1.965,0,10,3.93,.426)
  box('slate',0xb7bab9,sign*5,.402,0,10,.804,.471)
  box('plaster',0x939da4,sign*5,3.887,0,10,.137,.495)
  box('wash',0xd8d3c9,sign*5,4.006,0,10,.134,.573)
  for(let i=0;i<4;i++){
   box('wash',0xa5a5a1,sign*(2.65+i*2.7),1.98,.06,.47,3.96,.471)
  }
  // The gate leaves are hung on the inner faces, already open. The
  // viewer can pass between the free edges without intersecting the iron.
  frame(sign*1.705,0,.118,-sign*1.334)
  const side=-sign
  for(let i=0;i<=10;i++){
   const x=side*(.032+.1455*i)
   box('iron',0xf1eee7,x,2.495,0,i%10?.026:.068,2.051,i%10?.019:.057)
   box('flat',0x6e7674,x+.011,2.47,.01,.004,2.022,.005)
   if(i%10===0)box('iron',0xeedec7,x,.806,0,.068,1.392,.06)
   if(i<10){
    box('iron',0xdcd6ce,x+.072*side,.61,0,.149,1.025,.036)
    box('iron',0xa4917e,x,.61,.021,.007,1.01,.014)
   }
   if(i%2===0){
    add(ball,'iron',0xf0dbc2,x,3.516,0,.031,.048,.031)
    for(const y of [.21,1.103,1.471,3.36])add(ball,'flat',0x835e42,x,y,.047,.013,.013,.009)
   }
  }
  for(let i=0;i<5;i++)add(ring,'flat',0x645554,side*(.177+.291*i),1.288,.002,.136,.151,.144)
  for(const y of [.12,.21,1.104,1.474,3.29,3.48]){
   box('iron',0xf5ece1,side*.76,y,0,1.525,.061,.076)
   box('flat',0x596168,side*.76,y+.029,.04,1.525,.005,.007)
  }
  for(const y of [.8,2.972]){
   rod('iron',0xc59f87,[0,y-.14,0],[0,y+.14,0],.048)
   box('iron',0xc7a080,side*.07,y,.043,.285,.16,.046)
   for(const dx of [-.038,.127,.189])for(const dy of [-.048,.048])add(ball,'flat',0x98745a,side*dx,y+dy,.069,.012,.012,.012)
  }
 }
 frame()
}

function hospital({frame,box,trim,add,rod,panel}){
 const rand=seeded(612)
 const panes=Array.from({length:10},(_,i)=>new T.MeshBasicMaterial({
  map:glazing(38+i*13,i>6,[19,69,31,65,90,143,20,25,45,94][i]),vertexColors:true
 }))
 const mat='wash',frameColor=0x64686d
 frame(0,0,-19.6,-.279)
 box(mat,0xe1e0db,0,7.64,-3.52,37.3,15.28,6.88)
 box('slate',0xa2a4a1,0,.56,-.023,37.5,1.12,.43)
 // Rain streaks below the concrete sills and shadow lines underneath.
 for(let floor=0;floor<4;floor++){
  const y=2.335+3.53*floor
  for(let col=-4;col<=4;col++){
   const x=col*4.125
   if(!floor&&!col)continue
   const lit=floor===2&&col===-1||floor===3&&col===1||floor===1&&col===2||rand()<.092
   const image=panes[lit?(col===-1&&floor===2?9:7+Math.floor(rand()*2)):Math.floor(rand()*7)]
   box('flat',0x293039,x,y,.001,3.802,2.32,.204)
   panel(image,0xffffff,x,y,.122,3.655,2.177)
   for(const k of [-2,-1,0,1,2]){
    box('flat',frameColor,x+.913*k,y,.164,k%2===0?.078:.044,2.198,.104)
    box('flat',0xb0a99d,x+.913*k-.022,y,.219,.018,2.20,.012)
   }
   for(const dy of [-1.089,-.593,.544,1.089]){
    box('flat',frameColor,x,y+dy,.168,3.75,.073,.129)
    box('flat',0x8a8986,x,y+dy+.028,.24,3.71,.017,.011)
   }
   box(mat,0xd3cebf,x,y+1.17,.042,3.92,.163,.47)
   box('flat',0x434953,x,y+1.074,.15,3.76,.05,.204)
   box(mat,0xf2e8d8,x,y-1.18,.104,3.94,.146,.453)
   box(mat,0x969390,x,y-1.265,.045,3.81,.041,.286)
   for(let j=0;j<7;j++){
    const length=.075+.43*rand()**2
    box(mat,0xbcb4a2,x+rand()*3.63-1.82,y-1.27-length/2,-.077,.019+.065*rand(),length,.012)
   }
  }
  box(mat,0xc3bab1,0,y+1.748,-.07,37.54,.041,.144)
 }
 for(let i=-5;i<5;i++){
  const x=4.125*(i+.5)
  box(mat,0xd4d6db,x,7.52,.072,.406,15.04,.583)
  box(mat,0xa3a29b,x+.21,7.52,.058,.079,15.04,.397)
  box('slate',0xd5d1c1,x,.522,.082,.56,1.044,.78)
 }
 for(const [y,h,d,c] of [[14.67,.14,.81,0x98938f],[14.924,.391,.97,0xdedbd3],[15.235,.21,1.067,0xbebfba],[15.394,.092,1.14,0x7b8282]]){
  box(mat,c,0,y,.106,37.69,h,d)
 }
 const rail='flat',steel=0x5b6366
 for(let i=-18;i<=18;i++)box(rail,steel,i,15.82,.56,.036,.79,.04)
 for(let k=0;k<2;k++)box(rail,steel,0,15.779+k*.37,.56,36,.046,.046)
 // Stairwell, radio aerial, the cistern and its maintenance ladder.
 box(mat,0xe7e0d3,1.1,16.46,-1.84,4.15,2.95,3.14)
 box(mat,0xbfbfb3,1.1,17.91,-1.84,4.49,.216,3.39)
 box('flat',0x373e46,1.1,16.55,-.204,1.19,1.03,.164)
 panel(panes[0],0xd0dadf,1.1,16.55,-.114,1.05,.837)
 box(rail,steel,1.1,16.55,-.1,.041,.91,.052)
 rod(rail,steel,[2.36,17.84,-1.6],[2.36,19.48,-1.6],.024)
 const tank=5.137
 rod('slate',0xc2c7cb,[tank,16.18,-1.72],[tank,18.37,-1.72],.765,true)
 for(let j=0;j<3;j++)rod(rail,steel,[tank,16.22+j*1.03,-1.72],[tank,16.28+j*1.03,-1.72],.796,true)
 add(ball,'slate',0xbebfc3,tank,18.36,-1.72,.77,.19,.77)
 for(const sign of [-1,1]){
  rod(rail,steel,[tank+.61*sign,15,-1.45],[tank+.61*sign,16.25,-1.45],.054)
  rod(rail,steel,[tank+.61*sign,15,-1.456],[tank-.61*sign,16.23,-1.455],.032)
  rod(rail,steel,[tank+.98+sign*.202,15.3,-1.59],[tank+.98+sign*.202,18.33,-1.59],.024)
 }
 for(let j=0;j<11;j++)box(rail,steel,tank+.98,15.37+.276*j,-1.59,.45,.025,.047)
 // Recessed vestibule, brass handles and the lit transom.
 box('flat',0x282e32,0,1.722,.074,4.1,3.395,.46)
 const glow=new T.MeshBasicMaterial({map:canvasMap(384,256,c=>{
  const g=c.createRadialGradient(192,74,12,192,96,190)
  g.addColorStop(0,'#ffdfa3');g.addColorStop(.21,'#d59f64');g.addColorStop(.6,'#7f634b');g.addColorStop(1,'#354047')
  c.fillStyle=g;c.fillRect(0,0,384,256)
  for(let i=0;i<13;i++){c.fillStyle='#382b283d';c.fillRect(i*32,0,4,256)}
  c.fillStyle='#fff1be';c.fillRect(157,71,70,6)
 }),vertexColors:true})
 panel(glow,0xffffff,0,1.89,.323,3.91,2.95)
 for(let j=-3;j<=3;j++){
  const x=j*.634
  box('flat',0x53473e,x,1.872,.365,.077,2.937,.162)
  box('flat',0x97836a,x-.021,1.872,.45,.016,2.937,.014)
 }
 for(const y of [.684,1.55,2.65,3.28])box('flat',0x493d36,0,y,.361,3.96,.088,.17)
 for(const sign of [-1,1]){
  rod('flat',0xefba74,[sign*.116,1.21,.541],[sign*.116,1.66,.541],.025)
  trim(mat,0xddd6ca,sign*2.264,1.967,2.46,.519,3.53,.56)
  box('slate',0xcdc5b4,sign*2.264,.62,2.46,.644,.77,.67)
  box('flat',0x5b605d,sign*2.264,3.474,2.46,.572,.111,.588)
 }
 box(mat,0xe6dfd0,0,3.69,1.541,6.44,.363,3.73)
 box('slate',0x909a9b,0,3.908,1.541,6.5,.089,3.83)
 box('flat',0x42443e,0,3.466,2.31,.69,.11,.55)
 box('bright',0xffdf9d,0,3.409,2.31,.59,.046,.484)
 for(let i=0;i<4;i++){
  box('slate',0xc9c3b9,0,.071+i*.147,1.99-i*.225,5.882,.144+i*.147,4.11-i*.45)
  box(mat,0xd0c5b1,0,.13+i*.147,4.038-i*.45,5.889,.043,.11)
 }
 frame()
}
export function buildExterior(scene,surfaces){
 const b=builder(scene,surfaces)
 gate(b);hospital(b)
 return b
}

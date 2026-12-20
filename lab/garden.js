import {pause} from './loading.js'
import * as T from 'three'
import {seeded} from './weather.js'
const tau=Math.PI*2
const V=(...p)=>new T.Vector3(...p)
const Y=V(0,1,0)
const hue=new T.Color()
const autumn=[0xa34631,0xc86431,0x9a3e31,0xb97834,0xe69e4b]
const ochre=[0xd68236,0xe59a3c,0xc08939,0xb47332,0xe1b864]
const greens=[0x495143,0x617348,0x505e3b,0x6c793e,0x75824d,0x65735a]
const white=[0xf2dbb7,0xfdeccc,0xe7c9aa]
const pink=[0xe4a28f,0xd98787,0xb44f59,0xf4b8aa]
const maple=[
 [0,.01],[-.34,-.03],[-.32,.069],[-.55,.114],[-.23,.214],
 [-.51,.55],[-.388,.516],[-.403,.699],[-.133,.413],
 [-.174,.719],[-.085,.65],[0,1],[.096,.689],[.152,.736],
 [.114,.43],[.444,.695],[.391,.52],[.532,.554],[.242,.208],
 [.55,.133],[.32,.082],[.36,-.033]
]
// A folded blade and a lobed maple leaf, both pinned at the stalk.
function bedOfLeaves(){
 const xyz=[],colors=[],indices=[],breeze=[]
 function vert(p,light,wind){
  xyz.push(p.x,p.y,p.z)
  colors.push(hue.r*light,hue.g*light,hue.b*light)
  breeze.push(wind)
 }
 const q=V(),p=V()
 function blade(base,dir,lateral,color,value,wind){
  hue.set(color)
  const n=xyz.length/3
  vert(base,.52*value,wind*.4)
  p.copy(base).addScaledVector(dir,.48);p.y+=dir.length()*.122
  vert(q.copy(p).sub(lateral),value*.66,wind*.8)
  p.y+=dir.length()*.072;vert(p,value*1.13,wind*.78)
  p.y-=dir.length()*.083
  vert(q.copy(p).add(lateral),value*.87,wind*.81)
  vert(q.copy(base).add(dir),value*1.07,wind)
  indices.push(n,n+1,n+2,n,n+2,n+3,n+1,n+4,n+2,n+2,n+4,n+3)
 }
 function star(base,dir,lateral,color,value,wind){
  hue.set(color)
  const n=xyz.length/3
  const ridge=V().crossVectors(dir,lateral).normalize().multiplyScalar(dir.length()*.077)
  vert(q.copy(base).addScaledVector(dir,.31).add(ridge),value*1.18,wind*.75)
  for(const [i,[x,y]] of maple.entries()){
   vert(q.copy(base).addScaledVector(dir,y).addScaledVector(lateral,x),value*(.92+x*.24-y*.13),wind*(.63+.43*y))
   indices.push(n,n+i+1,n+1+(i+1)%maple.length)
  }
 }
 function bake(clock){
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setAttribute('flutter',new T.Float32BufferAttribute(breeze,1))
  geo.setIndex(indices)
  const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  if(clock)mat.onBeforeCompile=s=>{
    s.uniforms.outsideWind=clock
    s.vertexShader='attribute float flutter; uniform float outsideWind;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float phase=dot(position,vec3(2.4,.73,1.3));
      float gust=sin(1.26*outsideWind+phase)*.67+sin(.49*outsideWind-position.z)*.44;
      transformed.x+=flutter*gust;
      transformed.y+=flutter*(.37*sin(2.16*outsideWind+phase*1.39)+.13*gust);
      transformed.z+=flutter*.43*sin(outsideWind*1.52+phase);`)
  }
  return new T.Mesh(geo,mat)
 }
 return {blade,star,bake}
}

export async function garden(scene,b){
 const {rod}=b,leaves=bedOfLeaves()
 const clock={value:0},rand=seeded(42573),pick=arr=>arr[Math.floor(rand()*arr.length)]
 const radial=(angle,size,dy)=>V(Math.cos(angle)*size,dy,Math.sin(angle)*size)
 function flower(base,r,palette){
  const count=5+Math.floor(rand()*2),a0=rand()*tau
  const normal=V(rand()-.5,rand()+.01,.32+rand()).normalize()
  const axis=V().crossVectors(normal,Y).normalize(),up=V().crossVectors(normal,axis)
  const color=pick(palette)
  for(let k=0;k<count;k++){
   const a=a0+tau*k/count
   const along=axis.clone().multiplyScalar(Math.cos(a)*r).addScaledVector(up,Math.sin(a)*r).addScaledVector(normal,r*.28)
   const across=V().crossVectors(along,normal).multiplyScalar(.54)
   leaves.blade(base,along,across,color,.75+.4*rand(),.007)
  }
  leaves.blade(base,up.multiplyScalar(.43*r).addScaledVector(normal,r*.33),axis.multiplyScalar(.29*r),0xffc656,1.27,.007)
 }
 function bouquet(base,size,palette){
  for(let i=0;i<84;i++){
   const a=i*2.4
   const d=(.18+.79*rand())*size,dy=size*(.49+.55*rand())-d*.61
   const direction=radial(a,d,dy),side=radial(a+1.57,size*(.094+rand()*.102),.016)
   leaves.blade(base,direction,side,pick(greens),.43+dy/size,.019)
  }
  if(!palette)return
  for(let j=0;j<5;j++){
   const a=rand()*tau
   const stem=base.clone().add(radial(a,rand()*size*.68,(.67+.57*rand())*size))
   rod('flat',0x60653f,base.toArray(),stem.toArray(),.005)
   for(let k=0;k<10;k++){
    const p=stem.clone().add(radial(k*2.39,size*(.018+rand()*.283),rand()*.201*size))
    flower(p,size*(.068+rand()*.054),palette)
   }
  }
 }
 function shrub(x,y,z,size,n){
  for(let i=0;i<n;i++){
   const a=rand()*tau,r=Math.sqrt(rand()),s=size*(.97-r*.28)
   const origin=V(x,y,z).add(radial(a,r*s,s*Math.sqrt(1-r*r)))
   const dir=radial(a+rand()-.5,s*.32,s*(rand()-.42)*.58)
   const side=radial(a+1.57,s*(.05+rand()*.088),s*.046)
   leaves.blade(origin,dir,side,pick(greens),.33+1.01*(1-r),.024)
  }
 }
 for(const sign of [-1,1]){
  for(let j=0;j<24;j++){
   const x=sign*(1.95+rand()*.39),z=-2.3-j*.586
   if(z<-9.83&&z>-12.7)continue
   const palette=j%4===1?null:j%3===0?white:pink
   bouquet(V(x,.032,z),.236+rand()*.39,palette)
  }
  for(let j=0;j<28;j++){
   const x=sign*(2.723+rand()*.76),z=-1.38-j*.59
   if(z<-9.86&&z>-12.68)continue
   shrub(x,0,z,.42+.76*rand(),168)
  }
  for(let j=0;j<13;j++)shrub(sign*(4+rand()*4),0,-14.51-rand()*2,1.5*rand()+.38,144)
  const pot=V(sign*1.685,1.277,2.21).applyAxisAngle(Y,-.279)
  pot.z-=19.6
  bouquet(pot,.571,sign===1?white:pink)
  for(let j=0;j<6;j++)bouquet(V(sign*(2.03+j*.27),.08,.621+Math.max(0,j-1)*.256),.648+rand()*.49,j%2?white:pink)
 }
 function branch(start,end,r){
  rod('flat',0x48392e,start.toArray(),end.toArray(),r)
 }
 function tree(base,h,colors){
  const join=base.clone().add(V(.142,h*.44,-.11))
  branch(base,join,h*.019)
  for(let i=0;i<17;i++){
   const a=i*2.399,rad=h*(.106+.264*(1-i/17))
   const elbow=join.clone().add(radial(a,rad*.56,h*(.01+i*.016)))
   branch(join,elbow,h*.006*(1-i*.024))
   for(let j=0;j<4;j++){
    const angle=a+rand()*1.8-.9
    const tip=elbow.clone().add(radial(angle,rad*(.17+rand()*.54),h*(.118+rand()*.173)))
    branch(elbow,tip,.011)
    for(let k=0;k<3;k++){
     const twig=tip.clone().add(radial(a+2.09*k,h*.072,h*(rand()-.35)*.121))
     branch(tip,twig,.005)
     const color=pick(colors)
     for(let f=0;f<28;f++){
      const r=rand()*tau
      const p=twig.clone().add(radial(r,rand()*h*.061,(rand()-.5)*h*.088))
      const length=.058+.118*rand()
      leaves.blade(p,radial(r,length,(rand()-.55)*.156),radial(r+1.57,length*.47,.041),rand()>.39?color:pick(colors),.44+.59*rand()+.22*i/17,.057)
     }
    }
   }
  }
 }
 await pause()
 tree(V(-4.8,0,-11.99),5.4,autumn)
 tree(V(4.64,0,-12.38),5.84,ochre)
 await pause()
 tree(V(7.616,0,-9.45),7.23,autumn)
 tree(V(-8.077,0,-8.44),7.62,greens)
 // The red maple grows outside the gate. The near twigs hang in front
 // of the top of the pillar, well apart from the garden crowns.
 const start=V(-3.8,4.96,1.1)
 for(let i=0;i<8;i++){
  const join=V(-2.51+i*.174,4.966+rand()*.17,.936+.11*i)
  branch(start,join,.025)
  const tip=join.clone().add(V(.59+.76*rand(),-.152-rand()*.86,.392*rand()))
  branch(join,tip,.012)
  for(let j=0;j<7;j++){
   const end=tip.clone().add(V(rand()*.695-.227,rand()*.305-.25,rand()*.305-.116))
   branch(tip,end,.0048)
   for(let k=0;k<6;k++){
    const a=tau/6*k+rand()*.38
    const along=V(Math.cos(a),Math.sin(a),rand()-.612).normalize().multiplyScalar(.086+.107*rand())
    const side=V().crossVectors(along,V(0,rand()-.5,1))
    leaves.star(end,along,side,pick(i%3?autumn:ochre),.49+rand()*.41,.045)
   }
  }
 }
 for(let k=0;k<486;k++){
  const x=(rand()-.5)*3.34,z=1.13-rand()*16.57,r=.045+rand()*.075,a=rand()*tau
  leaves.star(V(x,.026+rand()*.009,z),radial(a,r,.009),radial(a+1.57,r,.002),pick(autumn),.7,0)
 }
 const mesh=leaves.bake(clock);mesh.name='AutumnGarden';scene.add(mesh)
 const mapleLeaf=bedOfLeaves()
 mapleLeaf.star(V(),V(0,1,0),V(1,0,0),0xffffff,1,0)
 const leaf=mapleLeaf.bake()
 const fall=new T.InstancedMesh(leaf.geometry,leaf.material,34)
 const tumble=new T.Object3D(),seeds=[]
 for(let i=0;i<fall.count;i++){
  seeds.push({x:(rand()-.5)*6,z:rand()*16-14,phase:rand(),r:.055+rand()*.081,spin:rand()*tau,duration:9+rand()*8})
  fall.setColorAt(i,hue.set(pick(i%2?autumn:ochre)).multiplyScalar(.85))
 }
 fall.frustumCulled=false;scene.add(fall)
 return time=>{
  clock.value=time
  for(const [i,s] of seeds.entries()){
   const f=(time/s.duration+s.phase)%1,a=s.spin+f*13.7
   const size=s.r*(1-T.MathUtils.smoothstep(f,.949,1))
   tumble.position.set(s.x+.51*Math.sin(a)+.87*f,.054+8.84*(1-f)+.097*Math.sin(2*a),s.z+.44*Math.cos(a*.8))
   tumble.rotation.set(a*.865,a*1.29,1.35*Math.sin(a))
   tumble.scale.setScalar(size)
   tumble.updateMatrix();fall.setMatrixAt(i,tumble.matrix)
  }
  fall.instanceMatrix.needsUpdate=true
 }
}

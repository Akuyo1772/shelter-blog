import * as T from 'three'
import {jacket,imprint,foreEdge} from './edition.js'

const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b)
const pi=Math.PI
function mount(parent,geometry,material,x=0,y=0,z=0){
 const m=new T.Mesh(geometry,material)
 parent.add(m);m.position.set(x,y,z)
 return m
}
function plane(parent,x,y,z,w,h,material){
 return mount(parent,new T.PlaneGeometry(w,h),material,x,y,z)
}
const lit=(color,map,side=T.FrontSide)=>new T.MeshStandardMaterial({color,map:map||null,roughness:.92,side})
const ink=(map,side)=>new T.MeshBasicMaterial({map,side,vertexColors:true})

// Integrate a field of tangent angles along the paper instead of stretching
// a quad. Each strip keeps its length and the two corners turn at different
// times. The same surface carries separate printing on the front and verso.
function leaf(parent,w,h,front,back){
 const nx=48,ny=14,geo=new T.PlaneGeometry(1,1,nx,ny)
 const {position:p,uv}=geo.attributes
 const tint=new T.BufferAttribute(new Float32Array(p.count*3),3)
 geo.setAttribute('color',tint)
 const reverse=new T.BufferGeometry()
 reverse.setIndex(geo.index)
 reverse.setAttribute('position',p);reverse.setAttribute('color',tint)
 const mirror=uv.clone()
 for(let i=0;i<uv.count;i++)mirror.setX(i,1-uv.getX(i))
 reverse.setAttribute('uv',mirror)
 const recto=mount(parent,geo,ink(front,T.FrontSide))
 const verso=mount(parent,reverse,ink(back,T.BackSide))
 recto.frustumCulled=verso.frustumCulled=false
 return (t,offset,startZ,endZ,corner,shadow)=>{
  const length=w/nx
  for(let j=0;j<=ny;j++){
   const v=j/ny,stagger=(v-.45)*.22
   const f=t+stagger*t*(1-t)*1.7,bend=Math.sin(pi*f)
   let x=offset,z=T.MathUtils.lerp(startZ,endZ,f)
   for(let i=0;i<=nx;i++){
    const u=i/nx,k=i+j*(nx+1)
    // A little tension near the binding. Loose leaves curl up from
    // their lower right corner before the rest of the manuscript rises.
    const ang=pi*f-.027*f+bend*(.83-1.49*u+.11*Math.sin(pi*u))+
      corner*(v*v)*Math.pow(u,6)*.89
    const cs=Math.cos(ang),sn=Math.sin(ang)
    if(i){x+=cs*length;z+=sn*length}
    p.setXYZ(k,x,h*(.5-v),z)
    const light=.7+.3*Math.abs(cs)-.19*sn+.07*Math.sin(ang*3)
    const contact=1-shadow*.34*(1-u*.78)
    const shade=light*contact
    tint.setXYZ(k,shade,shade*.991,shade*.972)
   }
  }
  p.needsUpdate=tint.needsUpdate=true
 }
}

// The origin is at the hinge, just below the face of the front board.
export function volume(source,article){
 const {kind,index,width:w,height:h,thickness:d,paint}=source.userData.pickup
 const desk=kind==='desk',root=new T.Group(),hinge=new T.Group()
 root.add(hinge)
 const owned=new Set()
 function keep(map){owned.add(map);return map}
 const edge=keep(foreEdge())
 const printed=keep(imprint(article,index,'print'))
 const plate=keep(imprint(article,index,'plate'))
 const blank=keep(imprint(article,index,'blank'))
 const board=desk?0:.004
 const pw=w-(desk?.001:.008),ph=h-(desk?.001:.009)
 const offset=(w-pw)*.5
 const depth=d-2*board-.002
 const block=mount(root,new T.BoxGeometry(pw,ph,depth),lit(0xe8d6b3),w/2,0,-depth/2-.002)
 const border=lit(0xffffff,edge)
 for(const side of [-1,1]){
  const strip=plane(root,w/2,side*ph/2+side*.00005,block.position.z,pw,depth,border)
  strip.rotation.x=-side*pi/2
 }
 const side=plane(root,w-offset+.00005,0,block.position.z,ph,depth,border)
 side.rotation.order='YXZ';side.rotation.y=pi/2;side.rotation.z=pi/2
 // A separate plate at the bottom of the turning leaves carries the
 // continuous paper that the scrolling HTML article will settle onto.
 const reveal=leaf(root,pw,ph,blank,blank)
 const pages=[]
 if(!desk){
  const cloth=lit(paint)
  mount(root,new T.BoxGeometry(w,h,board),cloth,w/2,0,board*1.5-d)
  mount(hinge,new T.BoxGeometry(w,h,board),cloth,w/2,0,board/2)
  const cover=keep(jacket(article,index,paint))
  plane(hinge,w/2,0,board+.00009,w,h,lit(0xffffff,cover))
  const inside=plane(hinge,w/2,0,-.00006,w-.008,h-.008,lit(0xffffff,keep(imprint(article,index,'inside'))))
  inside.rotation.y=pi
  const binding=source.children.find(o=>o.material.map)
  const shape=binding.geometry.clone()
  shape.translate(0,-h/2,d/2-board)
  shape.rotateY(pi)
  mount(root,shape,lit(0xffffff,binding.material.map,T.DoubleSide))
  pages.push(leaf(root,pw,ph,plate,printed))
  pages.push(leaf(root,pw,ph,printed,blank))
  pages.push(leaf(root,pw,ph,blank,plate))
 }else{
  const cover=source.children.find(o=>o.material.map)
  pages.push(leaf(root,pw,ph,cover.material.map,blank))
  pages.push(leaf(root,pw,ph,printed,plate))
  // Let several sheet edges show through the stack, exactly as on the desk.
  for(let j=0;j<3;j++){
   const child=source.children[j+1]
   const loose=mount(root,new T.BoxGeometry(.222,.32,.001),lit(0xeadbc0),
    w/2+child.position.x,-child.position.z,child.position.y-d-.0004)
   loose.rotation.z=child.rotation.y
  }
 }
 function pose(t){
  const flip=smooth(.43,.66,t),curl=smooth(.01,.14,t)*(1-smooth(.23,.54,t))
  hinge.rotation.y=-flip*(pi-.009)
  let shade=desk?0:Math.sin(flip*pi)
  for(const [i,turn] of pages.entries()){
   const start=desk?.405+i*.121:.502+i*.051
   const f=smooth(start,start+(desk?.236:.188),t)
   turn(f,offset,-.00035-i*.00043,.0006+i*.00053,desk&&i===0?curl:0,shade)
   shade=Math.sin(pi*f)
  }
  reveal(0,offset,-.00178,0,0,shade)
 }
 pose(0)
 function dispose(){
  root.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}})
  for(const map of owned)map.dispose()
 }
 return {root,pose,dispose,ph,pw}
}

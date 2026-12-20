import * as T from 'three'

// A small tree just beyond the sill. Branches taper towards each leaf cluster.
export function autumn(root,head,canopyWind){
 let value=315
 const rng=()=> (value=value*16807%2147483647)/2147483647
 const tree=new T.Group()
 root.add(tree)
 const vec=(...a)=>new T.Vector3(...a)
 const green=[0x717a56,0x8b8e66,0xb59a59,0xcd8850,0xb66b44,0x9d543a,0xd3aa69]
 const points=[],rgb=[]
 function triangle(a,b,c,color){
 for(const v of [a,b,c]){points.push(v.x,v.y,v.z);rgb.push(color.r,color.g,color.b)}
 }
 function branch(a,b,r,h){
 const axis=b.clone().sub(a).normalize()
 const u=axis.clone().cross(vec(0,0,1)).normalize(),v=u.clone().cross(axis)
 const ring=(p,i,w)=>p.clone().addScaledVector(u,w*Math.cos(i*Math.PI/3)).addScaledVector(v,w*Math.sin(i*Math.PI/3))
 for(let j=0;j<6;j++){
 const color=new T.Color(j<3?0x584841:0x45383b)
 triangle(ring(a,j,r),ring(a,j+1,r),ring(b,j,h),color)
 triangle(ring(b,j,h),ring(b,j+1,h),ring(a,j+1,r),color)
 }
 }
 // A lifted midrib, slightly curled margins and a narrow petiole.
 const leafGeo=new T.PlaneGeometry(1,1,4,9)
 const pos=leafGeo.attributes.position,uv=leafGeo.attributes.uv,colors=[]
 for(let i=0;i<pos.count;i++){
 const u=2*uv.getX(i)-1,v=uv.getY(i)
 const w=.305*Math.sin(Math.PI*v)**.84*(1.12-.32*v)
 pos.setXYZ(i,u*w+.042*Math.sin(5*v),v,.23*v*v+.068*(1-Math.abs(u))*Math.sin(Math.PI*v)+.024*u*Math.sin(v*6))
 const tone=(u===0?1.31:u<0 ? .92:1.1)*(.77+.25*v)
 colors.push(tone,tone,tone)
 }
 leafGeo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 leafGeo.computeVertexNormals()
 const leaves=new T.InstancedMesh(leafGeo,new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.94}),3000)
 let count=0
 const dummy=new T.Object3D()
 function twig(a,dir,level){
 const b=a.clone().add(dir)
 branch(a,b,.0016*level**1.8,.0015*level**1.8)
 if(level<3){
 for(let i=0;i<9;i++){
 dummy.position.copy(a).lerp(b,i===8?1:.18+rng()*.8)
 dummy.rotation.set(rng()*1.3-.6,rng()*2,3+(i%2?1:-1)*(.4+rng()*1.6))
 dummy.scale.setScalar(.042+rng()*.072);dummy.updateMatrix()
 leaves.setMatrixAt(count,dummy.matrix)
 leaves.setColorAt(count++,new T.Color(green[Math.floor(rng()*green.length)]))
 }}
 if(level===1)return
 for(let i=-1;i<=1;i++){
 const d=dir.clone().applyAxisAngle(vec(0,0,1),i*(.45+rng()*.68)+rng()*.43-.215)
 d.z+=(rng()-.5)*.49
 twig(b,d.multiplyScalar(.55+rng()*.21),level-1)
 }}
 twig(vec(-1.1,.32,-5.55),vec(.54,1.36,.12),5)
 twig(vec(4.43,.85,-5.85),vec(-.92,1.24,-.04),5)
 twig(vec(4.85,.25,-5.18),vec(-.77,.895,-.1),4)
 const wood=new T.BufferGeometry()
 wood.setAttribute('position',new T.Float32BufferAttribute(points,3))
 wood.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 const branches=new T.Mesh(wood,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
 branches.name=leaves.name='Forest';leaves.count=count
 // All tree points lie within eight metres of the trunk pivot.
 leaves.userData.clusters={size:9,sway:.08}
 tree.add(branches,leaves)
 const drifting=new T.InstancedMesh(leafGeo,leaves.material,12)
 drifting.name='Forest';root.add(drifting)
 const paths=Array.from({length:12},(_,i)=>{
 drifting.setColorAt(i,new T.Color(green[2+i%5]))
 return {x:rng()*5-.9,y:rng(),z:-4.65-rng()*1.4,speed:.058+rng()*.1}
 })
 const linen=[]
 root.traverse(o=>{
 if(o.name==='FrameLinen'){
 const attr=o.geometry.attributes.position
 linen.push({attr,base:o.userData.rest})
 }})

 return t=>{
 const wind=Math.sin(t*.83)*.53+Math.sin(t*1.68)*.24+Math.cos(t*.35)*.22
 canopyWind.value=wind
 tree.rotation.z=.008*wind
 paths.forEach(({x,y,z,speed},i)=>{
 const a=(y+t*speed)%1
 dummy.position.set(x+.16*Math.sin(t*1.3+i)+a*.47,3.55-a*4.4,z+.13*Math.cos(t+i))
 dummy.rotation.set(t*1.23+i,i+t*.46,t*2.28+i)
 dummy.scale.setScalar(.066);dummy.updateMatrix();drifting.setMatrixAt(i,dummy.matrix)
 })
 drifting.instanceMatrix.needsUpdate=true
 for(const {attr,base} of linen){
 for(let i=0;i<attr.count;i++){
 const x=base[i*3],y=base[i*3+1]
 const w=Math.max(0,1.52-y)**2*.35
 attr.setZ(i,base[i*3+2]+w*(.24+.18*wind+.06*Math.sin(14*x+t*2.36)))
 }
 attr.needsUpdate=true
 }
 const breath=Math.sin(t*1.42)*.003
 head.userData.breath=breath
 head.userData.tilt=.014*Math.sin(t*.74)
 // Sweep a line of print and return quickly to the next one.
 const line=(t%3.45)/3.45
 const progress=T.MathUtils.smoothstep(line,.045,.88)-T.MathUtils.smoothstep(line,.9,.975)
 head.userData.scan=.035*(.5-progress)
 }
}

import * as T from 'three'
// Continuous pleated cotton curtain with a selvedge, hems and sliding rings.
export function wardScreen(root,panels){
 const span=new T.Box3()
 for(const [panel] of panels){
 span.expandByObject(panel)
 panel.removeFromParent()
 }
 const {min,max}=span,z=(min.z+max.z)/2
 const cloth=document.createElement('canvas');cloth.width=1024;cloth.height=1024
 const c=cloth.getContext('2d')
 c.fillStyle='#94adaf';c.fillRect(0,0,1024,1024)
 for(let i=0;i<1024;i+=3){
 c.fillStyle='#f5e5ca19';c.fillRect(i,0,1,1024)
 c.fillStyle='#2e404e19';c.fillRect(0,i,1024,1)
 }
 for(const y of [0,973]){
 c.fillStyle='#526e7b40';c.fillRect(0,y,1024,51)
 c.fillStyle='#e9e5d4';c.fillRect(0,y+37,1024,3)
 }
 for(const x of [7,17,1006,1016]){
 c.fillStyle='#465f65';c.fillRect(x,0,2,1024)
 c.fillStyle='#d6d5c5';for(let y=0;y<1024;y+=7)c.fillRect(x+2,y,1.6,4)
 }
 const map=new T.CanvasTexture(cloth);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const mat=new T.MeshStandardMaterial({map,vertexColors:true,side:T.DoubleSide,roughness:1})
 const metal=new T.MeshStandardMaterial({color:0xbfa886,roughness:.47,metalness:.55})
 function mount(geo,mat,x,y,z){
 const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.name='CurtainFabric';root.add(m);return m
 }
 const bar=mount(new T.CylinderGeometry(.012,.012,max.x-min.x+.08,20),metal,(max.x+min.x)/2,max.y+.046,z)
 bar.rotation.z=Math.PI/2
 const ring=new T.Object3D()
 ring.rotation.y=Math.PI/2;ring.position.set(0,max.y+.024,z)
 const rings=new T.InstancedMesh(new T.TorusGeometry(.031,.0038,7,18),metal,18)
 rings.name='CurtainFabric';root.add(rings)
 const geo=new T.PlaneGeometry(1,1,340,44)
 const {position,uv}=geo.attributes,colors=[]
 const curtain=mount(geo,mat,0,0,0)
 for(let i=0;i<uv.count;i++){
 const u=uv.getX(i),v=uv.getY(i)
 const value=.89+.105*Math.sin(34*Math.PI*u)-.11*(1-v)**5
 colors.push(value,value,value)
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 function slide(t){
 const width=(max.x-min.x)*(1-.86*t)
 for(let i=0;i<position.count;i++){
 const u=uv.getX(i),v=uv.getY(i),h=1-v
 const phase=34*Math.PI*u+.36*h*Math.sin(16*u+4*h)+.24*Math.sin(6*h+11*u)*h
 const x=max.x-(1-u)*width+.012*h*Math.sin(5*h+u*31)
 const y=min.y+(max.y-min.y)*v+.012*h*h*Math.cos(phase)+.006*Math.sin(13*u)*h
 const depth=(.033+.012*t)*Math.sin(phase)+.018*h*Math.sin(5*h+u*13)
 position.setXYZ(i,x,y,z+depth)
 }
 for(let i=0;i<rings.count;i++){
  ring.position.x=max.x-width*(1-i/17)
  ring.updateMatrix()
  rings.setMatrixAt(i,ring.matrix)
 }
 rings.instanceMatrix.needsUpdate=true;rings.computeBoundingSphere()
 position.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingSphere()
 }
 slide(0)
 return slide
}

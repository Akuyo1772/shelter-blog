import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import * as T from 'three'

// Spun enamelware, the turned lip of the vase and curved flower stems.
export function bedside(root){
 const mat=(color,roughness=.68,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness,side:T.DoubleSide})
 const porcelain=mat(0xeee7d7,.34),blue=mat(0x385561,.39),tea=mat(0x573932,.26)
 const ceramic=mat(0x618e91,.29),leaf=mat(0x57694e),petal=mat(0xfff6e5),pollen=mat(0xd3a458)
 const enamel=mat(0xe0e2db,.45,.14),collar=mat(0x988775,.42,.52),metal=mat(0x675c50,.37,.6)
 function piece(geo,m,x=0,y=0,z=0,name='Vase'){
 const obj=new T.Mesh(geo,m);obj.position.set(x,y,z);obj.name=name;root.add(obj);return obj
 }
 function turn(x,y,z,section,m){
 return piece(new T.LatheGeometry(section.map(([r,h])=>new T.Vector2(r,h)),48),m,x,y,z)
 }
 function ring(x,y,z,r,t,m,name='Vase'){
 const o=piece(new T.TorusGeometry(r,t,8,40),m,x,y,z,name);o.rotation.x=Math.PI/2;return o
 }
 function stem(points,r,m){
 const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
 return piece(new T.TubeGeometry(path,24,r,8),m)
 }
 const X=2.087,Y=.683,Z=-3.71
 turn(X,Y,Z,[[0,0],[.035,0],[.041,.003],[.043,.01],[.045,.107],[.046,.111],[.042,.111],[.04,.011],[0,.01]],porcelain)
 for(const y of [.015,.094,.099])ring(X,Y+y,Z,.043+.002*(y-.01)/.10,.00105,blue)
 ring(X,Y+.112,Z,.045,.0026,blue)
 piece(new T.CircleGeometry(.0428,48),tea,X,Y+.092,Z).rotation.x=-Math.PI/2
 stem([[2.127,.77,Z],[2.15,.774,Z],[2.167,.759,Z],[2.164,.73,Z],[2.128,.709,Z]],.006,porcelain)
 turn(2,Y,-3.85,[[0,0],[.04,0],[.045,.005],[.047,.018],[.059,.049],[.063,.076],[.059,.103],[.048,.126],[.03,.151],[.026,.182],[.032,.199],[.032,.204],[.026,.204],[.022,.178],[.021,.15]],ceramic)
 ring(2,Y+.202,-3.85,.03,.0023,blue)
 ring(2,Y+.017,-3.85,.047,.0017,blue)
 const disk=new T.SphereGeometry(1,16,10)
 const parts=[]
 let i=0
 function blade(p,angle,len,width,m){
 const geo=new T.PlaneGeometry(1,1,5,10),{position,uv}=geo.attributes
 for(let j=0;j<position.count;j++){
 const u=uv.getX(j)*2-1,v=uv.getY(j)
 position.setXYZ(j,width*u*Math.sin(v*Math.PI)**.56,len*v,len*(.18*Math.sin(v*Math.PI)+.06*u*u-.18*v*v))
 }
 geo.computeVertexNormals()
 geo.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(-.3+.38*Math.cos(++i),-.54+.65*Math.sin(i*1.2),angle)))
 geo.translate(...p)
 if(m===petal)parts.push(geo)
 else piece(geo,m)
 }
 for(let j=0;j<8;j++){
 const a=2.4*j,r=j===0 ? .01:.064+.031*Math.sin(4*j)
 const x=2+Math.cos(a)*r,z=-3.85+Math.sin(a)*r,y=1.038+.042*Math.cos(j*2)+.013*Math.sin(7*j)
 const p=[x,y,z],bend=[2+(x-2)*.33,.945,-3.85+(z+3.85)*.36]
 stem([[2,.845,-3.85],[2+(x-2)*.14,.89,-3.85+(z+3.85)*.12],bend,p],.00135,leaf)
 blade(bend,Math.sin(a)*1.8,.043,.009,leaf)
 for(let k=0;k<11;k++)blade(p,a+k*2*Math.PI/11,.026+.003*Math.sin(k*8),.0054,petal)
 piece(disk,pollen,x-.002,y,z+.002).scale.set(.008,.008,.006)
 }
 piece(mergeGeometries(parts),petal)
 // Replace the square blockout rails with bent tubular steel.
 const remove=[]
 root.traverse(o=>{if(o.isMesh&&/^(Bed_post|Rail)/.test(o.name))remove.push(o)})
 remove.forEach(o=>o.removeFromParent())
 for(const [z,h] of [[-3.79,1.10],[-1.65,.76]]){
 const path=new T.CurvePath()
 const v=(x,y)=>new T.Vector3(x,y,z)
 path.add(new T.LineCurve3(v(2.32,.02),v(2.32,h-.077)))
 path.add(new T.QuadraticBezierCurve3(v(2.32,h-.077),v(2.32,h),v(2.397,h)))
 path.add(new T.LineCurve3(v(2.397,h),v(3.143,h)))
 path.add(new T.QuadraticBezierCurve3(v(3.143,h),v(3.22,h),v(3.22,h-.077)))
 path.add(new T.LineCurve3(v(3.22,h-.077),v(3.22,.02)))
 piece(new T.TubeGeometry(path,150,.018,16),enamel,0,0,0,'Rail')
 for(let j=0;j<5;j++){
 const x=2.428+j*.171
 piece(new T.CylinderGeometry(.009,.009,h-.44,16),enamel,x,(h+.44)/2,z,'Rail')
 piece(new T.CylinderGeometry(.014,.011,.019,18),collar,x,h-.021,z,'Rail')
 }
 for(const x of [2.32,3.22]){
 for(const y of [.31,.493,h-.101])ring(x,y,z,.018,.0027,collar,'Rail')
 piece(new T.CylinderGeometry(.021,.025,.036,16),metal,x,.018,z,'Rail')
 }
 }
}

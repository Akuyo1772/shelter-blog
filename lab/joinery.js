import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

export function joinery(root,wood,dark,brass){
 const remove=[]
 root.traverse(o=>{
 if(/^(Visitor|Desk_chair|Leg00[4-9]|Leg01[0-5]|Top00[34])$/.test(o.name))remove.push(o)
 })
 for(const o of remove)o.removeFromParent()
 const vec=(...p)=>new T.Vector3(...p)
 const peg=new T.MeshStandardMaterial({color:0x533526,roughness:.77})
 const cushion=new T.MeshStandardMaterial({color:0x697577,roughness:1})
 function carpentry(name,x,z,angle){
 const frame=new T.Group();frame.name=name;root.add(frame)
 frame.position.set(x,0,z);frame.rotation.y=angle
 const batches=new Map()
 function put(m,geo){
 if(!batches.has(m))batches.set(m,[])
 batches.get(m).push(geo)
 }
 function rail(m,a,b,r0,r1=r0){
 const axis=b.clone().sub(a)
 const geo=new T.CylinderGeometry(r1,r0,axis.length(),14)
 geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(vec(0,1,0),axis.normalize()))
 geo.translate(...a.clone().lerp(b,.5).toArray());put(m,geo)
 }
 function board(m,w,h,d,x,y,z,r=.005){
 put(m,new RoundedBoxGeometry(w,h,d,3,r).translate(x,y,z))
 }
 function complete(){
 for(const [m,geos] of batches){
 const mesh=new T.Mesh(mergeGeometries(geos.map(g=>g.index?g.toNonIndexed():g)),m)
 mesh.name=name;frame.add(mesh)
 }
 }
 return {put,board,rail,complete}
 }
 const trim=carpentry('WallTrim',0,0,0)
 for(const x of [.023,3.277]){
 trim.board(dark,.047,.049,4.21,x,2.678,-2.1)
 trim.board(wood,.024,.016,4.21,x,2.648,-2.1)
 trim.board(dark,.047,.123,4.21,x,.063,-2.1)
 trim.board(wood,.052,.012,4.21,x,.129,-2.1)
 }
 trim.board(wood,3.3,.052,.046,1.65,2.676,-4.179)
 trim.board(dark,3.3,.027,.116,1.65,.988,-4.146)
 trim.board(wood,3.3,.024,.128,1.65,1,-4.14)
 trim.board(wood,3.3,.113,.103,1.65,2.332,-4.15)
 trim.complete()
 const bed=carpentry('Bed_base',2.77,-2.72,0)
 const iron=new T.MeshStandardMaterial({color:0xaaa8a0,metalness:.16,roughness:.66})
 bed.board(iron,.935,.052,2.15,0,.307,0)
 for(const d of [-1,1]){
 bed.board(iron,.036,.082,2.15,d*.45,.302,0)
 for(const z of [-1.07,1.07])bed.board(iron,.063,.097,.063,d*.45,.313,z)
 }
 bed.complete()
 for(const visitor of [true,false]){
 const {put,board,rail,complete}=visitor?carpentry('Visitor',1.88,-2.63,-Math.PI/2):carpentry('Desk_chair',1.13,-3.28,.035)
 const rise=visitor ? .86:.835
 for(const d of [-1,1]){
 for(const k of [-1,1]){
 rail(dark,vec(d*.194,.007,k*.182),vec(d*.166,.408,k*.155),.014,.024)
 rail(wood,vec(d*.189,.038,k*.178),vec(d*.188,.054,k*.177),.017,.017)
 }
 rail(wood,vec(d*.166,.39,.16),vec(d*.181,rise,.207),.023,.017)
 rail(dark,vec(d*.185,.151,-.17),vec(d*.185,.151,.17),.012)
 rail(wood,vec(-.184,.199,d*.17),vec(.184,.199,d*.17),.011)
 board(dark,.026,.06,.315,d*.165,.372,0)
 board(wood,.32,.059,.023,0,.372,d*.154)
 }
 board(wood,.426,.047,.397,0,.417,0,.02)
 if(visitor)board(cushion,.39,.044,.36,0,.455,-.006,.022)
 for(let i=-2;i<=2;i++){
 const x=i*.059
 const curve=new T.CatmullRomCurve3([vec(x,.429,.155),vec(x,.604,.196-.004*i*i),vec(x,rise-.037,.223-.004*i*i)])
 put(wood,new T.TubeGeometry(curve,20,.009,10))
 }
 // Bowed top rail with two dowels on its back face.
 const bow=new RoundedBoxGeometry(.409,.082,.032,10,.011)
 const pos=bow.attributes.position
 for(let i=0;i<pos.count;i++){
 const q=pos.getX(i)/.204
 pos.setXYZ(i,pos.getX(i),rise-.026+pos.getY(i)-.014*q*q,.23+pos.getZ(i)-.029*q*q)
 }
 bow.computeVertexNormals();put(wood,bow)
 for(const d of [-1,1])rail(peg,vec(.18*d,rise-.035,.215),vec(.18*d,rise-.035,.227),.005)
 complete()
 }
 // Apron, drawer, turned pull and low stretcher below the bedside table.
 const {board,rail,complete}=carpentry('SideTable',2,-3.85,0)
 for(const d of [-1,1]){
 for(const k of [-1,1]){
 board(wood,.043,.63,.047,d*.155,.315,k*.185)
 board(dark,.046,.021,.05,d*.155,.019,k*.185)
 }
 board(wood,.024,.131,.349,.154*d,.562,0)
 }
 board(dark,.303,.137,.359,0,.562,0)
 board(wood,.259,.107,.022,0,.562,.193)
 board(dark,.271,.026,.37,0,.128,0)
 rail(brass,vec(0,.562,.202),vec(0,.562,.217),.015,.009)
 rail(brass,vec(0,.562,.217),vec(0,.562,.228),.018,.016)
 complete()
}

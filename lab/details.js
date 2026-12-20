import {pause} from './loading.js'
import {joinery} from './joinery.js'
import {bedside} from './bedside.js'
import {tabletopRadio} from './objects.js'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
export async function detail(root,articles){
 let seed=467
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 function paint(w,h,fn){
 const c=document.createElement('canvas');c.width=w;c.height=h
 fn(c.getContext('2d'),w,h)
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;t.wrapS=t.wrapT=T.RepeatWrapping;return t
 }
 const grain=paint(1024,512,(c,w,h)=>{
 c.fillStyle='#89614a';c.fillRect(0,0,w,h)
 for(let i=0;i<2600;i++){
 let y=rand()*h,f=rand()*6;c.strokeStyle=i%2?'#361e1730':'#f7d19f23';c.lineWidth=rand()*2;c.beginPath()
 for(let x=0;x<=w;x+=8)c.lineTo(x,y+4*Math.sin(x*.01227+y*.03)+f*Math.sin(x*.006136+y*.04)+rand())
 c.stroke()}
 })
 const cloth=paint(256,256,c=>{
 c.fillStyle='#eee9db';c.fillRect(0,0,256,256)
 c.fillStyle='#75624b40';for(let i=0;i<256;i+=4){c.fillRect(i,0,1,256);c.fillRect(0,i,256,1)}
 });cloth.repeat.set(6,6)
 const mat=(color,map=null)=>new T.MeshStandardMaterial({color,map,roughness:.72})
 const wood=mat(0xffffff,grain),dark=mat(0x998577,grain),brass=mat(0xd6aa65),jade=mat(0x476463),cream=mat(0xf2e9d4)
 function mesh(g,m,x,y,z,n='DeskDetail'){
 const o=new T.Mesh(g,m);o.position.set(x,y,z);o.name=n;root.add(o);return o}
 function box(x,y,z,w,h,d,m,n){return mesh(new RoundedBoxGeometry(w,h,d,2,.005),m,x,y,z,n)}
 function cyl(x,y,z,a,b,h,m,n){return mesh(new T.CylinderGeometry(a,b,h,32),m,x,y,z,n)}
 function orb(x,y,z,a,b,d,m,n){let o=mesh(new T.SphereGeometry(1,14,10),m,x,y,z,n);o.scale.set(a,b,d);return o}
 const old=[],drape=mat(0x98b0b7,cloth)
 root.traverse(o=>{
 if(!o.isMesh)return
 if(/^(Top|Leg|Desk|Shelf|Side|Visitor|Frame|Wardrobe)/.test(o.name))o.material=wood
 if(o.name==='Floor')o.material=dark
 if(/^Blanket/.test(o.name))o.material=mat(0xdabf99,cloth)
 if(/^Curtain/.test(o.name))o.material=drape
 if(o.name==='Radio')old.push(o)
 })
 old.forEach(o=>o.removeFromParent())
 const board=[mat(0xa69789,grain),mat(0xb4a599,grain)]
 for(let i=0;i<22;i++)box(1.65,.001,-.097-i*.191,3.3,.004,.189,board[+(i%3!==0)],'Plank')
 for(const x of [.022,3.278])box(x,.94,-2.1,.035,.04,4.2,dark,'WallTrim')
 box(1.65,.99,-4.16,3.3,.045,.12,wood,'Sill')
 // Desk apron, drawers and metal pulls
 box(1.16,.645,-3.86,1.09,.093,.51,dark)
 for(let i=0;i<3;i++){
 let y=.16+i*.174;box(1.55,y,-3.86,.29,.166,.49,wood)
 orb(1.55,y,-3.602,.026,.014,.019,brass)}
 box(1.02,.649,-3.597,.742,.08,.02,wood)
 orb(1.02,.65,-3.576,.05,.012,.012,brass)
 // Enamel gooseneck lamp
 const lamp='Lamp',inkFinish=mat(0x242d37)
 cyl(.703,.756,-4,.073,.081,.03,jade,lamp)
 cyl(.703,.776,-4,.062,.072,.013,brass,lamp)
 const neck=new T.CatmullRomCurve3([[.703,.776,-4],[.68,1.1,-4],[.786,1.225,-3.98],[.922,1.22,-3.95],[.946,1.16,-3.94]].map(a=>new T.Vector3(...a)))
 mesh(new T.TubeGeometry(neck,32,.009,12),brass,0,0,0,lamp)
 cyl(.946,1.108,-3.94,.049,.128,.115,jade,lamp)
 cyl(.946,1.049,-3.94,.129,.129,.009,brass,lamp)
 const bulb=orb(.946,1.046,-3.94,.103,.022,.103,mat(0xffedce),lamp)
 bulb.material.emissive.set(0xffd486)
 const glow=new T.SpotLight(0xffcb82,.04,1.13,.99,.83)
 glow.position.set(.946,1.018,-3.94)
 glow.target.position.set(1.006,.74,-3.855)
 glow.castShadow=true
 glow.shadow.mapSize.set(512,512)
 glow.shadow.camera.near=.036
 glow.shadow.bias=-.0006;glow.shadow.normalBias=.00085
 root.add(glow,glow.target)
 // Enameled shade, vented crown and hinged brass collar.
 jade.roughness=.34;brass.metalness=.36;brass.roughness=.41
 for(const y of [1.154,1.164])cyl(.946,y,-3.94,.045,.048,.008,brass,lamp)
 cyl(.946,1.177,-3.94,.025,.035,.024,jade,lamp)
 mesh(new T.TorusGeometry(.125,.004,8,56),brass,.946,1.052,-3.94,lamp).rotation.x=Math.PI/2
 for(let j=0;j<12;j++){
 const a=j*Math.PI/6
 orb(.946+.054*Math.cos(a),1.148,-3.94+.054*Math.sin(a),.005,.006,.005,inkFinish,lamp)
 }
 cyl(.703,.789,-4,.018,.025,.018,jade,lamp)
 cyl(.74,.785,-3.982,.007,.009,.009,inkFinish,lamp)
 const cord=new T.CatmullRomCurve3([[.667,.753,-4.03],[.681,.745,-4.086],[.77,.745,-4.113],[.821,.72,-4.142],[.815,.44,-4.145]].map(p=>new T.Vector3(...p)))
 mesh(new T.TubeGeometry(cord,42,.003,8),inkFinish,0,0,0,lamp)
 // Ink and pen cup
 cyl(1.62,.812,-4,.048,.043,.142,cream)
 for(let i=0;i<5;i++)cyl(1.62,.771+i*.022,-4,.048,.048,.003,jade)
 const graphite=mat(0x37343a),cedar=mat(0xdcba89)
 cyl(1.62,.883,-4,.043,.043,.001,graphite)
 mesh(new T.TorusGeometry(.045,.003,8,40),cream,1.62,.884,-4).rotation.x=Math.PI/2
 for(let i=-2;i<=2;i++){
 const pencil=new T.Group()
 pencil.position.set(1.62+i*.014,.88,-4+i*.009)
 pencil.rotation.z=-i*.106;pencil.rotation.x=.055*Math.sin(i*2)
 const len=.092+.026*Math.cos(i*4)
 root.add(pencil)
 pencil.add(cyl(0,(len-.08)/2,0,.005,.005,len+.08,i%2?brass:dark))
 pencil.add(cyl(0,len+.007,0,.0015,.005,.014,cedar))
 pencil.add(cyl(0,len+.016,0,.0002,.0015,.004,graphite))
 }
 box(1.61,.779,-3.82,.073,.072,.073,mat(0x24384e));cyl(1.61,.827,-3.82,.025,.025,.024,brass)
 // Letterpress label, ink bottle shoulder and lid.
 cyl(1.61,.814,-3.82,.023,.033,.012,graphite)
 const ink=paint(256,172,c=>{
 c.fillStyle='#ebdfbe';c.fillRect(0,0,256,172)
 c.fillStyle=c.strokeStyle='#333845';c.lineWidth=4;c.strokeRect(9,8,238,156)
 c.font='bold 55px Georgia';c.textAlign='center';c.fillText('INK',128,87)
 c.font='23px Georgia';c.fillText('BLUE BLACK',128,127)
 })
 mesh(new T.PlaneGeometry(.052,.035),mat(0xffffff,ink),1.61,.778,-3.782)
 await pause()
 joinery(root,wood,dark,brass)
 await pause()
 bedside(root)
 tabletopRadio(root,dark)
 // Pen laid obliquely along the free edge of the desk
 const pen=new T.Group()
 pen.position.set(1.205,.75,-3.64);pen.rotation.y=.22;root.add(pen)
 for(const [x,l,r,m] of [[0,.116,.006,inkFinish],[-.064,.012,.005,brass],[.047,.004,.0066,brass],[.062,.01,.006,brass]]){
  const part=cyl(x,0,0,r,r,l,m);part.rotation.z=Math.PI/2;pen.add(part)
 }
 pen.add(box(.041,.006,0,.041,.002,.003,brass))
 const card=new T.Group();card.position.set(.745,.742,-3.791);card.rotation.y=.28;root.add(card)
 const memo=paint(384,536,c=>{
 c.fillStyle='#e8dbc1';c.fillRect(0,0,384,536)
 c.fillStyle='#46525a';c.fillRect(17,17,350,349)
 const sky=c.createLinearGradient(0,23,0,300)
 sky.addColorStop(0,'#6f8391');sky.addColorStop(1,'#d7c2a4')
 c.fillStyle=sky;c.fillRect(19,19,346,290)
 c.fillStyle='#536367';c.beginPath();c.moveTo(19,279);c.lineTo(96,180);c.lineTo(164,240);c.lineTo(275,143);c.lineTo(365,260);c.lineTo(365,346);c.lineTo(19,346);c.fill()
 c.fillStyle='#363e3e'
 for(let i=0;i<8;i++){let x=191+i*.7,y=92+i*26,w=10+i*10;c.beginPath();c.moveTo(x,y);c.lineTo(x-w,y+66);c.lineTo(x+w,y+65);c.fill()}
 c.fillRect(188,249,12,100)
 c.fillStyle='#695448';c.font='italic 36px Georgia';c.fillText('Oct.  1970',97,468)
 })
 const polaroid=mesh(new T.PlaneGeometry(.104,.145),mat(0xffffff,memo),0,.001,0)
 polaroid.rotation.x=-Math.PI/2;card.add(polaroid)
 // Ribbed throw, overhanging fringe and enamel cup
 const trim=mat(0xbda282,cloth)

 for(let i=0;i<23;i++){
 const x=2.34+i*.039
 const tassel=cyl(x,.655,-1.648,.006,.009,.066+rand()*.035,trim,'BlanketEdge')
 tassel.rotation.z=(rand()-.5)*.2
 }
 return t=>{
   bulb.material.emissiveIntensity=.42+1.12*t
   glow.intensity=.04+.203*t
 }
}

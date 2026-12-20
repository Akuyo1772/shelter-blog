import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

// Rebated wood sash, brass latch and a faint layer of old glass.
export function windowlight(root){
 const wood=new T.MeshStandardMaterial({color:0x825f47,roughness:.74})
 const recess=new T.MeshStandardMaterial({color:0x413234})
 const brass=new T.MeshStandardMaterial({color:0xbe965c,metalness:.42,roughness:.45})
 function put(geo,mat,x,y,z){
 const o=new T.Mesh(geo,mat);o.name='FrameDetail';o.position.set(x,y,z);root.add(o)
 return o
 }
 const box=(x,y,z,w,h,d,m)=>put(new RoundedBoxGeometry(w,h,d,2,.002),m,x,y,z)
 for(const x of [.08,.86,1.65,2.44,3.22]){
 for(const d of [-1,1]){
 box(x+.031*d,1.66,-4.184,.012,1.319,.041,wood)
 box(x+.038*d,1.66,-4.191,.003,1.319,.021,recess)
 }
 }
 for(const y of [1.018,1.649,1.708,2.29]){
 box(1.65,y,-4.186,3.17,.017,.042,wood)
 box(1.65,y-.01,-4.191,3.17,.005,.024,recess)
 }
 for(const x of [.86,2.44]){
 box(x,1.68,-4.153,.044,.086,.012,brass)
 for(const d of [-1,1]){
 const pin=put(new T.CylinderGeometry(.003,.003,.003,12),recess,x,1.68+.034*d,-4.146)
 pin.rotation.x=Math.PI/2
 }
 put(new T.CylinderGeometry(.012,.012,.024,24),brass,x,1.68,-4.136).rotation.x=Math.PI/2
 box(x+.036,1.681,-4.123,.088,.014,.014,brass).rotation.z=.09
 }
 const c=document.createElement('canvas');c.width=1024;c.height=512
 const g=c.getContext('2d')
 const light=g.createRadialGradient(366,125,30,367,135,671)
 light.addColorStop(0,'#fff9e952');light.addColorStop(.62,'#d9ecf42c');light.addColorStop(1,'#aac8d61e')
 g.fillStyle=light;g.fillRect(0,0,1024,512)
 let seed=872
 const random=()=> (seed=seed*16807%2147483647)/2147483647
 for(let i=0;i<1800;i++){
 g.fillStyle=i%2?'#e5eee922':'#2936491a'
 g.fillRect(1024*random(),random()*512,1,random()*3)
 }
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace
 const glass=new T.MeshBasicMaterial({map:tex,transparent:true,opacity:.65,depthWrite:false})
 const pane=put(new T.PlaneGeometry(3.18,1.34),glass,1.65,1.66,-4.22)
 pane.renderOrder=1
 const bounce=new T.DirectionalLight(0xc3ddea,.55)
 bounce.position.set(1.36,1.94,-3.98)
 bounce.target.position.set(2.78,1,-3.15)
 root.add(bounce,bounce.target)
 const warmGlass=new T.Color(0xffd39d),warmSky=new T.Color(0xffe5be)
 return t=>{
 glass.color.set(0xdaecff).lerp(warmGlass,t)
 bounce.color.set(0xbedcf4).lerp(warmSky,t)
 bounce.intensity=.66-.16*t
 }
}

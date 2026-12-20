import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

// Local +z faces the listener. The tuning scale is printed behind the needle.
export function tabletopRadio(root,wood){
 const cabinet=new T.Group()
 cabinet.position.set(.18,1.08,-2.36);cabinet.rotation.y=Math.PI/2;root.add(cabinet)
 const finish=(color,metalness=0)=>new T.MeshStandardMaterial({color,metalness,roughness:.54})
 const brass=finish(0xc7a366,.35),ebony=finish(0x332a29),cream=finish(0xe5ca93)
 function piece(geo,mat,x,y,z){
 const obj=new T.Mesh(geo,mat);obj.name='Radio'
 obj.position.set(x,y,z);cabinet.add(obj);return obj
 }
 function block(x,y,z,w,h,l,mat,r=.003){
 return piece(new RoundedBoxGeometry(w,h,l,3,r),mat,x,y,z)
 }
 function disc(x,y,z,r,length,mat){
 const o=piece(new T.CylinderGeometry(r,r,length,36),mat,x,y,z)
 o.rotation.x=Math.PI/2
 return o
 }
 for(const x of [-.152,.152])block(x,.007,0,.047,.014,.16,ebony)
 block(0,.119,0,.404,.218,.231,wood,.019)
 block(0,.12,.113,.378,.193,.012,brass,.006)
 block(0,.12,.119,.371,.186,.011,ebony,.005)
 block(-.104,.12,.125,.157,.174,.006,wood)
 const weave=document.createElement('canvas');weave.width=weave.height=256
 const g=weave.getContext('2d')
 g.fillStyle='#43342b';g.fillRect(0,0,256,256)
 for(let i=0;i<256;i+=6){
 g.fillStyle='#b38e60';g.fillRect(i,0,2,256)
 g.fillStyle='#b0916e99';g.fillRect(0,i,256,2)
 }
 const cloth=new T.CanvasTexture(weave);cloth.colorSpace=T.SRGBColorSpace
 piece(new T.PlaneGeometry(.196,.17),new T.MeshStandardMaterial({map:cloth}),.079,.12,.125)
 for(let i=0;i<11;i++)block(.079,.042+i*.0156,.13,.201,.004,.009,wood,.002)
 block(-.104,.144,.132,.14,.069,.009,brass)
 const scale=document.createElement('canvas');scale.width=560;scale.height=224
 const ctx=scale.getContext('2d')
 ctx.fillStyle='#272e30';ctx.fillRect(0,0,560,224)
 ctx.fillStyle='#f4ce85';ctx.font='24px Georgia';ctx.textAlign='center'
 for(let i=0;i<=50;i++){
 const x=30+10*i
 ctx.fillRect(x,89,2,i%5?16:32)
 if(i%5===0)ctx.fillText(String(55+i*2),x,72)
 }
 ctx.fillRect(27,126,506,2);ctx.fillText('AM     ·     K C        /        Y U Y U',280,178)
 ctx.fillStyle='#e06e50';ctx.fillRect(180,20,5,130)
 const map=new T.CanvasTexture(scale);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const dial=new T.MeshStandardMaterial({map,emissive:0xffc873,emissiveMap:map,emissiveIntensity:.25})
 piece(new T.PlaneGeometry(.13,.06),dial,-.104,.144,.137)
 const knobs=[]
 for(const x of [-.145,-.064]){
 disc(x,.068,.134,.029,.01,brass)
 disc(x,.068,.146,.026,.02,ebony)
 disc(x,.068,.157,.019,.004,brass)
 knobs.push(block(x,.068,.16,.002,.033,.002,ebony))
 }
 for(const knob of knobs)knob.userData.moves=true
 const indicator=finish(0x9e503a)
 disc(-.105,.069,.135,.004,.008,indicator)
 const button=document.querySelector('#sound')
 function tune(){
 const on=button.getAttribute('aria-pressed')==='true'
 indicator.emissive.set(on?0xff642a:0x000000)
 dial.emissiveIntensity=on?1.45:.25
 knobs[0].rotation.z=on?-.68:.72
 knobs[1].rotation.z=.43
 }
 new MutationObserver(tune).observe(button,{attributes:true,attributeFilter:['aria-pressed']})
 tune()
}

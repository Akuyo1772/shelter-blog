import {pause} from './loading.js'
import * as T from 'three'
import {canvasMap,seeded} from './weather.js'

function ridge(scene,z,n,base,color){
 const rand=seeded(572+n)
 const map=canvasMap(2048,512,(c,w,h)=>{
  function pine(x,y,H){
   c.fillStyle=color
   c.fillRect(x-H*.009,y,H*.018,H*1.14)
   for(let b=0;b<46;b++){
    const sign=b%2?1:-1,step=b/46
    const Y=y+H*(.015+.92*step)
    const size=sign*H*(.015+Math.pow(step,.78)*.261)*(.45+.55*rand())
    c.beginPath();c.moveTo(x,Y-.11*H);c.lineTo(x+size,Y+.034*H)
    c.lineTo(x,Y);c.fill()
    for(let k=0;k<15;k++){
     const u=rand(),a=x+u*size,v=Y-H*.102*(1-u)
     c.beginPath();c.moveTo(a,v-rand()*H*.067);c.lineTo(a+sign*.035*H,v+.043*H)
     c.lineTo(a-sign*.028*H,v+.045*H);c.fill()
    }
   }
  }
  for(let x=-14;x<w+32;x+=12+rand()*14){
   const y=133+27*Math.cos(x*.013+1.7*n)+11*Math.sin(x*.03)+36*rand()
   const H=81+rand()*76
   c.fillStyle=color;c.fillRect(x-22,y+H*.42,45,h)
   pine(x,y-H*.5,H)
  }
  const haze=c.createLinearGradient(0,0,0,h)
  haze.addColorStop(0,'#cad4db00');haze.addColorStop(.25,'#bdcbd826')
  haze.addColorStop(.68,'#bcc9d8b5');haze.addColorStop(1,'#bcc9d8d9')
  c.globalCompositeOperation='source-atop'
  c.fillStyle=haze;c.fillRect(0,0,w,h)
 })
 const H=base*.67
 const mesh=new T.Mesh(new T.PlaneGeometry(H*4,H),
  new T.MeshBasicMaterial({map,alphaTest:.4}))
 mesh.position.set(0,base-H/2,z)
 scene.add(mesh)
}

function bench({frame,box,rod},x,z,yaw){
 frame(x,.09,z,yaw)
 for(const side of [-1,1]){
  for(const edge of [-1,1]){
   rod('flat',0x384241,[side*.813,.02,edge*.31],[side*.778,.47,edge*.211],.031)
  }
  rod('flat',0x4b4f45,[side*.78,.397,-.29],[side*.78,1.02,-.454],.024)
  box('flat',0x343b3c,side*.78,.422,0,.042,.052,.598)
  rod('flat',0x424644,[side*.78,.44,.18],[side*.78,.644,.16],.021)
  rod('flat',0x554f43,[side*.78,.645,.17],[side*.78,.645,-.332],.024)
 }
 for(let i=0;i<4;i++){
  box('slate',0xc19367,0,.479,i*.14-.208,1.89,.056,.122)
  box('slate',0xbd8964,0,.586+i*.124,-.29-i*.032,1.911,.108,.057,[-.248,0,0])
 }
 frame()
}

export async function grounds(scene,b){
 ridge(scene,-47,0,39.55,'#465765')
 await pause()
 ridge(scene,-36,1,29.93,'#2d4350')
 await pause()
 ridge(scene,-29,2,23.75,'#223740')
 await pause()
 const {box,trim,rod,frame}=b
 const rand=seeded(68)
 box('slate',0x787a5a,0,-.078,-7,48,.152,29)
 box('slate',0xb1aea9,0,-.074,-7,3.66,.16,26)
 for(let i=0;i<21;i++){
  const z=2.14-.921*i
  for(let j=-1;j<=1;j++){
   const x=1.166*j
   box('slate',[0xbebbb8,0xc4c2c0,0xb8b8b3][i%3],x,.002,z,1.161,.029,.913)
  }
  for(const s of [-1,1]){
   for(let j=0;j<2;j++)trim('slate',rand()>.5?0xc4bcb3:0xb1ac9f,s*1.729,.064,z+j*.46-.23,.169,.13+rand()*.023,.45)
  }
 }
 for(const sign of [-1,1]){
  for(let i=0;i<5;i++)box('slate',0x6b6853,sign*2.38,.009,-.68-3.22*i,1.29,.024,3.22)
  bench(b,sign*2.687,-11.34,-sign*1.37)
 }
 frame(0,0,-19.6,-.279)
 for(const x of [-1.685,1.685]){
  rod('wash',0xccc3b2,[x,.593,2.21],[x,1.21,2.21],.306,true)
  rod('wash',0xe4dac2,[x,1.157,2.21],[x,1.281,2.21],.35,true)
  rod('slate',0x8d745c,[x,1.275,2.21],[x,1.286,2.21],.309)
 }
 frame()
}

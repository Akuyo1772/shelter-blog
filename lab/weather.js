import {pause} from './loading.js'
import * as T from 'three'

export function seeded(seed){
 return ()=> (seed=seed*16807%2147483647)/2147483647
}
export function canvasMap(w,h,paint){
 const canvas=document.createElement('canvas')
 canvas.width=w;canvas.height=h
 paint(canvas.getContext('2d'),w,h)
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace
 map.anisotropy=4
 return map
}
// Build seamless fields on a torus, with long, narrow streaks in the
// vertical direction. Several layers share a field, but not a colour ramp.
function noise(n,rand,stretch=1){
 const result=new Float32Array(n*n)
 for(let p=4,weight=.53;p<=n;p*=2,weight*=.69){
  const ny=Math.max(2,Math.round(p/stretch)),grid=new Float32Array(p*ny)
  for(let k=0;k<grid.length;k++)grid[k]=rand()-.5
  for(let y=0;y<n;y++){
   const v=y*ny/n,b=Math.floor(v),dv=v-b
   const j=b*p,l=(b+1)%ny*p
   for(let x=0;x<n;x++){
    const u=x*p/n,a=Math.floor(u),s=(a+1)%p,du=u-a
    result[y*n+x]+=weight*((grid[j+a]*(1-du)+grid[j+s]*du)*(1-dv)+(grid[l+a]*(1-du)+grid[l+s]*du)*dv)
   }
  }
 }
 return result
}
export async function minerals(){
 const n=512,rand=seeded(111)
 const stone=noise(n,rand),rain=noise(n,rand,11),moss=noise(n,rand)
 function paint(mode){
  const map=canvasMap(n,n,c=>{
   const pixels=c.createImageData(n,n)
   for(let i=0;i<n*n;i++){
    const a=stone[i],b=rain[i],m=moss[i]
    const edge=a-stone[(i+n+1)%(n*n)]
    const grit=(rand()-.5)*24
    const stain=Math.max(0,b-.04)
    let value=207+grit+edge*182+a*61-stain*115+m*39
    let r=-1,g=0,blue=3
    const crack=mode==='iron'?m*.66+b*.54+a*.31:a+m*.16+b*.17
    const flake=crack>.087
    if(mode==='iron'){
     value=81+grit*.46+edge*97-b*70+m*33
     r=-16;g=-3;blue=7
     if(crack>.207){value+=10;r=26;g=-6;blue=-22}
     if(crack>.31){value-=28;r=23;g=-4;blue=-19}
    }else if(mode==='slate'){
     value=151+grit*1.24+edge*208+a*88+b*24
     r=-5;blue=7
    }else{
     const exposed=mode==='wash'
     if(flake){
      value-=exposed?21:47
      r=4;blue=-7
      if(crack>.245)value-=exposed?10:14
     }
     if(Math.abs(crack-.087)<.012)value+=(edge<0?-32:17)
     if(m>.18&&a>.06){r=4;g=3;blue=-21;value-=17}
     if(b>.28)value-=13
     if(exposed)value+=7
    }
    const p=i*4
    pixels.data[p]=value+r;pixels.data[p+1]=value+g;pixels.data[p+2]=value+blue;pixels.data[p+3]=255
   }
   c.putImageData(pixels,0,0)
   if(mode==='plaster'||mode==='wash'){
    c.strokeStyle='#382d2f42';c.lineWidth=1
    for(let k=0;k<19;k++){
     let x=rand()*n,y=rand()*n
     c.beginPath();c.moveTo(x,y)
     for(let j=0;j<8+rand()*16;j++){x+=rand()*11-5.5;y+=rand()*6;c.lineTo(x,y)}
     c.stroke()
    }
   }
  })
  map.wrapS=map.wrapT=T.RepeatWrapping
  return map
 }
 const textures={}
 for(const name of ['plaster','iron','wash','slate']){
  await pause()
  textures[name]=paint(name)
 }
 return textures
}

// A reflected tree line, folded curtains and the lamp behind the glazing
// are kept apart from the physical aluminium mullions and deep reveals.
export function glazing(seed,warm,curtain){
 const rand=seeded(seed)
 return canvasMap(512,256,(c,w,h)=>{
  const sky=c.createLinearGradient(0,0,0,h)
  sky.addColorStop(0,warm?'#35414d':'#304052')
  sky.addColorStop(.44,warm?'#6c6054':'#54607a')
  sky.addColorStop(1,warm?'#574d42':'#23303a')
  c.fillStyle=sky;c.fillRect(0,0,w,h)
  c.fillStyle='#15233788'
  for(let i=0;i<6;i++)c.fillRect(i*105,0,7,h)
  c.fillStyle='#223240a8';c.fillRect(0,68,w,5)
  c.fillStyle='#17253685'
  for(let k=0;k<7;k++){
   const x=rand()*w,y=74+rand()*123
   c.fillRect(x,y,3,h)
   for(let j=0;j<280;j++){
    const d=rand()*160
    c.fillRect(x+(rand()-.5)*d*.69,y+d,rand()*9+2,rand()*11+3)
   }
  }
  if(warm){
   const x=195+rand()*126,y=118+rand()*8
   const glow=c.createRadialGradient(x,y,0,x,y,131)
   glow.addColorStop(0,'#ffe5aadd');glow.addColorStop(.35,'#ffbc656c')
   glow.addColorStop(1,'#ffb35200');c.fillStyle=glow;c.fillRect(0,0,w,h)
   c.shadowColor='#ffc685';c.shadowBlur=11
   c.fillStyle='#fff6bf';c.fillRect(x-46,y-5,92,10);c.shadowBlur=0
  }
  const offset=rand()*48
  for(const side of [-1,1]){
   c.save()
   if(side===1){c.translate(w,0);c.scale(-1,1)}
   const edge=side===-1?curtain+offset:curtain*.66
   c.fillStyle='#1524395e';c.fillRect(0,0,edge+20,h)
   for(let x=0;x<=edge;x+=2){
    const v=148+Math.sin(x*.277)*22+Math.sin(x*.61)*10+Math.sin(x*.083)*12+rand()*7
    c.strokeStyle='rgb('+v+','+(v+7)+','+(v+19)+')'
    c.lineWidth=3.4;c.beginPath();c.moveTo(x,9)
    c.bezierCurveTo(x-3,104,x-8,173,x+12,h);c.stroke()
   }
   c.restore()
  }
  for(let i=0;i<300;i++){
   c.fillStyle=rand()<.5?'#c5dfef17':'#232e3a19'
   c.fillRect(rand()*w,rand()*h,rand()*3,rand()*32)
  }
  const shade=c.createLinearGradient(0,0,0,h)
  shade.addColorStop(0,'#121e31db');shade.addColorStop(.35,'#27313d0f');shade.addColorStop(1,'#7e94a327')
  c.fillStyle=shade;c.fillRect(0,0,w,h)
 })
}

export function cloudCover(){
 const n=512,rand=seeded(93),vapor=noise(n,rand,2.7),drift=noise(n,rand)
 return canvasMap(n,n,c=>{
  const pixels=c.createImageData(n,n)
  for(let i=0;i<n*n;i++){
   const a=vapor[i]*.69+drift[i]*.41
   const value=185+30*(i/n/n)+a*112+Math.min(0,a+.08)*56
   const p=i*4
   pixels.data[p]=value-12;pixels.data[p+1]=value;pixels.data[p+2]=value+22;pixels.data[p+3]=255
  }
  c.putImageData(pixels,0,0)
 })
}

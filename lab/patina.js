import * as T from 'three'

// One non-repeating paint layer for each wall. Coordinates along the wall
// start at the left edge as seen from inside the room, in metres.
export function paintWalls(make=()=>document.createElement('canvas')){
 const walls=[]
 let seed=197010
 const random=()=> (seed=seed*16807%2147483647)/2147483647
 function paint(location,x,z,angle,width,bottom,top){
 const height=top-bottom,blue=top<=1
 const canvas=make()
 const scale=2048/width
 canvas.width=2048;canvas.height=Math.round(height*scale)
 const g=canvas.getContext('2d'),w=canvas.width,h=canvas.height
 const base=blue?'#9ab4c1':'#e6dfd4'
 g.fillStyle=base;g.fillRect(0,0,w,h)
 // Loose limewash, sun bleaching, then the finer texture of the roller.
 const layer=make()
 g.globalAlpha=.54
 for(const size of [128,51,19,6,2]){
 layer.width=Math.ceil(w/size);layer.height=Math.ceil(h/size)
 const ctx=layer.getContext('2d'),pixels=ctx.createImageData(layer.width,layer.height)
 for(let i=0;i<pixels.data.length;i+=4){
 const n=random()
 pixels.data.set(n<.52?[87,70,49,Math.round((.52-n)*51)]:[255,250,233,Math.round((n-.52)*68)],i)
 }
 ctx.putImageData(pixels,0,0);g.drawImage(layer,0,0,w,h)
 }
 g.globalAlpha=1
 g.scale(scale,scale)
 function rub(x,y,rx,ry,color){
 g.save();g.translate(x,y);g.scale(rx,ry)
 const shade=g.createRadialGradient(0,0,0,0,0,1)
 shade.addColorStop(0,color);shade.addColorStop(1,color.slice(0,7)+'00')
 g.fillStyle=shade;g.fillRect(-1,-1,2,2);g.restore()
 }
 for(let i=0;i<115;i++){
 const x=random()*width,y=i%3===0?height*random():i%3===1?height:.01
 rub(x,y,.06+random()*.28,.025+random()*.18,'#58463812')
 }
 for(const [x,y] of [[.03,.12],[width-.05,.04],[width*.7,.018],[width*.28,height-.02]]){
 rub(x,y,.21,.37,'#69492435')
 for(let j=0;j<24;j++){
 const a=x+(random()-.5)*.24
 rub(a,y,.007+random()*.024,.036+random()*.34,'#83603b11')
 }
 }
 // Broken paint along the moulding, with pale edges and exposed primer.
 for(let i=0;i<56;i++){
 const x=random()*width,y=i%4===0?height*random():i%2?height-.007-random()*.05:random()*.06
 for(let j=0;j<21;j++){
 const a=x+(random()-.5)*.13,b=y+(random()-.5)*.042
 const r=.001+random()**4*.007
 g.save();g.translate(a,b);g.rotate(random()*.86-.43)
 g.beginPath();g.moveTo(-r,0);g.lineTo(-.4*r,-r*.57);g.lineTo(r*.95,-r*.37)
 g.lineTo(r*.34,r*.24);g.lineTo(-r*.32,r*.44);g.closePath()
 g.strokeStyle=blue?'#e5dacb89':'#fff7e780';g.lineWidth=.0014;g.stroke()
 g.fillStyle=blue?'#625c5380':'#8b745682';g.fill();g.restore()
 }
 }
 for(let i=0;i<2000;i++){
 g.fillStyle=i%3?'#62533f34':'#fffbea74'
 g.fillRect(random()*width,random()*height,.001+random()*.004,.001+random()*.003)
 }
 for(let j=0;j<15;j++){
 const x=random()*width,y=random()*height
 g.save();g.translate(x,y);g.rotate(random()*.55-.275)
 for(let k=0;k<6;k++){
 const u=random()*.06
 g.strokeStyle='#57433721';g.lineWidth=.001+random()*.002
 g.beginPath();g.moveTo(u,k*.003);g.lineTo(u+random()*.085,k*.003+.003);g.stroke()
 }
 g.restore()
 }
 function tape(x,y,a){
 g.save();g.translate(x,top-y);g.rotate(a)
 g.fillStyle='#a7783634';g.fillRect(-.037,-.012,.074,.024)
 for(let i=0;i<60;i++){
 g.fillStyle=i%3?'#e9dbb85e':'#70492131'
 g.fillRect(random()*.072-.036,random()*.023-.012,.002+random()*.009,.002)
 }
 g.restore()
 }
 // Slightly faded paper cutouts from the same woodland collection.
 function sticker(x,y,size,turn,kind){
 g.save();g.translate(x,top-y);g.rotate(turn);g.scale(size/100,size/100)
 const cream='#fff0cf',ink='#514340'
 function shape(path,color,border=0){
 const p=new Path2D(path)
 if(border){g.lineJoin='round';g.lineWidth=border;g.strokeStyle=cream;g.stroke(p)}
 g.fillStyle=color;g.fill(p)
 }
 function dot(x,y,r,color){
 g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=color;g.fill()
 }
 g.shadowColor='#35272385';g.shadowBlur=2;g.shadowOffsetY=2
 if(kind==='star')shape('M0 -48L14 -14L49 -12L21 10L30 46L0 26L-33 45L-22 10L-48 -14L-13 -15Z','#cf9841',10)
 if(kind==='moon'){
 shape('M14 -46 A48 48 0 1 0 47 25 Q14 36 -1 7 Q-15 -20 14 -46','#c88c45',9)
 g.shadowColor='transparent';dot(21,-8,6,'#947447')
 }
 if(kind==='cap'){
 shape('M-47 1Q-29 -58 8 -48 Q34 -42 47 0L17 6Q28 53 0 48Q-23 50 -13 6Z',cream,8)
 g.shadowColor='transparent'
 shape('M-47 1Q-29 -58 8 -48Q34 -42 47 0Q3 16 -47 1','#b55742')
 for(const [a,b] of [[-26,-11],[4,-9],[-5,-33],[25,-18]])dot(a,b,5,cream)
 shape('M-10 10L16 9L11 25L-9 17','#b59775')
 }
 if(kind==='pine'){
 shape('M0 -50L28 -9L17 -9L39 16L26 16L47 37L7 37L7 50L-7 50L-7 37L-47 37L-26 16L-39 16L-17 -9L-28 -9Z','#41635c',8)
 g.shadowColor='transparent';shape('M0 -27L4 46L-4 46Z','#c9a76d')
 }
 if(kind==='flower'){
 for(let i=0;i<8;i++){
 g.rotate(Math.PI/4)
 shape('M0 4C-45 -40 8 -65 12 -32Q15 -16 0 4',cream)
 }
 dot(0,0,18,'#cb9031');dot(-4,-4,5,'#edbf56')
 }
 if(kind==='cat'){
 shape('M-41 -12L-39 -49L-14 -29Q4 -35 17 -28L41 -48L40 -9C62 56 -58 57 -41 -12',ink,8)
 g.shadowColor='transparent'
 for(const d of [-1,1]){dot(d*17,-2,7,'#d4ad62');dot(d*17,-2,3,ink)}
 shape('M-5 7L5 7L0 13Z','#ddaa95')
 }
 g.restore()
 }
 if(location==='bed'){
 // The old picture used to hang higher. Its edges protected the paint.
 g.save();g.translate(1.73,top-1.58);g.rotate(-.045)
 g.fillStyle='#fff4dc4d';g.fillRect(-.11,-.146,.22,.292);g.restore()
 tape(1.7,1.726,.14);tape(1.79,1.438,-.21);tape(.55,1.74,-.28)
 sticker(1.07,1.491,.089,.19,'moon')
 sticker(1.158,1.532,.038,.18,'star')
 sticker(1.013,1.428,.036,-.16,'star')
 sticker(1.325,1.079,.066,-.23,'flower')
 sticker(1.399,1.115,.041,.14,'flower')
 }
 if(location==='shelf'){
 sticker(1.79,1.195,.117,-.11,'pine');sticker(1.88,1.154,.067,.17,'cap')
 sticker(1.68,1.18,.048,-.14,'star');tape(2.69,1.23,-.14)
 }
 if(location==='desk'){
 sticker(1.285,.841,.105,-.11,'cat');sticker(1.38,.896,.044,.18,'star')
 sticker(1.185,.861,.032,-.19,'star');tape(.94,.82,.07)
 }
 walls.push({canvas,x,z,angle,width,height,bottom,top})
 }
 for(const d of [-1,1]){
 const right=d===1
 paint(right?'bed':'shelf',right?3.298:.002,-2.1,-d*Math.PI/2,4.2,.957,2.67)
 paint('lower',right?3.285:.015,-2.1,-d*Math.PI/2,4.2,.11,.921)
 }
 paint('desk',1.65,-4.197,0,3.3,.001,.99)
 return walls
}

export function oldPaint(root,walls=paintWalls()){
 for(const {canvas,x,z,angle,width,height,bottom,top} of walls){
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const o=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshStandardMaterial({map,roughness:1}))
 o.name='WallFinish';o.rotation.y=angle;o.position.set(x,(top+bottom)/2,z)
 o.receiveShadow=true;o.raycast=()=>{};root.add(o)
 }
}

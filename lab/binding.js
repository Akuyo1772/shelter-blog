import * as T from 'three'
// A stamped cloth cover with a small pine grove.
export function binding(front){
 const c=document.createElement('canvas');c.width=512;c.height=640
 const g=c.getContext('2d')
 g.fillStyle='#6c4344';g.fillRect(0,0,512,640)
 g.fillStyle='#e7b18e17'
 for(let i=0;i<640;i+=4){g.fillRect(i,0,1,640);g.fillRect(0,i,512,1)}
 g.lineWidth=3;g.strokeStyle=g.fillStyle='#ddb987'
 g.strokeRect(32,34,448,572);g.strokeRect(41,43,430,554)
 for(let x of [41,471])for(let y of [43,597]){
 g.save();g.translate(x,y);g.rotate(.785);g.fillRect(-9,-9,18,18);g.restore()}
 g.save();g.translate(256,front?350:320);if(!front)g.scale(.37,.37)
 g.beginPath();g.ellipse(0,0,114,137,0,0,7);g.stroke()
 for(let i=-1;i<=1;i++){
 let x=i*50,y=i?4:-61
 g.fillRect(x,y,3,91-y)
 for(let k=0;k<6;k++){
 const h=y+k*(82-y)/6,w=11+4*k
 g.beginPath();g.moveTo(x,h-17);g.lineTo(x+w,h+14);g.lineTo(x,h+8);g.lineTo(x-w,h+14);g.fill()
 }}
 g.beginPath();g.arc(49,-72,14,0,7);g.fill();g.restore()
 g.textAlign='center';g.font='bold 42px "Songti SC",serif'
 if(front)g.fillText('林 間 手 記',256,155)
 g.font='21px Georgia';g.fillText('·   MCMLXX   ·',256,551)
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 // Paper bounce keeps the gilt legible at the shallow reading angle.
 return new T.MeshStandardMaterial({map,roughness:.9,emissiveMap:map,emissive:0x645963})
}

// Signed distance from the board centre, shared with the thumb pads.
export function pageDepth(x){
 const u=T.MathUtils.clamp((Math.abs(x)-.001)/.158,0,1)
 return -.014-.0105*(1-Math.exp(-u*23))-.003*Math.sin(Math.PI*u)
}

// Curved text block. The gutter is lower than the leaf edges and the
// signatures have slightly different widths at the fore-edge.
export function leaves(half,d){
 function add(geo,mat){
 const m=new T.Mesh(geo,mat);m.name='Open_book';half.add(m);return m
 }
 const c=document.createElement('canvas');c.width=768;c.height=1024
 const g=c.getContext('2d')
 g.scale(2,2)
 const shade=g.createLinearGradient(0,0,384,0)
 shade.addColorStop(0,d>0?'#f6e6c9':'#c7a785')
 shade.addColorStop(.5,'#fbeaca')
 shade.addColorStop(1,d>0?'#c7a785':'#f6e6c9')
 g.fillStyle=shade;g.fillRect(0,0,384,512)
 g.fillStyle='#6c5046';g.textAlign='center';g.font='14px Georgia'
 g.fillText('—  '+(d>0?'46':'47')+'  —',192,484)
 const paragraphs=d>0?[
 '林子里的路，到了秋天就很难辨认。昨晚落下的针叶盖住了脚印，连石阶也只露出一道窄窄的白边。',
 '我在小桥那头停下来，把一颗松果放进口袋。溪水很浅，水底有一片红叶，不知被什么绊住了，一直在原地打转。',
 '再往前走一小段，就能看见那棵树。四周的树都站得远，像是特意给它留出了一整块天空。'
 ]:[
 '我把书摊在膝上，靠着树干坐下来。风从左边吹过来，替我翻了几页。我索性从那一页开始读。',
 '午后，有一只乌鸦落在很低的枝头。它偏着头看我，等我抬起头，它又去看远处的山。我们就这样坐了很久。',
 '回去的时候，我沿着来时的小路，找到了那座桥。水底的红叶已经不见了。',
 '后来我把松果留在窗台。每当屋子里暖和起来，它的鳞片就慢慢张开。那些日子里，我常常听见很轻的一声响。'
 ]
 g.font='13px "Songti SC",serif';g.textAlign='left'
 let y=d>0?162:56
 for(const text of paragraphs){
 let col=2
 for(const ch of text){
 if(col>=18&&!/[，。]/.test(ch)){col=0;y+=21}
 g.fillText(ch,(d>0?69:44)+col*14,y);col++
 }
 y+=29
 }
 if(d>0)for(let j=0;j<3;j++){
 const x=147+j*42
 g.fillRect(x,55,1,71)
 for(let i=0;i<10;i++){
 const w=i*1.8+1,y=48+i*6+Math.abs(1-j)*15
 g.beginPath();g.moveTo(x-w,y);g.lineTo(x,y-12);g.lineTo(x+w,y);g.closePath();g.fill()
 }
 }
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const mat=new T.MeshStandardMaterial({map,side:T.DoubleSide,roughness:.95})
 const leaf=new T.PlaneGeometry(1,1,48,12),{position,uv}=leaf.attributes
 for(let i=0;i<position.count;i++){
 const u=d>0?1-uv.getX(i):uv.getX(i),v=uv.getY(i)
 const x=d*(.001+.158*u)
 position.setXYZ(i,x,.196*(v-.5),pageDepth(x))
 }
 leaf.computeVertexNormals();add(leaf,mat)
 // A continuous stack of signatures closes against the curved printed
 // surface. Staggered fore-edges without air gaps between very thin boxes.
 const edge=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.95})
 const paper=new T.Color(0xf1dbb9),crease=new T.Color(0xbc9977)
 for(const border of [-1,0,1]){
  const strip=new T.PlaneGeometry(1,1,48,48),p=strip.attributes.position,colors=[]
  for(let i=0;i<p.count;i++){
   const u=(i%49)/48,t=Math.floor(i/49)/48
   const fold=(1-Math.cos(12*Math.PI*t))*.5
   const relief=(1-t)*(.00026*fold-.0001*Math.sin(31*t))
   const x=d*(.001+(.158+relief)*(border?u:1)),y=(.098+relief)*(border||2*u-1)
   const z=T.MathUtils.lerp(-.00345,pageDepth(x),t)
   p.setXYZ(i,x,y,z)
   const c=paper.clone().lerp(crease,.16+.36*(1-fold)**4+.18*Math.cos(i*3.21)**2+.17*(1-u))
   colors.push(c.r,c.g,c.b)
  }
  strip.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  strip.computeVertexNormals()
  add(strip,edge)
 }
}
export function bookmark(book){
 const strip=new T.PlaneGeometry(.012,.09,4,22),{position,uv}=strip.attributes
 for(let i=0;i<position.count;i++){
 const u=uv.getX(i),v=1-uv.getY(i)
 position.setXYZ(i,.033+.012*(u-.5)+.014*v*v,-.093-.078*v+.005*Math.sin(Math.PI*u)*v**10,
 -.029+.03*v+.006*Math.sin(5*v)+.0015*Math.sin(u*Math.PI))
 }
 strip.computeVertexNormals()
 const ribbon=new T.Mesh(strip,new T.MeshStandardMaterial({color:0x5e596f,side:T.DoubleSide}))
 ribbon.name='Open_book';book.add(ribbon)
}

import * as T from 'three'

// Small editions printed from the same metadata as the Markdown reader.
// All artwork is drawn in the local coordinate system of the cloth board.
function sheet(width=768,height=1024){
 const paper=document.createElement('canvas')
 paper.width=width;paper.height=height
 const c=paper.getContext('2d')
 const map=new T.CanvasTexture(paper)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 return {c,map}
}
function random(seed){
 return ()=> (seed=seed*16807%2147483647)/2147483647
}
function ink(c,x,y,r){
 c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill()
}
function line(c,...points){
 c.beginPath()
 for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
 c.stroke()
}
function grain(c,seed,strength=1){
 const {width:w,height:h}=c.canvas,rand=random(seed)
 c.save();c.globalAlpha=strength
 for(let i=0;i<24000;i++){
  c.fillStyle=i%2?'#fff1cd1d':'#30213320'
  c.fillRect(rand()*w,rand()*h,1+rand()*3,1+rand()*2)
 }
 c.restore()
}
function pine(c,x,y,h,rand){
 const w=h*(.12+rand()*.09)
 c.fillRect(x-h*.012,y-h,h*.024,h)
 for(let j=0;j<7;j++){
  const s=.15+j*.135,r=w*s,b=y-h*.98+s*h*.87
  c.beginPath();c.moveTo(x,b-.25*h)
  c.lineTo(x-r,b);c.lineTo(x-.28*r,b-.042*h)
  c.lineTo(x-.37*r,b);c.lineTo(x+r,b-h*rand()*.05);c.fill()
 }
}
function vignette(c,index){
 const k=index%3,rand=random(71+index)
 const colors=[
  ['#ffdfa3','#d39258','#b86945','#733f3c','#392e33'],
  ['#f9dfac','#a7b8a2','#5b8b88','#315660','#213747'],
  ['#ffe6a5','#e6a56b','#78859d','#415469','#232f45']
 ][k]
 c.save()
 c.beginPath();c.arc(0,0,176,0,Math.PI*2);c.clip()
 const sky=c.createLinearGradient(0,-170,0,100)
 sky.addColorStop(0,colors[2]);sky.addColorStop(.65,colors[1]);sky.addColorStop(1,colors[0])
 c.fillStyle=sky;c.fillRect(-180,-180,360,360)
 c.fillStyle=colors[0];ink(c,k===2?-32:51,-65,35)
 for(let i=0;i<52;i++)ink(c,rand()*340-170,rand()*205-182,rand()*1.5+.3)
 for(let j=0;j<3;j++){
  c.fillStyle=colors[2+j]
  c.beginPath();c.moveTo(-180,190)
  for(let x=-180;x<=180;x+=4){
   const y=2+j*43+29*Math.cos(x*.015+j*3)+8*Math.sin(x*.049+j)+rand()*7
   c.lineTo(x,y)
  }
  c.lineTo(180,190);c.fill()
 }
 if(k===2){
  c.fillStyle=colors[3];c.fillRect(-180,32,360,150)
  c.fillStyle=colors[0]
  for(let j=0;j<90;j++)c.fillRect(-50+(rand()-.5)*(.94*j+30),37+j*1.5,rand()*30,1.3)
  c.fillStyle=colors[4];line(c,72,69,72,12)
  c.beginPath();c.moveTo(70,5);c.lineTo(70,61);c.lineTo(37,61);c.fill()
  c.fillRect(31,67,71,7);ink(c,80,59,6)
  c.fillStyle=colors[0];ink(c,80,58,3)
 }else{
  for(let j=0;j<2;j++){
   c.fillStyle=colors[3+j]
   for(let x=-178;x<176;x+=6){
    const a=Math.cos(x*.017+j*3)
    pine(c,x,70+j*54+a*26,rand()*53+19,rand)
   }
  }
  c.fillStyle=colors[4]
  pine(c,-95,106,208,rand);pine(c,-39,122,165,rand);pine(c,116,116,123,rand)
  if(!k){
   c.fillRect(-180,-21,360,11);c.fillRect(7,-180,10,360)
   c.fillRect(-180,99,360,23)
   c.fillStyle=colors[1];c.fillRect(-180,111,360,3)
  }else{
   c.fillStyle=colors[0]
   c.beginPath();c.moveTo(-74,174);c.bezierCurveTo(-40,109,122,137,54,75)
   c.bezierCurveTo(138,132,19,143,-7,188);c.fill()
  }
 }
 c.restore()
}
export function jacket(a,index,paint){
 const {c,map}=sheet(),gold='#ffdf9f',mid=398
 c.fillStyle=paint;c.fillRect(0,0,768,1024)
 const shade=c.createLinearGradient(0,0,768,0)
 for(const [u,col] of [[0,'#1f152879'],[.025,'#ffeeab17'],[.045,'#150b1a70'],[.06,'#201c293e'],[.36,'#16121f2c'],[.99,'#32172834'],[1,'#f1cda121']])shade.addColorStop(u,col)
 c.fillStyle=shade;c.fillRect(0,0,768,1024)
 c.fillStyle='#fff6d30c'
 for(let i=0;i<1024;i+=4){c.fillRect(0,i,768,1);c.fillRect(i,0,1,1024)}
 grain(c,951+index)
 c.fillStyle=c.strokeStyle=gold;c.textAlign='center'
 c.lineWidth=3;c.strokeRect(76,48,644,928)
 c.lineWidth=1.5;c.strokeRect(86,58,624,908)
 for(const x of [86,710])for(const y of [58,966]){
  c.save();c.translate(x,y);c.rotate(Math.PI/4);c.fillRect(-8,-8,16,16);c.restore()
 }
 c.font='27px Georgia';c.fillText('Nº   '+String(index+1).padStart(2,'0')+'     /     '+a.date.slice(0,4),mid,135)
 const title=Array.from(a.title)
 const wrap=title.length>10
 let split=Math.round(title.length/2)
 if(title[split-1]==='的'&&split<9)split++
 c.font='600 '+(wrap?62:Math.min(72,545/title.length))+'px "Songti SC",STSong,serif'
 if(wrap){
  c.fillText(title.slice(0,split).join(''),mid,247,542)
  c.fillText(title.slice(split).join(''),mid,328,542)
 }else c.fillText(a.title,mid,279,542)
 c.save();c.translate(mid,572)
 c.strokeStyle=gold;c.lineWidth=3
 for(const r of [180,190]){c.beginPath();c.arc(0,0,r,0,2*Math.PI);c.stroke()}
 for(let i=0;i<48;i++){
  c.rotate(Math.PI/24)
  line(c,0,194,0,i%6?200:212)
 }
 vignette(c,index)
 c.restore()
 c.font='32px "Songti SC",serif';c.fillText('林　间　手　记',mid,893)
 line(c,167,881,245,881);line(c,551,881,629,881)
 return map
}
export function imprint(a,index,kind){
 const {c,map}=sheet(576,768),n=String(index+1).padStart(2,'0')
 c.fillStyle='#f8f4eb';c.fillRect(0,0,576,768)
 grain(c,117,.23)
 c.strokeStyle='#ab885d';c.fillStyle='#725944';c.textAlign='center'
 if(kind==='inside'){
  c.fillStyle=['#874737','#345963','#92602f'][index%3]
  c.fillRect(0,0,576,768)
  c.strokeStyle='#f2cb8448'
  for(let i=-768;i<1344;i+=32){line(c,i,0,i+768,768);line(c,i,0,i-768,768)}
  c.fillStyle='#f8eed6';c.fillRect(159,231,258,300);c.strokeRect(169,241,238,280)
  c.fillStyle='#594437';c.font='26px "Songti SC",serif';c.fillText('森 林 疗 养 院',288,309)
  c.font='21px Georgia';c.fillText('EX   LIBRIS',288,364)
  c.font='italic 60px Georgia';c.fillText(n,288,461)
 }else if(kind==='print'){
  c.font='28px "Songti SC",serif';c.fillText(a.title,288,102,422)
  line(c,75,135,501,135)
  const body=new DOMParser().parseFromString(a.html,'text/html').body
  body.querySelectorAll('annotation').forEach(node=>node.remove())
  c.font='20px "Songti SC",serif';c.textAlign='left'
  let y=196
  for(const item of body.children){
   const text=Array.from(item.textContent.trim())
   for(let j=0;j<text.length&&y<660;j+=19,y+=32)c.fillText(text.slice(j,j+19).join(''),79,y,414)
   y+=14
  }
  c.font='22px Georgia';c.textAlign='center';c.fillText('—   '+n+'   —',288,717)
 }else if(kind==='plate'){
  c.save();c.translate(288,342);c.scale(.81,.81);vignette(c,index);c.restore()
  c.font='30px "Songti SC",serif';c.fillStyle='#574636';c.fillText(a.title,288,136,444)
  c.font='21px Georgia';c.fillText(a.date.split('-').join('   ·   '),288,610)
 }
 const shade=c.createLinearGradient(0,0,576,0)
 for(const [u,color] of [[0,'#5b402c75'],[.045,'#78502c30'],[.17,'#fdebc000'],[.96,'#fff6db09'],[1,'#a48f6515']])shade.addColorStop(u,color)
 c.fillStyle=shade;c.fillRect(0,0,576,768)
 return map
}
export function foreEdge(){
 const {c,map}=sheet(128,256),rand=random(23)
 c.fillStyle='#ede1c8';c.fillRect(0,0,128,256)
 for(let y=0;y<256;y+=1+rand()*3){
  c.fillStyle=y%17<2?'#6d513981':'#b2844d69'
  c.fillRect(0,y,128,rand()*2)
 }
 map.wrapS=map.wrapT=T.RepeatWrapping
 return map
}

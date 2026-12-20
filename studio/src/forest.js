// A little panorama, using the same pine and lake motifs as the book jackets.
// It is drawn once per palette and is saved as a cover only on request.
const palettes=[
 ['#f0c693','#fce6b7','#fff2c8','#e4ad7a','#bd926b','#99946d','#587a67','#315d51','#163f36','#102f2b'],
 ['#96b4bf','#f9deb2','#ffefd1','#b3b9ac','#879f9d','#658890','#486d74','#39565f','#263f50','#192f41'],
 ['#db9394','#f8bf99','#ffe5b9','#c98574','#9b6769','#805c64','#624b5b','#453b54','#352e44','#28273e'],
 ['#96b3a7','#e8ddb1','#fff3cb','#afba99','#8ba58c','#688e77','#486e62','#2a524a','#193d39','#0c312f']
]
export const designs=['落日归林','湖畔晓雾','暮色远山','松间清晨']
const cache=new Map()
function landscape(index){
 const c=document.createElement('canvas'),g=c.getContext('2d')
 const small=index===-1,w=small?360:960,h=small?250:248,scale=2
 c.width=w*scale;c.height=h*scale;g.scale(scale,scale)
 let seed=537+index*31
 const rand=()=> (seed=seed*48271%2147483647)/2147483647
 const ink=small?['#183c36','#20463e','#b69a66','#2a5148','#2a5148','#275047','#23483e','#1c423c','#14352f','#102f2a']:palettes[index]
 function shape(color,list){
  g.fillStyle=color;g.beginPath()
  for(const [x,y] of list)g.lineTo(x,y)
  g.closePath();g.fill()
 }
 function ellipse(x,y,r,s,color){
  g.fillStyle=color;g.beginPath();g.ellipse(x,y,r,s,0,0,Math.PI*2);g.fill()
 }
 function pine(x,y,height,color){
  const d=height*(.105+rand()*.096)
  const lean=(rand()-.5)*height*.06
  shape(color,[[x-height*.011,y+1],[x+lean,y-height],[x+height*.011,y+1]])
  const branches=height<17?5:height<55?13:24
  for(const side of [-1,1]){
   for(let i=0;i<branches;i++){
    const t=(i+.8)/branches,dx=side*d*(.13+.87*t**.75)*(.58+rand()*.5)
    const a=x+lean*(1-t),b=y-height+height*(.025+t*(.77+rand()*.09))
    const drop=height*(.019+.053*t)*(.7+.6*rand())
    const points=[[a,b-height*(.06+.8/branches)],[a+dx*.38,b-drop*.26],[a+dx*.62,b],[a+dx,b+drop*.63]]
    for(let j=height>45?6:2;j>=0;j--){
     const k=j/(height>45?7:3)
     points.push([a+dx*k,b+drop*(k*.71+rand()*.72+.32)])
    }
    shape(color,points)
   }
  }
 }
 function ridge(f,color,step=4,trees=0){
  const points=[[0,h]]
  for(let x=0;x<=w+step;x+=step){
   const y=f(x)+(rand()-.5)*2.3
   points.push([x,y])
   if(trees)pine(x,y+2,trees*(.19+rand()*.86),color)
  }
  points.push([w,h]);shape(color,points)
 }
 const sky=g.createLinearGradient(0,0,0,h*.8)
 sky.addColorStop(0,ink[0]);sky.addColorStop(.77,ink[1]);sky.addColorStop(1,ink[3])
 g.fillStyle=sky;g.fillRect(0,0,w,h)
 const sun=small?238:614
 if(!small){
  const glow=g.createRadialGradient(sun,76,36,sun,76,177)
  glow.addColorStop(0,'#ffe4a4a8');glow.addColorStop(1,'#ffe4a400')
  g.fillStyle=glow;g.fillRect(0,0,w,h)
  ellipse(sun,79,41,41,ink[2])
  for(let k=0;k<42;k++){
   const x=w*rand(),y=rand()*104
   g.fillStyle=k%3?'#fff0cc66':'#e49b6233'
   g.fillRect(x,y,rand()*140,.5+rand()*1.5)
  }
  for(const [x,y,s] of [[350,40,8],[385,51,5.2],[419,31,6.8],[701,55,5],[724,49,3.8]]){
   g.beginPath();g.moveTo(x-s,y-2)
   g.quadraticCurveTo(x-s*.5,y-2,x,y+2)
   g.quadraticCurveTo(x+s*.58,y-3,x+s,y-3)
   g.strokeStyle=ink[7];g.lineWidth=s*.18;g.stroke()
  }
  ridge(x=>92+19*Math.sin(x/72)+8*Math.sin(x/23)+6*Math.sin(x/10)-Math.abs(x-500)*.066,ink[3])
  ridge(x=>119+17*Math.sin(x/67+1.2)+6*Math.cos(x/27)+2*Math.sin(x/9)-Math.abs(x-490)*.112,ink[4])
  ridge(x=>136+13*Math.sin(x/74+3.1)+4*Math.cos(x/19)-Math.abs(x-506)*.124,ink[5],3,10)
  ridge(x=>155+8*Math.cos(x/52)-Math.abs(x-470)*.104,ink[6],2,14)
  const river=g.createLinearGradient(0,157,0,h)
  river.addColorStop(0,ink[1]);river.addColorStop(1,ink[5]);g.fillStyle=river;g.fillRect(0,157,w,h)
  for(let i=0;i<490;i++){
   const x=rand()*w,y=157+rand()*92
   g.fillStyle=Math.abs(x-sun)<(y-116)*.66*rand()?'#ffefb8ae':i%2?'#fff7cf47':'#42595727'
   g.fillRect(x,y,1+rand()*33,1.2*rand()+.2)
  }
  for(const side of [1,-1]){
   g.save();if(side<0){g.translate(w,0);g.scale(-1,1)}
   const shore=side>0?522:295
   const treeLine=x=>166-94*((shore-x)/shore)**1.34+5*Math.sin(x*.034)
   const bank=[[0,193]]
   for(let x=0;x<=shore;x+=2){
    const y=treeLine(x)
    bank.push([x,y]);pine(x,y+1,(.32+rand()*.68)*(12+58*(1-x/shore)),ink[7])
   }
   bank.push([shore+26,169],[shore-2,172],[0,191])
   shape(ink[7],bank)
   g.restore()
  }
  // A small lit cabin tucked into the trees.
  const cx=386,cy=147
  g.fillStyle=ink[8];g.fillRect(cx-24,cy-12,50,20)
  g.fillStyle=ink[7];g.fillRect(cx+11,cy-29,5,14)
  shape(ink[8],[[cx-32,cy-10],[cx-14,cy-28],[cx+17,cy-28],[cx+33,cy-10]])
  shape(ink[6],[[cx-22,cy-11],[cx-12,cy-22],[cx-3,cy-11]])
  for(let i=0;i<4;i++){g.fillStyle=ink[2];g.fillRect(cx-18+i*11,cy-6,5,8)}
  for(let i=0;i<28;i++)ellipse(cx+rand()*90-45,cy+11-rand()*5,3+rand()*6,4,ink[7])
  ridge(x=>260-134*(Math.abs(x-508)/526)**1.7+7*Math.sin(x/40),ink[8],4,37)
 }else{
  ellipse(sun,91,23,23,ink[2])
  ridge(x=>121+26*Math.sin(x/38)+8*Math.cos(x/12),ink[4],4,10)
  ridge(x=>146+17*Math.cos(x/62)+9*Math.cos(x/22),ink[6],3,19)
  ridge(x=>171+17*Math.sin(x/43)+8*Math.cos(x/25),ink[8],3,33)
 }
 for(const side of [-1,1]){
  for(let i=0;i<(small?19:46);i++){
   const rx=rand()*(small?135:314),x=side===1?rx:w-rx
   const large=(1-rx/(small?150:329))**1.4
   const base=small?205:242-32*large
   pine(x,base,(small?23:36)+(small?136:238)*large*(.43+rand()*.65),ink[8])
  }
 }
 ridge(x=>small?204+17*Math.cos(x/39):258-65*(Math.abs(x-458)/462)**2+6*Math.sin(x/33),ink[9],3,13)
 for(const side of [-1,1]){
  for(let i=0;i<9;i++){
   const rx=i*(small?12:28)+rand()*14
   pine(side===1?rx:w-rx,h+10,(small?28:38)+(small?121:246)*(1-i/9)*(.44+rand()*.85),ink[9])
  }
 }
 const image=g.getImageData(0,0,c.width,c.height)
 for(let i=0;i<image.data.length;i+=4){
  const noise=(rand()-.5)*(small?7:18)
  for(let k=0;k<3;k++)image.data[i+k]+=noise
 }
 g.putImageData(image,0,0)
 return c
}
export function panorama(canvas,index){
 if(!cache.has(index))cache.set(index,landscape(index))
 const art=cache.get(index)
 canvas.width=art.width;canvas.height=art.height
 canvas.getContext('2d').drawImage(art,0,0)
 return {update(next){if(next!==index)panorama(canvas,next);index=next}}
}
export function illustration(index){
 if(!cache.has(index))cache.set(index,landscape(index))
 return new Promise(resolve=>cache.get(index).toBlob(blob=>resolve(new File([blob],'林间插画.webp',{type:blob.type})),'image/webp',.91))
}

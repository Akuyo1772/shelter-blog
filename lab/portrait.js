import * as T from 'three'
import {fringe} from './fringe.js'
import {eyeCentre} from './greeting.cjs'

const {lerp,clamp,smoothstep}=T.MathUtils
const gauss=(u,v)=>Math.exp(-u*u-v*v)

// The contour, the planes used for lighting and the linework are independent.
// Retain the nose and lip silhouettes in profile without imprinting every
// change of curvature as a dark line on the face in the chair view.
export function sculpt(smile=false){
 const geo=new T.SphereGeometry(1,144,112)
 const {position:p,normal,uv}=geo.attributes
 const n=new T.Vector3()
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
  const a=Math.abs(x),lower=Math.max(0,-y),front=smoothstep(z,.02,.52)
  const cheek=x*(1-.056*lower-.345*lower**4-.125*lower**12)
  const chin=lower**3
  let depth=.083*chin+(.109-.044*chin)*z
  depth+=front*(.022*x*x+.005*lower-.005*lower**4)
  const socket=gauss((a-.435)/.27,(y+.18)/.17)
  const globe=gauss((a-.428)/.216,(y+.181)/.13)
  const brow=gauss((a-.42)/.265,(y-.012)/.09)
  const bridge=gauss(x/.094,(y+.272)/.207)
  const nose=gauss(x/.071,(y+.426)/.068)
  const malar=gauss((a-.48)/.285,(y+.37)/.182)
  const mouth=y+.627-(smile?.022:0)-(smile?.024:-.006)*(a/.135)**2
  const lipWidth=smile?.155:.112
  const lip=gauss(x/lipWidth,(mouth-.018)/.034)+.69*gauss(x/lipWidth,(mouth+.032)/.027)
  depth+=front*(.0065*nose+.004*bridge-.0037*socket+.0033*globe+.0018*brow
    +(.0031+(smile?.0008:0))*malar+.0027*gauss(x/.225,mouth/.124)
    +.0013*lip-.0016*gauss(x/.14,(y+.72)/.058)+.002*gauss(x/.21,(y+.83)/.11))
  p.setXYZ(i,.119*cheek,.128*y+.014*lower**2,depth)
  uv.setXY(i,.5+.495*cheek,.5+.495*y)
  // Curved cheek, planar central features, narrow turn below the jaw.
  n.set(x*(.61+.62*a*a),y*(.63+.64*lower**4),z).normalize()
  normal.setXYZ(i,n.x,n.y,n.z)
 }
 return geo
}

// Project the fringe onto the same atlas as the eyelids. This soft
// occlusion layer is baked once, independent of the window shadow map.
function fringeShade(g){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=1024
 const brush=canvas.getContext('2d')
 brush.translate(512,512)
 brush.fillStyle='#824460'
 fringe((_,sample)=>{
  brush.beginPath()
  for(const d of [1,-1]){
   for(let i=0;i<=48;i++){
    const p=sample(d>0?i/48:1-i/48,d)
    const y=p.y-7-4*smoothstep(p.z,80,140)
    const v=y>=0?y/128:(Math.sqrt(128**2+56*y)-128)/28
    brush.lineTo(507*(p.x*.963+3)/119,-507*v)
   }
  }
  brush.closePath()
  brush.fill()
 },{})
 g.save()
 for(const [blur,alpha] of [[13,.13],[1.8,.134]]){
  g.globalAlpha=alpha
  g.filter='blur('+blur+'px)'
  g.drawImage(canvas,-512,-512)
 }
 g.restore()
}

// Helix, bowl and lobe share a continuous rim and a shaded return to the
// side of the head. All coordinates here are local to the ear in mm.
export function ears(head){
 const geo=new T.PlaneGeometry(1,1,64,34),p=geo.attributes.position,colors=[]
 const skin=new T.Color(0xf0c8c2),blush=new T.Color(0xab6d79)
 for(let i=0;i<=34;i++)for(let j=0;j<=64;j++){
  const a=j*Math.PI/32,r=i/28
  const y=Math.sin(a),x=Math.cos(a),u=r*x,v=r*y
  const ridge=gauss((r-.84)/.108,0)
  const fold=gauss((u+.16-.34*v+.53*v*v)/.137,(v-.15)/.59)
  const tragus=gauss((u-.52)/.22,(v+.1)/.21)
  const lobe=gauss(u/.47,(v+.62)/.26)
  const sink=smoothstep(r,.91,1.2)
  const depth=5+6*ridge+4*fold+6*tragus+3*lobe-21*sink
  const z=21*u*(1+.19*y)-7*v
  p.setXYZ(i*65+j,(depth-.43*z)*.001,v*.029,(z+.34*depth)*.001)
  const c=blush.clone().lerp(skin,clamp(.27+ridge*.61+.39*fold+.54*tragus+.52*lobe+.17*v,0,1))
  const recess=gauss((r-.68)/.062,(v-.28)/.84)
  c.multiplyScalar(1-.59*sink-.23*recess)
  colors.push(c.r,c.g,c.b)
 }
 geo.computeVertexNormals()
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 const mat=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true})
 for(const d of [-1,1]){
  const ear=new T.Mesh(geo,mat)
  ear.position.set(.119*d,-.036,.024)
  ear.scale.x=d;ear.name='BodyYuyu';head.add(ear)
 }
}

export function portrait(){
 const c=document.createElement('canvas');c.width=c.height=1024
 let g=c.getContext('2d')
 g.translate(512,512)
 function fill(path,paint,width=0){
  const p=new Path2D(path)
  if(width){g.lineWidth=width;g.strokeStyle=paint;g.stroke(p)}
  else {g.fillStyle=paint;g.fill(p)}
 }
 function oval(x,y,w,h,color){
  g.fillStyle=color;g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);g.fill()
 }
 function wash(x,y,w,h,color){
  g.save();g.translate(x,y);g.scale(w,h)
  const r=g.createRadialGradient(0,0,0,0,0,1)
  r.addColorStop(0,color);r.addColorStop(1,color.slice(0,7)+'00')
  oval(0,0,1,1,r);g.restore()
 }
 function gradient(top,bottom,...stops){
  const r=g.createLinearGradient(0,top,0,bottom)
  stops.forEach(([v,col])=>r.addColorStop(v,col));return r
 }
 g.fillStyle=gradient(-225,510,[0,'#a27993'],[.29,'#e6c7c9'],[.49,'#fae5e1'],[.87,'#fbe6e2'],[1,'#ebc6c8'])
 g.fillRect(-512,-512,1024,1024)
 wash(0,-106,442,180,'#72516a45')
 wash(0,258,291,205,'#fff8f554')
 for(const d of [-1,1]){
  g.save();g.scale(d,1)
  wash(432,87,141,393,'#88647d70')
  wash(258,165,155,86,'#ed8f953e')
  wash(252,128,133,49,'#a15f7a30')
  wash(221,51,196,90,'#a4738950')
  wash(86,-4,93,120,'#95668045')
  wash(358,51,88,199,'#904e6838')
  for(let j=0;j<5;j++)fill('M'+(224+j*14)+' '+(171-j*2)+'l-9 15','#bc647546',2.6)
  g.restore()
 }
 wash(-4,214,26,21,'#e79e9133')
 fill('M-6 207 Q-9 215 -2 221 L-10 217Z','#ae6576b8')
 oval(5,205,4,3,'#fffaf3')
 wash(0,318,82,23,'#de919323')
 fringeShade(g)
 const base=new T.CanvasTexture(c)
 base.colorSpace=T.SRGBColorSpace;base.anisotropy=4
 // Only the small transparent expression layer changes at runtime.
 const strip=document.createElement('canvas')
 strip.width=768;strip.height=384
 const ink=new T.CanvasTexture(strip)
 ink.colorSpace=T.SRGBColorSpace;ink.anisotropy=4
 g=strip.getContext('2d')
 g.translate(384,128)
 const sclera=gradient(-46,47,[0,'#877389'],[.35,'#d2c4d1'],[.72,'#f7f0f1'],[1,'#fff9f5'])
 const iris=gradient(-66,69,[0,'#2c263e'],[.31,'#474765'],[.57,'#7f83a6'],[.82,'#b8bfe0'],[1,'#d4ddf1'])
 function pupil(x,y,d){
  g.save();g.translate(x,y)
  oval(0,0,73,78,'#3d344f')
  oval(0,0,68,73,iris)
  g.save();g.beginPath();g.ellipse(0,0,67,72,0,0,Math.PI*2);g.clip()
  fill('M-70 -14 Q-22 -33 71 -18 L75 -75 L-70 -76Z','#211b343d')
  oval(0,5,45,49,'#35314f4d')
  oval(0,2,42,50,iris)
  oval(-2,54,47,26,'#d2dcf196')
  for(let j=-7;j<=7;j++){
   const a=j*.2
   g.strokeStyle=j%3?'#e8dfff50':'#42386856';g.lineWidth=j%3?1.2:2.2
   g.beginPath();g.moveTo(38*Math.sin(a),34*Math.cos(a))
   g.lineTo(65*Math.sin(a),69*Math.cos(a));g.stroke()
  }
  oval(-40*d,20,10,5,'#f7c9c155')
  g.restore()
  oval(0,0,12,21,'#312b46')
  oval(0,5,7,12,'#494160')
  oval(-6*d,-18,6.8,8.4,'#fffaf1')
  oval(-61*d,5,10,3.6,'#fff0f5dc')
  oval(46*d,19,3.8,4.6,'#fff2f4')
  g.restore()
 }
 // The lower lid stays nearly still. The lashes travel over the iris
 // to meet it on the very same Bezier arc, including on partial blinks.
 function eye(d,x,y,contact,shut,smile,alert){
  g.save();g.scale(d,1)
  const lift=8*contact+11*alert-3*smile
  const b=-26-lift,peak=-45-1.38*lift,end=-13-lift*.55
  fill(`M82 ${b} C148 ${peak} 237 ${peak-4} 338 ${end}
   Q244 ${peak+8} 204 ${peak+12} Q152 ${peak+12} 95 ${b+7} Q84 ${b+7} 82 ${b}`,'#543c50')
  g.translate(214,89-5*contact)
  g.rotate(.175-.041*contact+.031*alert)
  const openness=.821+.216*contact+.077*alert-.068*smile
  const level=40-74*openness
  const a=lerp(level-15,54,shut),b1=lerp(level-9,49,shut)
  const outer=lerp(level+4,17,shut)
  const top=`M-135 1 C-79 ${a} 35 ${b1} 128 ${outer}`
  const white=top+` C${lerp(105,35,shut)} ${lerp(33,49,shut)} ${lerp(77,-79,shut)} 54 -135 1Z`
  if(shut<.995){
   fill(white,sclera)
   g.save();g.clip(new Path2D(white))
   pupil(x,y,d)
   g.lineWidth=31;g.strokeStyle='#45304f4d';g.stroke(new Path2D(top))
   g.restore()
   g.save();g.globalAlpha=1-shut
   fill('M-82 25 Q-6 42 63 29 Q84 25 103 8 Q86 31 60 33 Q-10 46 -82 25','#935d68')
   fill('M34 35 l12 9 l-6 -10 M50 33 l12 8 l-6 -9 M66 30 l11 6 l-5 -8 M78 26 l9 4 l-5 -7','#875569')
   g.restore()
  }
  const w=18-6*shut,wing=16-11*shut
  fill(`M-145 6 C-80 ${a-14} 19 ${b1-w-5} 123 ${outer-w}
   Q146 ${outer-w} 161 ${outer-w-wing*.6} L134 ${outer+1}
   Q126 ${outer+wing} 107 ${outer+wing*2} L113 ${outer+1}
   C38 ${b1+2} -79 ${a+4} -145 6Z`,'#292136')
  g.globalAlpha=1-shut
  fill(`M-146 -9 Q-76 ${a-25} 72 ${outer-w-2} Q-52 ${a-9} -146 -9
    M30 ${outer-w-1} l66 -12 l-25 14 M92 ${outer-w+3} l42 -10 l-21 10Z`,'#382c41')
  fill(`M-104 -10 Q-49 ${a-20} 54 ${outer-14} Q-42 ${a-10} -104 -10`,'#61445b9c')
  fill(`M106 ${outer-6} Q135 ${outer-8} 160 ${outer-w-wing*.6} L133 ${outer+1} L110 ${outer+24}Z`,'#98494467')
  g.globalAlpha=1-.55*shut
  fill(`M-119 ${a+1} Q-55 ${a-50} 103 ${outer-35} Q-34 ${a-41} -119 ${a+1}`,'#a8667699')
  g.restore()
 }
 function lips(s,speech){
  g.save()
  // The lower strip stores the mouth with a 94 pixel vertical offset.
  g.translate(0,225-8*s)
  // Both boundaries start at the same corners. Open the seam itself,
  // clipping the lower lip colour to its interior, even on a tiny vowel.
  const w=43+22*s-12*speech,l=4-13*s,r=3-18*s
  const top=2+5*s-11*speech,low=top+6+52*speech
  const seam=new Path2D()
  seam.moveTo(-w,l)
  seam.quadraticCurveTo(-4,top,w,r)
  seam.quadraticCurveTo(0,low,-w,l)
  g.fillStyle='#783e52';g.fill(seam)
  g.strokeStyle='#884958';g.lineWidth=1.7;g.stroke(seam)
  if(speech>.08){
   g.save();g.clip(seam)
   oval(-3,17*speech+4,w*.74,11*speech,'#cc7683')
   g.restore()
  }
  oval(-6,12+19*speech,9,2,'#fff9f3')
  g.restore()
 }
 let previous=''
 function update({contact,blink,smile,alert,speech=0},page,visitor){
  const eyes=[]
  for(const d of [-1,1]){
   const centre=new T.Vector3(d*eyeCentre[0],eyeCentre[1],eyeCentre[2])
   const target=page.clone().sub(centre).normalize().lerp(visitor.clone().sub(centre).normalize(),contact)
   const x=-6+83*d*clamp(Math.atan2(target.x,target.z),-.31,.31)
   // Limit upward excursion beneath the top lashes while her chin
   // is still down. Let the pupils lead the return to the page.
   const angle=Math.atan2(target.y,target.z)
   const y=1-6*contact-47*clamp(angle,-.44,.145)
   eyes.push([d,Math.round(x*2)/2,Math.round(y*2)/2])
  }
  const key=eyes.join()+'|'+[contact,blink,smile,alert,speech].map(x=>Math.round(x*128)).join()
  if(key===previous)return
  previous=key
  g.clearRect(-384,-128,768,384)
  for(const [d,x,y] of eyes)eye(d,x,y,contact,blink,smile,alert)
  lips(smile,speech)
  ink.needsUpdate=true
 }
 return {base,ink,update}
}

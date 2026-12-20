import * as T from 'three'
import {sheetLevel} from './sheet.js'

const {lerp,smoothstep}=T.MathUtils
const {sin,cos,PI,abs,exp,max,min,sign}=Math
const bell=x=>exp(-x*x)
// Smooth maximum so folds merge into the filling without a ridge.
function soft(a,b,r){
 return max(a,b)+.25*r*max(0,1-abs(a-b)/r)**2
}

// Sample the dressed figure once in mattress coordinates. The tighter
// surface supports the lining, the softer one bridges the knees and feet.
// The two layers return into one another around the perimeter.
function support(legs){
 const w=241,h=353,step=.005
 const field=new Float32Array(w*h),tmp=new Float32Array(w*h)
 for(const mesh of legs.children){
  const p=mesh.geometry.attributes.position
  for(let i=0;i<p.count;i++){
   const x=Math.round(p.getX(i)/step)+120,z=Math.round(p.getZ(i)/step)+16
   if(z<1||z>=h-1||x<1||x>=w-1)continue
   const k=z*w+x,y=p.getY(i)
   field[k]=max(field[k],y)
  }
 }
 function bridge(dx,dz){
  const diag=Math.hypot(dx,dz)
  for(const d of [1,-1]){
   const offset=d<0?field.length-1:0
   for(let j=w+1;j<field.length-w-1;j++){
    const k=offset+d*j,prev=k-d*w
    field[k]=max(field[k],field[k-d]-dx,field[prev]-dz,
      max(field[prev+d],field[prev-d])-diag)
   }
  }
 }
 function blur(radius,stride,n,rows){
  const width=2*radius+1
  for(let i=0;i<rows;i++){
   const start=stride===1?i*w:i
   let sum=0
   for(let j=-radius;j<=radius;j++)sum+=field[start+max(0,j)*stride]
   for(let j=0;j<n;j++){
    tmp[start+j*stride]=sum/width
    sum+=field[start+min(n-1,j+radius+1)*stride]-field[start+max(0,j-radius)*stride]
   }
  }
  field.set(tmp)
 }
 function sample(data){
  return (x,z)=>{
   const a=x/step+120,b=z/step+16
   const i=Math.floor(a),j=Math.floor(b),k=i+j*w
   return lerp(lerp(data[k],data[k+1],a-i),lerp(data[k+w],data[k+w+1],a-i),b-j)
  }
 }
 bridge(.0072,.0055)
 const raw=field.slice()
 blur(2,1,w,h)
 blur(2,w,h,w)
 const tight=sample(field.slice())
 field.set(raw)
 bridge(.00369,.00268)
 for(let i=0;i<3;i++){
  blur(8,1,w,h)
  blur(10,w,h,w)
 }
 return {tight,loose:sample(field)}
}

export function quiltEdge(x){
 return .209+.234*bell((x+.186)/.258)+.084*bell((x-.079)/.166)
       +.011*sin(18*x+1.31)+.008*sin(31*x)
}

export function quilt(legs){
 const {tight,loose}=support(legs)
 const width=u=>.119+.017*cos(u*9-.48)+.012*sin(18*u-.42)
 const xAt=u=>1.024*u-.532
 const start=u=>quiltEdge(xAt(u))+.04*(2*u-1)**16
 const end=u=>1.538-.038*(2*u-1)**16
 function layers(u,z,puff=0){
  const a=u*2-1,b=abs(a)
  const side=smoothstep(b,.79,1),fall=max(0,(b-.825)/.175)
  const swell=.005*sin(13*z+3*a)+.003*sin(23*z+6*a)
  const x=xAt(u)+(swell-.013*sign(a)*fall**3)*side
  const bed=.069+.032*bell((z-.955)/.64)
  const lift=loose(x,z),shape=tight(x,z)
  const ridge=smoothstep(lift,.008,.131)
  const cloth=soft(bed,lift+.049,.09)
  // Pull longer folds away from the two knees. Break up the valley
  // across the ankles instead of tracing a sharp hollow around each toe.
  const tuck=(t,w)=>bell(t/w)-.55*bell((t-w*1.55)/(.92*w))
  const valley=.0047*sin(31*x+6*z+sin(14*z))+
    .005*cos(19*z-17*x+1.8*cos(9*x+3*z))+
    .0036*sin(54*x+6.2*z+3*sin(5*z))+
    .011*bell((z-.68)/.31)*cos(30*z+13*x+1.3*sin(6*x))
  const folds=.016*tuck(x+.253+.22*(z-.5),.045)*bell((z-.74)/.32)+
    .014*tuck(x-.123-.38*(z-.54),.049)*bell((z-.71)/.38)+
    .009*tuck(z-1.16-.38*x,.043)*bell((x-.18)/.32)
  const creases=.005*sin(36*z+12*a)*side+.007*sin(8*a+6*z)*bell((z-1.21)/.4)
  const over=cloth+valley*(1-.55*ridge)+creases+folds-.012*smoothstep(z,1.42,1.54)
  const drop=-.044+.012*sin(9*z+a*3)+.007*cos(24*z+a)
  const upper=lerp(soft(over,shape+.016,.043)+puff,drop,fall**2.22)
  const lining=max(sheetLevel(x,z)+.0007,shape+.009*smoothstep(shape,.001,.04),lift-.022)
  const under=lerp(lining,drop-.006,fall**3.95)
  const inner=x-(.029*sign(a)+swell)*fall**2
  return [[x,upper,z],[inner,under,z]]
 }
 function cover(u,v){
  const z=lerp(start(u)+width(u),end(u),v)
  return layers(u,z)
 }
 function cuff(u,v){
  const z=start(u)+v*width(u)
  const p=sin(PI*v)
  const puff=.017*p**.91+.004*p*sin(43*u+4*v)+.003*p*cos(33*u-5*v)
   -.0024*bell((v-.084)/.032)-.0023*bell((v-.909)/.035)
  return layers(u,z,puff)
 }
 // Round the padded edge in the plane of each section. The front and
 // side use the same tangent at a corner, avoiding overlapping flaps.
 function turn(pair,u,t){
  const [top,under]=pair
  const a=u*2-1,z=top[2]
  const side=smoothstep(abs(a),.934,1)
  const front=1-smoothstep(z-start(u),0,.051)
  const foot=1-smoothstep(end(u)-z,0,.054)
  const weight=1/max(.001,Math.hypot(side,foot-front))
  const arc=sin(PI*t)*weight
  const q=(1-cos(PI*t))*.5
  return [lerp(top[0],under[0],q)+.003*a*side*arc,
   lerp(top[1],under[1],q)-.017*side*arc,
   z+(.022*foot-.026*front)*arc]
 }
 const panel=(u,v)=>cover(u,v)[0]
 const fold=(u,v)=>cuff(u,v)[0]
 const roll=(u,t)=>turn(cuff(u,0),u,t)
 const foot=(u,t)=>turn(cover(u,1),u,t)
 const side=(u,v,t,cream)=>turn((cream?cuff:cover)(u,v),u,t)
 const lining=(u,v)=>layers(u,lerp(start(u),end(u),v))[1]
 return {panel,fold,roll,foot,side,lining}
}

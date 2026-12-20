import * as T from 'three'

// Components of a ray towards the window per metre travelled in -Z.
// Use a single direction for the cast shadows and the sash projection.
export function sunlight(){
 const slope={value:new T.Vector2()},warmth={value:0}
 function set(t){
   warmth.value=t
   slope.value.set(-.54-.245*t,.705-.185*t)
 }
 set(0)
 return {slope,warmth,set,shade:{value:0}}
}

// A pair of branching silhouettes with clusters of leaves at their tips.
// Draw this once, then move the sample points with the wind in the shader.
export function canopyMap(){
 const mask=document.createElement('canvas')
 mask.width=1024;mask.height=448
 const ctx=mask.getContext('2d')
 let seed=19700417
 const rand=()=> (seed=seed*48271%2147483647)/2147483647
 ctx.fillStyle='white';ctx.fillRect(0,0,mask.width,mask.height)
 function leaves(x,y,a){
   ctx.save();ctx.translate(x,y);ctx.rotate(a)
   for(let i=0;i<18;i++){
     const u=rand()*2*Math.PI,r=rand()**.68
     ctx.save()
     ctx.translate(Math.cos(u)*r*73,Math.sin(u)*r*48)
     ctx.rotate(u*.4-.95+rand()*.84)
     ctx.scale(7+12*rand(),4+6*rand())
     ctx.globalAlpha=.39+rand()*.41
     ctx.fillStyle='#232323'
     ctx.beginPath()
     ctx.moveTo(-1,0)
     ctx.quadraticCurveTo(-.03,-1.9,1,0)
     ctx.quadraticCurveTo(.14,1.65,-1,0)
     ctx.fill()
     ctx.restore()
   }
   ctx.restore()
 }
 function branch(x,y,a,l,level){
   const bend=(rand()-.5)*.42
   const X=x+l*Math.cos(a+bend),Y=y+l*Math.sin(a+bend)
   ctx.lineWidth=.58+level**1.86*.76
   ctx.lineCap='round';ctx.strokeStyle='#242424c7'
   ctx.beginPath();ctx.moveTo(x,y)
   ctx.quadraticCurveTo(x+.53*l*Math.cos(a),y+.53*l*Math.sin(a),X,Y);ctx.stroke()
   if(level<2)leaves(X,Y,a)
   if(level===0)return
   branch(X,Y,a+(rand()-.5)*.62,l*.76,level-1)
   for(const d of [-1,1]){
     const t=.52+.38*rand()
     branch(x+t*(X-x),y+t*(Y-y),a+d*(.49+rand()*.64),l*(.38+.26*rand()),level-1)
   }
 }
 branch(-49,373,-.86,207,3)
 branch(1038,325,-2.18,177,3)
 branch(554,-78,.41,170,2)
 for(const [x,y] of [[250,16],[537,447],[912,5],[410,288]])leaves(x,y,.75)
 const soft=document.createElement('canvas')
 soft.width=768;soft.height=336
 const g=soft.getContext('2d')
 g.fillStyle='white';g.fillRect(0,0,768,336)
 g.filter='blur(1.65px)';g.drawImage(mask,0,0,768,336)
 return new T.CanvasTexture(soft)
}

// The window opening, muntins and crossbar are measured in metres. Their
// penumbra grows with distance; it is narrowest on the sill and desk.
export const sashGLSL=`
 uniform float shade;
 uniform vec2 sunSlope;
 uniform float canopyWind;
 uniform float warmMix;
 uniform sampler2D lightMask;
 float paneLight(vec3 point){
   float reach=max(0.,point.z+4.2);
   vec2 glass=point.xy+sunSlope*reach;
   vec2 uv=(glass-vec2(.08,1.))/vec2(3.14,1.32);
   vec2 edge=min(glass-vec2(.121,1.026),vec2(3.18,2.284)-glass);
   float penumbra=.012+reach*(.031-.008*warmMix);
   float limits=smoothstep(-penumbra,penumbra,min(edge.x,edge.y));
   float bar=abs(fract(uv.x*4.+.5)-.5)*.785;
   float pane=smoothstep(.039-penumbra,.039+penumbra,bar)
             *smoothstep(.04-penumbra,.04+penumbra,abs(glass.y-1.679));
   vec2 drift=canopyWind*vec2(.005+uv.y*.008,.006*(.56-uv.x));
   float leaves=texture2D(lightMask,clamp(uv+drift,0.,1.),reach*.61).r;
   float opening=mix(1.,smoothstep(-.045,.035,1.66*(1.-shade)-abs(point.x+sunSlope.x*max(0.,reach-.12)-1.65)),smoothstep(0.,.16,shade));
   return opening*(1.-smoothstep(.96,1.,shade))*limits*pane*mix(.105,1.,leaves)*(1.-smoothstep(2.28,4.15,reach));
 }
`

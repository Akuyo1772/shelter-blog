import * as T from 'three'
import {sashGLSL} from './window-ray.js'

// Distant conifers lose contrast in the valley. The near branches remain
// silhouettes, lit on the thin edges of the leaves when facing the sun.
export function valley(root,day){
 const seen=new Set()
 root.traverse(o=>{
   if(o.name!=='Forest'||!o.isMesh||seen.has(o.material))return
   const m=o.material
   seen.add(m)
   if(o.position.z < -20)m.defines={...m.defines,DISTANT_RIDGE:1}
   if(m.isMeshStandardMaterial)m.defines={...m.defines,AUTUMN_LEAVES:1}
   m.onBeforeCompile=shader=>{
     Object.assign(shader.uniforms,{warmMix:day.warmth,sunSlope:day.slope})
     shader.vertexShader='varying vec3 forestPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',`
       #include <project_vertex>
       forestPoint=(vec4(mvPosition.xyz,0.)*viewMatrix).xyz+cameraPosition;
     `)
     shader.fragmentShader='varying vec3 forestPoint; uniform float warmMix; uniform vec2 sunSlope;\n'+
      shader.fragmentShader.replace('#include <opaque_fragment>',`
       vec3 sight=normalize(forestPoint-cameraPosition);
       vec3 sky=mix(vec3(.70,.825,.914),vec3(1.,.723,.47),warmMix);
       float sunward=max(0.,dot(sight,normalize(vec3(sunSlope,-1.))));
       float haze=pow(sunward,7.);
       float halo=pow(sunward,41.);
       float depth=max(0.,-forestPoint.z-4.45);
       vec3 tint=mix(vec3(.86,.982,1.1),vec3(1.21,.956,.747),warmMix);
       #ifdef DISTANT_RIDGE
         outgoingLight*=mix(vec3(.86,.98,1.095),vec3(1.23,.898,.698),warmMix);
         outgoingLight+=sky*(.08+.18*haze)+vec3(.52,.411,.269)*halo;
       #else
         float distanceFog=smoothstep(.8,9.25,depth);
         float elevation=smoothstep(-.35,3.55,forestPoint.y);
         float fog=(.014+.52*distanceFog+.043*elevation);
         vec3 rays=mix(vec3(.62,.76,.87),vec3(1.,.628,.28),warmMix);
         vec3 mist=mix(vec3(.52,.69,.747),vec3(.91,.694,.532),warmMix);
         outgoingLight*=tint*(.69+.39*elevation);
         #ifdef AUTUMN_LEAVES
           float thin=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);
           outgoingLight+=diffuseColor.rgb*(.17+.29*haze+.23*thin);
         #endif
         outgoingLight=mix(outgoingLight,mist,fog);
         outgoingLight+=rays*(.058+.046*warmMix)*haze;
         outgoingLight+=sky*(.13+.16*warmMix)*halo*(.48+.52*elevation);
       #endif
       vec3 bright=max(outgoingLight-.85,vec3(0.));
       outgoingLight=min(outgoingLight,vec3(.85))+bright/(1.+bright*6.22);
       #include <opaque_fragment>
     `)
   }
 })
}

// A single depth-tested draw call. Fine dust shows only where a sunbeam
// passes the glass and fades away before it reaches the viewer's eyes.
export function dust(root,wind,day){
 let seed=19900517
 const rand=()=> (seed=seed*48271%2147483647)/2147483647
 const count=256,pos=[],phase=[]
 for(let i=0;i<count;i++){
   pos.push(.24+2.94*rand(),.42+1.83*rand(),-4.115+2.74*rand())
   phase.push(rand()*Math.PI*2,.11+rand()*.31,rand()**2)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('phase',new T.Float32BufferAttribute(phase,3))
 const seconds={value:0},pixelRatio={value:1}
 const material=new T.ShaderMaterial({
   transparent:true,depthWrite:false,
   uniforms:{seconds,pixelRatio,canopyWind:wind,warmMix:day.warmth,sunSlope:day.slope,shade:day.shade,lightMask:{value:day.mask}},
   vertexShader:`
     attribute vec3 phase;
     uniform float seconds;
     uniform float pixelRatio;
     varying vec3 point;
     varying float fade;
     void main(){
       float t=seconds*phase.y+phase.x;
       point=position+.077*vec3(sin(t*1.3)+cos(t*.51),.69*sin(t*.68)+cos(t),cos(t*1.45));
       vec4 p=modelViewMatrix*vec4(point,1.);
       gl_Position=projectionMatrix*p;
       gl_PointSize=pixelRatio*clamp((.8+3.45*phase.z)/max(.2,-p.z),1.35,4.2);
       fade=smoothstep(.41,.85,-p.z)*(1.-smoothstep(2.28,4.5,-p.z))*(.27+.51*phase.z);
     }
   `,
   fragmentShader:sashGLSL+`
     varying vec3 point;
     varying float fade;
     void main(){
       vec2 uv=gl_PointCoord*2.-1.;
       float radial=max(0.,1.-dot(uv,uv));
       float a=fade*radial*radial*paneLight(point)*(.51+.23*warmMix);
       gl_FragColor=vec4(mix(vec3(.99,.95,.87),vec3(1.,.827,.53),warmMix),a);
       #include <colorspace_fragment>
     }
   `
 })
 const specks=new T.Points(geo,material)
 specks.raycast=()=>{}
 specks.renderOrder=3
 specks.onBeforeRender=renderer=>{pixelRatio.value=renderer.getPixelRatio()}
 root.add(specks)
 return t=>{seconds.value=t}
}

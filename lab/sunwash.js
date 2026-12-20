import * as T from 'three'
import {sashGLSL} from './window-ray.js'

// Three orders shadow-casting directional lights first. Attenuate just
// the sun by the window, leaving the broad sky and the lamp independent.
const daylightChunk=T.ShaderChunk.lights_fragment_begin.replace(
 'getDirectionalLightInfo( directionalLight, directLight );',
 'getDirectionalLightInfo( directionalLight, directLight );\n'+
 '#if UNROLLED_LOOP_INDEX == 0\n directLight.color *= beam;\n#endif'
)

export function sunwash(root,wind,bookHeight,day){
 const mask={value:day.mask}
 const seen=new Set()
 root.traverse(o=>{
 if(!o.isMesh||!o.material.depthWrite||o.name==='Forest'||seen.has(o.material))return
 const m=o.material
 if(!m.isMeshStandardMaterial&&!m.isMeshToonMaterial&&!(m.isMeshBasicMaterial&&o.name==='BodyYuyu'))return
 if(o.name==='BlanketFold'||o.name==='BlanketSeam')m.defines={...m.defines,LAP_LIGHT:1}
 if(o.name==='CurtainFabric'&&m.map||o.name==='FrameLinen')m.defines={...m.defines,LINEN:1}
 if(o.name==='FrameLinen')m.defines={...m.defines,WINDOW_DRAPE:1}
 if(o.name==='BookBinding')m.defines={...m.defines,STACKS:1}
 if(o.name==='WallFinish')m.defines={...m.defines,WALL:1}
 if(o.name==='BodyYuyu'&&!m.isMeshBasicMaterial)m.defines={...m.defines,READER:1}
 seen.add(m)
 m.onBeforeCompile=shader=>{
 Object.assign(shader.uniforms,{bookHeight,canopyWind:wind,shade:day.shade,lightMask:mask,warmMix:day.warmth,sunSlope:day.slope})
 if(m.defines?.HAND_LIGHT){
 shader.vertexShader='attribute vec4 nail; varying vec4 nailUV;\n'+shader.vertexShader
 .replace('#include <begin_vertex>', '#include <begin_vertex>\nnailUV=nail;')
 shader.fragmentShader='varying vec4 nailUV;\n'+shader.fragmentShader
 }
 if(m.defines?.PORTRAIT_LIGHT){
 shader.uniforms.portraitInk={value:m.userData.ink}
 shader.fragmentShader='uniform sampler2D portraitInk;\n'+shader.fragmentShader
 .replace('#include <map_fragment>',`
 #include <map_fragment>
 vec2 pen=(vMapUv-.5)*vec2(1024.,-1024.);
 // Sample with continuous derivatives. Branching at the atlas boundary
 // otherwise picks a distant mip level and draws faint lines on the cheek.
 vec2 inkUV=vec2(.5+pen.x/768.,1.-(pen.y+128.)/384.);
 vec4 gaze=texture2D(portraitInk,inkUV);
 vec4 lips=texture2D(portraitInk,inkUV+vec2(0.,94./384.));
 vec4 marks=mix(gaze,lips,step(220.,pen.y));
 marks.a*=(1.-smoothstep(162.,184.,pen.y)+smoothstep(244.,272.,pen.y))
          *(1.-smoothstep(341.,350.,pen.y))*(1.-smoothstep(374.,384.,abs(pen.x)));
 diffuseColor.rgb=mix(diffuseColor.rgb,marks.rgb,marks.a);
 `)
 }
 if(m.defines?.YUYU_LOCKS){
 shader.vertexShader='attribute vec3 fibre, grain; varying vec3 lockLight, stroke; varying vec3 lockNormal;\n'+shader.vertexShader
 .replace('#include <begin_vertex>', '#include <begin_vertex>\nlockLight=fibre; stroke=grain; lockNormal=mat3(modelMatrix)*normal;')
 shader.fragmentShader='varying vec3 lockLight, stroke; varying vec3 lockNormal;\n'+shader.fragmentShader
 }
 shader.vertexShader='varying vec3 roomPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',`
 #include <project_vertex>
 roomPoint=(modelMatrix*vec4(transformed,1.)).xyz;
 `)
 shader.fragmentShader='uniform float bookHeight; varying vec3 roomPoint;\n'+sashGLSL+shader.fragmentShader
 .replace('void main() {','void main() {\n float beam=paneLight(roomPoint);')
 .replace('#include <lights_fragment_begin>',daylightChunk)
 .replace('#include <opaque_fragment>',`
 float distanceToGlass=max(0.,roomPoint.z+4.2);
 float openSky=1.-smoothstep(.38,3.55,distanceToGlass);
 vec3 skyTint=mix(vec3(.78,.855,1.04),vec3(.91,.835,.88),warmMix);
 vec3 lightTint=mix(vec3(1.,.955,.80),vec3(1.,.65,.31),warmMix);
 // Hint of paper and floor bounce. Keep the amber highlights separate
 // from the cool, violet half-tones of the room and the character.
 outgoingLight*=mix(skyTint,vec3(1.),.58*beam);
 outgoingLight*=.79+.21*openSky;
 #ifdef USE_AOMAP
 // The small area of contact also cuts off some direct bounce.
 outgoingLight*=.49+.51*ambientOcclusion;
 #endif
 #ifdef WALL
 // Side of the bed, shelf backs and the lip just below the window.
 float level=roomPoint.y;
 float desk=exp(-11.*abs(.724-level))*exp(-8.*distanceToGlass)
             *smoothstep(.47,.7,roomPoint.x)*(1.-smoothstep(1.64,1.89,roomPoint.x));
 float sill=exp(-16.*abs(1.-level))*exp(-13.*distanceToGlass);
 float pillows=exp(-6.*abs(level-.62))*exp(-10.*abs(3.3-roomPoint.x))
               *(1.-smoothstep(2.51,2.74,distanceToGlass))*smoothstep(.21,.53,distanceToGlass);
 float shelves=exp(-11.*abs(roomPoint.x))*(1.-smoothstep(1.04,1.2,level))
               *smoothstep(.96,1.26,distanceToGlass)*(1.-smoothstep(2.85,3.12,distanceToGlass));
 float trim=exp(-45.*abs(.947-level))+exp(-19.*abs(.102-level));
 outgoingLight*=max(.24,1.-.58*desk-.39*sill-.77*pillows-.72*shelves-.43*trim);
 #endif
 #ifdef STACKS
 float spine=smoothstep(.16,.311,roomPoint.x);
 float lip=mod(roomPoint.y-.078,.33);
 float crease=exp(-36.*lip)+.91*exp(-20.*(.33-lip));
 float fromGlass=1.-smoothstep(1.27,3.4,distanceToGlass);
 outgoingLight*=mix(.25,1.09,spine)*(1.-.62*crease);
 outgoingLight+=diffuseColor.rgb*(.051+.16*fromGlass+.12*smoothstep(.30,.325,roomPoint.x))*spine;
 #endif
 #ifdef READER
 vec3 readerN=inverseTransformDirection(normal,viewMatrix);
 float lift=.5+.5*readerN.y;
 outgoingLight+=diffuseColor.rgb*(.066+.094*lift)*mix(vec3(.88,.9,1.),vec3(1.,.82,.71),warmMix);
 #endif
 #ifdef PORTRAIT_LIGHT
 // A broad window key follows the surface normals. Retain painted
 // shadows and keep the catchlights from blowing out in lamp mode.
 vec3 faceN=inverseTransformDirection(normal,viewMatrix);
 float key=dot(faceN,normalize(vec3(-.86,.52,-.25)));
 float shadeAmt=1.-smoothstep(-.44,.84,key);
 vec3 skinTone=diffuseColor.rgb*(1.-shadeAmt*vec3(.15,.23,.20));
 skinTone*=mix(vec3(.985,.985,1.015),vec3(1.04,.946,.94),warmMix);
 skinTone+=diffuseColor.rgb*lightTint*beam*.11*max(0.,key);
 outgoingLight=mix(skinTone,min(outgoingLight,1.08*diffuseColor.rgb),.075);
 #endif
 #ifdef WARDROBE
 vec3 clothN=inverseTransformDirection(normal,viewMatrix);
 float facing=dot(clothN,normalize(vec3(-.95,.48,-.14)));
 float clothKey=smoothstep(-.42,.86,facing);
 vec3 cloth=diffuseColor.rgb*mix(vec3(.61,.56,.69),vec3(1.06,1.,1.08),clothKey);
 cloth*=mix(vec3(.96,.965,1.0),vec3(1.08,.897,.84),warmMix);
 // Ambient shadow beneath the hair and in the folds nearest the book.
 vec2 rel=roomPoint.xz-vec2(2.79,-3.19);
 float shoulder=abs(dot(rel,vec2(.6524,.7578)));
 float belowHair=smoothstep(.81,1.08,roomPoint.y)*smoothstep(.036,.14,shoulder);
 float beneathBook=1.-smoothstep(.71,.964,roomPoint.y);
 #ifdef TROUSERS
 outgoingLight=mix(cloth,outgoingLight,.31)*(1.-.33*(1.-smoothstep(.54,.652,roomPoint.y)));
 #else
 outgoingLight=mix(cloth,outgoingLight,.38)*(1.-.34*belowHair-.33*beneathBook);
 #endif
 #endif
 #ifdef HAND_LIGHT
 vec3 handN=inverseTransformDirection(normal,viewMatrix);
 float wrap=smoothstep(-.58,.74,dot(handN,normalize(vec3(-.74,.69,-.21))));
 // The nail is painted in the same moving coordinates as the skin.
 vec2 plate=vec2(nailUV.x*1.63,(nailUV.y-.53)*2.13);
 float cornerN=dot(plate*plate,plate*plate);
 float aaN=clamp(fwidth(cornerN),.035,.86);
 float nailMask=(1.-smoothstep(1.-aaN,1.+aaN,cornerN))*smoothstep(.43,.69,nailUV.z)*smoothstep(.45,.63,nailUV.w);
 float crescent=smoothstep(.52,.91,plate.y+.26*plate.x*plate.x);
 float gloss=exp(-18.*(plate.x-.31)*(plate.x-.31)-7.*(plate.y+.26)*(plate.y+.26));
 vec3 tintN=mix(vec3(.72,.344,.371),vec3(1.,.857,.816),.28+.18*crescent+.43*gloss+.44*(1.-smoothstep(-.82,-.65,plate.y)));
 vec3 handColor=mix(diffuseColor.rgb,tintN,nailMask);
 // Fine knuckle creases soften into the colour at a distance.
 float arcN=nailUV.w+.023*nailUV.x*nailUV.x-.012*nailUV.x;
 float jointN=min(abs(arcN-.395),abs(arcN-.687));
 float widthN=max(.006,.61*fwidth(arcN));
 float creaseN=(1.-smoothstep(.003,.012+widthN,jointN))*min(1.,.012/widthN)
   *smoothstep(.49,.81,nailUV.z)*(1.-smoothstep(.11,.58,abs(nailUV.x+.12)));
 handColor*=1.-vec3(.098,.206,.172)*creaseN;
 vec3 fingers=handColor*mix(vec3(.78,.574,.665),vec3(1.075,1.02,1.),wrap);
 fingers*=mix(vec3(.998,.992,1.),vec3(1.043,.939,.859),warmMix);
 float skinEdge=1.-smoothstep(.08,.55,abs(dot(handN,normalize(cameraPosition-roomPoint))));
 outgoingLight=mix(fingers,min(outgoingLight,1.13*diffuseColor.rgb),.12);
 outgoingLight=mix(outgoingLight,vec3(.246,.108,.157),skinEdge*.55);
 #endif
 #ifdef LINEN
 // Thin cotton transmits the window key through its folds.
 vec3 linenN=inverseTransformDirection(normal,viewMatrix);
 float through=smoothstep(2.38,3.67,-roomPoint.z);
 float backlit=abs(dot(linenN,normalize(vec3(-.65,.18,-1.))));
 float ribbon=through*exp(-35.*abs(roomPoint.y-1.52));
 float pool=1.-smoothstep(0.,1.49,abs(roomPoint.y-.86));
 outgoingLight+=diffuseColor.rgb*(.06+.19*through+.19*pool+.31*beam)*lightTint*(.34+.66*backlit);
 #ifdef WINDOW_DRAPE
 float hem=1.-smoothstep(.012,.017,abs(roomPoint.x-1.65));
 float stitch=1.-smoothstep(.0006,.0016,abs(abs(roomPoint.x-1.65)-.011));
 vec2 weave=roomPoint.xy*vec2(1730.,2020.);
 vec2 thread=sin(weave)*max(vec2(0.),1.-fwidth(weave)*.37);
 outgoingLight*=1.+.024*(thread.x+thread.y)-(.11*hem+.18*stitch)*shade;
 outgoingLight*=1.-ribbon*.54*(1.-smoothstep(0.,.2,shade));
 #else
 outgoingLight*=1.-ribbon*.54;
 #endif
 #endif
 // Diffuse falloff into corners and the junction of the bed and side wall.
 float edge=min(roomPoint.x,3.3-roomPoint.x);
 float corner=exp(-9.*max(edge,0.))*exp(-7.*abs(distanceToGlass));
 float foot=exp(-8.*abs(roomPoint.y))*exp(-5.*abs(edge));
 float ceiling=exp(-8.*abs(2.7-roomPoint.y))*exp(-4.*min(abs(edge),distanceToGlass));
 outgoingLight*=1.-.34*corner-.36*foot-.29*ceiling;
 #ifdef LAP_LIGHT
 // In the reader’s local frame the bottom boards form a shallow V.
 // The penumbra narrows as she lets the book settle toward the blanket.
 {
 vec2 rel=roomPoint.xz-vec2(2.79,-3.19);
 vec2 lap=vec2(dot(rel,vec2(.6524,.7578)),dot(rel,vec2(-.7578,.6524)));
 float height=max(.015,bookHeight-roomPoint.y);
 float board=lap.y-.329+.22*abs(lap.x);
 vec2 range=vec2(max(0.,abs(lap.x)-.146),board)/(.032+height*.83);
 float paperShade=exp(-dot(range,range))*.45;
 vec2 elbow=(vec2(abs(lap.x),lap.y)-vec2(.21,.148))/vec2(.089,.129);
 float sleeveShade=exp(-dot(elbow,elbow))*.49;
 outgoingLight*=1.-min(.62,paperShade+sleeveShade)*vec3(1.,.96,.83);
 }
 #endif
 #ifdef YUYU_LOCKS
 float rim=1.-smoothstep(2.55,2.80,roomPoint.x);
 float sheen=smoothstep(.91,1.44,roomPoint.y);
 vec3 eyeDir=normalize(cameraPosition-roomPoint);
 vec3 N=lockNormal*inversesqrt(max(dot(lockNormal,lockNormal),.0001));
 N*=sign(dot(eyeDir,N));
 float glancing=pow(1.-clamp(dot(N,eyeDir),0.,1.),3.);
 vec3 sunDir=normalize(vec3(sunSlope,-1.));
 float lit=smoothstep(-.3,.84,dot(N,sunDir));
 outgoingLight*=.94+.15*lit+.11*beam;
 float u=lockLight.x;
 float offset=lockLight.y+.18*rim-.1;
 float across=1.-smoothstep(.76,.99,abs(u));
 float seed=stroke.y;
 float track=u+.075*sin(stroke.x*6.2+seed);
 float bristles=sin(18.*track+seed)+.65*sin(29.*track-seed);
 float width=.74+.23*sin(5.*u+seed)+.1*bristles;
 float band=1.-smoothstep(width-.09,width+.065,abs(offset));
 float sparks=smoothstep(.79,.95,cos(u*21.+seed+.18*offset))*max(0.,1.-abs(offset+.55)*.74);
 float glint=lockLight.z*across*(.57*band+.27*sparks+.15*exp(-offset*offset*.45));
 vec3 tint=mix(vec3(.173,.14,.225),vec3(.209,.147,.161),warmMix);
 outgoingLight+=tint*glint*(.63+.2*rim+.16*beam);
 outgoingLight+=mix(vec3(.018,.02,.038),vec3(.043,.022,.016),warmMix)*rim*(.25+sheen);
 outgoingLight+=lightTint*(.022+.115*beam)*glancing*lit*(.36+.64*sheen);
 // Tapered interior strokes and a narrow contour at each turn of a lock.
 // Use derivatives so the strands resolve as tone at the far cameras.
 float footprint=clamp(fwidth(u),.012,.7);
 float fade=1.-smoothstep(.13,.44,footprint);
 float line=1.-smoothstep(.013,.021+footprint,abs(track-.46*sin(seed)));
 float taper=smoothstep(.23,.68,stroke.x)*(1.-smoothstep(.82,1.,stroke.x));
 float edgeInk=smoothstep(1.-.86*footprint-.024,1.,abs(u));
 outgoingLight*=1.-stroke.z*(.24*line*taper*fade+.10*smoothstep(.0,.08,track-.42)*across);
 outgoingLight=mix(outgoingLight,vec3(.016,.011,.029),stroke.z*edgeInk*(.41+.37*fade));
 #endif
 // Compress only the brightest highlights so the letters on warm paper
 // and the folds of the white pillow retain their local contrast.
 vec3 over=max(outgoingLight-.74,vec3(0.));
 outgoingLight=min(outgoingLight,vec3(.74))+over/(1.+over*3.95);
 #include <opaque_fragment>
 `)
 }
 })
}

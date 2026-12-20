import * as T from 'three'
import {volume} from './leaves.js'
const V=(...xyz)=>new T.Vector3(...xyz)
const ramp=(t,a,b)=>T.MathUtils.smoothstep(t,a,b)
const mix=T.MathUtils.lerp

// Keep the exact view through the empty slot. Only the binding and a
// progressively defocused view of the ward need to be drawn during a turn.
function background(scene,renderer){
 const blur={value:0},room={value:null}
 const mesh=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  depthWrite:false,depthTest:false,uniforms:{blur,room},
  vertexShader:`varying vec2 point;
  void main(){gl_Position=vec4(position.xy,0.,1.);point=uv;}`,
  fragmentShader:`varying vec2 point;
  uniform sampler2D room;
  uniform float blur;
  void main(){
   vec2 radius=vec2(.006,.009)*blur;
   vec2 delta=vec2(.22,0.);
   vec3 tint=texture2D(room,point).rgb;
   for(int i=1;i<19;i++){
    delta=mat2(-.73737,.67549,-.67549,-.73737)*delta;
    tint+=texture2D(room,point+radius*sqrt(float(i))*delta).rgb;
   }
   float edge=dot(point-.5,point-.5);
   gl_FragColor=vec4(tint/19.*(1.-blur*(.24+edge*.72))+vec3(.012,.035,.041)*blur,1.);
  }`
 }))
 mesh.frustumCulled=false;mesh.renderOrder=-10;scene.add(mesh)
 function record(){
  const {width,height}=renderer.domElement
  room.value?.dispose()
  room.value=new T.FramebufferTexture(width,height)
  room.value.minFilter=room.value.magFilter=T.LinearFilter
  renderer.copyFramebufferToTexture(room.value)
 }
 return {record,blur,dispose(){mesh.geometry.dispose();mesh.material.dispose();room.value?.dispose()}}
}

// Book coordinates are measured in metres in the ward. Transform from the
// clicked object's *actual* pose (including free look) to camera space.
// The front board stays hinged to the spine through the entire move.
export function take(source,article,renderer,cam,drawRoom){
 const {kind,width:w,height:h,thickness:d}=source.userData.pickup
 const desk=kind==='desk'
 const scene=new T.Scene(),eye=new T.PerspectiveCamera(45,1,.005,60)
 const bg=background(scene,renderer)
 const ambient=new T.HemisphereLight(0xfff9ef,0xf7e1da,1.5)
 const sun=new T.DirectionalLight(0xfff5e3,2)
 sun.position.set(-.29,.8,1.5)
 const object=volume(source,article)
 scene.add(ambient,sun,object.root)
 const start=V(),initial=new T.Quaternion(),move=V()
 const middle=V(w/2,0,-d/2+(desk?0:.004))
 const hinge=desk?V(-w/2,d+.0004,0):V(0,h/2,-d/2+.004)
 const mount=new T.Quaternion().setFromEuler(desk?new T.Euler(-Math.PI/2,0,0):new T.Euler(0,Math.PI,0))
 const mat=new T.Matrix4()
 const home=source.position.clone()
 const advance=desk?V(0,.134,.034):V(w+.018,.009,0)
 function capture(){
  source.visible=false;source.position.copy(home)
  renderer.shadowMap.needsUpdate=true
  drawRoom()
  bg.record()
  mat.multiplyMatrices(cam.matrixWorldInverse,source.matrixWorld)
  initial.setFromRotationMatrix(mat).multiply(mount)
  start.copy(hinge).applyMatrix4(mat).add(middle.clone().applyQuaternion(initial))
  move.copy(advance).applyMatrix4(mat).sub(V().setFromMatrixPosition(mat))
 }
 capture()
 const root=object.root,target=new T.Quaternion(),rot=new T.Euler(),offset=V(),center=V()
 function render(t){
  const pull=ramp(t,0,desk?.225:.19)
  // Until the spine clears its neighbours keep the real book in the
  // world depth buffer, where the shelf above still occludes its back.
  if(!desk&&t<.158){
   source.position.copy(home).addScaledVector(advance,pull)
   source.visible=true
   drawRoom()
   return
  }
  source.visible=false
  const travel=ramp(t,desk?.107:.158,.392)
  const spread=ramp(t,desk?.41:.43,desk?.66:.67)
  const settle=ramp(t,.48,.804),zoom=ramp(t,.769,1)
  const fade=ramp(t,.164,.52)
  const aspect=innerWidth/innerHeight
  const startLens=Math.tan(cam.fov*Math.PI/360)
  const lens=mix(startLens,.136,travel)
  eye.aspect=aspect;eye.fov=2*Math.atan(lens)*180/Math.PI
  eye.updateProjectionMatrix()
  eye.projectionMatrix.elements[8]=cam.projectionMatrix.elements[8]*(1-travel)
  eye.projectionMatrix.elements[9]=cam.projectionMatrix.elements[9]*(1-travel)
  // Open towards the left. On narrow phones the spine also moves to make
  // room for the second page. Approach the right leaf once the last one turns.
  const frame=Math.max(h/.69,w*(1+spread)/(.86*aspect))
  const flat=Math.min(object.pw/(1.042*aspect),object.ph/1.042)
  const size=frame*Math.pow(flat/frame,zoom)
  const arc=Math.sin(travel*Math.PI)
  const twist=(desk?.033:-.037)*(1-settle)
  rot.set(-.069*(1-settle)+.12*arc,(desk?.055:-.136)*(1-settle),twist+.099*arc)
  target.setFromEuler(rot)
  root.quaternion.slerpQuaternions(initial,target,travel)
  center.copy(start).addScaledVector(move,pull)
  // Interpolate the size and centre in the image plane as the focal
  // length changes. Linear interpolation in metres clips the lower edge.
  const initialSize=-2*center.z*startLens
  const projected=initialSize*Math.pow(size/initialSize,travel)
  center.x=mix(center.x*projected/initialSize,w*.5*spread*(1-zoom),travel)
  center.y=mix(center.y*projected/initialSize,h*.007*(1-settle),travel)+.039*arc
  center.z=-projected/(2*lens)+(middle.z+.00178)*travel
  root.position.copy(center).sub(offset.copy(middle).applyQuaternion(root.quaternion))
  ambient.intensity=mix(desk?1.87:1.24,2.11,fade)
  sun.intensity=mix(.66,1.54,fade)
  object.pose(t)
  bg.blur.value=fade
  renderer.render(scene,eye)
  // Align the HTML page with the projected edges of the right-hand leaf.
  const height=object.ph/size*innerHeight,width=object.pw/size*innerHeight
  const x=innerWidth/2+(root.position.x+w*.5)*innerHeight/size
  return {x,y:innerHeight/2,width,height}
 }
 function dispose(){
  source.visible=true;source.position.copy(home);renderer.shadowMap.needsUpdate=true
  object.dispose();bg.dispose()
 }
 return {capture,render,dispose}
}

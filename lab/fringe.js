import * as T from 'three'

// Separate leading and trailing edges give each lock its own natural taper.
// Positions are measured in millimetres in the head frame. The clasp uses
// the very same interpolation as the swept section beneath it.
function lock(left,right,height,clipped=false){
 const path=points=>new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)),false,'catmullrom',.46)
 const a=path(left),b=path(right)
 return (t,u,back=false)=>{
  const p=a.getPoint(t),q=b.getPoint(t)
  const bulge=Math.min(height,p.distanceTo(q)*.25)*(1-u*u)*(back?-.42:1)
  p.lerp(q,(u+1)*.5)
  // Roll across the dome and then forward over the forehead.
  const n=new T.Vector3(p.x*.7,Math.max(0,p.y-53),Math.max(48,p.z+15)).normalize()
  p.addScaledVector(n,bulge)
  // Follow the forehead in profile. The centre lies just clear of the
  // nose bridge, the sides turn back towards the temples.
  if(!clipped){
   const wrap=T.MathUtils.smoothstep(p.z,72,149)
   p.z-=wrap*(9+12*T.MathUtils.smoothstep(p.y,8,92))
  }
  return p
 }
}
export const temple=lock([
 [1,193,6],[19,167,76],[39,116,120],[52,63,134],[76,20,119],[113,-2,94],[152,1,52]
],[
 [6,193,2],[81,155,24],[125,112,36],[146,68,31],[149,36,36],[153,13,39],[152,1,52]
],19,true)

export function fringe(panel,{mid,crown,dark}){
 // Underlayers shade the roots and turn around the temples.
 panel(dark,lock([
  [-1,190,2],[-94,135,65],[-139,67,68],[-144,-16,50],[-110,-90,58],[-72,-94,71]
 ],[
  [0,190,5],[-61,140,76],[-83,60,99],[-92,-10,86],[-92,-66,80],[-72,-94,71]
 ],10))
 panel(crown,lock([
  [1,191,0],[47,132,86],[80,72,90],[96,4,87],[82,-51,84],[57,-67,101]
 ],[
  [2,191,-2],[101,143,24],[126,56,43],[122,-12,55],[99,-58,74],[57,-67,101]
 ],11))
 panel(dark,lock([
  [-2,190,8],[-66,150,70],[-87,93,98],[-60,51,118],[-9,-5,138]
 ],[
  [2,190,8],[70,141,72],[81,84,98],[48,48,119],[-9,-5,138]
 ],24))
 panel(mid,temple,true)
 // Long left sweep, the shorter curved cheek lock and its split tip.
 panel(crown,lock([
  [-6,195,8],[-79,166,42],[-139,100,58],[-157,21,50],[-144,-36,60],[-113,-73,72],[-84,-83,89]
 ],[
  [-3,195,9],[-36,163,87],[-86,96,109],[-100,28,98],[-103,-21,91],[-98,-62,86],[-84,-83,89]
 ],11))
 panel(mid,lock([
  [-4,195,11],[-63,163,74],[-107,91,99],[-117,21,98],[-106,-33,98],[-81,-56,104],[-55,-61,110]
 ],[
  [-3,195,11],[-28,166,88],[-64,96,134],[-78,26,119],[-82,-13,104],[-74,-47,104],[-55,-61,110]
 ],9))
 panel(crown,lock([
  [-9,192,21],[-59,154,91],[-90,94,120],[-90,41,124],[-86,2,114],[-98,-32,102]
 ],[
  [-7,192,21],[-44,154,99],[-77,94,131],[-80,36,129],[-87,-8,112],[-98,-32,102]
 ],4))
 // A gap either side of the centre exposes the fine, low eyebrows.
 panel(crown,lock([
  [-3,196,14],[-43,161,94],[-58,111,132],[-52,58,145],[-39,12,147],[-23,-6,144],[-7,-15,141]
 ],[
  [0,196,14],[-8,162,102],[-20,108,140],[-22,55,151],[-19,16,146],[-13,-7,144],[-7,-15,141]
 ],7))
 panel(mid,lock([
  [2,195,14],[9,157,107],[27,106,141],[43,54,145],[63,27,138],[84,10,119],[105,1,99]
 ],[
  [4,195,11],[52,164,85],[68,103,117],[77,59,119],[88,28,113],[97,9,111],[105,1,99]
 ],8))
 panel(crown,lock([
  [2,196,19],[12,157,106],[16,106,146],[16,61,158],[17,14,151],[25,-7,141]
 ],[
  [4,196,16],[34,154,109],[52,104,136],[43,59,151],[30,17,151],[25,-7,141]
 ],6))
 panel(mid,lock([
  [-3,197,13],[-22,168,88],[-34,121,134],[-35,74,156],[-18,24,161],[-1,-5,152],[22,-21,140]
 ],[
  [3,197,12],[24,166,90],[28,122,133],[21,71,158],[12,23,159],[14,-3,153],[22,-21,140]
 ],8))
 panel(crown,lock([
  [-11,184,64],[-35,138,122],[-46,87,154],[-41,44,160],[-18,2,153],[4,-15,145]
 ],[
  [-10,184,64],[-26,136,127],[-29,83,158],[-21,39,166],[-10,6,158],[4,-15,145]
 ],3))
}

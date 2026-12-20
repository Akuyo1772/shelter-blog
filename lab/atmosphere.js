import {contacts} from './contact.js'
import {oldPaint} from './patina.js'
import {bedding} from './bedding.js'
import * as T from 'three'
export async function atmosphere(root,legs){
 await bedding(root,legs)
 const fabric=new T.MeshStandardMaterial({color:0xede8dc,side:T.DoubleSide,roughness:1})
 const belt=new T.MeshStandardMaterial({color:0xb79875,roughness:.93})
 const panels=[]
 for(const sign of [-1,1]){
  const g=new T.PlaneGeometry(1,1,112,36)
  const curtain=new T.Mesh(g,fabric);curtain.name='FrameLinen'
  const band=new T.Mesh(new T.CylinderGeometry(.092,.09,.057,32),belt)
  band.name='FrameBand';band.position.set(1.65+sign*1.52,1.52,-4.025)
  root.add(curtain,band)
  const rest=curtain.userData.rest=new Float32Array(g.attributes.position.array.length)
  panels.push(t=>{
   const release=T.MathUtils.smoothstep(t,0,.24)
   const pos=g.attributes.position,uv=g.attributes.uv
   for(let i=0;i<pos.count;i++){
    const u=uv.getX(i)-.5,v=(uv.getY(i)-.5)*1.54
    const gather=Math.exp(-((v+.24)**2)*22)*(1-release)
    const spread=T.MathUtils.smoothstep(t,.12+.07*(.77-v),1)
    const open=1.65+sign*(1.463+.06*gather)+.42*u*(1-.68*gather)
    const closed=1.65+sign*.811+1.67*u
    const folds=Math.sin(36*u+.73*v+.42*Math.sin(12*u+v))
    pos.setXYZ(i,T.MathUtils.lerp(open,closed,spread),1.76+v+.009*Math.sin(39*u),
     -4.025+.045*folds*(1-.7*gather)+.038*Math.cos(v*4)*(1-spread)-spread*(.031+sign*.008))
   }
   rest.set(pos.array)
   pos.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere()
   band.visible=release<1;band.scale.setScalar(1-release)
  })
 }
 const slide=t=>panels.forEach(update=>update(t))
 slide(0)
 contacts(root)
 return slide

}

// Window light reaches the room from above the sill.
export function daylight(scene,root,renderer,sun,walls){
 renderer.shadowMap.enabled=true;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true
 renderer.shadowMap.type=T.PCFSoftShadowMap
 sun.target.position.set(1.7,.65,-2)
 scene.add(sun.target)
 sun.castShadow=true
 Object.assign(sun.shadow.camera,{left:-2.7,right:2.7,bottom:-2.4,top:2.4,near:.2,far:10})
 sun.shadow.mapSize.set(1536,1536)
 sun.shadow.bias=-.00022;sun.shadow.normalBias=.003
 root.traverse(o=>{
 if(!o.isMesh||o.name==='Forest'||!o.material.depthWrite)return
 o.receiveShadow=true
 o.castShadow=!/^(Wall|Ceiling|Top|Sill|Frame|Skirt|Floor|Plank|Curtain|BlanketFold)/.test(o.name)
 })
 oldPaint(root,walls)
}

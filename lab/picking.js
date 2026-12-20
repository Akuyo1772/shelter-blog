import {pause} from './loading.js'
import * as T from 'three'

// Adjacent triangles in the procedural meshes follow a lock, sleeve or
// strip of cloth. Keep their original order and let Three test only strips
// reached by the ray. Nothing is simplified, including on the book edges.
const size=128*3
const cache=new WeakMap()
const local=new T.Ray(),inv=new T.Matrix4(),box=new T.Box3(),point=new T.Vector3()
function partition(geo){
 const p=geo.attributes.position,idx=geo.index
 const n=idx?.count??p.count
 const morph=geo.morphAttributes.position||[]
 const blocks=[]
 for(let start=0;start<n;start+=size){
  const end=Math.min(n,start+size),bounds=new T.Box3()
  const deltas=morph.map(()=>new T.Vector3())
  // A grid cell repeats its neighbours' vertices. Bound the continuous
  // vertex span once when it is cheaper than chasing every triangle.
  let lo=Infinity,hi=-1
  if(idx)for(let j=start;j<end;j++){
   const v=idx.getX(j)
   lo=Math.min(lo,v);hi=Math.max(hi,v)
  }
  const span=idx&&hi-lo<end-start
  for(let j=span?lo:start;j<(span?hi+1:end);j++){
   const i=idx&&!span?idx.getX(j):j
   bounds.expandByPoint(point.fromBufferAttribute(p,i))
   for(let k=0;k<morph.length;k++){
    const m=morph[k],d=deltas[k],rel=geo.morphTargetsRelative
    d.x=Math.max(d.x,Math.abs(m.getX(i)-(rel?0:point.x)))
    d.y=Math.max(d.y,Math.abs(m.getY(i)-(rel?0:point.y)))
    d.z=Math.max(d.z,Math.abs(m.getZ(i)-(rel?0:point.z)))
   }
  }
  blocks.push({bounds,deltas,start,end})
 }
 const info={version:p.version,index:idx,blocks}
 cache.set(geo,info)
 return info
}

function strips(ray,hits){
 const geo=this.geometry
 local.copy(ray.ray).applyMatrix4(inv.copy(this.matrixWorld).invert())
 if(!geo.boundingSphere)geo.computeBoundingSphere()
 if(!local.intersectsSphere(geo.boundingSphere))return
 let info=cache.get(geo)
 if(info?.version!==geo.attributes.position.version||info.index!==geo.index)info=partition(geo)
 const {start,count}=geo.drawRange
 try{
  for(const block of info.blocks){
   box.copy(block.bounds)
   for(let i=0;i<block.deltas.length;i++){
    // Eyelids and sleeves can use negative or simultaneous weights.
    const weight=Math.abs(this.morphTargetInfluences[i])
    box.min.addScaledVector(block.deltas[i],-weight)
    box.max.addScaledVector(block.deltas[i],weight)
   }
   if(!local.intersectsBox(box))continue
   const a=Math.max(start,block.start),b=Math.min(start+count,block.end)
   if(b<=a)continue
   geo.setDrawRange(a,b-a)
   T.Mesh.prototype.raycast.call(this,ray,hits)
  }
 }finally{geo.setDrawRange(start,count)}
}

export function pickTargets(root){
 const targets=[]
 root.traverse(o=>{
  // The glass in front of the entire valley has the same action as
  // every branch behind it. No need to visit thousands of instances.
  if(!o.isMesh||o.name==='Forest')return
  const g=o.geometry
  if(o.raycast===T.Mesh.prototype.raycast&&(g.index?.count??g.attributes.position.count)>size*8)
   o.raycast=strips
  targets.push(o)
 })
 return targets
}

// Prime the expensive, rigidly indexed surfaces while GPU programs link.
// Dynamic fabric is rebuilt on demand, as is any changed level of detail.
export async function primePicking(targets){
 await pause()
 let start=performance.now()
 for(const {geometry:g,raycast} of targets){
  if(raycast!==strips||!g.morphAttributes.position||cache.has(g))continue
  partition(g)
  if(performance.now()-start>7){await pause();start=performance.now()}
 }
}

import {lockIndex} from './tresses.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// These fixtures never move relative to the room. Group by both surface
// and interaction name. The radio knobs and every pick-up remain separate.
export function batchFixtures(root){
 const groups=new Map()
 const fixed=/^(FrameDetail|Lamp|DeskDetail|Plank|Vase|Rail|BlanketEdge|PillowPiping|BlanketSeam|Radio)$/
 root.updateWorldMatrix(true,true)
 const inverse=root.matrixWorld.clone().invert()
 root.traverse(o=>{
  if(!o.isMesh||!fixed.test(o.name)||o.children.length||o.userData.moves||o.material.transparent)return
  const g=o.geometry
  const key=[o.name,o.material.id,!!g.index,...Object.keys(g.attributes).sort()].join('/')
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(o)
 })
 for(const parts of groups.values()){
  if(parts.length<2)continue
  const base=parts[0]
  const combined=mergeGeometries(parts.map(o=>new T.BufferGeometry().copy(o.geometry).applyMatrix4(
   new T.Matrix4().multiplyMatrices(inverse,o.matrixWorld))))
  if(!combined)continue
  const mesh=new T.Mesh(combined,base.material)
  mesh.name=base.name;mesh.castShadow=base.castShadow;mesh.receiveShadow=base.receiveShadow
  for(const o of parts)o.removeFromParent()
  root.add(mesh)
 }
}

// Cull bunches of leaves, keeping their original draw order and colours.
// Every cedar has 24 rings of five boughs, every autumn twig nine leaves.
// Only rebuild instance buffers if the set of visible bunches changes.
function clusters(mesh){
 const {size,sway}=mesh.userData.clusters
 const {instanceMatrix:matrices,instanceColor:colours}=mesh
 const transforms=matrices.array.slice(0,16*mesh.count)
 const tints=colours.array.slice(0,3*mesh.count)
 const groups=[],transform=new T.Matrix4(),leaf=new T.Box3()
 mesh.geometry.computeBoundingBox()
 for(let start=0;start<mesh.count;start+=size){
  const end=Math.min(start+size,mesh.count),bounds=new T.Box3()
  for(let i=start;i<end;i++){
   mesh.getMatrixAt(i,transform)
   bounds.union(leaf.copy(mesh.geometry.boundingBox).applyMatrix4(transform))
  }
  bounds.expandByScalar(sway)
  groups.push({start,end,bounds,visible:true})
 }
 // The normal InstancedMesh sphere could be cached for just the first
 // visible subset. The per-bunch test below fully replaces that sphere.
 mesh.frustumCulled=false
 return (frustum,eye,windowBox)=>{
  const near=eye.z-windowBox.max.z
  const {min,max}=windowBox
  const inside=near>0&&eye.x>=min.x&&eye.x<=max.x&&eye.y>=min.y&&eye.y<=max.y
  let changed=false
  for(const group of groups){
   const b=group.bounds
   // All visit positions are inside the outline of the sash. The cone
   // through it is widest at the far side of the cluster.
   const f=(eye.z-b.min.z)/near
   const visible=frustum.intersectsBox(b)&&(!inside||(
    b.max.x>=eye.x+(min.x-eye.x)*f&&b.min.x<=eye.x+(max.x-eye.x)*f&&
    b.max.y>=eye.y+(min.y-eye.y)*f&&b.min.y<=eye.y+(max.y-eye.y)*f))
   if(visible!==group.visible){group.visible=visible;changed=true}
  }
  if(!changed)return
  let count=0
  for(const {start,end,visible} of groups){
   if(!visible)continue
   matrices.array.set(transforms.subarray(16*start,16*end),16*count)
   colours.array.set(tints.subarray(3*start,3*end),3*count)
   count+=end-start
  }
  mesh.count=count
  for(const attr of [matrices,colours]){
   attr.clearUpdateRanges()
   if(count)attr.addUpdateRange(0,count*attr.itemSize)
   attr.needsUpdate=true
  }
 }
}

// Use alternate indices only under sustained load or in energy saver.
// Keep every lock, its cross section, both endpoints, normals and morphs.
// The full-resolution positions remain shared and are never rebuilt.
function lighterHair(head){
 const hair=head.children.find(o=>o.geometry?.userData.locks)
 const geo=hair.geometry,full=geo.index
 const grids=geo.userData.locks
 let low
 return limited=>geo.setIndex(limited?(low??=lockIndex(grids,2)):full)
}

// Only the window opens onto the forest. Its bounds include the full
// reveal. Test the real camera matrix, including mobile and book offsets.
export function visibility(root,head,door,quality){
 const detail=lighterHair(head)
 const windowBox=new T.Box3(new T.Vector3(0,.94,-4.24),new T.Vector3(3.3,2.38,-4.18))
 const forest=[],behind=[head.parent,head.userData.legs]
 root.traverse(o=>{if(o.name==='Forest'&&o.isMesh)forest.push(o)})
 const cull=forest.filter(o=>o.userData.clusters).map(clusters)
 const frustum=new T.Frustum(),matrix=new T.Matrix4(),previous=new T.Matrix4()
 return (renderer,scene,cam,closed)=>{
  detail(quality.limited)
  cam.updateMatrixWorld()
  matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
  if(!matrix.equals(previous)){
   previous.copy(matrix)
   frustum.setFromProjectionMatrix(matrix)
   const sky=frustum.intersectsBox(windowBox)
   for(const o of forest)o.visible=sky
   if(sky)for(const update of cull)update(frustum,cam.position,windowBox)
  }
  // Only the fixed door position is fully occluded, including when the
  // visitor looks around. Keep the complete figure for every shadow pass.
  const screened=closed&&!renderer.shadowMap.needsUpdate&&cam.position.distanceToSquared(door.position)<1e-10
  if(!screened){renderer.render(scene,cam);return}
  const hidden=behind.filter(o=>o.visible)
  for(const o of hidden)o.visible=false
  try{renderer.render(scene,cam)}finally{for(const o of hidden)o.visible=true}
 }
}

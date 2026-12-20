// Runs from an embedded blob, including under file://. Transfer the large
// numeric arrays by ownership, not by cloning an Object3D or serialising JSON.
import * as T from 'three'
import {rest} from './greeting.cjs'
import {locks} from './tresses.js'
import {gripFrame,handSkin} from './hand.js'
import {paintWalls} from './patina.js'
import {paintValley} from './grove.js'

function figure(transfer){
 function attribute({array,itemSize}){
  transfer.push(array.buffer)
  return {array,itemSize}
 }
 function pack(g){
  const entries=Object.entries(g.attributes).map(([key,a])=>[key,attribute(a)])
  const morphs=Object.entries(g.morphAttributes).map(([key,list])=>[key,list.map(attribute)])
  g.computeBoundingSphere()
  return {entries,morphs,index:attribute(g.index),relative:g.morphTargetsRelative,
    sphere:g.boundingSphere,userData:g.userData}
 }
 const hair=pack(locks(new T.Quaternion().setFromEuler(new T.Euler(...rest))))
 const hands={}
 for(const d of [-1,1]){
  const {centre,axis}=gripFrame(d)
  const {geo,paths}=handSkin(d,centre,axis)
  hands[d]={geo:pack(geo),paths:paths.map(curve=>curve.points)}
 }
 return {hair,hands}
}
function paint(transfer){
 const make=()=>new OffscreenCanvas(1,1)
 function bitmap(layer){
  layer.canvas=layer.canvas.transferToImageBitmap()
  transfer.push(layer.canvas)
  return layer
 }
 return {valley:paintValley(make).map(bitmap),walls:paintWalls(make).map(bitmap)}
}
self.onmessage=({data})=>{
 const transfer=[]
 self.postMessage(data==='paint'?paint(transfer):figure(transfer),transfer)
}

import {pause} from './loading.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import * as T from 'three'

// One atlas for cloth bindings, pasted library labels and gilded spines.
export async function library(root,books,articles){
 const canvas=document.createElement('canvas')
 const W=128,H=512,cols=12,rows=Math.ceil(books.length/cols)
 canvas.width=W*cols;canvas.height=H*rows
 const c=canvas.getContext('2d')
 const palette=['#474656','#814940','#57696b','#75624b','#904f44','#9d895f','#536054','#555771','#927565','#657680']
 let seed=102
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 const atlas=new T.CanvasTexture(canvas);atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=8
 const material=new T.MeshStandardMaterial({map:atlas,roughness:.88,side:T.DoubleSide})
 const paper=new T.MeshStandardMaterial({color:0xd3bf96,roughness:1})
 // Keep article books separate for picking. Bindings without posts share
 // one draw call per material, including the curved textured spines.
 const batches=new Map()
 const sides=new Map()
 const edges=new T.BoxGeometry(1,1,1)
 for(const [slot,o] of books.entries()){
 if(slot&&slot%24===0)await pause()
 const index=(slot+books.length-31)%books.length
 const article=articles[index]
 const box=new T.Box3().setFromObject(o),h=box.max.y-box.min.y
 const z=o.position.z,base=box.min.y,depth=.19+rand()*.023,w=article ? .062:.05+rand()*.014
 const front=.278+(article ? .048:rand()*.026-.013)
 const col=slot%cols,row=Math.floor(slot/cols)
 const paint=article?(article.spine||['#b35b40','#316778','#a17437'][index%3]):palette[Math.floor(rand()*palette.length)]
 c.save();c.translate(col*W,row*H)
 c.fillStyle=paint;c.fillRect(0,0,W,H)
 const light=c.createLinearGradient(0,0,W,0)
 for(const [stop,color] of [[0,'#110e1996'],[.12,'#2c1a2225'],[.33,'#ffe9bc20'],[.82,'#34231b20'],[1,'#20121b80']])light.addColorStop(stop,color)
 c.fillStyle=light;c.fillRect(0,0,W,H)
 for(let i=0;i<1600;i++){
 c.fillStyle=i%2?'#ffe4ba21':'#1b141a1d'
 c.fillRect(rand()*125,rand()*509,1+rand()*3,1+rand()*3)
 }
 const gilt=article?'#ffdfa1':'#d6b885'
 c.fillStyle=c.strokeStyle=gilt;c.textAlign='center'
 const style=slot%5
 for(const y of [24,480]){
 c.fillRect(10,y,108,article?5:2)
 if(style%2===0||article)c.fillRect(10,y+7,108,2)
 }
 if(article){
 c.font='bold 38px "Songti SC",serif'
 const title=Array.from(article.title)
 if(title.length>18)title.splice(17,Infinity,'…')
 const step=Math.min(43,315/title.length)
 c.save();c.translate(64,196);c.scale(Math.min(step/38,1),Math.min(step/38,1))
 title.forEach((ch,i)=>c.fillText(ch,0,(i-(title.length-1)/2)*Math.max(38,step)+11))
 c.restore()
 c.fillStyle='#efdcba';c.fillRect(21,381,86,70)
 c.fillStyle='#513937';c.font='bold 34px Georgia';c.fillText(String(index+1).padStart(2,'0'),64,426)
 }else{
 if(style===0||style===3){
 c.strokeRect(26,67,76,131)
 c.font='italic 29px Georgia';c.fillText('Vol.',64,116)
 c.font='32px Georgia';c.fillText(String(1+slot%12),64,164)
 }else{
 c.save();c.translate(64,112);c.rotate(.785);c.strokeRect(-16,-16,32,32);c.fillRect(-6,-6,12,12);c.restore()
 }
 if(style!==1){
 c.fillStyle='#e0d4b9';c.fillRect(8,366,112,77)
 c.fillStyle='#63503e';c.font='24px Georgia'
 c.fillText('A · '+String(slot+1).padStart(2,'0'),64,399)
 c.fillRect(30,409,68,2);c.font='18px Georgia';c.fillText(String(1948+slot%21),64,431)
 }
 }
 c.restore()
 const group=new T.Group()
 group.position.set(front,base,z);group.rotation.y=article?0:(rand()-.5)*.038
 root.add(group)
 function mount(geo,mat,x,y,d){
 const m=new T.Mesh(geo,mat);m.name='BookBinding'
 if(article)m.userData.post=index
 group.add(m);m.position.set(x,y,d);return m
 }
 if(!sides.has(paint))sides.set(paint,new T.MeshStandardMaterial({color:paint}))
 const side=sides.get(paint)
 mount(edges,paper,-depth/2,h/2,0).scale.set(depth-.008,h-.008,w-.01)
 for(const d of [-1,1])mount(edges,side,-depth/2,h/2,d*(w-.004)/2).scale.set(depth,h,.004)
 const geo=new T.PlaneGeometry(1,1,12,2),{position,uv}=geo.attributes
 for(let i=0;i<position.count;i++){
 const u=uv.getX(i),v=uv.getY(i)
 position.setXYZ(i,.009*Math.sin(Math.PI*u),v*h,(.5-u)*w)
 uv.setXY(i,(col+.01+.98*u)/cols,1-(row+.004+.992*(1-v))/rows)
 }
 geo.computeVertexNormals();mount(geo,material,0,0,0)
 if(article)group.userData.pickup={kind:'shelf',index,width:depth,height:h,thickness:w,paint}
 if(!article){
 group.updateMatrix()
 for(const part of group.children){
 part.updateMatrix()
 const geo=part.geometry.clone().applyMatrix4(part.matrix).applyMatrix4(group.matrix)
 if(!batches.has(part.material))batches.set(part.material,[])
 batches.get(part.material).push(geo)
 }
 group.removeFromParent()
 }
 o.removeFromParent()
 }
 for(const [mat,geometries] of batches){
 const obj=new T.Mesh(mergeGeometries(geometries),mat)
 obj.name='BookBinding';root.add(obj)
 }
}

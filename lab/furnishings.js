import {pause} from './loading.js'
import {library} from './library.js'
import {wardScreen} from './screen.js'
import * as T from 'three'
export async function furnish(root,articles){
 const curtains=[],books=[],desks=[]
 root.traverse(o=>{
  if(!o.isMesh)return
  if(o.name.startsWith('Curtain'))curtains.push([o,o.position.x])
  if(o.name.startsWith('Book'))books.push(o)
  if(o.name.startsWith('Manuscript'))desks.push(o)
 })
 books.sort((a,b)=>b.position.y-a.position.y||b.position.z-a.position.z)
 const mat=color=>new T.MeshStandardMaterial({color})
 const cube=new T.BoxGeometry()
 function box(x,y,z,w,h,d,color){
  const o=new T.Mesh(cube,mat(color));o.scale.set(w,h,d);o.position.set(x,y,z);root.add(o);return o
 }
 await library(root,books,articles)
 await pause()
 desks.forEach(o=>o.removeFromParent())
 articles.map((a,i)=>({...a,i})).filter(a=>a.featured)
 .sort((a,b)=>(b.deskAt||0)-(a.deskAt||0)).slice(0,3).forEach(({i},j)=>{
  const [x,z,angle,h]=[[.957,-3.78,-.19,.014],[1.238,-3.895,.118,.018],[1.429,-3.79,-.12,.012]][j]
  const pile=new T.Group()
  pile.name='ManuscriptPile'
  pile.userData.pickup={kind:'desk',index:i,width:.22,height:.32,thickness:h}
  pile.position.set(x,.741,z);pile.rotation.y=angle
  // Rest the left edge on the next stack and the right on the desk.
  if(j===2){pile.rotation.z=-.126;pile.position.y=.7555}
  root.add(pile)
  const paper=box(0,h/2,0,.22,h,.32,0xeee4cd)
  pile.add(paper)
  for(let k=0;k<3;k++){
   const leaf=box(.004*Math.sin(j+k),h*k/3+.0006,.005*Math.cos(k),.222,.001,.32,0xe7dac0)
   leaf.rotation.y=(k-1)*.039;leaf.userData.post=i;pile.add(leaf)
  }
  paper.userData.post=i
  const canvas=document.createElement('canvas');canvas.width=440;canvas.height=640
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#f4ebd6';ctx.fillRect(0,0,440,640)
  ctx.strokeStyle='#ba9879';ctx.strokeRect(24,24,392,592)
  ctx.fillStyle=articles[i].spine||['#85483d','#345861','#745327'][j]
  ctx.fillRect(44,0,44,120);ctx.fillStyle='white';ctx.font='26px Georgia';ctx.fillText('0'+(j+1),52,90)
  ctx.fillStyle='#463e36';ctx.font='bold 40px "Songti SC",serif'
  const title=Array.from(articles[i].title.replace(/\s+/g,' '))
  if(title.length>24)title.splice(23,Infinity,'…')
  for(const [l,line] of title.join('').match(/.{1,6}/gu).entries())ctx.fillText(line,48,230+l*54,350)
  ctx.font='23px serif';ctx.fillText(articles[i].category+'   /   '+articles[i].date,48,550,350)
  ctx.fillRect(48,470,60,3)
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
  const cover=new T.Mesh(new T.PlaneGeometry(.219,.319),new T.MeshStandardMaterial({map}))
  cover.position.copy(paper.position);cover.position.y=h+.0004;cover.rotation.x=-Math.PI/2
  cover.userData.post=i;pile.add(cover)
 })
 return wardScreen(root,curtains)
}

import * as T from 'three'
export function keepsake(root){
 const c=document.createElement('canvas');c.width=480;c.height=620
 const g=c.getContext('2d')
 g.fillStyle='#e6d8bd';g.fillRect(0,0,480,620)
 g.strokeStyle='#a09076';g.lineWidth=2;g.strokeRect(25,25,430,570)
 g.fillStyle='#967545';g.font='18px Georgia';g.fillText('CORVUS    /    NO. 07',54,74)
 g.strokeStyle='#473f40';g.lineWidth=5
 function path(d,color){
 const p=new Path2D(d)
 if(color){g.fillStyle=color;g.fill(p)}else g.stroke(p)
 }
 path('M34 499 Q218 452 448 478 M333 470 L383 426 L418 417 M382 426 L391 404')
 path('M246 382 L265 426 L248 468 L231 478 M285 381 L302 428 L285 464 L312 470')
 path('M59 462 Q151 337 214 266 Q244 241 266 192 Q297 148 349 196 L423 228 L345 231 Q333 269 342 324 Q334 409 230 401 L173 400 L80 476Z','#373741')
 path('M91 439 Q213 250 273 270 Q322 342 91 439','#565464')
 g.strokeStyle='#928880';g.lineWidth=2
 for(let i=0;i<6;i++)path('M'+(152+i*16)+' '+(381-i*9)+' q42 -13 65 -52')
 path('M353 220 L398 226')
 g.beginPath();g.arc(321,205,5,0,7);g.fillStyle='#ede2b9';g.fill()
 path('M266 157 L253 113 L286 137 L302 97 L319 140 L352 119 L338 162Z','#b48a49')
 g.font='italic 26px Georgia';g.fillStyle='#433b3a';g.fillText('Yuyu',326,558)
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8
 const picture=new T.Mesh(new T.PlaneGeometry(.237,.306),new T.MeshStandardMaterial({map:tex}))
 picture.position.set(3.292,1.292,-2.951);picture.rotation.y=-Math.PI/2;picture.rotateZ(-.062)
 picture.name='Crow';root.add(picture)
 const tape=new T.Mesh(new T.PlaneGeometry(.098,.028),new T.MeshStandardMaterial({color:0xb18c58,opacity:.65,transparent:true}))
 tape.position.set(0,.15,.001);tape.rotation.z=.11;tape.name='Crow';picture.add(tape)
}

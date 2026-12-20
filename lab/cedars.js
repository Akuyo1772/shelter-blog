import * as T from 'three'

// A branch is shared by the concentric whorls of each conifer. The forked
// silhouette is drawn only once. Each instance has its own pitch and tint.
export function cedars(root){
 let seed=187
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=256
 const g=canvas.getContext('2d')
 function bough(x,y,length,angle,level){
 const dx=length*Math.cos(angle),dy=length*Math.sin(angle)
 const endX=x+dx,endY=y+dy
 g.lineWidth=[4,6,8,10][level];g.lineCap='round'
 g.strokeStyle=['#dcded1','#acb2aa','#889293','#5c676a'][level]
 g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+dx*.56,y+dy*.7+3,endX,endY);g.stroke()
 if(!level)return
 const n=level===3?24:level===2?11:6
 for(let i=0;i<n;i++){
 const t=(i+rand()*.4)/n
 const l=(level===3 ? .21:level===2 ? .41:.55)*length*(1-.62*t)*(.66+.6*rand())
 bough(x+dx*t,y+dy*t,l,angle+(i%2?1:-1)*(.48+.83*rand()),level-1)
 }
 }
 bough(5,130,490,-.02,3)
 // Pad transparent pixels for clean mipmaps on the distant branches.
 const pixels=g.getImageData(0,0,512,256)
 for(let i=0;i<pixels.data.length;i+=4){
 if(pixels.data[i+3]<8)pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=214
 }
 g.putImageData(pixels,0,0)
 const blurred=document.createElement('canvas')
 blurred.width=256;blurred.height=128
 const ctx=blurred.getContext('2d');ctx.filter='blur(1.2px)';ctx.drawImage(canvas,0,0,256,128)
 const tex=new T.CanvasTexture(blurred);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 const needle=new T.PlaneGeometry(1,.5,5,1)
 const position=needle.attributes.position
 for(let i=0;i<position.count;i++){
 const t=position.getX(i)+.5
 position.setXYZ(i,t,position.getY(i)-.19*Math.sin(t*2.49),.09*Math.sin(3*t))
 }
 const leaves=new T.InstancedMesh(needle,new T.MeshBasicMaterial({map:tex,side:T.DoubleSide,alphaTest:.32}),8000)
 const trunks=new T.InstancedMesh(new T.CylinderGeometry(.001,.016,1,7),new T.MeshBasicMaterial(),60)
 const dummy=new T.Object3D()
 let k=0,n=0
 for(let row=0;row<2;row++){
 const z=row===0?-10:-6.8
 for(let i=-13;i<=13;i++){
 const x=i*(row===0?1.32:.86)+rand()*.48
 const depth=z-rand()*1.2
 const top=(row===0?3.5:2.45)+rand()*(row===0?2.2:1.5)-.71*Math.cos(.91*x)
 const height=top+1.65
 const mist=new T.Color(row===0?0xa4b5b3:0x8ba7a4)
 const tint=new T.Color(row===0?0x567577:0x385853).lerp(mist,rand()*.4)
 dummy.position.set(x,top-height*.5,depth);dummy.scale.set(height*.59,height,height*.59);dummy.rotation.set(0,0,0);dummy.updateMatrix()
 trunks.setMatrixAt(n,dummy.matrix);trunks.setColorAt(n++,tint)
 const radius=height*(.146+rand()*.083)
 const phase=rand()*6.28
 for(let j=0;j<24;j++){
 const f=(j+.35)/25,level=top-f*height*.84
 for(let r=0;r<5;r++){
 const angle=phase+j*1.32+r*1.256+rand()*.35
 const width=radius*f**.56*(.8+.46*rand())
 dummy.position.set(x,level+width*rand()*.17,depth)
 dummy.rotation.set(.18+rand()*.96,angle,.19-f*.53+rand()*.23,'YZX')
 dummy.scale.set(width,width*(1.19+rand()*.67),width)
 dummy.updateMatrix()
 leaves.setMatrixAt(k,dummy.matrix)
 leaves.setColorAt(k++,tint.clone().lerp(mist,.44*(1-f)+.2*rand()).multiplyScalar(1+rand()*.45))
 }
 }
 }
 }
 trunks.count=n;leaves.count=k
 trunks.name=leaves.name='Forest'
 leaves.userData.clusters={size:120,sway:0}
 root.add(trunks,leaves)
}

const {gzipSync}=require('node:zlib')
const {createHash}=require('node:crypto')
const fs=require('fs')
const path=require('node:path')
const {published}=require('./posts.cjs')
const read=(file,encoding)=>fs.readFileSync(path.join(__dirname,file),encoding)
function createBuilder(){
const bundle=entry=>require('esbuild').buildSync({absWorkingDir:__dirname,tsconfig:'tsconfig.json',entryPoints:[entry],bundle:true,minify:true,write:false}).outputFiles[0].text
const script=bundle('room.js')
const maker=gzipSync(bundle('prepare.worker.js'),{level:9}).toString('base64')
const voices='voice/'
const hashes=require('./assets/takes.json')
const cues=JSON.parse(read(voices+'lines.json','utf8')).map(([ja,zh],i)=>{
 const wav=read(voices+'take'+i+'.wav')
 const frames=[]
 for(let start=44;start<wav.length;start+=1920){
  let energy=0
  for(let j=start;j<Math.min(wav.length,start+1920);j+=2)energy+=wav.readInt16LE(j)**2
  frames.push(Math.min(100,Math.round(Math.sqrt(energy/960)/57)))
 }
 // Keep the speech envelope tied to the master. Never play a stale take.
 const mp3='assets/take'+i+'.mp3'
 const current=hashes[i]===createHash('sha256').update(wav).digest('hex')&&fs.existsSync(path.join(__dirname,mp3))
 const src=current?'data:audio/mpeg;base64,'+read(mp3,'base64'):'data:audio/wav;base64,'+wav.toString('base64')
 return [ja,zh,src,frames]
})
const model=gzipSync(read('ward.glb'),{level:9}).toString('base64')
const css=read('visit.css','utf8')
 .replace('GATE_WIDE','data:image/webp;base64,'+read('assets/gate.webp','base64'))
 .replace('GATE_TALL','data:image/webp;base64,'+read('assets/phone.webp','base64'))
 .replace('SEAT_WIDE','data:image/webp;base64,'+read('assets/chair.webp','base64'))
 .replace('SEAT_TALL','data:image/webp;base64,'+read('assets/portrait.webp','base64'))
const literal=v=>JSON.stringify(v).replaceAll('<','\\u003c')
const start=read('shell.html','utf8').replace('</style>',css+'</style>')+
 read('visit.html','utf8')+'<script>const articles='
const end=';const cues='+literal(cues)+
 ';const maker="'+maker+'";const model="'+model+'";'+script.replace(/<\/script/gi,'<\\/script')+'</script>'
return posts=>start+literal(posts)+end
}
module.exports={createBuilder}
if(require.main===module){
 const posts=published(path.resolve(__dirname,'../src/content/posts'))
 const html=createBuilder()(posts)
 const temp=path.join(__dirname,'.index-'+process.pid+'.tmp')
 fs.writeFileSync(temp,html,{flag:'wx'})
 fs.renameSync(temp,path.join(__dirname,'index.html'))
}

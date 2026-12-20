// Optional refresh after changing voice takes or the courtyard.
// Run from lab. Normal offline builds just read assets/ and require no codecs.
// node pack-assets.cjs wide-gate.png tall-gate.png wide-seat.png tall-seat.png
const fs=require('node:fs'),{execFileSync}=require('node:child_process')
const {createHash}=require('node:crypto')
const dest='assets/',voices='voice/'
fs.mkdirSync(dest,{recursive:true})
for(const [i,name] of ['gate','phone','chair','portrait'].entries()){
 const input=process.argv[i+2]
 if(input)execFileSync(process.env.CWEBP||'cwebp',['-quiet','-q',['87','87','83','85'][i],input,'-o',dest+name+'.webp'])
}
const hashes=JSON.parse(fs.readFileSync(voices+'lines.json','utf8')).map((_,i)=>{
 const input=voices+'take'+i+'.wav'
 execFileSync(process.env.FFMPEG||'ffmpeg',['-v','error','-y','-i',input,'-map_metadata','-1','-codec:a','libmp3lame','-b:a','96k',dest+'take'+i+'.mp3'])
 return createHash('sha256').update(fs.readFileSync(input)).digest('hex')
})
fs.writeFileSync(dest+'takes.json',JSON.stringify(hashes,null,2)+'\n')

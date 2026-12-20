import {build} from 'esbuild'
import {compile} from 'svelte/compiler'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import path from 'node:path'

const dir=fileURLToPath(new URL('.',import.meta.url))
export async function buildStudio(){
 const result=await build({
  absWorkingDir:dir,
  entryPoints:['src/app.js'],outdir:'dist',bundle:true,minify:true,
  format:'esm',target:'es2022',conditions:['svelte','browser'],
  assetNames:'fonts/[name]-[hash]',
  loader:{'.woff2':'file','.woff':'file','.ttf':'file'},
  plugins:[{name:'svelte',setup(plugin){
   plugin.onLoad({filter:/\.svelte$/},async({path:filename})=>{
    const src=await readFile(filename,'utf8')
    const {js,warnings}=compile(src,{filename,generate:'client',css:'injected',dev:false})
    for(const w of warnings)console.warn(path.basename(filename)+':'+w.start?.line,w.code,w.message.split('\n')[0])
    return {contents:js.code,loader:'js',resolveDir:path.dirname(filename)}
   })
  }}],
  logLevel:'silent'
 }).catch(e=>{
  for(const issue of e.errors??[])console.error(issue.detail?.frame??issue.text)
  throw e
 })
 await mkdir(path.join(dir,'dist'),{recursive:true})
 await writeFile(path.join(dir,'dist/index.html'),await readFile(path.join(dir,'src/index.html')))
 return result
}
if(process.argv[1]===fileURLToPath(import.meta.url))await buildStudio()

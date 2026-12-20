// Render code and maths at build time. The offline reader only needs
// HTML, CSS and native MathML, including when WebGL is unavailable.
const highlight = require('highlight.js/lib/common')
const katex = require('katex')
const md = require('markdown-it')({
 highlight(source,lang){
  if(!lang||!highlight.getLanguage(lang))return ''
  return highlight.highlight(source,{language:lang,ignoreIllegals:true}).value
 }
})
md.inline.ruler.before('escape','formula',(state,silent)=>{
 const src=state.src,start=state.pos
 if(src[start]!=='$')return false
 const delimiter=src[start+1]==='$'?'$$':'$'
 const from=start+delimiter.length
 if(delimiter==='$'&&/\s/.test(src[from]))return false
 let end=src.indexOf(delimiter,from)
 while(end!==-1&&src[end-1]==='\\')end=src.indexOf(delimiter,end+1)
 if(end<=from||end+delimiter.length>state.posMax)return false
 if(delimiter==='$'&&(/\s/.test(src[end-1])||/\d/.test(src[end+1])))return false
 if(!silent){
  const token=state.push('formula','math',0)
  token.content=src.slice(from,end)
  token.markup=delimiter
 }
 state.pos=end+delimiter.length
 return true
})
md.renderer.rules.formula=(tokens,i)=>{
 const token=tokens[i]
 return katex.renderToString(token.content,{
  displayMode:token.markup==='$$',output:'mathml',throwOnError:false,trust:false
 })
}
const image=md.renderer.rules.image
md.renderer.rules.image=(tokens,i,options,env,renderer)=>{
 const token=tokens[i]
 if(env.resolve)token.attrSet('src',env.resolve(token.attrGet('src')))
 token.attrSet('loading','lazy')
 token.attrSet('referrerpolicy','no-referrer')
 return image(tokens,i,options,env,renderer)
}
module.exports=md

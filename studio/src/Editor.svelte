<script>
 import {onMount,tick} from 'svelte'
 import {Editor} from '@tiptap/core'
 import StarterKit from '@tiptap/starter-kit'
 import Image from '@tiptap/extension-image'
 import {TableKit} from '@tiptap/extension-table'
 import Mathematics from '@tiptap/extension-mathematics'
 import {Markdown} from '@tiptap/markdown'
 import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight'
 import {common,createLowlight} from 'lowlight'
 import {Bold,Italic,Strikethrough,Quote,Link2,ImagePlus,Table2,Code,CodeXml,Undo2,Redo2,ChevronDown,List,ListOrdered,ListTree,Sigma,Maximize2,Minimize2,PenLine} from 'lucide'
 import Icon from './Icon.svelte'
 import Modal from './Modal.svelte'
 import {charCount,upload,articleName} from './client.js'
 import {panorama} from './forest.js'

 let {doc,change,alert,cover,focus,toggleFocus,busy,loadFiles,uploadState,showArt}=$props()
 let mount,source=$state(),title,images
 let editor=$state.raw(null),mode=$state('rich'),version=$state(0),lastSource='',lastRich=''
 let popup=$state(''),input=$state(''),formulaBlock=$state(false),formulaPos=$state(null)
 let waiting=$state(false),destroyed=false,outline=$state(false)
 const art=$derived(doc.file==='camera.md'?3:doc.file==='blue.md'?1:0)
 const words=$derived(charCount(doc.body))
 const toolbar=[
  ['bold','加粗',Bold,'toggleBold'],['italic','斜体',Italic,'toggleItalic'],
  ['strike','删除线',Strikethrough,'toggleStrike'],null,
  ['bulletList','无序列表',List,'toggleBulletList'],['orderedList','有序列表',ListOrdered,'toggleOrderedList'],
  ['blockquote','引用',Quote,'toggleBlockquote'],['code','行内代码',Code,'toggleCode'],['codeBlock','代码块',CodeXml,'toggleCodeBlock'],null,
  ['link','链接',Link2],['image','插入图片',ImagePlus],['table','插入表格',Table2],['math','公式',Sigma]
 ]
 const sections=$derived.by(()=>{
  void version
  const headings=[]
  if(outline&&editor&&!editor.isDestroyed)editor.state.doc.descendants((node,pos)=>{
   if(node.type.name==='heading')headings.push({level:node.attrs.level,text:node.textContent||'未命名标题',pos})
  })
  return headings
 })
 function navigateTo(pos){
  outline=false
  const target=editor.view.nodeDOM(pos)
  editor.chain().focus().setTextSelection(pos+1).run()
  target?.scrollIntoView({block:'center'})
 }
 let state=$derived.by(()=>{
  void version
  if(!editor||editor.isDestroyed)return {active:{},level:0}
  const active={}
  for(const t of toolbar)if(t)active[t[0]]=editor.isActive(t[0])
  const level=editor.getAttributes('heading').level||0
  return {active,level,undo:editor.can().undo(),redo:editor.can().redo(),language:editor.getAttributes('codeBlock').language||''}
 })

 function update(value){
  if(value!==doc.body)change('body',value)
 }
 // Keep long titles and the full Markdown text visible in browsers which
 // cannot resize textareas to their content natively.
 function grow(node){
  if(CSS.supports('field-sizing','content'))return
  const fit=()=>{
   node.style.height='0'
   node.style.height=node.scrollHeight+'px'
  }
  const resize=new ResizeObserver(entries=>{
   if(entries[0].contentRect.width!==width){width=entries[0].contentRect.width;fit()}
  })
  let width=0
  resize.observe(node)
  node.addEventListener('input',fit)
  fit()
  return ()=>{resize.disconnect();node.removeEventListener('input',fit)}
 }
 function start(){
  editor=new Editor({
   element:mount,content:doc.body,contentType:'markdown',injectCSS:false,
   extensions:[
    StarterKit.configure({underline:false,codeBlock:false,trailingNode:false,
     link:{openOnClick:false,autolink:false,linkOnPaste:false}}),
    CodeBlockLowlight.configure({lowlight:createLowlight(common)}),
    Image.configure({inline:true,HTMLAttributes:{referrerpolicy:'no-referrer'}}),
    TableKit.configure({table:{resizable:false}}),
    Mathematics.configure({katexOptions:{throwOnError:false,trust:false},
      inlineOptions:{onClick:(node,pos)=>math(false,node.attrs.latex,pos)},
      blockOptions:{onClick:(node,pos)=>math(true,node.attrs.latex,pos)}}),
    Markdown
   ],
   editorProps:{
    attributes:{class:'prose',role:'textbox','aria-label':'文章正文','aria-multiline':'true',lang:'zh-CN',spellcheck:'false'},
    handlePaste(view,e){
     const files=[...e.clipboardData.files].filter(f=>f.type.startsWith('image/'))
     if(files.length){e.preventDefault();insertPictures(files);return true}
     return false
    },
    handleKeyDown(view,e){
     if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){
      e.preventDefault();command('link');return true
     }
     return false
    },
    handleDrop(view,e){
     if(!e.dataTransfer.files.length)return false
     e.preventDefault();e.stopPropagation()
     const files=[...e.dataTransfer.files]
     if(files.some(f=>articleName(f.name)||/\.zip$/i.test(f.name)))loadFiles(files)
     else{
      const coords=view.posAtCoords({left:e.clientX,top:e.clientY})
      if(coords)editor.commands.setTextSelection(coords.pos)
      insertPictures(files)
     }
     return true
    }
   },
   onTransaction(){version++},
   onUpdate({editor}){
    const rich=editor.getMarkdown()
    update(rich===lastRich?lastSource:rich)
   }
  })
  lastSource=doc.body;lastRich=editor.getMarkdown()
 }
 onMount(()=>{
  try{
   if(/(^|\n)(?:\[\^[^\]]+\]:|:::|<\w+[^>]*>|!\[\[|---\s*$)/m.test(doc.body))mode='source'
   else start()
  }catch{mode='source';alert('这篇稿件已用 Markdown 源码打开，原文已保留。')}
  if(!doc.title)title.focus()
  return ()=>{destroyed=true;editor?.destroy()}
 })
 $effect(()=>{
  if(editor&&!editor.isDestroyed)editor.setEditable(!busy,false)
 })
 async function switchMode(next){
  if(mode===next||waiting)return
  if(next==='rich'){
   try{
    if(!editor||editor.isDestroyed)start()
    else if(editor.getMarkdown()!==doc.body&&!(lastSource===doc.body&&lastRich===editor.getMarkdown())){
     editor.destroy();start()
    }
   }catch{alert('无法切换到排版模式，请检查 Markdown 语法。');return}
  }
  mode=next
  await tick()
  if(next==='source')source?.focus()
 }
 function wrap(left,right='',sample='文字',block=false){
  if(!source)return
  const {selectionStart:a,selectionEnd:b,value}=source
  const sel=value.slice(a,b)||sample
  if(block&&a&&value[a-1]!=='\n')left='\n'+left
  source.setRangeText(left+sel+right,a,b,'end')
  update(source.value)
  source.focus()
  source.setSelectionRange(a+left.length,a+left.length+sel.length)
 }
 const markers={
  bold:['**','**'],italic:['*','*'],strike:['~~','~~'],blockquote:['> ','','引用',true],
  bulletList:['- ','','列表项',true],orderedList:['1. ','','列表项',true],
  codeBlock:['\x60\x60\x60\n','\n\x60\x60\x60\n','代码',true],code:['\x60','\x60','代码'],
  table:['\n| 列一 | 列二 | 列三 |\n| --- | --- | --- |\n| ',' |  |  |\n','内容',true],
 }
 function heading(level){
  if(mode==='source'){
   const a=source.selectionStart,b=source.selectionEnd
   const line=source.value.lastIndexOf('\n',a-1)+1
   const old=source.value.slice(line).match(/^#{1,6} /)?.[0]||''
   const prefix=level?'#'.repeat(level)+' ':''
   source.setRangeText(prefix,line,line+old.length,'end');update(source.value)
   source.setSelectionRange(Math.max(line,a+prefix.length-old.length),Math.max(line,b+prefix.length-old.length))
   source.focus();return
  }
  const chain=editor.chain().focus()
  if(level)chain.setHeading({level}).run()
  else chain.setParagraph().run()
 }
 function math(block=false,latex='',pos=null){
  if(busy)return
  formulaBlock=block;input=latex;formulaPos=pos;popup='math'
 }
 function command(id,method){
  if(id==='image'){images.click();return}
  if(id==='link'){input=mode==='rich'?editor.getAttributes('link').href||'':'';popup='link';return}
  if(id==='math'){math();return}
  if(mode==='source'){
   if(id==='undo'||id==='redo'){source.focus();document.execCommand(id);return}
   if(markers[id])wrap(...markers[id])
   return
  }
  if(!editor)return
  if(id==='table'){
   if(!editor.isActive('table'))editor.chain().focus().insertTable({rows:3,cols:3,withHeaderRow:true}).run()
  }else editor.chain().focus()[method]().run()
 }
 function apply(e){
  e.preventDefault()
  const value=input.trim()
  if(popup==='link'){
   if(value&&!/^(https?:\/\/|mailto:|#)/i.test(value)){alert('链接请以 https://、http://、mailto: 或 # 开头。');return}
   if(mode==='source')wrap('[',']('+value+')','链接')
   else if(!value)editor.chain().focus().extendMarkRange('link').unsetLink().run()
   else if(editor.state.selection.empty&&!editor.isActive('link')){
    editor.chain().focus().insertContent({type:'text',text:value,marks:[{type:'link',attrs:{href:value}}]}).run()
   }else editor.chain().focus().extendMarkRange('link').setLink({href:value}).run()
  }else{
   if(!value)return
   const block=formulaBlock
   if(mode==='source')wrap(block?'$$\n':'$',block?'\n$$\n':'$',value,block)
   else if(formulaPos!=null){
    editor.chain().focus()[block?'updateBlockMath':'updateInlineMath']({latex:value,pos:formulaPos}).run()
   }else editor.chain().focus().deleteSelection()[block?'insertBlockMath':'insertInlineMath']({latex:value}).run()
  }
  popup=''
 }
 export async function insertPictures(files){
  if(waiting||busy||!files.length)return
  waiting=true;uploadState(true)
  try{
   for(const file of files){
    const src=await upload(file)
    if(destroyed)break
    const alt=file.name.replace(/\.[^.]+$/,'').replace(/[\[\]\\\n]/g,' ')
    if(mode==='source'){
     source.setRangeText('!['+alt+']('+src+')\n',source.selectionStart,source.selectionEnd,'end')
     update(source.value)
    }else editor.chain().focus().setImage({src,alt}).run()
   }
  }catch(e){alert(e.message)}finally{waiting=false;uploadState(false)}
 }
 function titleDown(e){
  if(e.key==='Enter'&&!e.isComposing){
   e.preventDefault()
   if(mode==='rich')editor.commands.focus('start')
   else source.focus()
  }
 }
 function sourcePaste(e){
  const files=[...e.clipboardData.files]
  if(files.length){e.preventDefault();insertPictures(files)}
 }
 function sourceDrop(e){
  const files=[...e.dataTransfer.files]
  if(!files.length||files.some(f=>articleName(f.name)||/\.zip$/i.test(f.name)))return
  e.stopPropagation()
  e.preventDefault()
  insertPictures(files)
 }
</script>

<svelte:window onpointerdown={e=>{if(!e.target.closest('.outline-wrap'))outline=false}}
 onkeydown={e=>{if(e.key==='Escape'&&outline){outline=false;e.stopImmediatePropagation()}}}/>
<section class="editor" aria-label="正文编辑">
 <div class="format" role="toolbar" aria-label="排版工具">
  {#each [['undo','撤销',Undo2],['redo','重做',Redo2]] as tool}
   <button class="icon" title={tool[1]} aria-label={tool[1]} disabled={busy||(mode==='rich'&&!state[tool[0]])}
    onmousedown={e=>e.preventDefault()} onclick={()=>command(tool[0],tool[0])}><Icon icon={tool[2]} size={17}/></button>
  {/each}
  <span class="divider"></span>
  <label class="format-select">
   <select aria-label="段落样式" disabled={busy} value={mode==='rich'?state.level:0}
    onchange={e=>{heading(Number(e.currentTarget.value));if(mode==='source')e.currentTarget.value='0'}}>
    <option value={0}>正文</option>
    {#each [1,2,3,4,5,6] as level}<option value={level}>标题 {level}</option>{/each}
   </select>
   <Icon icon={ChevronDown} size={14}/>
  </label>
  <span class="divider"></span>
  {#each toolbar as tool}
   {#if tool}
    <button class={['icon',{'pressed':mode==='rich'&&state.active[tool[0]]}]} disabled={busy||waiting||(mode==='rich'&&tool[0]==='table'&&state.active.table)}
      title={tool[1]} aria-label={tool[1]} onmousedown={e=>e.preventDefault()}
      onclick={()=>command(tool[0],tool[3])}><Icon icon={tool[2]} size={18} weight={tool[0]==='bold'?2.4:1.75}/></button>
   {:else}<span class="divider"></span>{/if}
  {/each}
 </div>
 {#if mode==='rich'&&state.active.table}
  <div class="context-tools">
   {#each [['addRowAfter','加行'],['deleteRow','删行'],['addColumnAfter','加列'],['deleteColumn','删列'],['deleteTable','删除表格']] as item}
    <button onmousedown={e=>e.preventDefault()} onclick={()=>editor.chain().focus()[item[0]]().run()}>{item[1]}</button>
   {/each}
  </div>
 {:else if mode==='rich'&&state.active.codeBlock}
  <div class="context-tools">
   <label>代码语言
    <select aria-label="代码语言" value={state.language} onchange={e=>editor.chain().focus().updateAttributes('codeBlock',{language:e.currentTarget.value||null}).run()}>
     <option value="">纯文本</option>
     {#each ['js','ts','python','cpp','c','java','go','rust','bash','html','css','sql','json','yaml','latex','markdown'] as lang}
      <option value={lang}>{lang}</option>
     {/each}
    </select>
   </label>
   <button onclick={()=>editor.chain().focus().exitCode().run()}>退出代码块</button>
  </div>
 {/if}
 <div class="sheet-scroll">
  <div class="sheet">
   {#if (doc.cover||showArt)&&mode==='rich'&&!focus}
    <button class="cover" title={doc.cover?'更换封面':'选择文章封面 · 当前为写作室装饰'} onclick={cover} disabled={busy}>
     {#if doc.cover}<img src={doc.cover} alt="文章封面" referrerpolicy="no-referrer"/>
     {:else}<canvas {@attach node=>{panorama(node,art)}} aria-label="林间风景"></canvas>{/if}
     <span><Icon icon={ImagePlus} size={15}/>{doc.cover?'更换封面':'添加封面'}</span>
    </button>
   {:else if !focus&&mode==='rich'}
    <button class="flat insert-cover" onclick={cover}><Icon icon={ImagePlus} size={16}/>添加封面</button>
   {/if}
   <textarea bind:this={title} {@attach grow} rows="1" class="paper-title" value={doc.title} placeholder="未命名手稿" aria-label="文章标题"
    maxlength="220" oninput={e=>change('title',e.currentTarget.value.replace(/\n/g,' '))} onkeydown={titleDown} disabled={busy}></textarea>
   <div class="document" hidden={mode!=='rich'} bind:this={mount}></div>
   {#if mode==='source'}
    <textarea bind:this={source} {@attach grow} class="source" aria-label="Markdown 源码" spellcheck="false"
     placeholder="在这里写 Markdown…" value={doc.body} disabled={busy} onpaste={sourcePaste} ondrop={sourceDrop}
     oninput={e=>update(e.currentTarget.value)}></textarea>
   {/if}
  </div>
 </div>
 <div class="sheet-footer">
  <div class="mode">
   <button class={[{'current':mode==='rich'}]} onclick={()=>switchMode('rich')}><Icon icon={PenLine} size={14}/>排版</button>
   <button class={[{'current':mode==='source'}]} onclick={()=>switchMode('source')}><Icon icon={CodeXml} size={15}/>Markdown</button>
  </div>
  {#if mode==='rich'}
   <div class="outline-wrap">
    <button class="icon" title="文章大纲" aria-label="文章大纲" aria-expanded={outline} onclick={()=>outline=!outline}><Icon icon={ListTree} size={17}/></button>
    {#if outline}
     <div class="dropdown toc">
      <strong>文章大纲</strong>
      {#each sections as item}
       <button style:padding-left={(Math.max(0,item.level-2)*14+12)+'px'} onclick={()=>navigateTo(item.pos)}>{item.text}</button>
      {:else}<p class="hint">为段落设置标题后，可以从这里跳转。</p>{/each}
     </div>
    {/if}
   </div>
  {/if}
  <span class="count">{waiting?'图片上传中…':words.toLocaleString('zh-CN')+' 字'} <span class="reading-time">·　阅读约 {Math.max(1,Math.ceil(words/400))} 分钟</span></span>
  <button class="icon" title={focus?'退出专注模式':'专注写作'} aria-label={focus?'退出专注模式':'专注写作'} onclick={toggleFocus}><Icon icon={focus?Minimize2:Maximize2} size={16}/></button>
 </div>
 <input type="file" hidden accept="image/png,image/jpeg,image/gif,image/webp,image/avif" multiple bind:this={images}
  onchange={e=>{insertPictures([...e.currentTarget.files]);e.currentTarget.value=''}}/>
</section>

{#if popup}
 <Modal title={popup==='link'?'编辑链接':'数学公式'} close={()=>popup=''}>
  <form onsubmit={apply} class="dialog-content">
   <label>{popup==='link'?'链接地址':'LaTeX 表达式'}
    <input data-first bind:value={input} placeholder={popup==='link'?'https://':'E = mc^2'} required={popup!=='link'}/>
   </label>
   {#if popup==='math'&&formulaPos==null}
    <label class="check-line"><input type="checkbox" bind:checked={formulaBlock}/>单独显示一行</label>
   {/if}
   <div class="actions">
    <button type="button" class="outline" onclick={()=>popup=''}>取消</button>
    <button class="primary" type="submit">{popup==='link'&&!input?'移除链接':'确定'}</button>
   </div>
  </form>
 </Modal>
{/if}

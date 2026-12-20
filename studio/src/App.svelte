<script>
 import {onMount,tick} from 'svelte'
 import {PanelLeft,PanelRight,CloudCheck,CloudOff,LoaderCircle,Save,Eye,History,Ellipsis,Send,FileUp,Copy,FileDown,RotateCcw,Trash2,ArchiveRestore,BookOpen,LibraryBig,LampDesk,LogOut,LockKeyhole,Download,ImagePlus,ExternalLink,ArrowLeft,FileArchive,CircleAlert,Feather,NotebookPen} from 'lucide'
 import {stringify} from 'yaml'
 import Editor from './Editor.svelte'
 import Inspector from './Inspector.svelte'
 import Sidebar from './Sidebar.svelte'
 import Brand from './Brand.svelte'
 import Modal from './Modal.svelte'
 import Icon from './Icon.svelte'
 import {request,prepareImport,upload,imageName,statusText,dateTime,downloadText} from './client.js'
 import {panorama,illustration,designs} from './forest.js'

 let ready=$state(false),authorized=$state(false),locked=$state(false),busy=$state(false),uploading=$state(false)
 let list=$state([]),doc=$state(null),filter=$state('all'),epoch=$state(0)
 let dirty=$state(false),saving=$state(false),failed=$state(''),revision=0,saveTimer,pending
 let sheet=$state(''),menu=$state(false),focus=$state(false),dragging=$state(''),editorUI=$state()
 let unavailable=$state('')
 let width=$state(window.innerWidth),left=$state(window.innerWidth>800),right=$state(window.innerWidth>=1150),side=$state()
 let showArt=$state(localStorage.getItem('studio.art')!=='off')
 let message=$state(''),note=$state(),noticeTimer
 let password=$state(''),previous=$state(''),again=$state(''),issue=$state(''),progress=$state('')
 let versions=$state([]),chosen=$state(null),compare=$state(null),preview=$state(0),loadingFrame=$state(true)
 let importInput=$state(),coverInput=$state()
 const working=$derived(busy||uploading)
 const recycled=$derived(doc?.status==='trash')
 const status=$derived(doc?.live&&dirty?'changed':doc?.status)
 const page=$derived(doc?'/api/posts/'+doc.id:'')
 const otherReader=$derived(list.find(p=>p.liveYuyu&&p.id!==doc?.id))
 const labels={login:'作者登录',history:'历史版本',settings:'写作室设置',password:'作者密码',preview:'病房预览',
  import:'导入文章',cover:'文章封面',trash:'移入回收站',unpublish:'撤回到草稿箱',discard:'放弃未发布的修改',switch:'更换悠悠手中的书'}
 const reasons={auto:'自动保存前',save:'手动保存前',discard:'放弃修改前',restore:'恢复版本前',trash:'移入回收站前',switch:'调整陈列前',unpublish:'撤回前',publish:'发布记录'}
 const screens=[['阅读画面',BookOpen,3],['书架',LibraryBig,5],['书桌',LampDesk,4],['悠悠',Feather,3]]
 const previewSrc=$derived(doc?'/preview/'+doc.id+(preview===0?'?post='+doc.id:'')+'#'+screens[preview][2]:'')
 const saved=$derived(failed?'保存失败':saving?'保存中…':dirty?'待保存':'已保存')
 function toast(text){
  message=text
  clearTimeout(noticeTimer)
  tick().then(()=>{if(note?.showPopover&&!note.matches(':popover-open'))note.showPopover()})
  noticeTimer=setTimeout(()=>{note?.hidePopover?.();message=''},3600)
 }
 function error(e){
  const text=e.message||String(e)
  if(e.status===401&&sheet!=='password'&&authorized){authorized=false;password='';sheet=''}
  issue=text;toast(text)
 }
 function open(name){
  menu=false;issue='';progress='';sheet=name
  if(name==='settings'||name==='password'){password='';previous='';again=''}
 }
 function close(){if(!busy){sheet='';issue=''}}
 function panes(which){
  const focused=focus
  focus=false
  if(which==='left'){left=focused||!left;if(left&&width<=800)right=false}
  if(which==='right'){right=focused||!right;if(right&&width<=800)left=false}
 }
 function resized(){
  const w=window.innerWidth
  if((w<=800)!==(width<=800))left=w>800
  if((w>=1150)!==(width>=1150))right=w>=1150
  width=w
 }
 async function load(){
  const auth=await request('/api/session')
  locked=auth.locked;authorized=auth.authorized
  if(authorized){
   list=await request('/api/posts')
   const last=localStorage.getItem('studio.last')
   const item=list.find(p=>p.id===last&&p.status!=='trash')||list.find(p=>p.status!=='trash')
   if(item&&!doc)setDocument(await request('/api/posts/'+item.id))
  }
  ready=true
 }
 async function connect(){
  ready=false;unavailable=''
  try{await load()}catch(e){ready=true;unavailable=e.message}
 }
 onMount(()=>{
  connect()
  return ()=>{clearTimeout(saveTimer);clearTimeout(noticeTimer)}
 })
 function setDocument(value){
  clearTimeout(saveTimer);revision++;dirty=false;failed='';doc=value;epoch++
  if(doc&&!recycled)localStorage.setItem('studio.last',doc.id)
  menu=false
 }
 $effect(()=>{document.title=(authorized&&doc?.title||'林间写作室')+' · 末日前庇护所'})
 function change(key,value){
  if(!doc||recycled)return
  if(doc[key]===value)return
  doc[key]=value
  revision++;dirty=true
  clearTimeout(saveTimer)
  saveTimer=setTimeout(()=>flush(),850)
 }
 async function flush(manual=false){
  clearTimeout(saveTimer)
  if(pending){
   if(!await pending)return false
   if(dirty)return flush(manual)
   return true
  }
  if(!doc||!dirty||recycled)return true
  const stamp=revision
  const payload={...$state.snapshot(doc),manual}
  saving=true
  pending=(async()=>{
   try{
    const saved=await request(page+'/save',payload)
    if(saved.id===doc?.id){
     for(const key of ['revision','status','modified','conflict'])doc[key]=saved[key]
     if(stamp===revision)dirty=false
     const {body,...row}=saved
     list=[row,...list.filter(p=>p.id!==row.id)]
     failed=''
     if(doc.conflict)failed='磁盘上的原稿已更改，请先另存副本，再选择要保留的版本。'
    }
    return true
   }catch(e){failed=e.message;error(e);return false}
   finally{saving=false;pending=null}
  })()
  return pending
 }
 async function task(fn,save=true){
  if(working)return
  busy=true;issue='';menu=false
  try{
   if(save&&!await flush())return
   await fn()
  }catch(e){error(e)}
  finally{busy=false;progress=''}
 }
 function select(id,fold=true){
  if(fold&&width<=800)left=false
  if(id&&id===doc?.id)return
  return task(async()=>setDocument(id?await request('/api/posts/'+id):null))
 }
 async function refresh(value,reset=true){
  list=await request('/api/posts')
  setDocument(value)
  if(reset)side?.reset()
  if(width<=800)left=false
 }
 function create(copy=false){
  task(async()=>{
   const payload=copy?{copy:{...$state.snapshot(doc),title:(doc.title||'未命名手稿')+'（副本）',yuyu:false,featured:false}}:{}
   const next=await request('/api/posts',payload)
   await refresh(next)
   if(copy)toast('已另存为独立草稿')
  },!copy)
 }
 async function manual(){
  menu=false
  if(await flush(true))toast(doc?.live&&doc?.status==='changed'?'修改已保存为草稿，发布后读者可见':'已保存到本机')
 }
 function operate(action,name){
  task(async()=>{
   const result=await request(page+'/action',{action,revision:doc.revision,name})
   if(action==='trash'){
    list=await request('/api/posts')
    const next=list.find(p=>p.status!=='trash')
    side?.reset()
    setDocument(next?await request('/api/posts/'+next.id):null)
   }else await refresh(result)
   sheet=''
   toast({publish:'已发布到本地病房',trash:'已移入回收站，可随时恢复',unpublish:'已撤回，保存为草稿',restore:'已恢复为草稿',version:'历史版本已恢复为草稿',discard:'已恢复磁盘上的原稿'}[action])
  })
 }
 function publish(){
  if(doc.yuyu&&otherReader){open('switch');return}
  operate('publish')
 }
 function history(){
  task(async()=>{
   versions=await request(page+'/history')
   chosen=null;compare=null;open('history')
   if(versions.length)await loadVersion(versions[0])
  })
 }
 async function loadVersion(version){
  chosen=version;compare=null
  try{
   const result=await request(page+'/history?name='+encodeURIComponent(version.name))
   if(version.name===chosen?.name)compare=result
  }catch(e){error(e)}
 }
 function showPreview(){
  task(async()=>{
   preview=0;loadingFrame=true;open('preview')
  })
 }
 function frameLoaded(event){
  try{
   const frame=event.currentTarget.contentDocument
   if(frame.contentType==='application/json')issue=JSON.parse((frame.querySelector('pre')||frame.body).innerText).error
  }catch{issue='预览中断，请关闭后重新打开。'}
  loadingFrame=false
 }
 function backup(){
  const {title,description,category,published,tags,featured,body,spine,cover,yuyu}=doc
  const data={title,description,category,published,tags,featured,spine,cover,yuyu,draft:true}
  downloadText('待保存-'+doc.file.split('/').pop(),'---\n'+stringify(data)+'---\n'+body)
 }
 function exportDoc(type){
  task(async()=>{
   const link=document.createElement('a')
   link.href=type==='all'?'/api/export':page+'/'+type
   link.download=''
   link.click()
  })
 }
 function loadFiles(files){
  if(!files.length)return
  task(async()=>{
   open('import')
   progress='正在整理文件和配图…'
   const prepared=await prepareImport(files)
   let last,done=0
   const failures=[],missing=[]
   for(const file of prepared){
    if(file.error){failures.push(file.name+' · '+file.error);continue}
    progress='正在导入 '+file.name
    try{
     last=await request('/api/posts',{name:file.name,source:file.source})
     done++
     if(file.warnings?.length)missing.push(file.name+' · '+file.warnings.join('，'))
     if(file.missing.length)missing.push(file.name+' 缺少配图 '+file.missing.join('、'))
    }catch(e){failures.push(file.name+' · '+e.message)}
   }
   if(last)await refresh(last)
   if(failures.length||missing.length){
    issue=['已导入 '+done+' 篇草稿。'+(failures.length?'以下文件未导入，请单独重试。':''),...failures,...missing].join('\n')
    return
   }
   sheet=''
   toast('已导入 '+done+' 篇草稿')
  })
 }
 function setCover(value){
  task(async()=>{
   const file=typeof value==='number'?await illustration(value):value
   change('cover',file?await upload(file):'')
   sheet=''
   await flush()
  },false)
 }
 function toggleArt(){
  showArt=!showArt
  localStorage.setItem('studio.art',showArt?'on':'off')
 }
 async function login(e){
  e.preventDefault()
  task(async()=>{
   const auth=await request('/api/login',{password})
   authorized=auth.authorized;password=''
   await load()
   if(dirty)await flush()
  },false)
 }
 function setPassword(e){
  e.preventDefault()
  if(password!==again){issue='两次输入的密码不同。';return}
  task(async()=>{
   await request('/api/password',{password,previous})
   locked=true;password='';previous='';again='';sheet=''
   toast('已设置作者密码')
  })
 }
 function logout(){
  task(async()=>{
   await request('/api/logout',{})
   sheet='';authorized=false;list=[];setDocument(null)
   issue='';password='';message='';note?.hidePopover?.()
  })
 }
 function shortcuts(e){
  if(!authorized||e.isComposing)return
  if(e.key==='Escape'&&!sheet&&!document.querySelector('dialog[open]')){
   if(menu)menu=false
   else if(focus)focus=false
   else if(width<1150&&right)right=false
   else if(width<=800)left=false
  }
  if(!(e.metaKey||e.ctrlKey)||sheet)return
  const key=e.key.toLowerCase()
  if(key==='s'){e.preventDefault();manual()}
  if(key==='k'&&!e.target.closest('.prose')){
   e.preventDefault();left=true;focus=false
   tick().then(()=>side?.searchNow())
  }
 }
 function exit(e){
  if(dirty||saving||uploading){e.preventDefault();e.returnValue=true}
 }
 function drop(e){
  dragging=''
  if(!e.dataTransfer?.files.length)return
  e.preventDefault()
  if(!authorized||working||sheet&&sheet!=='import')return
  const files=[...e.dataTransfer.files]
  if(!sheet&&doc&&!recycled&&files.every(f=>imageName(f.name))){
   if(files.length===1&&e.target.closest('.cover,.cover-option,.insert-cover'))setCover(files[0])
   else editorUI?.insertPictures(files)
  }else loadFiles(files)
 }
 function drag(e){
  if(e.dataTransfer?.types.includes('Files')){
   e.preventDefault()
   const items=[...e.dataTransfer.items]
   const pictures=doc&&!recycled&&items.length&&items.every(item=>item.type.startsWith('image/'))
   const cover=pictures&&items.length===1&&e.target.closest('.cover,.cover-option,.insert-cover')
   dragging=!authorized||sheet||working||e.target.closest('.prose,.source')?'':cover?'松开即可设置封面':pictures?'松开即可插入配图':'松开即可导入为草稿'
  }
 }
</script>

<svelte:window onresize={resized} onkeydown={shortcuts} onbeforeunload={exit}
 onpointerdown={e=>{if(!e.target.closest('.more-wrap'))menu=false}}
 ondragover={drag} ondrop={drop} ondragleave={e=>{if(!e.relatedTarget)dragging=''}}/>
<svelte:document onvisibilitychange={()=>{if(document.hidden&&dirty)flush()}}/>

{#if !ready}
 <main class="welcome"><Brand/></main>
{:else if unavailable}
 <main class="welcome">
  <form onsubmit={e=>{e.preventDefault();connect()}}>
   <Brand/>
   <p class="error">{unavailable}</p>
   <button class="primary">重新连接</button>
  </form>
 </main>
{:else if !authorized}
 <main class="welcome">
  <canvas {@attach node=>{panorama(node,0)}} aria-hidden="true"></canvas>
  <form onsubmit={login}>
   <Brand/>
   <h1>欢迎回来</h1>
   <label>作者密码<input type="password" autocomplete="current-password" bind:value={password} required/></label>
   {#if issue}<p class="error">{issue}</p>{/if}
   <button class="primary" disabled={busy}>进入写作室 <Icon icon={ArrowLeft} size={17}/></button>
  </form>
 </main>
{:else}
 <div class={['studio',{'focused':focus,'has-left':left&&!focus,'has-right':right&&!focus&&!!doc&&!recycled}]}>
  {#if !focus&&((width<=800&&left)||(width<1150&&right&&doc&&!recycled))}
   <button class="shade" aria-label="关闭侧栏" onclick={()=>{if(width<=800)left=false;right=false}}></button>
  {/if}
  <Sidebar {doc} {list} bind:this={side} bind:filter busy={working} {locked} alert={toast}
   {select} create={()=>create()} importFiles={()=>open('import')} settings={()=>open('settings')} hide={()=>panes('left')}/>
  <div class="workspace">
   <header class="topbar">
    <div class="path">
     <button class="icon" title="文章目录" aria-label="文章目录" onclick={()=>panes('left')}><Icon icon={PanelLeft} size={19}/></button>
     <span class="divider"></span>
     {#if doc}
      <span class={['badge',{'draft':status!=='live'}]}><i></i>{statusText[status]}</span>
      {#if !recycled}
       <button class={['save-state',{'warn':!!failed}]} title="保存草稿 ⌘S" aria-label="保存草稿" onclick={manual} disabled={working}>
        <Icon icon={failed?CloudOff:saving?LoaderCircle:dirty?Save:CloudCheck} size={16}/><span>{saved}</span>
       </button>
      {/if}
     {:else}<span>林间写作室</span>{/if}
    </div>
    {#if doc&&!recycled}
     <div class="top-actions">
      <button class="icon" onclick={history} title="历史版本" aria-label="历史版本" disabled={working}><Icon icon={History} size={18}/></button>
      <div class="more-wrap">
       <button class="icon" aria-label="更多操作" title="更多操作" onclick={()=>menu=!menu} disabled={working}><Icon icon={Ellipsis} size={19}/></button>
       {#if menu}
        <div class="dropdown more">
         <button onclick={manual}><Icon icon={Save} size={16}/>保存草稿 <kbd>⌘ S</kbd></button>
         <button onclick={()=>create(true)}><Icon icon={Copy} size={16}/>另存为副本</button>
         <button onclick={()=>exportDoc('markdown')}><Icon icon={FileDown} size={16}/>导出 Markdown</button>
         <button onclick={()=>exportDoc('export')}><Icon icon={FileArchive} size={16}/>打包文章与配图</button>
         <a href="/room#gate" target="_blank" rel="noopener"><Icon icon={ExternalLink} size={16}/>打开本地病房</a>
         {#if doc.live}<a href={'/room?post='+doc.id+'#3'} target="_blank" rel="noopener"><Icon icon={BookOpen} size={16}/>查看已发布版本</a>{/if}
         <hr/>
         {#if doc.status==='changed'}<button onclick={()=>open('discard')}><Icon icon={RotateCcw} size={16}/>放弃修改</button>{/if}
         {#if doc.live}<button onclick={()=>open('unpublish')}><Icon icon={ArrowLeft} size={16}/>撤回到草稿箱</button>{/if}
         <button class="danger-text" onclick={()=>open('trash')}><Icon icon={Trash2} size={16}/>移入回收站</button>
        </div>
       {/if}
      </div>
      <span class="divider"></span>
      <button class="outline preview" title="病房预览" aria-label="病房预览" onclick={showPreview} disabled={working}><Icon icon={Eye} size={17}/><span>预览</span></button>
      <button class="primary publish" onclick={publish} disabled={working||doc.conflict} title="更新本机的病房与文章目录">
       <Icon icon={Send} size={16}/>{doc.live?'发布更新':'发布文章'}
      </button>
      {#if !right||focus}<button class="icon" title="文章设置" aria-label="文章设置" onclick={()=>panes('right')}><Icon icon={PanelRight} size={18}/></button>{/if}
     </div>
    {:else if recycled}
     <button class="primary" onclick={()=>operate('restore')} disabled={working}><Icon icon={ArchiveRestore} size={16}/>恢复为草稿</button>
    {/if}
   </header>
   {#if doc}
    {#if failed||doc.conflict}
     <div class="warning" role="alert">
      <Icon icon={CircleAlert}/><span>{failed||'文件已在别处修改。请先备份当前编辑内容。'}</span>
      <button onclick={backup}>下载当前内容</button><button onclick={()=>create(true)}>另存副本</button>
     </div>
    {/if}
    {#if recycled}
     <main class="recycled sheet-scroll">
      <div class="sheet">
       <p class="hint">从回收站恢复后，你可以继续编辑这篇草稿。</p>
       <h1>{doc.title||'未命名手稿'}</h1>
       <pre>{doc.body}</pre>
      </div>
     </main>
    {:else}
     <main class="layout">
      {#key doc.id+':'+epoch}
       <Editor bind:this={editorUI} {doc} {change} {focus} {busy} {showArt} alert={toast} {loadFiles}
        cover={()=>open('cover')} toggleFocus={()=>focus=!focus} uploadState={v=>uploading=v}/>
       <Inspector {doc} {list} {change} busy={working} alert={toast} hide={()=>panes('right')} cover={()=>open('cover')}/>
      {/key}
     </main>
    {/if}
   {:else}
    <main class="empty">
     <Icon icon={filter==='trash'?Trash2:NotebookPen} size={44} weight={1.3}/>
     <h1>{filter==='trash'?'回收站是空的':filter==='draft'?'没有待完成的草稿':filter==='live'?'还没有已发布的文章':'写下第一篇文章'}</h1>
     <div class="actions"><button class="outline" onclick={()=>open('import')}>导入文章</button><button class="primary" onclick={()=>create()}>新建文章</button></div>
    </main>
   {/if}
  </div>
 </div>
 {#if dragging}<div class="drop-zone"><Icon icon={FileUp} size={40}/>{dragging}</div>{/if}
{/if}
<div class="toast" role="status" popover="manual" bind:this={note}>{message}</div>

{#if authorized&&sheet}
 <Modal title={labels[sheet]} {close} kind={sheet}>
  {#if issue}<div class="issue" role="alert">{issue}</div>{/if}
  {#if sheet==='import'}
   <div class="dialog-content">
    <button class="import-target" disabled={busy} onclick={()=>importInput.click()}>
     <Icon icon={FileUp} size={36} weight={1.45}/>
     <strong>{progress||'选择文件或拖到这里'}</strong>
     <span>Word (.docx)、Markdown、TXT 或 ZIP</span>
    </button>
    <input bind:this={importInput} hidden type="file" multiple accept=".docx,.md,.markdown,.txt,.zip,image/*"
     onchange={e=>{loadFiles([...e.currentTarget.files]);e.currentTarget.value=''}}/>
    <p class="hint">Word 文档默认分类为「小说」，可在右栏修改。导入后保存为草稿，同名文件自动编号。若正文引用了本地图片，请一并选择图片，或把文章和图片打成 ZIP。</p>
   </div>
  {:else if sheet==='cover'}
   <div class="dialog-content">
    <button class="outline" disabled={busy} onclick={()=>coverInput.click()}><Icon icon={ImagePlus}/>从电脑上传封面</button>
    <input type="file" bind:this={coverInput} accept="image/jpeg,image/png,image/webp,image/avif,image/gif" hidden
     onchange={e=>{if(e.currentTarget.files[0])setCover(e.currentTarget.files[0])}}/>
    <div class="samples">
     {#each designs as name,i}
      <button disabled={busy} onclick={()=>setCover(i)}><canvas {@attach node=>{panorama(node,i)}}></canvas>{name}</button>
     {/each}
    </div>
    <p class="hint">选择后，封面会出现在阅读页。未设置封面时，写作室里的风景插画仅供装饰。</p>
    <div class="actions">
     <button class="flat" onclick={toggleArt}>{showArt?'隐藏默认插画':'显示默认插画'}</button>
     {#if doc.cover}<button class="outline" onclick={()=>setCover(null)}>移除封面</button>{/if}
    </div>
   </div>
  {:else if sheet==='settings'}
   <div class="dialog-content">
    <p class="hint">当前在本机写作。发布会更新项目中的 Markdown 和离线病房，读者页面不会包含草稿。</p>
    <div class="settings-links">
     <a href="/room#gate" target="_blank" rel="noopener"><Icon icon={ExternalLink}/>打开本地病房</a>
     <a href="/room" download="末日前庇护所.html"><Icon icon={Download}/>下载已发布的离线病房</a>
     <button onclick={()=>exportDoc('all')}><Icon icon={Download}/>备份全部文章、图片与历史</button>
     <button onclick={toggleArt}><Icon icon={ImagePlus}/>{showArt?'隐藏默认插画':'显示默认插画'}</button>
     <button onclick={()=>open('password')}><Icon icon={LockKeyhole}/>{locked?'更改作者密码':'设置作者密码'}</button>
     {#if locked}<button onclick={logout}><Icon icon={LogOut}/>退出登录</button>{/if}
    </div>
    <p class="hint">⌘ S 保存草稿　 ·　⌘ K 搜索文章　 ·　Esc 退出专注模式</p>
   </div>
  {:else if sheet==='password'}
   <form class="dialog-content" onsubmit={setPassword}>
    {#if locked}<label>原密码<input type="password" bind:value={previous} autocomplete="current-password" required/></label>{/if}
    <label>新密码<input type="password" data-first bind:value={password} autocomplete="new-password" minlength="8" maxlength="256" required placeholder="至少 8 个字符"/></label>
    <label>再次输入<input type="password" bind:value={again} autocomplete="new-password" required/></label>
    <p class="hint">密码保护写作室。其他浏览器和下次启动服务时需要重新登录。</p>
    <div class="actions">
     <button type="button" class="outline" onclick={()=>open('settings')}>返回</button>
     <button class="primary" disabled={busy}>保存密码</button>
    </div>
   </form>
  {:else if sheet==='history'}
   {#if versions.length}
    <div class="versions">
     <div class="versions-list">
      {#each versions as v}
       <button class={[{'active':chosen?.name===v.name}]} onclick={()=>loadVersion(v)}>
        <strong>{dateTime(v.ts)}</strong>
        <small>{reasons[v.why]||'快照'} · {v.chars} 字符</small>
       </button>
      {/each}
     </div>
     <div class="versions-body">
      {#if compare}
       <h3>{compare.title||'未命名手稿'}</h3>
       <small>{compare.published}　{compare.category}　{compare.tags.join(' / ')}</small>
       <pre>{compare.body}</pre>
      {/if}
     </div>
    </div>
    <div class="dialog-bottom">
     <p class="hint">恢复只更新草稿，已发布版本保持不变。</p>
     <button disabled={!compare||busy} class="primary" onclick={()=>operate('version',chosen.name)}><Icon icon={RotateCcw} size={15}/>恢复此版本</button>
    </div>
   {:else}
    <div class="dialog-content"><p>暂无历史版本。首次修改之前会保留原文，连续写作时定期保留快照。</p></div>
   {/if}
  {:else if sheet==='preview'}
   <div class="preview-tabs">
    {#each screens as screen,i}
     <button class={[{'active':preview===i}]} onclick={()=>{if(preview!==i){issue='';loadingFrame=true;preview=i}}}><Icon icon={screen[1]} size={16}/>{screen[0]}</button>
    {/each}
    <a href={previewSrc} target="_blank" rel="noopener" title="在新标签页打开" aria-label="在新标签页打开"><Icon icon={ExternalLink} size={17}/></a>
   </div>
   <div class="preview-frame">
    {#if loadingFrame}<p>正在准备病房…</p>{/if}
    {#key preview}<iframe title="草稿预览" src={previewSrc} onload={frameLoaded} hidden={!!issue}></iframe>{/key}
   </div>
  {:else}
   <div class="dialog-content">
    <p>
     {#if sheet==='unpublish'}《{doc.title}》将从病房撤下，当前内容保存在草稿箱中。
     {:else if sheet==='trash'}将《{doc.title||'未命名手稿'}》移入回收站？{doc.live?'已发布版本也会从病房撤下。':''}之后可以恢复为草稿。
     {:else if sheet==='switch'}发布后，悠悠手中的《{otherReader?.liveTitle}》将换成《{doc.title}》。原文章在目录中保留。
     {:else}要放弃这篇文章未发布的修改吗？你可以在历史版本中找回它们。
     {/if}
    </p>
    <div class="actions">
     <button class="outline" disabled={busy} onclick={close}>取消</button>
     <button class={['primary',{'danger':sheet!=='switch'}]} disabled={busy} onclick={()=>operate(sheet==='switch'?'publish':sheet)}>
      {sheet==='switch'?'替换并发布':sheet==='trash'?'移入回收站':sheet==='discard'?'放弃修改':'确认撤回'}
     </button>
    </div>
   </div>
  {/if}
 </Modal>
{/if}

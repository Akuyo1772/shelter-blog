<script>
 import {categoryOptions} from './categories.js'
 import {Plus,FileUp,Search,FilePenLine,FileText,Trash2,BookOpen,LibraryBig,ChevronDown,Settings,ArchiveRestore,PanelLeftClose} from 'lucide'
 import Icon from './Icon.svelte'
 import Brand from './Brand.svelte'
 import {panorama} from './forest.js'
 import {request,shortDate} from './client.js'

 let {list,doc,select,create,importFiles,settings,hide,busy,locked,alert,filter=$bindable('all')}=$props()
 let query=$state(''),category=$state(''),found=$state(null)
 let search
 let items=$derived(list.filter(o=>o.status!=='trash'))
 let categories=$derived(categoryOptions(list))
 let drafts=$derived(items.filter(o=>o.status==='draft'||o.status==='changed'))
 let live=$derived(items.filter(o=>o.live))
 let trash=$derived(list.filter(o=>o.status==='trash'))
 let views=$derived([['all','全部文章',LibraryBig,items],['draft','草稿箱',FilePenLine,drafts],['live','已发布',BookOpen,live],['trash','回收站',Trash2,trash]])
 let visible=$derived((views.find(v=>v[0]===filter)?.[3]||items).filter(o=>
  (!category||(o.category||'未分类')===category)&&(!query.trim()||found?.has(o.id)||[o.title,o.category,...o.tags].join(' ').toLowerCase().includes(query.trim().toLowerCase()))))
 $effect(()=>{
  void list
  const q=query.trim()
  if(!q){found=null;return}
  let current=true
  const timer=setTimeout(async()=>{
   try{
    const results=await request('/api/posts?q='+encodeURIComponent(q))
    if(current)found=new Set(results.map(o=>o.id))
   }catch(e){if(current)alert(e.message)}
  },150)
  return ()=>{current=false;clearTimeout(timer)}
 })
 export function reset(){query='';category='';filter='all'}
 export function searchNow(){search?.focus();search?.select()}
 function show(key,rows){
  category='';query='';filter=key
  if(rows.length&&!rows.some(r=>r.id===doc?.id))select(rows[0].id,false)
  if(!rows.length)select(null,false)
 }
</script>
<aside class="sidebar" aria-label="文章管理">
 <div class="side-top">
  <Brand/>
  <button class="icon mobile-close" title="收起文章目录" aria-label="收起文章目录" onclick={hide}><Icon icon={PanelLeftClose}/></button>
 </div>
 <div class="side-controls">
  <div class="new-row">
   <button class="new" onclick={create} disabled={busy}><Icon icon={Plus} size={18} weight={2}/>新建文章</button>
   <button class="import" onclick={importFiles} disabled={busy} title="导入 Word (.docx)、Markdown、TXT 或 ZIP"><Icon icon={FileUp} size={16}/>导入</button>
  </div>
  <label class="search">
   <Icon icon={Search} size={16}/>
   <input bind:this={search} bind:value={query} type="search" aria-label="搜索文章" placeholder="搜索文章…"/>
   {#if !query}<kbd>⌘ K</kbd>{/if}
  </label>
 </div>
 <nav aria-label="文章状态">
  {#each views as v}
   <button class={[{'current':filter===v[0]}]} onclick={()=>show(v[0],v[3])} disabled={busy} aria-pressed={filter===v[0]}>
    <Icon icon={v[2]} size={17}/>{v[1]}<small>{v[3].length}</small>
   </button>
  {/each}
 </nav>
 <div class="side-heading">
  <span>{query?'搜索结果':filter==='trash'?'已移入回收站':'文章目录'}</span>
  <label class="folder-select">
   <span>{category||'全部分类'}</span><Icon icon={ChevronDown} size={13}/>
   <select aria-label="按分类筛选" value={category} onchange={e=>category=e.currentTarget.value}>
    <option value="">全部分类</option>
    {#each categories as cat}<option value={cat}>{cat}</option>{/each}
   </select>
  </label>
 </div>
 <div class="entries">
  {#each visible as post (post.id)}
   <button class={['entry',{'selected':doc?.id===post.id}]} aria-current={doc?.id===post.id?'page':undefined} onclick={()=>select(post.id)} disabled={busy}>
    <Icon icon={post.status==='trash'?ArchiveRestore:post.status==='draft'||post.status==='changed'?FilePenLine:FileText} size={16}/>
    <div>
     <strong>{(doc?.id===post.id?doc.title:post.title)||'未命名手稿'}</strong>
     <small>{shortDate(post.published)} <span>·</span> {post.category||'未分类'}</small>
    </div>
    {#if post.status==='changed'||post.status==='draft'}<i class="draft-dot" title="有草稿"></i>{/if}
   </button>
  {:else}
   <div class="no-results">{query||category?'没有匹配的文章':filter==='trash'?'回收站是空的':filter==='draft'?'暂时没有草稿':'还没有文章'}</div>
  {/each}
 </div>
 <canvas class="side-art" {@attach node=>{panorama(node,-1)}} aria-hidden="true"></canvas>
 <div class="sidebar-foot">
  <button onclick={settings} title="写作室设置与备份" disabled={busy}><Icon icon={Settings} size={17}/>写作室设置</button>
  <small><i></i>{locked?'已登录':'本地'} </small>
 </div>
</aside>

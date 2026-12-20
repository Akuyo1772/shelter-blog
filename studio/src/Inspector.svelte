<script>
 import {categoryOptions} from './categories.js'
 import {X,Plus,ChevronDown,SlidersHorizontal,BookOpen,LampDesk,LibraryBig,PanelRightClose,ImagePlus,Check} from 'lucide'
 import Icon from './Icon.svelte'
 let {doc,list,change,busy,alert,hide,cover}=$props()
 let tag=$state(''),tagInput,catMenu=$state(false)
 const swatchNames=['自动','陶红','湖蓝','赭石','松绿','藤紫','墨蓝']
 const colors=['','#b35b40','#316778','#a17437','#536f58','#675578','#374863']
 let categories=$derived(categoryOptions(list))
 let other=$derived(list.find(o=>o.liveYuyu&&o.id!==doc.id))
 let featured=$derived(list.filter(o=>o.id!==doc.id&&o.liveFeatured&&o.status!=='trash'))
 function addTag(){
  if(!tag.trim())return
  const added=tag.split(/[,，、]/).map(v=>v.trim()).filter(Boolean)
  if(added.some(v=>v.length>64)||new Set([...doc.tags,...added]).size>40){alert('标签最多 40 个，每个限 64 字。');return}
  change('tags',[...new Set([...doc.tags,...added])]);tag=''
 }
 function removeTag(t){change('tags',doc.tags.filter(v=>v!==t))}
 function key(e){
  if(e.isComposing)return
  if(['Enter',',','，','、'].includes(e.key)){e.preventDefault();addTag()}
  if(e.key==='Backspace'&&!tag&&doc.tags.length)removeTag(doc.tags.at(-1))
 }
</script>
<svelte:window onpointerdown={e=>{if(!e.target.closest('.category-wrap'))catMenu=false}} onkeydown={e=>{if(e.key==='Escape')catMenu=false}}/>
<aside class="inspector" aria-label="文章设置">
 <div class="inspector-heading">
  <h2><Icon icon={SlidersHorizontal} size={17}/>文章设置</h2>
  <button class="icon" title="收起文章设置" aria-label="收起文章设置" onclick={hide}><Icon icon={PanelRightClose} size={17}/></button>
 </div>
 <fieldset disabled={busy} class="settings-scroll">
  <div class="group">
   <label for="category">分类</label>
   <div class="category-wrap">
    <input id="category" maxlength="64" placeholder="选择或输入分类" value={doc.category}
     oninput={e=>{catMenu=false;change('category',e.currentTarget.value)}} onkeydown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}/>
    <button class="category-button icon" aria-label="选择分类" onclick={()=>catMenu=!catMenu}><Icon icon={ChevronDown} size={15}/></button>
    {#if catMenu}
     <div class="dropdown">
      {#each categories as cat}
       <button class={[{'active':cat===doc.category}]} onclick={()=>{change('category',cat);catMenu=false}}>{cat}</button>
      {/each}
     </div>
    {/if}
   </div>
  </div>
  <div class="group">
   <label for="tag">标签</label>
   <div class="tags">
    {#each doc.tags as t}
     <button type="button" class="chip" onclick={()=>removeTag(t)} aria-label={'移除标签 '+t}>{t}<Icon icon={X} size={12}/></button>
    {/each}
    <input id="tag" bind:this={tagInput} bind:value={tag} maxlength="64" placeholder="添加标签" onkeydown={key} onblur={addTag}/>
    <button class="icon plus-tag" title="添加标签" aria-label="添加标签" onclick={()=>{addTag();tagInput.focus()}}><Icon icon={Plus} size={15}/></button>
   </div>
  </div>
  <div class="group">
   <label for="published">发布日期</label>
   <input type="date" id="published" value={doc.published} oninput={e=>change('published',e.currentTarget.value)}/>
  </div>
  <div class="group">
   <label for="description">摘要<small>{doc.description.length} 字</small></label>
   <textarea id="description" value={doc.description} rows="3" maxlength="1500" placeholder="写一段简短的介绍…" oninput={e=>change('description',e.currentTarget.value)}></textarea>
  </div>
  <div class="placement">
   <h2><Icon icon={LibraryBig} size={18}/>病房陈列</h2>
   <button class="toggle-line" role="switch" aria-label="推荐到书桌" aria-checked={doc.featured} onclick={()=>change('featured',!doc.featured)}>
    <Icon icon={LampDesk} size={18}/><span>推荐到书桌</span><i class={[{'on':doc.featured}]}></i>
   </button>
   {#if doc.featured&&featured.length>=3}
    <p class="hint">桌上只展示最近推荐的三篇，其他文章仍在书架和目录中。</p>
   {/if}
   <button class="toggle-line" role="switch" aria-label="交给悠悠阅读" aria-checked={doc.yuyu} onclick={()=>change('yuyu',!doc.yuyu)}>
    <Icon icon={BookOpen} size={18}/><span>交给悠悠阅读</span><i class={[{'on':doc.yuyu}]}></i>
   </button>
   {#if doc.yuyu}
    <p class="hint">{other?'发布后替换她手中的《'+other.liveTitle+'》。':'点击悠悠手中的书会打开这篇文章。'}</p>
   {/if}
   <div class="swatch-group">
    <label for="spine">书脊颜色<small>{doc.spine?'自选':'自动'}</small></label>
    <div class="swatches">
     {#each colors as color,i}
      <button class={[{'chosen':doc.spine===color,'auto-color':!color}]} aria-label={swatchNames[i]} title={swatchNames[i]} aria-pressed={doc.spine===color}
       style:background-color={color||'#f8f7f2'} onclick={()=>change('spine',color)}>
       {#if color&&doc.spine===color}<Icon icon={Check} size={13} weight={2.5}/>{/if}
      </button>
     {/each}
     <input id="spine" type="color" title="自定义颜色" value={doc.spine||'#316778'} oninput={e=>change('spine',e.currentTarget.value)}/>
    </div>
   </div>
  </div>
  <button class="cover-option" onclick={cover}>
   <Icon icon={ImagePlus} size={16}/>{doc.cover?'更换文章封面':'设置文章封面'}<span class="option-chevron">›</span>
  </button>
 </fieldset>
</aside>

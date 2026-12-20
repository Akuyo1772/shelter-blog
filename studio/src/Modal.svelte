<script>
 import {onMount} from 'svelte'
 import {X} from 'lucide'
 import Icon from './Icon.svelte'
 let {title,close,kind='',children}=$props()
 let box
 onMount(()=>{
  box.showModal()
  box.querySelector('[data-first]')?.focus()
  return ()=>box?.close()
 })
</script>

<dialog class={'window dlg-'+kind} aria-label={title} bind:this={box}
 oncancel={e=>{e.preventDefault();close()}}
 onpointerdown={e=>{if(e.target===box){
  const bounds=box.getBoundingClientRect()
  if(e.clientX<bounds.left||e.clientX>bounds.right||e.clientY<bounds.top||e.clientY>bounds.bottom)close()
 }}}>
 <div class="window-title">
  <h2>{title}</h2>
  <button class="icon" type="button" aria-label="关闭" onclick={close}><Icon icon={X} size={20}/></button>
 </div>
 {@render children()}
</dialog>

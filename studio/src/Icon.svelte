<script>
 let {icon, size=18, weight=1.75}=$props()
</script>
<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={weight} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
 {#each icon as [tag,attrs]}
  <svelte:element this={tag} {...attrs} />
 {/each}
</svg>

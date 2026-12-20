// Each cue carries Japanese, a translation, local audio and its energy envelope.
export function conversation(cues,remember,start,finish,still){
 const el=id=>document.getElementById(id)
 const talk=el('talk'),answers=el('answers'),history=el('history'),audio=new Audio()
 const routes=[
  [['第四十七页。',1],['第四十六页？',3],['你的书签掉了。',4]],
  2,6,6,5,6,[['下次再考你。',7],['今天想陪你坐一会儿。',8]],
  null,[['嗯，我陪你。',9],['下次再来。',7]],10,null
 ]
 let cue=0,timer,auto=false,muted=remember('mute')==='1',revision=0
 const volume=el('volume')
 volume.value=remember('volume')??80
 function sound(){
  audio.volume=Number(volume.value)/100
  audio.muted=muted
  el('mute').textContent=muted?'静音':'语音'
  el('mute').setAttribute('aria-pressed',String(!muted))
 }
 sound()
 volume.oninput=()=>{remember('volume',volume.value);muted=false;remember('mute','0');sound()}
 el('mute').onclick=()=>{muted=!muted;remember('mute',muted?'1':'0');sound()}
 function schedule(){
  clearTimeout(timer)
  if(auto&&talk.open&&history.hidden&&typeof routes[cue]==='number'&&audio.ended)
   timer=setTimeout(()=>show(routes[cue]),620)
 }
 audio.onended=schedule
 el('auto').onclick=()=>{auto=!auto;el('auto').setAttribute('aria-pressed',String(auto));schedule()}
 function play(){
  clearTimeout(timer)
  const token=++revision
  audio.pause()
  audio.src=cues[cue][2]
  audio.play().catch(()=>{if(token===revision)el('repeat').textContent='播放'})
 }
 el('repeat').onclick=play
 function show(i){
  if(i==null){close();return}
  cue=i
  const [ja,zh]=cues[i]
  el('ja').textContent=ja;el('zh').textContent=zh
  history.textContent+='悠悠　'+zh+'\n'+ja+'\n\n'
  el('repeat').textContent='重听'
  answers.replaceChildren()
  const route=routes[i]
  for(const [label,next] of Array.isArray(route)?route:[[route==null?'陪她看书':'继续　›',route]]){
   const b=document.createElement('button');b.textContent=label
   b.onclick=()=>{if(Array.isArray(route))history.textContent+='我　'+label+'\n\n';show(next)}
   answers.append(b)
  }
  answers.firstChild.focus({preventScroll:true})
  play()
 }
 function log(open){
  history.hidden=!open;answers.hidden=el('say').hidden=open
  el('log').textContent=open?'返回':'记录'
  if(open)history.scrollTop=history.scrollHeight
  schedule()
 }
 el('log').onclick=()=>log(history.hidden)
 function close(){
  if(!talk.open)return
  ++revision;clearTimeout(timer);audio.pause();talk.close()
  document.body.classList.remove('talking');finish()
 }
 el('bye').onclick=close
 talk.oncancel=e=>{e.preventDefault();if(history.hidden)close();else log(false)}
 el('chat').onclick=()=>{
  if(!start())return
  document.body.classList.add('talking')
  history.textContent='';log(false);talk.showModal();show(0)
 }
 return expression=>{
  if(!talk.open||still.matches)return
  expression.smile=[1,4,8,10].includes(cue)?.11:.84
  expression.alert=cue===1?.96:.14
  const levels=cues[cue][3],frame=audio.currentTime*25,i=Math.floor(frame)
  const sample=j=>((levels[j-1]||0)+2*(levels[j]||0)+(levels[j+1]||0))/400
  expression.speech=audio.paused?0:sample(i)*(1-frame+i)+sample(i+1)*(frame-i)
 }
}

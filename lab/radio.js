// Original music-box motif. Only create an audio context on explicit user input.
export function radio(button){
 let ctx,timer,step=0,next
 const melody=[62,69,73,76,74,0,69,66,59,66,69,73,71,0,66,0,55,62,66,69,71,0,69,66,57,64,69,73,66,64,62,0]
 function note(n,start,gain){
 const f=440*2**((n-69)/12)
 for(const [k,a] of [[1,1],[2,.19],[3.01,.055]]){
 const osc=ctx.createOscillator(),env=ctx.createGain()
 osc.frequency.value=f*k
 env.gain.setValueAtTime(0,start);env.gain.linearRampToValueAtTime(gain*a,start+.035)
 env.gain.exponentialRampToValueAtTime(.00001,start+2.8)
 osc.connect(env);env.connect(ctx.destination);osc.start(start);osc.stop(start+3)
 }}
 function schedule(){
 if(next<ctx.currentTime)next=ctx.currentTime+.04
 while(next<ctx.currentTime+.35){
 const n=melody[step%32]
 if(n)note(n,next,.038)
 if(step%4===0)note([38,45,35,42,31,38,33,40][step/4%8],next,.026)
 next+=step%2?.43:.5;step++
 }}
 function stop(){
 clearInterval(timer);ctx?.close();ctx=null;button.textContent='收音机';button.setAttribute('aria-pressed','false')
 }
 button.onclick=()=>{
 if(ctx)return stop()
 ctx=new AudioContext();ctx.resume();next=ctx.currentTime+.04;step=0;schedule()
 timer=setInterval(schedule,180);button.textContent='停止播放';button.setAttribute('aria-pressed','true')
 }
 window.addEventListener('pagehide',stop)
 return stop
}

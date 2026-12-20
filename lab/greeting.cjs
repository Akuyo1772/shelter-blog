// Seconds. The same samples drive the head, gaze, hands and collision tests.
const duration=5.25
const rest=[.384,-.034,-.056],up=[.096,-.158,.046]
const eyeCentre=[.050,-.022,.116]
// Spine in torso coordinates. Local -Z points from the text towards the reader.
const reading={y:.347,z:.38,pitch:.58,fold:.29}
function smooth(t,a,b){
 const u=Math.min(1,Math.max(0,(t-a)/(b-a)))
 return u*u*u*(10+u*(6*u-15))
}
function pose(head,book,t,breath=0,tilt=0){
 const hold=(a,b,c,d)=>smooth(t,a,b)-smooth(t,c,d)
 // She finishes the line, looks towards the visitor and only then
 // straightens her neck. After the pause the eyes return to the page first.
 const lift=hold(.19,1.54,3.35,4.94)
 const turn=hold(.14,1.22,3.57,4.85)
 const lean=hold(.47,1.78,3.26,4.72)
 const release=hold(.39,1.74,3.75,5.09)
 const settle=hold(1.03,1.46,1.46,2.12)-hold(4.42,4.91,4.91,5.25)
 const pause=hold(.0,.17,.17,.57)
 const nod=hold(2.04,2.52,2.52,3.24)
 const lag=lift-hold(.36,1.71,3.53,5.12)
 const sweep=lean-hold(.64,1.95,3.44,4.90)
 const drift=turn-hold(.27,1.35,3.73,5.01)
 const rebound=hold(1.18,1.65,1.65,2.22)-hold(4.46,4.95,4.95,5.25)
 const pitch=rest[0]+(up[0]-rest[0])*lift+.013*pause-.009*settle+.022*nod
 const yaw=rest[1]+(up[1]-rest[1])*turn-.009*drift+.006*nod
 const roll=rest[2]+(up[2]-rest[2])*lean+.016*sweep-.011*nod
 head.rotation.set(pitch,yaw,roll)
 head.position.set(-.007*turn-.001*nod,.668+breath+.005*lift-.0017*nod,.035-.009*lift+.002*pause)
 // Let the chest follow the head through a much smaller arc. The
 // elbows stay down while the breath reaches the collar and shoulders.
 const torso=head.userData.torso
 if(torso){
  const ease=hold(.36,1.58,3.56,4.97)
  torso.rotation.set(-.014*ease+.003*nod, -.023*turn,.009*lean-.005*nod)
  torso.position.y=breath*.83+.0042*ease-.0029*nod
 }
 head.userData.sway=.296*lag+.061*drift-.018*rebound
 head.userData.rebound=2.7*sweep-.46*rebound+.12*nod
 head.userData.chain=.16*drift-.34*sweep+.045*rebound
 // The right hand holds the place. The left cover lowers a little more.
 book.position.set(-.002*release,reading.y+breath*.6-.023*release,reading.z+.006*release)
 book.rotation.set(reading.pitch+tilt+.062*release,.007*release,-.021*release)
 book.userData.release=release
 book.userData.pressure=.62*hold(.14,.89,3.92,5.06)+.38*hold(.77,1.16,1.16,1.9)
 return {
   contact:hold(.149,.415,3.221,3.713),
   blink:hold(.086,.194,.232,.393)+hold(3.24,3.39,3.473,3.701),
   smile:hold(1.16,2.18,3.05,4.21),
   alert:hold(.215,.62,.62,1.57)
 }
}
module.exports={duration,pose,reading,rest,up,eyeCentre}

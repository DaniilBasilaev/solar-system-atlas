const held=new Set()
let flight=null,relock=null,route=null,parked=null,selected=-1
const finer=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:4})
const unitName=(n,k=1)=>finer.format(round(n*k)/k)
const distanceText=d=>d>14959787?unitName(d/AU,100)+' а. е.':unitName(max(0,d),d<30?10:1)+' км'
const speedText=v=>v>=AU*.08?unitName(v/AU,100)+' а. е./с':v<1?unitName(v*1000)+' м/с':unitName(v)+' км/с'
const logMix=(a,b,k)=>exp(mix(log(max(.01,a)),log(max(.01,b)),k))
const slerpDir=(a,b,k)=>a.clone().applyQuaternion(new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(a,b),k)).normalize()
const eyeAngle=v=>[atan2(v.x,v.z),Math.asin(clamp(v.y,-.999999,.999999))]
const backVec=()=>cam.getWorldDirection(new V()).negate()
function useGaze(back){
 const [a,b]=eyeAngle(back)
 yaw=aimY=a;alt=aimA=b
}
function poseAt(pos,back,fov){
 cam.position.copy(pos);cam.fov=fov;cam.lookAt(pos.clone().addScaledVector(back,-1e4));cam.userData={target:pos.clone().addScaledVector(back,-1e4),roll:0}
}
function saveView(){
 if(level!==1||focus<0)return
 const ref=flight?flight.anchor:route?0:focus
 parked={i:focus,ref,offset:cam.position.clone().sub(body[ref].real),back:backVec(),fov:cam.fov,manual:!!(route||flight),speed:flight?.maxSpeed||0}
}
function restoreView(){
 if(!parked)return
 const p=parked
 enter(p.i,1)
 const pos=p.offset.clone().add(body[p.ref].real)
 poseAt(pos,p.back,p.fov)
 if(p.manual){
  startFree(p.ref);if(p.speed)flight.maxSpeed=p.speed
 }else{
  useGaze(p.offset.clone().normalize());zoom=aimZ=calcDistance()/p.offset.length()
 }
 present()
}
function startFree(anchor=focus){
 if(route){
   const closest=body.reduce((a,b)=>gapTo(cam.position,b)<gapTo(cam.position,a)?b:a)
   if(gapTo(cam.position,closest)<closest.r*60)anchor=closest.i
 }
 held.clear();relock=null;route=null
 const offset=cam.position.clone().sub(body[anchor].real)
 flight={anchor,offset,fov:cam.fov,vel:new V(),maxSpeed:clamp(offset.length()*.34,.02,AU*2),boost:1}
 useGaze(backVec());aimZ=zoom=1
 loadParent()
 present()
}
function detach(){
 skySeeking=null
 if(flight){flight.shot=null;flight.track=null;flight.aim=null}
}
function pilot(){
 closeBook();skySeeking=null
 if(level!==1){
  if(parked&&level===0){restoreView();if(flight)return}
  else if(!level){
   const b=eyeVec(yaw,alt)
   enter(0,1);poseAt(b.clone().multiplyScalar(5*AU),b,47)
  }else{
   const pos=cam.position.clone(),b=backVec();enter(system,1);poseAt(pos,b,43)
  }
  startFree();return
 }
 if(flight){
  held.clear()
  const composed=flight.track
  const offset=cam.position.clone().sub(body[focus].real),d=offset.length()
  if(d>body[focus].r*1300){go(focus);return}
  relock={start:performance.now(),q:cam.quaternion.clone(),fov:cam.fov}
  cam.fov=33
  if(composed){
    relock.offset=offset;const [a,b]=stdPose()
    useGaze(eyeVec(a,b));zoom=aimZ=1;flight=null
  }else{
    useGaze(offset.normalize());flight=null
    zoom=calcDistance()/max(d,limitR(body[focus]));setZoom(zoom)
  }
  present()
 }else startFree(route?0:focus)
}
function sceneFrame(i,target,rise=1){
 const n=body[i],star=target===0
 const to=body[target].real.clone().sub(n.real),gap=to.length(),q=to.normalize()
 let up=Y.clone().addScaledVector(q,-q.y)
 if(up.length()<.05)up=X.clone().addScaledVector(q,-q.x)
 up.normalize()
 const L=n.u.lightDir.value
 if(!star)up.addScaledVector(L.clone().addScaledVector(q,-L.dot(q)),.35).normalize()
 const dist=max((star?1.168:1.26)*n.r,limitR(n)*1.045)
 const half=Math.asin(clamp(body[target].r/gap,0,1))
 const sep=Math.asin(n.r/dist)+half+mix(-.044,star?.077:.094,rise)
 const end=up.clone().multiplyScalar(sin(sep)).addScaledVector(q,-cos(sep)).normalize()
 const offset=end.clone().multiplyScalar(dist)
 const sight=body[target].real.clone().sub(n.real).sub(offset).normalize()
 const lower=end.clone().negate();lower.addScaledVector(sight,-lower.dot(sight)).normalize()
 const tilt=star?.029:min(half+1.6*RAD,13*RAD)
 const gaze=sight.multiplyScalar(cos(tilt)).addScaledVector(lower,sin(tilt)).normalize().negate()
 const vfov=star?33:clamp(half*3.4/RAD+21,36,84)
 return {offset,gaze,vfov}
}
function horizon(target=system){
 closeBook();skySeeking=null
 if(typeof target!=='number') target=system
 if(target===focus&&flight?.track){pilot();return}
 if(level!==1||target===focus||!focus)return
 if(route)route=null
 if(!flight)startFree()
 const f=flight,n=body[focus]
 if(cam.position.distanceTo(n.real)>n.r*100&&target!==focus){
   lookAtBody(target);return
 }
 held.clear()
 f.anchor=focus;f.offset.copy(cam.position).sub(n.real)
 f.track={target};f.aim=null
 f.shot={start:performance.now(),back:backVec(),offset:f.offset.clone(),fov:cam.fov}
 f.vel.set(0,0,0);f.fov=sceneFrame(focus,target).vfov
 present()
}
function lookAtBody(i){
 if(!flight)startFree()
 detach()
 const back=cam.position.clone().sub(body[i].real).normalize(),[a,b]=eyeAngle(back)
 aimY=yaw+wrap(a-yaw);aimA=b;flight.aim=i
}
function aimForSun(){if(focus>0)horizon(0);else if(flight)lookAtBody(0)}
const controlAxis=(a,b)=>Number(held.has(a))-Number(held.has(b))
function fly(dt){
 steerSky()
 const f=flight,n=body[focus],parent=body[f.anchor],s=f.shot
 let pos=f.offset.clone().add(parent.real)
 if(f.track){
  const k=!s||reduced?1:blendRange(performance.now()-s.start,0,1690)
  const {offset,gaze,vfov}=sceneFrame(focus,f.track.target,blendRange(k,.43,1))
  if(s){
   f.offset.copy(slerpDir(s.offset.clone().normalize(),offset.clone().normalize(),k)).multiplyScalar(logMix(s.offset.length(),offset.length(),k))
   useGaze(slerpDir(s.back,gaze,k));cam.fov=mix(s.fov,vfov,k)
   if(k===1)f.shot=null
  }else{
    f.offset.copy(offset);useGaze(gaze)
  }
  pos.copy(n.real).add(f.offset)
 }else{
  if(f.aim!=null){
    const [a,b]=eyeAngle(pos.clone().sub(body[f.aim].real).normalize())
    aimY=yaw+wrap(a-yaw);aimA=b
  }
  const k=reduced?1:1-exp(-dt*17)
  yaw+=(aimY-yaw)*k;alt+=(aimA-alt)*k
 }
 cam.fov+=(f.fov-cam.fov)*(reduced?1:1-exp(-dt*8))
 const back=eyeVec(yaw,alt),side=new V(cos(yaw),0,-sin(yaw)),up=new V().crossVectors(back,side)
 const vel=new V().addScaledVector(back,controlAxis('KeyS','KeyW')).addScaledVector(side,controlAxis('KeyD','KeyA')).addScaledVector(up,controlAxis('KeyE','KeyQ'))
 f.vel.lerp(vel.normalize(),reduced?1:1-exp(-dt*10))
 if(f.vel.lengthSq()<.000001)f.vel.set(0,0,0)
 let nearest=n,safe=Infinity
 for(const x of body){
   const distance=max(.026*x.r,gapTo(pos,x)+x.r*.045)
   if(distance<safe){safe=distance;nearest=x}
 }
 const fast=held.has('ShiftLeft')||held.has('ShiftRight')
 f.boost+=((fast?12:1)-f.boost)*(1-exp(-dt*7))
 const speed=min(f.maxSpeed*f.boost,safe*(fast?5.85:2.33))
 pos.addScaledVector(f.vel,speed*dt)
 for(const x of body){
  const off=tmp.copy(pos).sub(x.real)
  if(off.length()<limitR(x))pos.copy(x.real).addScaledVector(off.lengthSq()?off.normalize():back,limitR(x))
 }
 if(!f.track&&f.vel.lengthSq()>.0001){
   if(nearest.i&&safe<nearest.r*34)f.anchor=nearest.i
   else if(f.anchor&&pos.distanceTo(parent.real)>parent.r*56)f.anchor=0
   if(nearest.i!==focus&&safe<nearest.r*20){
     focus=nearest.i;system=groupOf(focus)
     requestDetail(focus);loadParent();present()
   }
 }
 f.offset.copy(pos).sub(body[f.anchor].real)
 poseAt(pos,back,cam.fov)
 const d=pos.distanceTo(nearest.real)-nearest.r
 $('caption').textContent=(f.track?(f.track.target?'Вид на планету':'Вид на Солнце')+' · '+unitName(cam.fov,10)+'°':names[nearest.i]+' · '+distanceText(d)+' · '+unitName(cam.fov,10)+'°')
 $('speedNow').textContent=speedText(speed*f.vel.length())
 $('limitNow').textContent=speedText(f.maxSpeed)+(speed<f.maxSpeed*.97&&f.vel.lengthSq()>.1?' · торможение':'')
}
function speedChange(delta){
 if(!flight)return
 flight.maxSpeed=clamp(flight.maxSpeed*exp(delta),.001,12*AU)
}


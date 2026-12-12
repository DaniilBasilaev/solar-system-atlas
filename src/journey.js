function voyage(i){
 const n=body[i],wasMap=level===0
 let from
 if(wasMap)from=parked
 else{
  const k=flight?flight.anchor:level>1?system:route?0:focus
  from={i:k,ref:k,offset:cam.position.clone().sub(body[k].real),back:backVec(),fov:cam.fov}
 }
 const first=!from
 const direction=eyeVec(yaw,alt)
 if(first){
  const approach=n.real.clone().addScaledVector(direction,max(2.1*AU,n.real.length()*.34))
  from={ref:0,i:-1,offset:approach,back:direction,fov:43}
 }
 const pos=body[from.ref].real.clone().add(from.offset)
 const gap=pos.distanceTo(n.real)
 if(gap<n.r*1.05){go(i);return}
 enter(i,1)
 const intra=(from.i>=0&&groupOf(from.i)===n.p)||gap<.035*AU
 const short=from.ref===i&&gap<80*n.r
 // Seconds, independent of simulation speed. Reserve most time for the visible part.
 const small=intra||short
 const localTime=short?5.4:clamp(4.6+.39*log(max(1,gap/n.r)),5.78,7.82)
 const launch=short||first?0:intra?.14*localTime:1.75
 const cross=short?0:first?.82:intra?.056*localTime:1.16+.26*log(1+gap/AU)
 const near=short?0:small?.25*localTime:launch+cross+1.48
 const dawn=short?.32*localTime:small?(i>9?.49:.54)*localTime:near+4.04
 const turn=small?(i>9?.735:.69)*localTime:dawn+(i===0?1.05:i>9?4.2:2.12)
 const duration=small?localTime:turn+4.1
 const [a,b]=stdPose()
 route={from,first,duration,intra,t:0,vec:eyeVec(a,b),done:calcDistance(),lookX:0,lookY:0,short,small,
  launch,cross,near,dawn,turn,clock:0,skipAt:near/duration,spins:{}}
 present()
 cruise(0)
}
function skipMiddle(){
 if(!route)return
 const q=route
 if(q.t>=q.skipAt){go(focus);return}
 q.clock=q.near;q.t=q.skipAt
 q.lookX=0;q.lookY=0
}
function ease5(x,a,b){
 const t=clamp((x-a)/max(b-a,.00001),0,1)
 return t*t*t*(10+t*(-15+6*t))
}
function cruise(dt){
 const trip=route
 if(!trip)return
 // A C2 velocity ramp with a lower peak rate for short passages.
 const ease=trip.small?(s,lo,hi)=>{
   const u=clamp((s-lo)/max(.00001,hi-lo),0,1),a=.26
   if(u>=a&&u<=1-a)return (u-a*.5)/(1-a)
   const w=min(u,1-u)/a,v=a*w*w*w*(1-w/2)/(1-a)
   return u<.5?v:1-v
 }:ease5
 // Avoid the pole singularity of lookAt. Retain the same arc if targets cross ±π.
 const arc=(id,a,b,u)=>{
  if(u<=0)return a.clone()
  if(u>=1)return b.clone()
  const [x,y]=eyeAngle(a),[v,w]=eyeAngle(b)
  let dx=wrap(v-x)
  if(trip.spins[id]!=null)dx+=TAU*round((trip.spins[id]-dx)/TAU)
  trip.spins[id]=dx
  return eyeVec(x+dx*u,mix(y,w,u))
 }
 const {from,vec,first}=trip,n=body[focus],p=n.real
 trip.clock=min(trip.duration,trip.clock+dt)
 const seconds=trip.clock
 trip.t=seconds/trip.duration
 const t=trip.t,origin=body[from.ref].real,depart=origin.clone().add(from.offset)
 const D=max(1,depart.distanceTo(p)),away=depart.clone().sub(p).normalize()
 const begin=from.offset.clone().normalize(),r0=from.offset.length()
 const approach=trip.small?min(D*.86,max(14*n.r,min(D*.31,100*n.r))):min(D*.31,max(n.r*260,D*.033))
 const takeoff=first?0:min(D*.11,max(r0,body[from.ref].r*22))
 const midVector=away.clone()
 const camStart=depart.clone().addScaledVector(begin,takeoff)
 const camEnd=p.clone().addScaledVector(midVector,approach)
 let pos,gaze,fov,tag
 let endTurn=eyeVec(...stdPose())
 if(focus===0)endTurn=vec
 // A logarithmic rise from orbit, then a shallow arc above the ecliptic.
 const A=trip.launch/trip.duration,B=(trip.launch+trip.cross)/trip.duration
 const short=trip.short
 if(t<A&&!short){
    const u=ease(t,0,A)
    const r=logMix(r0,r0+takeoff,u)
    pos=origin.clone().addScaledVector(begin,r)
    const toward=pos.clone().sub(p).normalize()
    gaze=arc(0,from.back,toward,ease(t,0,A))
    fov=mix(from.fov,50,u);tag='Отлёт'
 }else if(t<B&&!short){
    const u=ease(t,A,B)
    pos=camStart.clone().lerp(camEnd,u)
    const h=(trip.intra?.074:.052)*D*sin(Math.PI*u)
    pos.y+=h
    gaze=pos.clone().sub(p).normalize()
    fov=mix(first?from.fov:50,43,u)
    tag='Перелёт'
 }else{
    const {near,dawn,turn}=trip
    const b=trip.launch+trip.cross
    const k=ease(seconds,near,dawn)
    const local=focus>0
    const last=turn
    let frame
    if(local){
     frame=sceneFrame(focus,0,ease(seconds,dawn-.33,focus>9?dawn+(turn-dawn)*.46:turn-.18))
     if(focus>9){
       const mom=sceneFrame(focus,system)
       const m=ease(seconds,dawn+(turn-dawn)*.22,turn-.12)
       frame.offset=arc(1,frame.offset.normalize(),mom.offset.clone().normalize(),m).multiplyScalar(mix(max(1.168*n.r,limitR(n)*1.045),mom.offset.length(),m))
       frame.gaze=arc(2,frame.gaze,mom.gaze,m)
       frame.vfov=mix(frame.vfov,mom.vfov,m)
     }
    }else{
      const tangent=new V().crossVectors(Y,endTurn).normalize()
      const v=slerpDir(tangent,endTurn,.41)
      frame={offset:v.clone().multiplyScalar(2.67*n.r),gaze:v.clone().addScaledVector(Y,-.16).normalize(),vfov:57}
    }
    const finish=ease(seconds,last,trip.duration)
    const reach=frame.offset.length()
    const off=frame.offset.normalize()
    const startRadius=short?D:approach
    const originDir=short?depart.clone().sub(p).normalize():midVector
    const back=short?from.back:originDir
    const turnIn=ease(seconds,b,dawn-.15)
    const dir=arc(4,arc(3,originDir,off,turnIn),endTurn,finish)
    const bridge=short?startRadius:min(startRadius,(trip.small?9:8.6)*n.r)
    const dist=short?startRadius:logMix(startRadius,bridge,blendRange(seconds,b,near+(trip.small?.235:.52)))
    const r=logMix(logMix(dist,reach,k),trip.done,finish)
    pos=p.clone().addScaledVector(dir,r)
    const tilt=ease(seconds,near+(dawn-near)*.36,dawn)
    gaze=arc(7,arc(6,short?arc(5,back,dir,k):dir,frame.gaze,tilt),endTurn,finish)
    fov=mix(mix(short?from.fov:43,frame.vfov,k),33,finish)
    tag=seconds<dawn?'Подлёт':seconds>=last?'Выход на орбиту':!focus?'Корона':focus>9&&seconds>dawn+(turn-dawn)*.52?'Родная планета':'Рассвет'
 }
 if(!pos||!Number.isFinite(pos.x)){go(focus);return}
 poseAt(pos,gaze,fov)
 if(trip.lookX||trip.lookY){
   cam.rotateY(trip.lookX);cam.rotateX(trip.lookY)
 }
 const distance=pos.distanceTo(p)-n.r
 $('caption').textContent=tag+' · '+distanceText(max(0,distance))
 $('trackFill').style.transform='scaleX('+t+')'
 $('remaining').textContent=Math.ceil(trip.duration*(1-t))+' с'
 $('skip').textContent=t<trip.skipAt?'К подлёту':'На орбиту'
 $('course').hidden=!trip.lookX&&!trip.lookY
 if(t>=1){
   route=null
   if(abs(trip.lookX)+abs(trip.lookY)>.02){startFree();return}
   useGaze(endTurn);cam.fov=33;zoom=aimZ=1;present()
 }
}

function dismissCard(){
 selected=-1
 $('choice').hidden=true
 document.body.classList.remove('picking')
}
function selectBody(i){
 closeBook()
 if(i<0){dismissCard();return}
 selected=i
 document.body.classList.add('picking')
 const n=body[i]
 $('destName').textContent=names[i]
 $('destType').textContent=i===0?'Звезда':i===9?'Плутон и Харон':i<10?'Планета':'Спутник · '+names[n.p]
 $('choice').hidden=false
 $('direct').hidden=level!==1
 $('depart').disabled=false
 $('choice').scrollTop=0;updateChoice()
}
function updateChoice(){
 if(selected<0)return
 const i=selected,n=body[i]
 const observer=level?cam.position:parked?body[parked.ref].real.clone().add(parked.offset):null
 const d=observer?observer.distanceTo(n.real)-meters[i]:n.real.length()
 $('destDist').textContent=observer?'До поверхности · '+distanceText(max(0,d)):!i?'Центр Солнечной системы':'От Солнца · '+distanceText(d)
}
function enter(i,mode){
 closeBook();skySeeking=null
 dismissCard();held.clear();flight=route=relock=transition=null
 cam.fov=33;level=mode;focus=i;system=groupOf(i);setMinor(-1);setHighlight(-1)
 updatePos()
 const [a,b]=stdPose();yaw=aimY=a;alt=aimA=b;zoom=aimZ=1
 if(mode===1&&([5,9,24,10].includes(i)||i>=25)){
  const v=eyeVec(a,b).applyQuaternion(body[i].axis.quaternion.clone().invert())
  const lng=i>=25?[.32,.90,.38,.54,.56,.47][i-25]:i===5?.893:i===24?.5:i===9?.981:.53
  const n=body[i];n.offset=(n.offset||0)+atan2(v.x,v.z)-TAU*(lng-.25)-n.mesh.rotation.y
 }
 requestDetail(mode===1?i:-1)
 if(mode===1&&i>9)loadParent()
 if(!pathOn&&level!==1)togglePaths()
}
function go(i,mode=i<0?0:1,animate=true){
 if(level===1&&mode!==1)saveView()
 if(animate&&cam.userData.target&&!reduced&&!route){
   $('shade').animate([{opacity:.74},{opacity:0}],{duration:420,easing:'ease-out'})
 }
 enter(i,mode)
 present();updatePos();updateCamera(0)
}
function back(){
 if(section){endCut();return}
 if(reading()){closeBook();return}
 if(selected>=0){dismissCard();return}
 if(route){startFree(0);return}
 if(flight){pilot();return}
 if(!level){if(parked)restoreView();return}
 if(level>1)go(system)
 else if(focus>9)go(system,2)
 else go(-1)
}
function present(){
 const map=level===0,big=level===1,all=level===3
 document.body.classList.toggle('local',big)
 document.body.classList.toggle('travel',!!route)
 $('controls').hidden=!flight
 $('journey').hidden=!route
 $('journeyName').textContent=route?'Автопилот · '+names[focus]:''
 $('maneuvers').hidden=level>1
 $('horizon').hidden=!big||(focus<10&&!flight?.track)
 $('toSun').hidden=!big||focus===0
 $('resume').hidden=!map||!parked
 $('source').hidden=!big||!!flight||!!route||!(focus===9||focus>=24)
 if(!$('source').hidden)$('source').textContent=body[focus].u.original.value?'Вернуть реконструкцию':'Показать исходную карту'
 $('pilot').lastElementChild.textContent=flight?'На орбиту':map?'Свободный полёт':'Полёт'
 $('pilot').setAttribute('aria-pressed',String(!!flight))
 const moons=satellites(system),few=minor.filter(m=>m[0]===system).length
 $('title').textContent=map?'Солнечная система':names[focus]
 $('over').textContent=map?'Обзор орбит':route?'Автопилот':flight?'Свободный полёт':big?focus>9?'Спутник  /  '+names[system]:focus===0?'Звезда':'Орбитальная камера':all?'Малые спутники':'Спутники'
 $('caption').textContent=map?'Размеры и расстояния сжаты':big?'Средний радиус  '+format.format(meters[focus])+' км':all?few+' объектов · Схема орбит':'Орбиты в едином масштабе'
 $('back').hidden=map
 $('back').textContent=route?'← Карта':flight?'← На карту':big&&focus>9?'← '+names[system]:level>=2?'← К планете':'← Система'
 $('targets').hidden=map||(!moons.length&&!few)
 $('satellites').hidden=!moons.length||level===2
 $('satellites').textContent='Спутники · '+moons.length
 $('allMoons').hidden=!few||all||big&&moons.length>0
 $('allMoons').textContent='Малые луны · '+few
 $('detail').hidden=focus!==5||!big||!!flight
 $('context').textContent=''
 document.title=map?'Атлас · Солнечная система':names[focus]+' · Атлас'
 refreshTime()
}
function guide(){
 updateChoice()
 document.body.classList.toggle('composed',!!flight?.track)
 $('horizon').hidden=level!==1||(focus<10&&!flight?.track)
 const guide=$('sight')
 if(level!==1||(!route&&!flight)||!pathOn||selected>=0||route&&route.clock>route.near+.25||chosenSky&&flight&&!flight.track){guide.hidden=true;return}
 const i=flight?.track?.target??flight?.aim??focus
 const n=body[i]
 const diff=n.real.clone().sub(cam.position),v=diff.clone().applyQuaternion(cam.quaternion.clone().invert())
 const s=height/2/Math.tan(cam.fov*RAD*.5)
 let x=v.x*s/max(1,-v.z),y=-v.y*s/max(1,-v.z)
 const offsetX=max(60,width*.5-94),offsetY=max(20,height*.5-174)
 const edge=v.z>=0||abs(x)>offsetX||abs(y)>offsetY
 if(!edge&&(n.angularPx>18||flight?.track||route?.t>.7)){guide.hidden=true;return}
 if(edge){
   const ratio=max(1,abs(x)/offsetX,abs(y)/offsetY);x/=ratio;y/=ratio
   if(abs(x)+abs(y)<10)x=offsetX
 }
 guide.hidden=false
 guide.style.left=width/2+x+'px';guide.style.top=height/2+y+(edge?0:22)+'px'
 guide.textContent=(edge?(abs(y)>abs(x)?y<0?'↑ ':'↓ ':x<0?'← ':'→ '):'')+names[i]
 guide.dataset.target=i
}
$('sight').onclick=()=>{if(route){route.lookX=route.lookY=0}else lookAtBody(+$('sight').dataset.target)}
$('toSun').onclick=aimForSun
$('resume').onclick=restoreView
$('skip').onclick=skipMiddle
$('hand').onclick=()=>startFree(0)
$('course').onclick=()=>{if(route)route.lookX=route.lookY=0}
$('dismiss').onclick=dismissCard
$('jump').onclick=()=>go(selected)
$('depart').onclick=()=>voyage(selected)
$('direct').onclick=()=>{const i=selected;dismissCard();lookAtBody(i)}
$('readMore').onclick=()=>openBook(selected)
$('accelerate').onclick=()=>speedChange(log(4));$('decelerate').onclick=()=>speedChange(-log(4))
document.querySelectorAll('.thrust').forEach(button=>{
 button.onpointerdown=e=>{
  button.setPointerCapture(e.pointerId);detach();held.add(button.dataset.key);button.classList.add('down')
 }
 button.onpointercancel=button.onlostpointercapture=button.onpointerup=()=>{held.delete(button.dataset.key);button.classList.remove('down')}
})


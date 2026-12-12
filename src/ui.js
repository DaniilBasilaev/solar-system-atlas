const rates=[0,1/86400,1/1440,1/24,.25,1,7,30,91.3125,365.25]
const speeds=['Пауза','1×','1 мин/с','1 ч/с','6 ч/с','1 сут/с','7 сут/с','30 сут/с','3 мес/с','1 год/с']
const tMin=Date.UTC(1800,0,1),tMax=Date.UTC(2049,11,31,23,59,59)
const dateText=new Intl.DateTimeFormat('ru-RU',{year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'UTC'})
let resume=3
function refreshTime(){
 const instant=new Date(J2000+day*DAY)
 const str=dateText.format(instant).replace(' г.,','').replace(' г.','')
 if($('date').textContent!==str)$('date').textContent=str
 $('date').title=instant.toISOString().slice(0,19).replace('T',' ')+' UTC · Изменить'
}
function tempo(v){
 v=clamp(Math.round(v),-9,9)
 if(v!==0)resume=v
 speed=v;running=v!==0
 const f=$('flow'),p=(v+9)/18*100
 f.value=String(v)
 f.style.setProperty('--low',min(p,50)+'%')
 f.style.setProperty('--high',max(p,50)+'%')
 const label=(v<0?'−':'')+speeds[abs(v)]
 $('rate').textContent=label;f.setAttribute('aria-valuetext',label);f.title=label
 $('play').innerHTML=running?'<svg viewBox="0 0 24 24"><path stroke-width="3" d="M8 6v12M16 6v12"/></svg>':'<svg viewBox="0 0 24 24"><path d="M7 4L20 12 7 20Z" fill="currentColor"/></svg>'
 $('play').title=(running?'Пауза':'Продолжить')+' (пробел)';$('play').setAttribute('aria-label',$('play').title)
 refreshTime()
}
function toggle(flag=!running){tempo(flag?resume:0)}
$('flow').oninput=e=>tempo(+e.currentTarget.value)
$('prevRate').onclick=()=>tempo(speed-1)
$('nextRate').onclick=()=>tempo(speed+1)
$('realtime').onclick=()=>tempo(1)
$('date').onclick=()=>{
 $('pickDate').value=new Date(J2000+day*DAY).toISOString().slice(0,16)
 $('datePicker').showModal()
}
$('timeForm').onsubmit=e=>{
 e.preventDefault()
 const t=Date.parse($('pickDate').value+':00Z')
 if(!Number.isFinite(t))return
 day=(clamp(t,tMin,tMax)-J2000)/DAY
 $('datePicker').close();refreshTime()
}
function tickClock(dt){
 const next=day+dt*rates[abs(speed)]*Math.sign(speed)
 day=clamp(next,(tMin-J2000)/DAY,(tMax-J2000)/DAY)
 if(day!==next)tempo(0)
 deltaTime+=Math.sign(speed)*dt
 refreshTime()
}

function setHighlight(i){
 highlight=i;
 $('stage').style.cursor=i>=0?'pointer':'';
 $('context').textContent=''
}
function togglePaths(){
 pathOn=!pathOn;
 $('orbits').setAttribute('aria-pressed',String(pathOn))
}
function pointer(e){
 cx=e.clientX;cy=e.clientY;
 point.set(cx/width*2-1,-cy/height*2+1);
 ray.setFromCamera(point,gfx);
 const picked=ray.intersectObjects(body.filter(n=>n.root.visible).map(n=>n.mesh),false)[0];
 return picked?.object.userData.i??-1
}
function placeLabels(){
 const avail=pathOn&&!transition&&level!==1;
 const taken=[],visible=[];
 const w=width,h=height,px=h*.5/Math.tan(cam.fov*.5*RAD);
 for(const n of body){
  if(!avail||!n.root.visible||(level>1&&n.p!==system)){n.label.hidden=true;continue}
  const p=n.screen.copy(n.pos).project(cam);const r=n.r*px/cam.position.distanceTo(n.pos);
  p.set((p.x+1)*w*.5,(1-p.y)*h*.5,p.z);
  const x=p.x,y=p.y;
  if(p.z>1||p.z<0||x<3||x>w-3||y<5||y>h-9){n.label.hidden=true;continue}
  if(n.i>=10){
    const planet=body[n.p],dist=cam.position.distanceTo(n.pos),other=cam.position.distanceTo(planet.pos);
    if(other<dist&&hypot(x-planet.screen.x,y-planet.screen.y)<planet.pixel){n.label.hidden=true;continue}
  }
  n.pixel=r;visible.push(n);
  const a=n.i===6?r*2:r;
  taken.push([x-a-1,y-r-1,x+a+1,y+r+1]);
 }
 if(w>650)taken.push([0,0,$('frame').getBoundingClientRect().right,113]);
 for(const n of visible){
   const {x,y}=n.screen,r=max(3,n.pixel);
   const tw=names[n.i].length*(w<740?6.55:7.6)+15,bh=w<740?22:25;
   const ex=n.i===6?r*1.65:r;
   const offsets=[[0,r+6],[0,-r-bh-5],[ex+tw/2+5,-bh/2],[-ex-tw/2-5,-bh/2],[0,r+31],[0,-r-bh-31],[ex+tw*.48,r+5],[-ex-tw*.48,r+5]];
   for(const side of [-1,1])for(const dy of [-1,1])for(const k of [.48,.91])offsets.push([side*(ex+tw*k),dy<0?-r-bh-6:r+6]);
   for(const dy of [1,-1])for(const dx of [-.57,0,.57])offsets.push([tw*dx,dy<0?-r-bh-37:r+37]);
   let chosen,score=Infinity,box;
   for(let [dx,dy] of offsets){
     dx=clamp(x+dx,tw*.5+3,w-tw*.5-3)-x;
     let hits=0,x1=x+dx-tw*.5,x2=x1+tw,y1=y+dy,y2=y1+bh;
     if(y1<12||y2>h-34)hits+=6;
     for(const [a,b,c,d] of taken)if(x2>a&&x1<c&&y2>b&&y1<d)hits++;
     
     const vy=dy+bh*.5,ds2=dx*dx+vy*vy
     for(const m of visible){
       if(m===n)continue
       const ax=m.screen.x-x,ay=m.screen.y-y
       const t=clamp((dx*ax+vy*ay)/max(ds2,.1),0,1)
       if(hypot(ax-dx*t,ay-vy*t)<max(3,m.pixel)+1.55)hits+=.57
     }
     if(hits<score){score=hits;chosen=[dx,dy];box=[x1,y1,x2,y2]}
     if(!hits)break
   }
   taken.push(box);
   n.label.hidden=false;n.label.classList.toggle('hot',highlight===n.i);
   n.label.style.transform='translate('+round(x)+'px,'+round(y)+'px)';
   n.bt.style.left=round(chosen[0])+'px';n.bt.style.top=round(chosen[1])+'px';
   
   n.dot.hidden=n.pixel>3.7||!level;
   if(!n.leader){
     n.leader=document.createElement('span');n.leader.className='leader';n.label.append(n.leader)
   }
   const tx=chosen[0],ty=chosen[1]+bh*.5,ds=hypot(tx,ty),ang=atan2(ty,tx)
   const gap=min(tw*.45/max(.001,abs(cos(ang))),bh*.47/max(.001,abs(sin(ang))))
   const len=ds-r-gap-2
   n.leader.hidden=len<6
   if(len>6){
    n.leader.style.width=len+'px'
    n.leader.style.transform='rotate('+ang+'rad) translateX('+(r+1)+'px)'
   }
 }
 if(level===3&&smallIndex>=0&&!transition&&pathOn){
   const p=moonPosition(minor[smallIndex],day,tmp).add(flecks.position).project(gfx);
   const x=(p.x+1)*w*.5,y=(1-p.y)*h*.5;
   $('minorName').hidden=x<0||x>w||y<0||y>h;
   $('minorName').textContent=minor[smallIndex][1];
   $('minorName').style.left=clamp(x+7,10,w-125)+'px';
   $('minorName').style.top=clamp(y+8,10,h-45)+'px'
 }else $('minorName').hidden=true
}
function lookup(){
 const q=$('find').value.trim().toLowerCase().replaceAll('ё','е'),list=$('results');
 list.replaceChildren();
 function row(name,tag,on,aliases=''){
  if(!(name+' '+aliases).toLowerCase().replaceAll('ё','е').includes(q))return;
  const btn=document.createElement('button');const text=document.createElement('span'),sm=document.createElement('small');
  text.textContent=name;sm.textContent=tag;btn.append(text,sm);
  btn.onclick=()=>{$('catalog').close();on()};list.appendChild(btn)
 }
 if(searchMode==='all')names.forEach((s,i)=>row(s,i===0?'Звезда':i<10?'Планета':'Спутник · '+names[groupOf(i)],()=>selectBody(i),slugs[i]));
 signs.forEach(s=>row(s.name,'Созвездие · '+s.id,()=>findSky(s),s.latin+' '+s.id))
 if(searchMode==='all')minor.forEach((m,j)=>row(m[1],names[m[0]]+' · схема',()=>{go(m[0],3);setMinor(j)}));
 if(!list.children.length)list.textContent='Совпадений нет'
}
const stage=$('stage'),c=$('space');
function move(e){
 const p=drag.get(e.pointerId);
 if(!p){
  if(transition)return;
  const id=pointer(e);
  if(id!==highlight)setHighlight(id);
  if(level===3){
    let best=-1,dist=100;
    for(let k=0;k<minorList.length;k++){
     const v=tmp.fromBufferAttribute(positions,k).add(flecks.position).project(gfx);
     const d=((v.x+1)*width*.5-cx)**2+((1-v.y)*height*.5-cy)**2;
     if(d<dist){dist=d;best=minorList[k]}
    }
    if(best>=0&&best!==smallIndex)setMinor(best)
  }
  return
 }
 const x=e.clientX,y=e.clientY;
 if(hypot(x-down[0],y-down[1])>4||drag.size>1)moving=true;
 if(route){
   route.lookX-=(x-p[0])*2.4/height;route.lookY=clamp(route.lookY-(y-p[1])*2.4/height,-1.49,1.49)
   drag.set(e.pointerId,[x,y]);return
 }
 if(drag.size===1){
  if(pin&&moving)pin.manual=true
  if(section?.opening&&moving)turnSection(true)
  if(flight&&moving)detach();
  const k=flight?1.6*cam.fov*RAD/height:3.1/min(width,height)/max(1,sqrt(aimZ));
  const dx=x-p[0],dy=y-p[1],a=cam.userData.roll||0;
  aimY-=(dx*cos(a)+dy*sin(a))*k;aimA=clamp(aimA+(dy*cos(a)-dx*sin(a))*k,-1.55,1.55)
 }else{
   const b=[...drag.values()].find(q=>p!==q);
   setZoom(aimZ*hypot(x-b[0],y-b[1])/max(1,hypot(p[0]-b[0],p[1]-b[1])))
 }
 drag.set(e.pointerId,[x,y])
}
c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);down=[e.clientX,e.clientY];drag.set(e.pointerId,down);moving=drag.size>1};
c.onpointermove=move;
c.onpointerup=e=>{
 if(!moving&&drag.size===1&&!transition){
   if(section){hitSlice(e);drag.delete(e.pointerId);return}
   const i=pointer(e);
   if(reading()&&i===focus&&level===1){drag.delete(e.pointerId);return}
   if(i<0||selected===i)dismissCard()
   else selectBody(i)
 }
 drag.delete(e.pointerId)
};
c.onpointercancel=c.onlostpointercapture=e=>drag.delete(e.pointerId);
c.onwheel=e=>{e.preventDefault();
 if(route)return
 if(flight&&!e.ctrlKey){
   speedChange(-clamp(e.deltaY*.008,-1.3,1.3))
   return
 }
 setZoom(aimZ*exp(-clamp(e.deltaY*.0012,-.4,.4)))};
$('back').onclick=()=>flight||route?go(-1):back();$('home').onclick=()=>go(-1);
$('orbits').onclick=togglePaths;$('play').onclick=()=>toggle();

$('satellites').onclick=()=>go(system,2);$('allMoons').onclick=()=>go(system,3);
$('plus').onclick=()=>setZoom(aimZ*1.35);$('minus').onclick=()=>setZoom(aimZ/1.35);
$('info').onclick=()=>$('about').showModal();
$('pilot').onclick=pilot;$('horizon').onclick=horizon;
$('source').onclick=()=>{
 if($('source').hidden)return;
 const u=body[focus].u.original;u.value=!u.value;present()
};
addEventListener('keyup',e=>held.delete(e.code));
addEventListener('blur',()=>held.clear());
document.addEventListener('visibilitychange',()=>held.clear());
$('search').onclick=()=>showLookup()
$('find').oninput=lookup;
$('find').onkeydown=e=>{e.stopPropagation();if(e.key==='Enter'||e.key==='ArrowDown'){e.preventDefault();e.key==='Enter'?$('results').firstElementChild?.click():$('results').firstElementChild?.focus()}};
document.querySelectorAll('dialog a[href^="https:"]').forEach(a=>{a.rel='noreferrer';a.target='_blank'});
addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey||$('catalog').open||$('about').open||$('datePicker').open)return;
 if(e.target===$('flow')&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End','PageUp','PageDown'].includes(e.code)||e.target.tagName==='BUTTON'&&e.code==='Enter')return;
 if(!e.repeat&&e.code==='KeyB')$('book').click()
 if(!e.repeat&&e.code==='KeyC')$('constellations').click()
 if(!e.repeat&&e.code==='KeyF')pilot();
 if(e.code.startsWith('Arrow')&&pin)pin.manual=true
 if(!e.repeat&&e.code==='KeyV')$('source').click();
 if(!e.repeat&&e.code==='KeyG')horizon();
 if(!e.repeat&&e.code==='KeyR')aimForSun();
 if(e.code==='Enter'&&selected>=0){e.preventDefault();voyage(selected);return}
 if(flight&&/^(Key[WASDQE]|ShiftLeft|ShiftRight)$/.test(e.code)){
  held.add(e.code);flight.shot=flight.track=null;e.preventDefault()
 }
 if(flight&&e.code.startsWith('Arrow'))detach();
 if(e.code==='Escape'){
  if(!document.body.classList.contains('clean'))back();else document.body.classList.remove('clean')
 }
 if(e.code==='KeyH')document.body.classList.toggle('clean');
 if(e.code==='KeyL')togglePaths();
 if(e.key==='/'||e.code==='KeyK'){e.preventDefault();$('search').click()}
 if(e.code==='Space'){e.preventDefault();toggle()}
 if(e.code==='Home')go(-1);
 if(/^\d$/.test(e.key))go(+e.key);
 if(e.key==='='||e.key==='+')$('plus').click();
 if(e.key==='-')$('minus').click();
 if(e.code==='ArrowRight')aimY+=.115;
 if(e.code==='ArrowLeft')aimY-=.115;
 if(e.code==='ArrowUp')aimA=min(1.55,aimA+.08);
 if(e.code==='ArrowDown')aimA=max(-1.55,aimA-.08)
});
function frame(now){
 requestAnimationFrame(frame);
 if(document.hidden||$('catalog').open||$('about').open||$('datePicker').open){last=now;return}
 if(now-last<(transition||drag.size||flight||route||pin||section?.opening?12:25))return;
 const elapsed=min(.35,(now-last)/1000);last=now;
 if(running)tickClock(elapsed)
 updatePos();updateCamera(route?elapsed:min(.08,elapsed));setDisplay();placeLabels();guide();refreshBook()
 renderer.clear();renderer.render(sky,skyCamera);renderer.clearDepth();renderer.render(scene,gfx)
 drawFeature();drawTags();labelSky()
}
function resize(){
 width=innerWidth;height=innerHeight;dpr=min(2.5,max(devicePixelRatio,1.24),sqrt(7600000/(width*height)));
 renderer.setPixelRatio(dpr);renderer.setSize(width,height,false);
 skyCamera.aspect=cam.aspect=width/height;skyCamera.updateProjectionMatrix();cam.updateProjectionMatrix()
}
async function start(){
 await Promise.all(low.map(async (url,i)=>textures[i]=await pixels(url,i)));
 resize();addEventListener('resize',resize);
 stars();names.forEach((s,i)=>makeBody(i));
 updatePos();toggle(running);go(-1,0,false);$('note').hidden=true;
 const openLink=()=>{
   const p=/^#(body|cut|place)-([0-9]{1,2})$/.exec(location.hash)
   if(p&&Number(p[2])<names.length){
    const i=+p[2]
    go(i,1,false)
    if(p[1]!=='body'){
     openBook(i)
     if(p[1]==='cut'&&layers[i])beginSection(i)
     if(p[1]==='place')showFeature(i,0)
    }
   }else if(location.hash.startsWith('#sky-')){
    const s=signs.find(s=>s.id===location.hash.slice(5))
    if(s)findSky(s)
   }
 }
 openLink();addEventListener('hashchange',openLink);
 requestAnimationFrame(frame)
}
start().catch(e=>{console.error(e.message);$('note').textContent='Не удалось инициализировать 3D-атлас.'});


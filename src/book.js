let bookIndex=-2,pin=null,insideArticle=false
const reading=()=>bookIndex!==-2
const isNarrow=()=>width<=740
function frameCenter(){
 if(!reading()||document.body.classList.contains('clean'))return {x:width/2,y:height/2}
 const rect=$('reader').getBoundingClientRect()
 return isNarrow()?{x:width*.5,y:rect.top*.54+10}:{x:rect.left*.5,y:height*.5}
}
function setFrame(){
 const mid=frameCenter()
 for(const camera of [cam,gfx,skyCamera]){
  if(mid.x!==width*.5||mid.y!==height*.5)camera.setViewOffset(width,height,width*.5-mid.x,height*.5-mid.y,width,height)
  else if(camera.view?.enabled)camera.clearViewOffset()
 }
}
function clearPin(){
 if(pin)body[pin.i].u.fillLight.value=0
 pin=null;$('landmark').hidden=true
}
function closeBook(){
 if(!reading()||insideArticle)return
 endSection();clearPin()
 $('returnCut').hidden=$('reader').hidden=true
 document.body.classList.remove('reading')
 $('book').setAttribute('aria-pressed','false')
 bookIndex=-2
}
function studyOrbit(i){
 if(level===1&&focus===i&&!flight&&!route&&!relock)return
 insideArticle=true
 try{go(i,1,false)}finally{insideArticle=false}
}
function openBook(i=level===1?focus:-1){
 held.clear();dismissCard()
 if(section)endSection()
 if(pin&&i!==focus)clearPin()
 $('book').setAttribute('aria-pressed','true')
 $('reader').hidden=false
 document.body.classList.add('reading')
 article(i)
}
const bookLink=(name,url)=>'<a class="citation" href="'+url+'" target="_blank" rel="noopener noreferrer">'+name+' ↗</a>'
const cutIcon='<svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 0 10 10H12Z"/><path d="M16 2v6h6a9 9 0 0 0-6-6ZM7 9a6 6 0 1 0 8 8"/></svg>'
function article(i){
 bookIndex=i
 const sheet=$('paper')
 $('returnCut').hidden=!section
 sheet.scrollTop=0
 if(i<0){
  sheet.innerHTML='<div class="eyebrow">Справочник</div><h2>Миры системы</h2><p>31 объект · '+Object.keys(layers).length+' разрез</p>'+names.map((n,k)=>
    (k===0?'<h4>Звезда и планеты</h4>':k===10?'<h4>Спутники</h4>':'')+'<button class="indexItem" data-page="'+k+'">'+n+'<small>'+(k>=10?names[groupOf(k)]+' · ':'')+(layers[k]?'Есть разрез':'Обзор')+'  ↗</small></button>').join('')
  return
 }
 const row=pages[i],here=level===1&&focus===i&&!route&&!flight
 const extra=evidence[i],sat=satellites(i)
 let html='<div class="eyebrow">'+(section?'Разрез · 120°':i>9?'Спутник · '+names[groupOf(i)]:i===0?'Звезда':i===9?'Пояс Койпера':'Планета')+'</div><h2>'+names[i]+'</h2>'
 if(!section){
  html+='<p>'+row[1]+'</p>'
  if(!here)html+='<div class="readActions"><button class="pill bright" id="bookFly">Лететь</button><button class="pill" id="bookOrbit">Сразу на орбиту</button></div>'
 }
 if(layers[i])html+='<button id="composition" aria-pressed="'+!!section+'" class="pill">'+cutIcon+(section?'Закрыть разрез':'Показать состав')+'</button>'
 if(section){
  html+='<div class="bands">'+layers[i].map(([r,m,name],k)=>'<button data-layer="'+k+'"><small>0'+(k+1)+'</small><i style="background:#'+materialMap[m][0]+'"></i>'+name+'</button>').join('')+'</div><div id="layerInfo" aria-live="polite"></div><p class="small">Схема недр. Цвета и толщины условны. Тонкие слои увеличены. Выберите слой на срезе или в списке.</p>'
 }else{
   const metrics=[['Средний радиус',format.format(meters[i])+' км'],['Диаметр',format.format(2*meters[i])+' км']]
   if(!i)metrics.push(['Тип','Жёлтый карлик'],['Путь света до Земли','≈ 8 мин 19 с'])
   else if(i>=10)metrics.push(['Средняя орбита',unitName(major[i-10][3])+' км'],['Период обращения',unitName(abs(major[i-10][9]),1000)+' сут'])
   else metrics.push(['Средняя орбита',unitName(elements[i][0],100)+' а. е.'],['Период вращения',unitName(periods[i]*24,10)+' ч'])
   if(sat.length)metrics.push(['Спутники с моделями',sat.length])
   if(i)metrics.push(['Угловой диаметр Солнца','<output id="angleSol"></output>'])
   html+='<div id="metrics">'+metrics.map(([a,b])=>'<div class="metric"><span>'+a+'</span>'+b+'</div>').join('')+'</div>'
   html+='<h4>Что посмотреть</h4>'+row.slice(2).map(([name,u,v,note],k)=>'<div class="point"><h3>'+name+'</h3><button data-showpoint="'+k+'" class="pill">Показать</button></div><p>'+note+'</p>').join('')
   if(pin&&pin.i===i)html+='<button class="pill" id="unpin">Общий вид</button>'
   if(sat.length||i>9)html+='<h4>'+(i>9?'Родная планета':'Спутники')+'</h4><div class="moonList">'+(i>9?[groupOf(i)]:sat).map(k=>'<button class="pill" data-page="'+k+'">'+names[k]+'</button>').join('')+'</div>'
 }
 html+='<h4>Источники</h4>'+bookLink('NASA Science · '+names[i],nasaPath(i))+(extra?bookLink(...extra):'')
 if(i===14)html+=bookLink('Лёд и океан Европы · NASA','https://science.nasa.gov/jupiter/jupiter-moons/europa/europa-facts/')
 html+=bookLink('JPL · Размеры и орбиты',i>9?'https://ssd.jpl.nasa.gov/sats/phys_par/':'https://ssd.jpl.nasa.gov/planets/phys_par.html')+'<a class="citation" href="models.html#credits">Карты поверхности ↗</a>'
 sheet.innerHTML=html;refreshBook()
}
function refreshBook(){
 if(bookIndex>0&&!section){
  const angle=$('angleSol')
  if(angle)angle.textContent=(2*Math.asin(meters[0]/body[bookIndex].real.length())/RAD).toFixed(4).replace('.',',')+'°'
 }
}
function surfacePoint(n,u,v){
 if(shapes[n.i]){
   const g=n.mesh.geometry.attributes,uv=g.uv
   let d=Infinity,index=0
   for(let j=0;j<uv.count;j++){
    const s=(uv.getX(j)-u)**2+(uv.getY(j)-v)**2
    if(s<d){d=s;index=j}
   }
   return new V().fromBufferAttribute(g.position,index)
 }
 return new V(-cos(TAU*u)*sin(v*Math.PI),-cos(v*Math.PI),sin(TAU*u)*sin(v*Math.PI))
}
function showFeature(i,k){
 clearPin();studyOrbit(i)
 const n=body[i],[label,u,v]=pages[i][k+2]
 const ring=u==='ring'
 const loc=ring?new V(1.995,0,0):surfacePoint(n,u,v)
 pin={i,loc,label,ring,start:performance.now(),from:yaw,el:alt,z:zoom}
 setZoom(ring?1.09:shapes[i]?1.34:i===0?1.94:1.88)
 pin.destZ=aimZ
 const offset=$('paper').scrollTop
 article(i);$('paper').scrollTop=offset
}
function followPin(){
 if(!pin)return
 const p=pin,n=body[p.i]
 if(p.manual)return
 const dir=p.ring?new V(.235,.68,.88).normalize():p.loc.clone().multiply(n.mesh.scale).applyQuaternion(n.mesh.quaternion).normalize()
 dir.applyQuaternion(n.axis.quaternion)
 if(!p.ring&&p.i)n.u.fillLight.value=.93
 const [a,b]=eyeAngle(dir)
 const k=reduced?1:ease5(performance.now()-p.start,0,1150)
 if(k<1){
   const b0=eyeVec(p.from,p.el)
   useGaze(slerpDir(b0,dir,k));zoom=logMix(p.z,p.destZ,k)
 }else useGaze(dir)
}
function drawFeature(){
 const el=$('landmark')
 if(!pin||section){el.hidden=true;return}
 const {loc,i,label,ring}=pin,n=body[i]
 const point=(ring?n.axis:n.mesh).localToWorld(loc.clone())
 const facing=point.clone().sub(n.root.position).normalize()
 const dark=i>0&&!ring&&facing.dot(n.u.lightDir.value)<.21
 if(!ring&&facing.dot(point.clone().normalize().negate())<.05){el.hidden=true;return}
 point.project(gfx)
 const x=(1+point.x)*width*.5,y=(1-point.y)*height*.5
 el.hidden=point.z>1||x<15||x>width-15||y<38||y>height-18
 el.style.transform='translate('+round(x)+'px,'+round(y)+'px)'
 $('landmarkName').textContent=label+(dark?' · подсветка':'')
}
function endCut(){endSection();article(bookIndex)}
$('book').onclick=()=>reading()?closeBook():openBook(selected>=0?selected:level?focus:-1)
$('shutBook').onclick=closeBook
$('shelf').onclick=()=>openBook(-1)
$('returnCut').onclick=endCut
$('paper').onclick=e=>{
 const b=e.target.closest('button')
 if(!b)return
 const i=bookIndex
 if(b.dataset.page!==undefined)openBook(+b.dataset.page)
 else if(b.dataset.showpoint!==undefined)showFeature(i,+b.dataset.showpoint)
 else if(b.dataset.layer!==undefined)chooseLayer(+b.dataset.layer)
 else if(b.id==='composition')section?endCut():beginSection(i)
 else if(b.id==='bookFly'){closeBook();voyage(i)}
 else if(b.id==='bookOrbit'){clearPin();studyOrbit(i);article(i)}
 else if(b.id==='unpin'){clearPin();useGaze(eyeVec(...stdPose()));zoom=aimZ=1;article(i)}
}

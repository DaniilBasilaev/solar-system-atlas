const atlasSky=SKY_DATA
const signs=[]
let starLines,skyOn=false,chosenSky=null,skySeeking=null,searchMode='all'
function equatorial(ra,dec){
 const a=ra*RAD,b=dec*RAD,d=cos(b)
 return new V(d*cos(a),sin(b),-d*sin(a)).applyAxisAngle(X,-23.43928*RAD)
}
function installSky(){
 const buf=Uint8Array.from(atob(atlasSky.points),x=>x.charCodeAt(0)),data=new DataView(buf.buffer)
 const points=[],lum=[],tint=[]
 for(let i=0;i<buf.length;i+=8){
   const dir=equatorial((data.getUint32(i)>>>8)/1e4-180,(data.getUint32(i+3)>>>8)/1e4-90)
   const bv=buf[i+7]/70-.6,m=buf[i+6]/22-2
   points.push(...dir.multiplyScalar(45).toArray())
   lum.push(clamp(1.34*exp(-.385*(m-1)),.06,2.4))
   tint.push(clamp(.80+bv*.36,.65,1),clamp(1-.17*abs(bv-.25),.61,1),clamp(1.13-bv*.42,.48,1))
 }
 const g=new THREE.BufferGeometry()
 for(const [a,values,size] of [['position',points,3],['tint',tint,3],['lum',lum,1]])g.setAttribute(a,new THREE.Float32BufferAttribute(values,size))
 const stars=new THREE.Points(g,new THREE.ShaderMaterial({
  transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,depthTest:false,
  vertexShader:`attribute float lum; attribute vec3 tint; varying vec3 light; varying float intensity;
    void main(){light=tint; intensity=lum;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=3.45+min(23.,12.*lum);}`,
  fragmentShader:`varying vec3 light; varying float intensity;
    void main(){vec2 c=(gl_PointCoord-.5);float r=dot(c,c);
      float v=1.38*exp(-r*60.)+.23*exp(-r*16.);
      gl_FragColor=vec4(light,v*min(1.3,intensity*1.59));}`
 }))
 stars.renderOrder=2;sky.add(stars)
 starLines=new THREE.Group();starLines.visible=false;sky.add(starLines)
 for(const [id,name,latin,paths] of atlasSky.lines){
  const coords=[],set=new Map()
  for(const path of paths){
   let prev=null
   for(const p of path){
    const v=equatorial(...p)
    set.set(p.join(','),v)
    if(prev)coords.push(prev.clone().multiplyScalar(44),v.clone().multiplyScalar(44))
    prev=v
   }
  }
  const ends=Array.from(set.values())
  const center=ends.reduce((v,p)=>v.add(p),new V()).normalize()
  const geo=new THREE.BufferGeometry().setFromPoints(coords)
  const obj=new THREE.LineSegments(geo,new THREE.LineBasicMaterial({color:0x7cb1d7,transparent:true,opacity:.38,depthWrite:false,depthTest:false}))
  obj.renderOrder=1;starLines.add(obj)
  const label=document.createElement('span')
  label.textContent=name;label.hidden=true;label.dataset.sign=id
  $('skyLabels').append(label)
  const nodes=new THREE.Points(new THREE.BufferGeometry().setFromPoints(ends.map(d=>d.clone().multiplyScalar(44))),new THREE.ShaderMaterial({
   transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,depthTest:false,
   vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=10.;}',
   fragmentShader:'void main(){float r=distance(gl_PointCoord,vec2(.5));gl_FragColor=vec4(1.,.86,.68,.94*exp(-r*r*39.));}'
  }))
  nodes.visible=false;nodes.renderOrder=3;starLines.add(nodes)
  const entry={id,name,latin,obj,nodes,ends,center,label}
  signs.push(entry)
 }
 signs.sort((a,b)=>a.name.localeCompare(b.name,'ru'))
 $('stage').dataset.stars=String(points.length/3)
}
function skyMode(on,choice=null){
 skyOn=on;chosenSky=choice;starLines.visible=on
 $('constellations').setAttribute('aria-pressed',String(on))
 $('skyLabels').hidden=!on;$('skyFinder').hidden=!on
 $('skyName').textContent=choice?choice.name:'Найти созвездие'
 for(const s of signs){
   const hot=s===choice
   s.nodes.visible=hot
   s.label.classList.toggle('chosen',hot)
   s.obj.material.color.setHex(hot?0xffc48d:0x84b9eb)
   s.obj.material.opacity=hot?.91:choice?.29:.46
 }
 if(!on)skySeeking=null
}
function findSky(s){
 closeBook();dismissCard()
 if(level!==1||!flight)pilot()
 if(!flight)startFree()
 detach();held.clear();flight.vel.set(0,0,0)
 skyMode(true,s)
 const back=s.center.clone().negate(),[a,b]=eyeAngle(back)
 const dir=eyeVec(a,b),right=new V(cos(a),0,-sin(a)),up=dir.clone().cross(right)
 let scale=.14
 for(const v of s.ends){
  const z=max(.01,s.center.dot(v))
  scale=max(scale,abs(v.dot(right))/(z*cam.aspect),abs(v.dot(up))/z)
 }
 const angle=clamp(2*Math.atan(scale*1.42)/RAD,26,117)
 flight.fov=cam.fov
 skySeeking={start:performance.now(),from:yaw,to:yaw+wrap(a-yaw),el:alt,end:b,f0:cam.fov,angle}
 present()
}
function steerSky(){
 if(!skySeeking)return
 const q=skySeeking,k=reduced?1:ease5(performance.now()-q.start,0,1440)
 aimY=yaw=mix(q.from,q.to,k);aimA=alt=mix(q.el,q.end,k)
 flight.fov=cam.fov=mix(q.f0,q.angle,k)
 if(k===1)skySeeking=null
}
function eclipsed(dir){
 for(const n of body){
  if(!n.root.visible)continue
  const p=n.root.position,d=dir.dot(p)
  if(d<=0)continue
  if(tmp.copy(p).addScaledVector(dir,-d).lengthSq()<n.root.scale.x**2*1.04)return true
 }
 return false
}
function labelSky(){
 if(!skyOn)return
 const boxes=[],p=new V(),seen=chosenSky?[chosenSky,...signs]:signs
 for(let j=0;j<seen.length;j++){
  const sign=seen[j],{center,label}=sign
  if(j&&sign===chosenSky)continue
  p.copy(center).multiplyScalar(45).project(skyCamera)
  const x=(p.x+1)*width*.5+(sign===chosenSky?47:0),y=(1-p.y)*height*.5+(sign===chosenSky?38:22),r=sign.name.length*3.58+7
  const hidden=p.z>1||p.z<0||x<r||x>width-r||y<72||y>height-76||eclipsed(center)||
    boxes.some(([a,b,c])=>abs(a-x)<c+r&&abs(b-y)<24)
  label.hidden=hidden
  if(!hidden){label.style.transform='translate('+round(x)+'px,'+round(y)+'px) translateX(-50%)';boxes.push([x,y,r])}
 }
 if(chosenSky)$('skyName').textContent=chosenSky.name+(eclipsed(chosenSky.center)?' · за диском':'')
}
function showLookup(mode='all'){
 searchMode=mode
 $('find').value=''
 $('find').placeholder=mode==='sky'?'Орион, Лира, Большая Медведица…':'Планета, спутник или созвездие'
 $('lookupTitle').textContent=mode==='sky'?'Небо':'Куда летим?'
 $('onlySky').setAttribute('aria-pressed',String(mode==='sky'))
 $('allTargets').setAttribute('aria-pressed',String(mode==='all'))
 lookup();if(!$('catalog').open)$('catalog').showModal()
 $('find').focus()
}
$('onlySky').onclick=() => showLookup('sky')
$('allTargets').onclick=() => showLookup()
$('constellations').onclick=()=>skyMode(!skyOn)
$('skyFinder').onclick=()=>showLookup('sky')

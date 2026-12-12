const $=id=>document.getElementById(id);
const {exp,log}=Math;
const V=THREE.Vector3, Y=new V(0,1,0),O=new V();
const wrap=x=>atan2(sin(x),cos(x)),mix=(a,b,t)=>a+(b-a)*t,smooth=t=>t*t*(3-2*t);
const names='Солнце Меркурий Венера Земля Марс Юпитер Сатурн Уран Нептун Плутон Луна Фобос Деймос Ио Европа Ганимед Каллисто Мимас Энцелад Тефия Диона Рея Титан Япет Харон Миранда Ариэль Умбриэль Титания Оберон Тритон'.split(' ');
const meters=[695700,2439.4,6051.8,6371,3389.5,69911,58232,25362,24622,1188.3,1737.4,11.08,6.2,1821.49,1560.8,2631.2,2410.3,198.2,252.1,531.1,561.4,763.5,2574.76,734.3,606,235.8,578.9,584.7,788.9,761.4,1352.6];
const dimensions=[65,11.8,18,21,15,51,39,28,26,10];
const periods=[25.1,58.646,243.018,.99727,1.02596,.41354,.44401,.71833,.67125,6.387];
const tilts=[7.25,.04,177.36,23.44,25.19,3.13,26.73,97.77,28.32,119.6];
const {major,minor}=SAT_DATA;
const low=MEDIA,shapes=SHAPES;
elements.push([39.48211675,.24882730,17.14001206,238.92903833,224.06891629,110.30393684,-.00031596,.00005170,.00004818,145.20780515,-.04062942,-.01183482]);
radii.splice(0,radii.length,0,.191,.29,.385,.482,.649,.783,.938,1.092,1.238);
const startDay=(Date.UTC(2028,4,16,22)-J2000)/DAY;
let day=startDay,deltaTime=0,last=0,height=0,width=0,dpr=1;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let running=!reduced,pathOn=true,speed=0;
let focus=-1,system=-1,level=0,highlight=-1,smallIndex=-1,transition=null,drag=new Map(),moving=false,cx=-1,cy=-1,down=[0,0];
let yaw=0,alt=0,zoom=1,aimY=0,aimA=0,aimZ=1;
const cam=new THREE.PerspectiveCamera(33,1,.04,40000),scene=new THREE.Scene(),sky=new THREE.Scene(),skyCamera=new THREE.PerspectiveCamera(33,1,.1,240),gfx=cam.clone();
const AU=149597870.7;
const renderer=new THREE.WebGLRenderer({canvas:$('space'),alpha:false,antialias:true,powerPreference:'high-performance'});
renderer.autoClear=false;
const ray=new THREE.Raycaster(), point=new THREE.Vector2();
const body=[],groupOf=i=>i<10?i:major[i-10][0],satellites=i=>major.map((a,j)=>a[0]===i?j+10:-1).filter(j=>j>0);
const format=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:1}),dateFmt=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const unit=()=>new THREE.SphereGeometry(1,192,120),ball=unit();
const origin=new V(),tmp=new V();
function attrDict(obj){return Object.fromEntries(Object.entries(obj).map(([id,value])=>[id,{value}]))}
let required=new Set(),hi=new Map(),loadQueue=[],busy=null,listeners=[];
function texture(i){
 const t=new THREE.Texture();
 t.wrapS=THREE.RepeatWrapping;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
 if(shapes[i]||i===31||i===29||i===5)t.flipY=false;
 return t
}
async function pixels(url,i,big=false){
 const img=new Image();img.src=url;await img.decode();
 let map=img;
 const w=min(renderer.capabilities.maxTextureSize,big&&i===system&&focus!==system?3072:big&&innerWidth<620?4096:8192);
 if(img.width>w){
  map=document.createElement('canvas');map.width=w;map.height=round(w*img.height/img.width);
  const c=map.getContext('2d');c.imageSmoothingQuality='high';c.drawImage(img,0,0,w,map.height)
 }
 const t=texture(i);t.image=map;t.needsUpdate=true;
 return t
}
const textures=[];
const photoID=i=>i>24?i+7:i;
const tex=i=>hi.get(i)||textures[i];
function bind(){
 for(const n of body){
  n.u.giant.value=tex(photoID(n.i));n.u.band.value=tex(28);n.u.spot.value=tex(29);
  n.u.detail.value=hi.has(photoID(n.i))||n.i===5;
  n.u.clouds.value=tex(25);n.u.night.value=tex(26);
  n.u.normalTex.value=tex(n.i===17?31:30)
 }
 if(focus>=0&&hi.has(photoID(focus))&&[...required].every(k=>hi.has(k)))$('stage').dataset.detail=String(focus)
}
function nextTexture(){
 if(busy!==null||!loadQueue.length)return;
 const i=loadQueue.shift();if(!required.has(i)||hi.has(i)){nextTexture();return}
 busy=i;
 loadDetail(i,SURFACE_FILES[i])
}
async function loadDetail(i,url){
 try{
  if(required.has(i)){
   const big=await pixels(url,i,true);
   if(required.has(i)){hi.set(i,big);bind()}else big.dispose()
  }
 }catch(err){console.warn('Остаётся базовая текстура',i)}finally{busy=null;nextTexture()}
};
function requestDetail(i){
 $('stage').dataset.detail='';
 required=new Set(i<0?[]:[photoID(i)]);
 if(i===3)[26,25].forEach(a=>required.add(a));
 if(i===5)required.add(29);
 if(i===6)required.add(28);
 if(i===10)required.add(30);
 if(i===17)required.add(31);
 for(const [a,tex] of hi){if(!required.has(a)){hi.delete(a);tex.dispose()}}
 bind();
 loadQueue=[...required].filter(k=>!hi.has(k));nextTexture()
}
function loadParent(){
 if(focus<10||required.has(system))return
 for(const i of [system,...(system===5?[29]:system===6?[28]:[])]){
   required.add(i);if(!hi.has(i))loadQueue.push(i)
 }
 nextTexture()
}
function shape(i){
 if(!shapes[i])return ball;
 const geom=new THREE.BufferGeometry();
 const values=shapes[i].map((s,j)=>{
  const raw=Uint8Array.from(atob(s),x=>x.charCodeAt(0));
  return j===3?new Uint16Array(raw.buffer):new Float32Array(raw.buffer)
 });
 geom.setAttribute('position',new THREE.BufferAttribute(values[0],3));
 geom.setAttribute('normal',new THREE.BufferAttribute(values[1],3));
 geom.setAttribute('uv',new THREE.BufferAttribute(values[2],2));
 geom.setIndex(new THREE.BufferAttribute(values[3],1));geom.center();
 geom.computeBoundingBox();const b=geom.boundingBox.getSize(new V());
 const r=2/Math.cbrt(b.x*b.y*b.z);geom.scale(r,r,r);
 return geom
}
function gradient(){
 const c=document.createElement('canvas');c.width=c.height=512;
 const g=c.getContext('2d');const grad=g.createRadialGradient(256,256,0,256,256,256);
 for(const [p,a] of [[0,'#ffffff'],[.139,'#fff8cc'],[.16,'#ffb74c8d'],[.208,'#ff9b3341'],[.31,'#fb841927'],[.52,'#d9600b0d'],[1,'#da661100']])grad.addColorStop(p,a)
 g.fillStyle=grad;g.fillRect(0,0,512,512);return new THREE.CanvasTexture(c)
}
function pathObject(col,opacity=.19){
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(400*3),3));
 const line=new THREE.LineLoop(g,new THREE.LineBasicMaterial({transparent:true,opacity,color:col,depthWrite:false}));
 line.frustumCulled=false;return line
}
function makeBody(i){
 const local=i>=10,p=groupOf(i),r=local?dimensions[p]*meters[i]/meters[p]:dimensions[i];
 const root=new THREE.Group(),axis=new THREE.Group();
 root.add(axis);scene.add(root);root.scale.setScalar(r);
 axis.rotation.z=(tilts[i]||0)*RAD;
 if(i===6)axis.rotation.y=-.44;
 const rim=i===2||i===22?[1.,.62,.21]:i===4?[1.,.44,.27]:i===3||i===8?[.18,.52,1.]:[.42,.65,.94];
 const u=attrDict({giant:tex(photoID(i)),band:tex(28),time:0,id:i,pole:new V(),lightDir:new V(),rim:new V(...rim),normalTex:tex(30),spot:tex(29),clouds:tex(25),night:tex(26),detail:i===5,model:1});
 const mesh=new THREE.Mesh(shape(i),new THREE.ShaderMaterial({uniforms:u,vertexShader:VERTEX,fragmentShader:i===0?SOLFRAG:FRAGMENT}));
 u.original={value:false};
 u.slicer={value:new V()};u.fillLight={value:0}
 if(i===5)mesh.scale.set(1.0229,.9563,1.0229);
 if(i===6)mesh.scale.set(1.036,.933,1.036);
 axis.add(mesh);mesh.userData.i=i;
 let ringRadius={value:r};
 if(i===6){
  const ring=new THREE.Mesh(new THREE.RingGeometry(1.16,2.34,640),new THREE.ShaderMaterial({
   uniforms:{band:u.band,lightDir:u.lightDir,center:{value:root.position},radius:ringRadius},
   vertexShader:RINGVERT,fragmentShader:RINGFRAG,transparent:true,depthWrite:false,side:THREE.DoubleSide
  }));
  ring.rotation.x=-Math.PI*.5;axis.add(ring)
 }
 if([2,3,4,5,7,8,22].includes(i)){
  const air=new THREE.Mesh(ball,new THREE.ShaderMaterial({vertexShader:VERTEX,fragmentShader:AIRFRAG,
   uniforms:{rim:u.rim,lightDir:u.lightDir,opacity:{value:i===3?.62:i===22?.56:.26}},transparent:true,side:THREE.BackSide,blending:THREE.AdditiveBlending,depthWrite:false
  }));air.scale.copy(mesh.scale).multiplyScalar(i===3||i===22?1.026:1.012);axis.add(air);mesh.userData.air=air
 }
 const orbitLine=i?pathObject(0xb7cfe9):null;
 if(i)scene.add(orbitLine);
 const label=document.createElement('div');label.className='label';label.hidden=true;
 const bt=document.createElement('button');const dot=document.createElement('i');bt.textContent=names[i];
 bt.onclick=e=>{e.stopPropagation();selectBody(i)};dot.onclick=bt.onclick;
 bt.onpointerenter=()=>setHighlight(i);bt.onpointerleave=()=>setHighlight(-1);
 label.append(dot,bt);$('labels').appendChild(label);
 const obj={i,p,r,root,axis,mesh,pos:new V(),real:new V(),map:new V(),ringRadius,u,label,bt,dot,orbitLine,unit:new V(),screen:new V(),pixel:0};
 body.push(obj);
 if(!local&&i>0){
  const o=orbit(i,startDay),a=orbitLine.geometry.attributes.position;
  for(let k=0;k<a.count;k++){
   const d=k/a.count*TAU,f=cos(d)-o.e,g=sin(d);
   a.setXYZ(k,1000*(o.u[0]*f+o.b[0]*g),1000*(o.u[2]*f+o.b[2]*g),-1000*(o.u[1]*f+o.b[1]*g))
  }
 }
 if(!i)createSun(obj);
 if(i>0)makeBeacon(obj);
 if(local)moonPath(obj,major[i-10]);
}


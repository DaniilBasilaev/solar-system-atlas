function moonPosition(row,epoch,v,angle=null){
 const [p,,code,a,e,w,m,inc,node,period]=row;
 let E=angle;
 if(E===null){const M=epoch*TAU/period+m*RAD;E=M;for(let i=0;i<5;i++)E=M+e*sin(E)}
 const scale=(code===901?.891:1)*a;
 v.set((cos(E)-e)*scale,0,-sin(E)*scale*sqrt(1-e*e));
 v.applyAxisAngle(Y,w*RAD);v.applyAxisAngle(X,inc*RAD);v.applyAxisAngle(Y,node*RAD);
 if(p!==3)v.applyQuaternion(body[p].axis.quaternion);
 return v
}
const X=new V(1,0,0);
function fillMoonPath(attr,row){
 const v=new V();
 for(let k=0;k<attr.count;k++){
  moonPosition(row,0,v,TAU*k/attr.count);attr.setXYZ(k,v.x,v.y,v.z)
 }
 attr.needsUpdate=true
}
function moonPath(n,row){fillMoonPath(n.orbitLine.geometry.attributes.position,row)}
const positions=new THREE.BufferAttribute(new Float32Array(minor.length*3),3);
const flecks=new THREE.Points(new THREE.BufferGeometry().setAttribute('position',positions),
 new THREE.PointsMaterial({color:0xf9cf9f,size:3.3,sizeAttenuation:false,transparent:true,opacity:.84,depthWrite:false}));
flecks.frustumCulled=false;flecks.visible=false;scene.add(flecks);
const minorOrbit=pathObject(0xfac790,.55);minorOrbit.visible=false;scene.add(minorOrbit);
const minorList=[];
function setMinor(i){
 smallIndex=i;
 if(i>=0)fillMoonPath(minorOrbit.geometry.attributes.position,minor[i]);
 $('minorName').hidden=i<0
}
function stars(){
 const stars=new THREE.Mesh(new THREE.SphereGeometry(88,80,40),new THREE.ShaderMaterial({
  uniforms:attrDict({stars:tex(27)}),vertexShader:STARVERT,fragmentShader:STARFRAG,
  side:THREE.BackSide,depthTest:false,depthWrite:false
 }));
 // Keep only a diffuse Milky Way backdrop. Point sources use the XHIP catalogue.
 stars.quaternion.setFromUnitVectors(Y,equatorial(192.86,27.13))
 sky.add(stars);installSky()
 let seed=846;const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 const belt=[],beltG=new THREE.BufferGeometry();
 for(let i=0;i<7000;i++){
   const a=TAU*rnd(),r=498+(rnd()+rnd()+rnd())*40;
   belt.push(r*cos(a),(rnd()-.5)*24,r*sin(a))
 }
 beltG.setAttribute('position',new THREE.Float32BufferAttribute(belt,3));
 asteroid=new THREE.Points(beltG,new THREE.PointsMaterial({color:0xc2b8a9,size:1.04,sizeAttenuation:false,transparent:true,depthWrite:false,opacity:.27}));
 scene.add(asteroid);
}
let asteroid;
function calcDistance(){
 const fit=height*.5/Math.tan(cam.fov*.5*RAD);
 const mid=frameCenter(),w=mid.x*2,h=mid.y*2
 if(!level)return fit/((min(w*.364,h*.658))/1000);
 if(level===1){
  if(section)return body[focus].r*hypot(1,fit/min(w*.343,h*(isNarrow()?.333:.36)))
  const n=body[focus],k=focus===6?2.43:focus===0?1.27:1;
  const px=min(w*.409/k,h*(reading()&&isNarrow()?.31:.378)/(focus===6?1.59:focus===0?1.16:1));
  return n.r*hypot(1,fit/px)
 }
 const extent=level===2?max(...major.filter(a=>a[0]===system).map(a=>a[3])):max(...minor.filter(a=>a[0]===system).map(a=>a[3]*(a[4]+1)));
 return extent*fit/min(width*.392,height*.451)
}
const eyeVec=(a,b)=>new V(sin(a)*cos(b),sin(b),cos(a)*cos(b));
function stdPose(){
 const w=width,h=height,portrait=h>w*1.13;
 if(level===0)return [-.19,portrait?.788:clamp(.438+(h/w-.56)*.58,.32,.788)];
 if(level>1)return [system===9?1.07:.33,system===9?-.38:.6];
 if(!focus)return [.7,.14];
 const L=body[focus].u.lightDir.value;
 if(focus===9)return [atan2(L.x,L.z)-.78,-.435];
 if(focus===24)return [atan2(L.x,L.z)+.68,.438];
 if(focus>=25)return [atan2(L.x,L.z)+.64,focus===30?-.48:-.821];
 const a=atan2(L.x,L.z)+.89;
 let b=.113;
 if(focus===6){
   const pole=body[focus].u.pole.value;
   b=clamp(.43-pole.dot(eyeVec(a,0)),-.64,1.01)
 }
 return [a,b]
}
function focusPos(){return level===0?O:level===1?body[focus].pos:body[system].bary||body[system].pos}
function setZoom(next){
 if(route)return
 if(section?.opening)turnSection(true)
 skySeeking=null
 if(flight){flight.fov=clamp(flight.fov*aimZ/next,1.2,86);return}
 const limit=!level?6.6:level>1?max(3.,calcDistance()/body[system].r/1.94):calcDistance()/body[focus].r/([11,12].includes(focus)?1.52:1.09);
 aimZ=clamp(next,level===1?.004:.49,limit)
}

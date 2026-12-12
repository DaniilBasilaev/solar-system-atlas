const viewAxis=(p)=>p.clone().sub(cam.position).normalize()
const limitR=n=>n.r*([11,12].includes(n.i)?1.52:n.i===0?1.18:n.i===6?1.07:n.i===17?1.11:1.046)
const gapTo=(pos,n)=>pos.distanceTo(n.real)-limitR(n)
const blendRange=(x,a,b)=>smooth(clamp((x-a)/(b-a),0,1))
function updatePos(){
 for(const n of body){
  const {i,p,mesh,axis,u,real}=n
  n.r=level||i>=10?meters[i]:dimensions[i]
  if(i>=10){
    const row=major[i-10]
    moonPosition(row,day,n.unit)
    real.copy(body[p].bary||body[p].real).add(n.unit)
    mesh.rotation.y=.6+(day/row[9]%1)*TAU+(n.offset||0)
  }else if(i>0){
    const q=project(orbit(i,day),([x,y,z])=>({x,y,z}))
    n.map.set(q.x,q.z,-q.y).multiplyScalar(1000)
    real.copy(n.map).normalize().multiplyScalar(q.au*AU)
    if(i===9){
     n.bary=n.bary||new V();n.bary.copy(real)
     real.addScaledVector(moonPosition(major[14],day,tmp),-.109/.891)
    }
    mesh.rotation.y=(.75-([0,.47,.54,.56,.25,.85,.53,.53,.48,.51][i]))*TAU+((day-startDay)/periods[i]%1)*TAU+(n.offset||0)
    n.au=q.au
  }else mesh.rotation.y=(day-startDay)%25.1*TAU/25.1+.004*deltaTime
  if(section?.i===i)mesh.rotation.y=section.rot
  n.pos.copy(level?real:n.map)
  u.lightDir.value.copy(real).normalize().negate()
  u.pole.value.copy(Y).applyQuaternion(axis.quaternion)
  u.time.value=deltaTime
 }
 if(level===3){
   minorList.length=0
   for(let j=0;j<minor.length;j++){
    if(minor[j][0]!==system)continue
    moonPosition(minor[j],day,tmp)
    positions.setXYZ(minorList.length,tmp.x,tmp.y,tmp.z);minorList.push(j)
   }
   flecks.geometry.setDrawRange(0,minorList.length);positions.needsUpdate=true
 }
 asteroid.rotation.y=(day-startDay)*TAU/1640
}
function makeBeacon(n){
 const {i,u}=n
 u.center={value:n.root.position};u.planetR=n.ringRadius
 u.block={value:new THREE.Vector4(0,0,0,0)};u.pen={value:0}
 const mat=new THREE.SpriteMaterial({map:beaconMap||(beaconMap=gradient()),color:[0,0xcebaaa,0xffefb8,0x9bc7ff,0xfb9863,0xffd7a2,0xfbe9be,0xa0e8ff,0x94cfff,0xc0ad9d][i]||0xcfcbc2,transparent:true,opacity:.8,depthWrite:false,blending:THREE.AdditiveBlending})
 n.beacon=new THREE.Sprite(mat);n.root.add(n.beacon)
}
let beaconMap
function illumination(n){
 const b=n.u.block.value,L=n.u.lightDir.value
 b.w=0
 if(!level||n.angularPx<1)return
 let best=Infinity
 for(const m of body){
  if(m.p!==n.p||n===m)continue
  const to=tmp.copy(m.real).sub(n.real),d=to.dot(L)
  if(d<0)continue
  const cone=d*meters[0]/n.real.length()
  const edge=sqrt(max(0,to.lengthSq()-d*d))-m.r
  if(edge<n.r*1.1+cone&&edge<best){
    b.set(to.x/n.r,to.y/n.r,to.z/n.r,m.r/n.r)
    n.u.pen.value=cone/n.r;best=edge
  }
 }
}
function setDisplay(){
 const map=!level,all=level===3,local=level===1
 const px=height*.5/Math.tan(cam.fov*.5*RAD)
 const horizonDistance=cam.near*6800
 for(const n of body){
   const {i,p,root,orbitLine}=n
   root.visible=map?i<10:true
   if(orbitLine)orbitLine.visible=false
   if(!root.visible)continue
   const dir=root.position.copy(n.pos).sub(cam.position),d=max(dir.length(),n.r*1.00001)
   const s=d>horizonDistance?(1+log(d/horizonDistance))*horizonDistance/d:1
   const r=n.r*s
   dir.multiplyScalar(s);root.scale.setScalar(r);n.ringRadius.value=r
   n.angularPx=px*n.r/sqrt(max(d*d-n.r*n.r,.0001))
   n.u.model.value=map||section?.i===i?1:0
   if(i){
    const small=!map&&n.angularPx<1.6
    n.beacon.visible=small
    if(small){
      const size=clamp(7+7*sqrt(n.angularPx),6,16)
      const phase=(1-n.u.lightDir.value.dot(dir)/max(.000001,d*s))*.5
      n.beacon.scale.setScalar(size*d/(n.r*px))
      n.beacon.material.opacity=(.13+.83*min(1,sqrt(n.angularPx*2.7)))*(.3+.7*phase)*clamp((1.6-n.angularPx)*1.6,0,1)
    }
    illumination(n)
    if(orbitLine){
     orbitLine.visible=!transition&&pathOn&&(map?i<10:!local&&i>9&&p===system)
     if(orbitLine.visible){
      orbitLine.position.copy(map?O:body[p].bary||body[p].real).sub(cam.position)
      orbitLine.material.color.setHex(i===highlight?0xf9bf89:0xb5c6e1)
      orbitLine.material.opacity=i===highlight?.68:map?.205:.29
     }
    }
   }else{
     updateSun(n,d,px,map)
     solar.halo.visible=section?.i!==0
     if(section?.i===0)solar.arches.visible=false
   }
 }
 asteroid.visible=map&&pathOn;asteroid.position.copy(cam.position).negate()
 flecks.visible=all;minorOrbit.visible=all&&pathOn&&smallIndex>=0
 if(all){
  flecks.position.copy(body[system].bary||body[system].real).sub(cam.position)
  minorOrbit.position.copy(flecks.position)
 }
}
function cameraFinish(){
 let clearance=Infinity
 if(level){
  for(const n of body){
   const v=tmp.copy(cam.position).sub(n.real),d=v.length(),minR=limitR(n)
   if(d<minR)cam.position.copy(n.real).addScaledVector(d?v.normalize():Y,minR)
   clearance=min(clearance,max(.02*n.r,d-n.r*1.034))
  }
 }
 cam.near=level?max(.0005,clearance*.09):.055
 cam.far=level?max(1.2e11,cam.near*4e5):1e5
 cam.updateProjectionMatrix();cam.updateMatrixWorld(true)
 gfx.quaternion.copy(cam.quaternion);gfx.near=cam.near;gfx.far=max(42000,cam.near*370000)
 gfx.fov=cam.fov;gfx.aspect=cam.aspect;gfx.updateProjectionMatrix();gfx.updateMatrixWorld(true)
 skyCamera.quaternion.copy(cam.quaternion);skyCamera.fov=cam.fov;skyCamera.updateProjectionMatrix()
 setFrame();skyCamera.updateMatrixWorld(true)
}
function updateCamera(dt){
 if(route)cruise(dt)
 else if(flight)fly(dt)
 else{
  const k=reduced?1:1-exp(-dt*(drag.size?20:8))
  yaw+=(aimY-yaw)*k;alt+=(aimA-alt)*k;zoom*=exp(log(aimZ/zoom)*k)
  turnSection();followPin()
  const p=focusPos(),r=calcDistance()/zoom
  cam.position.copy(p).addScaledVector(eyeVec(yaw,alt),r)
  cam.lookAt(p);cam.userData={target:p.clone(),roll:0}
  if(relock){
    const u=reduced?1:blendRange(performance.now()-relock.start,0,740)
    if(relock.offset){
      const end=eyeVec(yaw,alt)
      cam.position.copy(p).addScaledVector(slerpDir(relock.offset.clone().normalize(),end,u),logMix(relock.offset.length(),r,u))
    }
    cam.quaternion.slerp(relock.q,1-u);cam.fov=mix(relock.fov,33,u)
    if(u===1)relock=null
  }
 }
 cameraFinish()
}

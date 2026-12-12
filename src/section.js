let section=null
const sectionFrag=`
varying vec2 tile;
uniform float edge[5],kind[5],selected,face;
uniform vec3 tint[5];
uniform int count;
float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float noise(vec2 p){
 vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+vec2(1)),f.x),f.y);
}
void main(){
 float r=min(.99999,length(tile)),th=atan(tile.y,tile.x);
 float b=1.,a=0.,m=0.,marked=0.;vec3 col=vec3(0.);
 float cell=noise(tile*7.9)*.54+noise(tile*25.)*.28+noise(tile*68.)*.14+noise(tile*164.)*.04;
 float swirl=noise(vec2(th*9.+cell*4.,r*47.+cell*3.));
 float grain=noise(tile*235.);
 float look=0.;
 for(int i=0;i<5;i++){
  if(i>=count)break;
  a=edge[i];m=kind[i];col=tint[i];
  marked=1.-step(.3,abs(float(i)-selected));
  if(r>=a)break;
  b=a;
 }
 float x=clamp((r-a)/(b-a+.00001),0.,1.);
 float d=min(b-r,r-a);
 float gloss=pow(max(0.,cos(th*3.+.84)),8.);
 if(m<.5){
   look=.54+.67*cell+.10*grain+.074*swirl;
   col+=vec3(.11,.055,.017)*smoothstep(.59,.62,cell)*swirl;
 }else if(m<1.5){
   look=.72+.32*cell+.24*swirl;
   col+=vec3(.18,.22,.11)*pow(1.-x,2.)+.07*pow(swirl,3.);
 }else if(m<2.5){
   look=.60+.27*(1.-x)+.125*swirl+.12*grain+.18*cell;
   col+=vec3(.32*gloss+.07*sin(th*7.)+.08*(1.-r));
 }else if(m<3.5){
   look=.73+.22*swirl+.16*cell+.09*sin(r*177.+3.*cell);
   col+=.11*(1.-x);
 }else if(m<4.5){
   float q=smoothstep(.22,1.,x+.24*(cell-.5)+.095*swirl);
   col=mix(col+vec3(.08,.26,.23)*(1.-x),vec3(.49,.69,.83),q);
   look=.91+.18*cell+.12*swirl;
 }else{
   look=.76+.13*grain+.25*cell+.18*abs(sin(th*17.+cell*4.))*swirl;
   col+=vec3(.05,.11,.12)*smoothstep(.61,.65,cell);
 }
 float aa=max(.0006,fwidth(r)),seam=1.-smoothstep(.0008,.0018+aa,d);
 if(a<=.00001)seam=1.-smoothstep(.0008,.0018+aa,b-r);
 bool soft=m>3.5&&m<4.5;
 if(soft)seam=0.;
 float bevel=.87+.13*smoothstep(0.,.018,d);
 if(a==0.)bevel=soft?1.:.94+.06*smoothstep(0.,.018,b-r);
 float light=face*(.97+.1*tile.y)*bevel*(1.-.24*exp(-abs(tile.x)*44.));
 col=col*look*light*(.95+.127*marked);
 // In the giant planets the concentration of heavy elements changes gradually.
 if(kind[count-1]==4. && r<edge[count-2]+.105){
   float boundary=edge[count-2];
   float diffuse=1.-smoothstep(.0,.11,abs(r-boundary));
   vec3 gradient=mix(tint[count-1],tint[count-2],smoothstep(-.30,.07,r-boundary+(cell-.50)*.068));
   col=mix(col,gradient*(.86+.25*cell)*face,diffuse);
   seam*=1.-diffuse;
 }
 col=mix(col,mix(vec3(.1,.052,.04),vec3(1.,.902,.72),marked),seam*.74);
 gl_FragColor=vec4(col,1.);
}`
function sliceFace(n,dir,face,items){
 const vertices=[0,0,0],uv=[0,0],idx=[],steps=192
 const raycast=new THREE.Raycaster()
 const original=n.i===17?new THREE.Mesh(n.mesh.geometry,new THREE.MeshBasicMaterial({side:THREE.DoubleSide})):null
 for(let k=0;k<=steps;k++){
   const angle=Math.PI*(k/steps-.5),h=cos(angle),y=sin(angle)
   const v=dir.clone().multiplyScalar(h).addScaledVector(Y,y)
   if(original){
     raycast.set(O,v.clone().normalize())
     const hit=raycast.intersectObject(original,false)[0]
     if(hit)v.multiplyScalar(hit.distance)
   }
   vertices.push(...v.toArray());uv.push(h,y)
   if(k)idx.push(0,k,k+1)
 }
 original?.material.dispose()
 const geom=new THREE.BufferGeometry()
 geom.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3))
 geom.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geom.setIndex(idx)
 const color=Array.from({length:5},(_,k)=>materialMap[items[k]?.[1]||'rock'])
 const mat=new THREE.ShaderMaterial({
  uniforms:attrDict({edge:color.map((x,k)=>items[k]?.[0]||0),kind:color.map(x=>x[1]),count:items.length,face,selected:0,
    tint:color.map(c=>new THREE.Color('#'+c[0]).convertLinearToSRGB())}),
  side:THREE.DoubleSide,
  vertexShader:'varying vec2 tile; void main(){tile=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:sectionFrag
 })
 const mesh=new THREE.Mesh(geom,mat);mesh.userData.dir=dir
 n.mesh.add(mesh);return mesh
}
function beginSection(i){
 if(!layers[i])return
 studyOrbit(i)
 const n=body[i],rows=layers[i]
 const saved={yaw,alt,zoom,aimY,aimA,aimZ,pin,range:calcDistance()/zoom}
 clearPin()
 const rot=n.mesh.rotation.y
 const inv=n.axis.quaternion.clone().invert()
 const look=eyeVec(...stdPose()).applyQuaternion(inv)
 look.y=0
 if(look.lengthSq()<.08)look.set(0,0,1)
 look.normalize()
 const central=look.clone().applyAxisAngle(Y,-rot+.65)
 const directions=[-1,1].map(side=>central.clone().applyAxisAngle(Y,side*Math.PI/3))
 const faces=directions.map((v,k)=>sliceFace(n,v,k===0?1:.68,rows))
 n.u.slicer.value.set(central.x,2,central.z)
 if(n.mesh.userData.air)n.mesh.userData.air.visible=false
 const to=look.clone().addScaledVector(Y,.23).normalize().applyQuaternion(n.axis.quaternion)
 if(abs(to.y)>.94){to.addScaledVector(body[i].u.pole.value,.48).normalize()}
 useGaze(to)
 zoom=aimZ=1
 section={i,n,faces,rows,rot,saved,marked:0,start:performance.now(),destY:yaw,destA:alt,opening:true}
 turnSection()
 document.body.classList.add('cutting')
 $('sectionTags').replaceChildren();$('sectionTags').hidden=true
 for(const [k,row] of rows.entries()){
   const tag=document.createElement('button')
   tag.textContent=String(k+1).padStart(2,'0');tag.title=row[2]
   tag.setAttribute('aria-label',row[2]);tag.onclick=()=>chooseLayer(k)
   tag.style.setProperty('--swatch','#'+materialMap[row[1]][0])
   tag.appendChild(document.createElement('i'));$('sectionTags').appendChild(tag)
 }
 article(i);chooseLayer(0)
}
function turnSection(immediate=false){
 const s=section
 if(!s?.opening)return
 const t=reduced||immediate?1500:performance.now()-s.start
 const move=ease5(t,0,850),fraction=ease5(t,300,1320)
 yaw=aimY=s.saved.yaw+wrap(s.destY-s.saved.yaw)*move
 alt=aimA=mix(s.saved.alt,s.destA,move)
 zoom=aimZ=logMix(calcDistance()/s.saved.range,1,move)
 s.n.u.slicer.value.y=1+cos(Math.PI/3*fraction)
 s.faces.forEach((f,i)=>f.rotation.y=(i===0?1:-1)*Math.PI/3*(1-fraction))
 if(fraction>=1)s.opening=false
}
function endSection(){
 if(!section)return
 const {n,faces,saved}=section
 section=null;n.u.slicer.value.set(0,0,0)
 if(n.mesh.userData.air)n.mesh.userData.air.visible=true
 for(const x of faces){x.removeFromParent();x.geometry.dispose();x.material.dispose()}
 document.body.classList.remove('cutting');$('sectionTags').replaceChildren()
 ;({yaw,alt,zoom,aimY,aimA,aimZ,pin}=saved)
}
function chooseLayer(k){
 if(!section)return
 const {faces,rows}=section
 section.marked=k
 const entry=rows[k]
 for(const f of faces)f.material.uniforms.selected.value=k
 document.querySelectorAll('#sectionTags button,[data-layer]').forEach((el,j)=>el.setAttribute('aria-pressed',String(j%rows.length===k)))
 $('layerInfo').innerHTML='<h3>'+entry[2]+'</h3><div class="depth"><span>Глубина и размер</span>'+entry[3]+'</div><div class="depth"><span>Температура</span>'+entry[4]+'</div><p>'+entry[5]+'</p>'
}
function hitSlice(e){
 pointer(e)
 const pick=ray.intersectObjects(section.faces,false)[0]
 if(!pick)return
 const front=ray.intersectObject(section.n.mesh,false)[0]
 if(front&&front.distance<pick.distance-.00001){
  const at=section.n.mesh.worldToLocal(front.point.clone())
  const cut=section.n.u.slicer.value
  if(at.x*cut.x+at.z*cut.z<(cut.y-1)*hypot(at.x,at.z)-.0001)return
 }
 const idx=section.rows.findIndex(row=>pick.uv.length()>=row[0])
 if(idx>=0)chooseLayer(idx)
}
function drawTags(){
 if(!section)return
 const {faces,rows,n}=section
 const camera=n.mesh.worldToLocal(new V()).normalize()
 const d=faces[0].userData.dir
 const inside=camera.x*n.u.slicer.value.x+camera.z*n.u.slicer.value.z
 const visible=!section.opening&&inside>.51&&zoom<1.65&&zoom>.38
 const group=$('sectionTags');group.hidden=!visible
 if(!visible)return
 const {x:cx,y:cy}=frameCenter()
 const size=min(n.angularPx,cy)
 const anchors=[]
 for(const [k,row] of rows.entries()){
   const r=.5*((rows[k-1]?.[0]||1)+row[0]),a=k===rows.length-1?-1.06:.92-k*.82/max(1,rows.length-2)
   const pos=n.mesh.localToWorld(d.clone().multiplyScalar(cos(a)*r).addScaledVector(Y,r*sin(a))).project(gfx)
   const px=(1+pos.x)*width*.5,py=(1-pos.y)*height*.5
   anchors.push({px,py})
 }
 const side=anchors.reduce((total,p)=>total+p.px-cx,0)>0?1:-1
 const sorted=[...anchors].sort((a,b)=>a.py-b.py)
 anchors.forEach(({px,py},k)=>{
   const tag=group.children[k]
   const x=clamp(cx+side*(size*1.065+15),22,frameCenter().x*2-21)
   const y=cy+((sorted.indexOf(anchors[k])+.5)/rows.length-.5)*size*1.43
   tag.style.transform='translate('+round(x)+'px,'+round(y)+'px) translate(-50%,-50%)'
   const l=tag.firstElementChild
   l.style.width=hypot(px-x,py-y)+'px'
   l.style.transform='rotate('+atan2(py-y,px-x)+'rad)'
 })
}


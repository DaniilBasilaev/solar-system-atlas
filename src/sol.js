// The photosphere and every arch share a rotating local frame.
let solar
function createSun(n){
 let seed=4309721
 const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 const a=Uint8Array.from({length:256*256*4},()=>floor(rnd()*256))
 const grain=new THREE.DataTexture(a,256,256,THREE.RGBAFormat)
 grain.wrapS=grain.wrapT=THREE.RepeatWrapping;grain.magFilter=THREE.LinearFilter
 grain.minFilter=THREE.LinearMipMapLinearFilter;grain.generateMipmaps=true;grain.needsUpdate=true
 const pulses=new Float32Array(6),centers=Array.from({length:6},()=>new V())
 Object.assign(n.u,attrDict({grain,pulses,flareLocations:centers,details:1}))
 const uniforms=attrDict({grain,span:1,farBlend:0,sizePx:0,occlusion:1,time:0,visibility:1})
 const halo=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
  uniforms,depthWrite:false,transparent:true,blending:THREE.AdditiveBlending,
  vertexShader:`varying vec2 coord;
    void main(){coord=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 coord;
   uniform sampler2D grain;
   uniform float span,farBlend,sizePx,occlusion,time,visibility;
   float n(vec2 p){return texture2D(grain,p/256.).x;}
   void main(){
    float d=length(coord);
    if(d>1.) discard;
    float r=d*span,h=max(0.,r-1.);
    float a=atan(coord.y,coord.x);
    float t=time*.12;
    float v=n(vec2(cos(a),sin(a))*180.+vec2(.15*t+h*4.,-h*5.));
    float l=n(vec2(cos(a),sin(a))*26.+vec2(.13*t-h*1.6,h*.82));
    float rays=n(vec2(cos(a),sin(a))*466.+l*1.7);
    float fine=exp(-h*(.67+1.3*v)*58.)*(.25+.94*rays+.4*l);
    float streak=exp(-h*(2.8+2.9*l))*(.08+.43*v+.48*l+.46*rays)*(.28+.86*pow(l,2.));
    vec3 col=vec3(1.,.255,.031)*(fine*.73+streak*.67+exp(-h*1.7)*.105);
    col+=vec3(.97,.64,.18)*exp(-h*240.)*1.5;
    float px=d*sizePx;
    float w=max(1.,sizePx/span);
    float glare=.28*exp(-d*6.6)+.075*exp(-d*2.7)+.77*exp(-px/(w*.78+1.25));
    glare+=exp(-px*px/3.)*1.65;
    vec2 beam=abs(coord);
    float flare=exp(-beam.y*180.-beam.x*4.)+.4*exp(-beam.x*215.-beam.y*8.);
    float s=pow(abs(cos(a*4.+.55)),33.);
    glare+=.37*flare+.42*s*exp(-d*11.);
    vec3 white=vec3(1.,.886,.686)*glare*1.82+vec3(.19,.27,.39)*exp(-d*6.);
    col=mix(col,white*occlusion,farBlend)*visibility*(1.-smoothstep(.66,1.,d));
    gl_FragColor=vec4(col,1.);
   }`
 }))
 halo.frustumCulled=false;halo.renderOrder=3;n.root.add(halo)
 const geometry=new THREE.BufferGeometry()
 const inputs={position:[],across:[],along:[],ribbon:[],shape:[],curl:[]},indices=[]
 const f=eyeVec(.7,.14).applyQuaternion(n.axis.quaternion.clone().invert())
 const rt=new V().crossVectors(Y,f).normalize(),up=new V().crossVectors(f,rt)
 const flareRegions=[]
 // Angular position, height, arc half-width, distance toward observer, strand inclination.
 const special=[[.47,.202,.176,.065,.37],[2.86,.119,.122,.11,-.36],[3.95,.088,.104,.235,.65],[1.84,.045,.112,.23,.55],[.03,.077,.111,.62,-.52],[2.72,.062,.131,.84,.15]]
 for(let j=0;j<39;j++){
   const [ang,h,w,depth,beta]=special[j]||[TAU*rnd(),.022+rnd()**3*.139,.028+.11*rnd(),j<20?-rnd():rnd()*1.97-.985,(rnd()-.5)*2.65]
   const mid=rt.clone().multiplyScalar(cos(ang)).addScaledVector(up,sin(ang)).multiplyScalar(sqrt(1-depth*depth)).addScaledVector(f,depth).normalize()
   const tangent=rt.clone().multiplyScalar(-sin(ang)).addScaledVector(up,cos(ang)).applyAxisAngle(mid,beta).normalize()
   const bin=new V().crossVectors(tangent,mid)
   const phase=j<6?j*1.86:rnd()*TAU
   if(j<6)flareRegions.push({mid,phase})
   const lines=j<3?38:j<6?24:11,steps=j<6?65:32
   for(let line=0;line<lines;line++){
     const n0=inputs.position.length/3,tw=rnd()*TAU,spread=rnd()-.5,off=(rnd()-.5)*.51
     const width=(line%5===0?.0088:.00185)*(.4+rnd())*(.63+1.6*h)
     for(let k=0;k<=steps;k++){
      for(const side of [-1,1]){
       inputs.position.push(...mid.toArray());inputs.across.push(...tangent.toArray());inputs.along.push(...bin.toArray())
       inputs.ribbon.push(k/steps,side,width)
       inputs.shape.push(h*(1+spread*.63),w*(1+spread*.46),spread)
       inputs.curl.push(phase,tw,off)
      }
      if(k<steps){
       const i=n0+2*k
       indices.push(i,i+1,i+2,i+1,i+3,i+2)
      }
     }
   }
 }
 for(const [name,v] of Object.entries(inputs))geometry.setAttribute(name,new THREE.Float32BufferAttribute(v,3))
 geometry.setIndex(indices)
 const arches=new THREE.Mesh(geometry,new THREE.ShaderMaterial({
  uniforms:n.u,transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
  vertexShader:`attribute vec3 across,along,ribbon,shape,curl;
   uniform float time;
   varying vec4 ray;
   varying float burst;
   vec3 path(float k){
    float a=k*3.14159265;
    float ht=shape.x;
    float lift=sin(a);
    float swell=1.+.15*sin(curl.x+.76*time)+.22*burst;
    float s=cos(a)*shape.y*(1.+lift*.21);
    float u=curl.y+time*.53+k*8.;
    vec3 radial=normalize(position+across*(s+curl.z*ht*.35)+along*ht*(curl.z+.065*sin(u*1.43)+.58*lift*shape.z));
    float waves=.053*sin(u+lift*3.)+.026*sin(u*2.3+time)+.012*cos(32.*k+curl.y+time);
    return radial*(.991+lift*ht*(swell+waves));
   }
   void main(){
    burst=pow(max(0.,cos(curl.x+time*.72)),18.);
    float k=ribbon.x;
    vec3 center=path(k);
    vec3 direction=normalize(path(k+.006)-center);
    vec3 p=(modelViewMatrix*vec4(center,1.)).xyz;
    vec3 dir=normalize(mat3(modelViewMatrix)*direction);
    vec2 side=normalize(cross(dir,normalize(p)).xy+vec2(.0001));
    float width=length(modelMatrix[0].xyz)*ribbon.z;
    p.xy+=side*width*ribbon.y;
    gl_Position=projectionMatrix*vec4(p,1.);
    ray=vec4(k,ribbon.y,curl.y,ribbon.z);
   }`,
  fragmentShader:`varying vec4 ray;varying float burst;uniform float time;
   void main(){
    float t=ray.x;
    float falloff=exp(-3.85*ray.y*ray.y);
    float pulse=.35+.33*sin(12.*t+ray.z+time*1.72)+.19*sin(t*49.+ray.z*2.-time*2.);
    float feet=pow(abs(cos(t*3.14159)),7.);
    vec3 color=mix(vec3(1.,.176,.015),vec3(1.,.58,.084),clamp(feet*.78+burst*.42,0.,1.));
    float l=falloff*(.54+pulse)*(.63+feet+.61*burst)*(ray.w>.004?.125:.52);
    gl_FragColor=vec4(color*l,1.);
   }`
 }))
 arches.frustumCulled=false;arches.renderOrder=4;arches.material.forceSinglePass=true
 n.axis.add(arches)
 solar={halo,arches,flareRegions,pulses,centers,uniforms}
}
function updateSun(n,d,px,map){
 const {halo,arches,flareRegions,pulses,centers,uniforms:u}=solar
 const r=n.angularPx
 const blend=map?.96:blendRange(r,18,150)
 n.u.details.value=blend
 const size=map?4.7*r:mix(clamp(32*sqrt(max(.31,r)),15,540),4.8*r,blend)
 const scale=size/px*d/n.r
 halo.quaternion.copy(cam.quaternion)
 halo.scale.setScalar(scale)
 u.span.value=size/max(.0001,r)
 u.sizePx.value=size;u.farBlend.value=1-blend;u.time.value=deltaTime
 u.visibility.value=map?.92:clamp(.24+r*.55,.26,1)
 u.occlusion.value=1
 if(!map&&r<180){
  const toSun=viewAxis(n.real)
  for(const x of body){
   if(!x.i)continue
   const dir=tmp.copy(x.real).sub(cam.position),dp=dir.dot(toSun)
   if(dp<0||dp>d)continue
   const edge=dir.addScaledVector(toSun,-dp).length()-x.r
   const apparent=max(.00001,dp*n.r/d)
   if(apparent>x.r*1.4)continue
   u.occlusion.value=min(u.occlusion.value,blendRange(edge,-apparent,apparent))
  }
 }
 arches.visible=r>(map?13:32)
 if(arches.visible){
  arches.rotation.y=n.mesh.rotation.y
  for(let i=0;i<6;i++){
    const a=flareRegions[i]
    centers[i].copy(a.mid).applyQuaternion(n.mesh.quaternion).applyQuaternion(n.axis.quaternion)
    pulses[i]=.15+1.86*max(0,cos(a.phase+.72*deltaTime))**18
  }
 }
}

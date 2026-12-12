const VERTEX = `
varying vec3 N,P;
varying vec3 unitPos;
varying vec2 tc;
void main(){
  tc=uv;
  unitPos=position;
  vec4 w=modelMatrix*vec4(position,1.);
  P=w.xyz;
  N=normalize(vec3(vec4(normalMatrix*normal,0.)*viewMatrix));
  gl_Position=projectionMatrix*viewMatrix*w;
}

`;

const FRAGMENT = `
varying vec3 N,P;
varying vec3 unitPos;
uniform vec3 slicer;
uniform float fillLight;
varying vec2 tc;
uniform sampler2D giant,spot,band,clouds,night,normalTex;
uniform vec3 lightDir,pole,rim;
uniform vec3 center;
uniform float planetR,pen;
uniform vec4 block;
uniform float time,model;
uniform int id;
uniform bool detail,original;
const float TAU=6.28318530718,PI=3.14159265359;
float sq(float x){return x*x;}
vec2 uv(vec3 n){return vec2(atan(n.x,-n.z)/TAU+.5,.5-asin(clamp(n.y,-1.,1.))/PI);}
mat2 turn(float t){return mat2(cos(t),sin(t),-sin(t),cos(t));}
float hash(vec2 p){
 vec3 v=fract(p.xyx*.1031);v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);
}
float noise(vec2 p){
 vec2 i=floor(p),u=fract(p);u*=u*(3.-2.*u);
 return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),mix(hash(i+vec2(.0,1.)),hash(i+1.),u.x),u.y);
}
vec3 wind(vec2 s,float texelWidth){
 // Broad jet streams and slower counterflow in the vortex.
 vec2 q=vec2(fract(s.x-.8494+.5)-.5,s.y-.6228)/vec2(.0242,.0303);
 float r=length(q);
 float jet=sin(s.y*104.+1.8*sin(41.*s.y))+.45*sin(s.y*231.);
 float drift=.0023*sin(.132*time+1.4*jet)+.00031*sin(343.*s.y+time*.33);
 s.x+=drift*smoothstep(1.02,1.83,r);
 float a=fract(.094*time);
 float omega=.51*(1.-smoothstep(.42,1.25,r));
 vec2 p0=turn(omega*a)*q,p1=turn(omega*(a-1.))*q;
 float w=smoothstep(.04,.96,a);
 vec2 da=vec2(.0242,.0303)*(p0-q),db=vec2(.0242,.0303)*(p1-q);
 float lod=max(.0,log2(texelWidth*float(textureSize(giant,0).x))-.22);
 vec3 src=textureLod(giant,s+da,lod).rgb;
 if(r<1.26)src=mix(src,textureLod(giant,s+db,lod).rgb,w);
 // Multiscale contrast excludes the sensor's finest noise.
 vec3 local=textureLod(giant,s+mix(da,db,w),max(lod+1.65,2.82)).rgb;
 vec3 broad=textureLod(giant,s,max(lod+2.6,5.6)).rgb;
 vec3 v=mix(src,local,.17);
 float y=dot(v,vec3(.27,.56,.17));
 float tone=.514+(y-.734)*1.77;
 float stripes=dot(local-broad,vec3(.28,.50,.22));
 tone+=.59*stripes;
 vec3 chroma=(v-vec3(y))-vec3(.046,.002,-.075);
 vec3 col=vec3(tone)+chroma*1.83+vec3(.046,.016,.018);
 float yellow=smoothstep(.096,.195,v.r-v.b);
 col+=mix(vec3(-.052,.014,.028),vec3(.025,-.053,-.055),yellow);
 col+=.19*(v-local);
 if(r<1.4){
   float mask=1.-smoothstep(.67,1.17,r);
   vec2 center=vec2(.791,.582);
   vec2 uv0=center+p0*vec2(.148,.222),uv1=center+p1*vec2(.148,.222);
   float mip=max(1.58,lod+1.04);
   vec3 grs=mix(textureLod(spot,uv0,mip).rgb,textureLod(spot,uv1,mip).rgb,w);
   vec3 coloration=col*vec3(1.01,.75,.64)+vec3(.044,.018,.019);
   grs=grs*vec3(.98,.96,1.06)+vec3(.007,.018,.034);
   col=mix(col,mix(coloration,grs,.47),mask);
 }
 return max(vec3(.035),col);
}
vec3 storm(vec2 st,float facing,vec3 albedo){
 vec2 g=st*vec2(55.,25.);
 vec2 id=floor(g);
 float s=hash(id);
 float t=mod(time+77.*s,12.5);
 if(t>1.45||s<.71)return vec3(0.);
 vec2 pos=fract(g)-.5-.35*(vec2(hash(id+1.),hash(id-3.))-.5);
 float lum=exp(-6.3*abs(t-.18))+.68*exp(-14.*abs(t-.42))+.33*exp(-5.*abs(t-.73));
 float fp=.55*noise(g*8.6)+.28*noise(g*17.)+.17*noise(g*38.);
 float mask=smoothstep(.054,.22,abs(st.y-.5)+.2*hash(id+566.))*smoothstep(.12,.45,facing);
 vec2 swirl=pos+vec2(.14*(fp-.5),.09*(noise(g*15.)-.5));
 float f=dot(swirl,swirl);
 float fade=1.-smoothstep(.28,.5,max(abs(fract(g).x-.5),abs(fract(g).y-.5)));
 float lit=clamp(.05+fp*1.44+albedo.g*.33,.04,1.32);
 float glow=(.56*exp(-17.*f)+.72*exp(-53.*f))*lit*lit*fade;
 float a=glow+.36*exp(-103.*f)*lit+1.78*exp(-784.*dot(pos,pos))+.21*exp(-30.*f);
 return vec3(.65,.79,1.17)*a*mask*lum;
}

vec3 terrain(vec3 n,vec2 uv){
 vec3 p1=dFdx(P),p2=dFdy(P);
 vec2 du=dFdx(uv),dv=dFdy(uv);
 vec3 q1=cross(p2,n),q2=cross(n,p1);
 vec3 t=q1*du.x+q2*dv.x;
 vec3 b=q1*du.y+q2*dv.y;
 float inv=inversesqrt(max(1.e-23,max(dot(t,t),dot(b,b))));
 vec3 m=texture2D(normalTex,uv).rgb*2.-1.;
 return normalize(n*max(.3,m.z)+(t*m.x+b*m.y)*inv*1.25);
}
void main(){
 if(slicer.y>1. && dot(slicer.xz,unitPos.xz)>(slicer.y-1.)*length(unitPos.xz))discard;
 vec3 n=normalize(N),v=normalize(cameraPosition-P),L=normalize(lightDir);
 vec2 uv=tc;
 vec3 tex=texture2D(giant,uv).rgb;
 float limb=1.-clamp(dot(n,v),0.,1.);
 if(id==10||id==17)n=terrain(n,uv);
 float ca=dot(n,L),mu=max(0.,dot(n,v)),sunlit=smoothstep(-.072,.062,ca);
 float diff=pow(max(0.,ca),.48)*(.81+.19*sqrt(mu));
 vec3 base=tex,illum=vec3(0.);
 float glow=0.;
 if(id==2){
   vec3 whorls=texture2D(giant,uv+vec2(.0016*sin(uv.y*80.+time*.18)+time*.00024,0.)).rgb;
   base=vec3(.39,.26,.12)+.70*whorls;
   glow=.49;
 }
 if(id==3){
   vec2 s=uv+vec2(.00029*time,0.);
   float cloud=texture2D(clouds,s).r;
   float shade=texture2D(clouds,s+vec2(.0018,-.0013)).r;
   float water=smoothstep(.01,.12,tex.b-tex.r);
   base*=mix(vec3(1.07,1.055,1.),vec3(.32,.68,.94),water);
   base=mix(base*(1.-.40*shade),vec3(1.1,1.11,1.13),min(1.,cloud*1.17));
   float spec=pow(max(dot(n,normalize(L+v)),0.),98.)*water*(1.-cloud);
   illum=texture2D(night,uv).rgb*vec3(1.32,1.07,.87)*(1.-smoothstep(-.25,.04,ca))*(1.-.69*cloud);
   illum+=spec*vec3(.69,.61,.51)*sunlit;
   illum+=vec3(.15,.077,.02)*exp(-abs(ca)*20.)*sunlit;
   glow=1.0;
 }
 if(id==4){base=(base-.4)*1.26+.4;glow=.36;}
 if(id==5){
    vec2 s=vec2(uv.x,1.-uv.y);
    float px=length(fwidth(s))*.54;
    if(detail)base=wind(s,px);
    else base=(base-.65)*1.39+.53;
    if(ca<.11)illum+=storm(s,mu,base)*(1.-smoothstep(-.064,.073,ca));
    glow=.62;
 }
 if(id==6){
    float cosPole=dot(pole,L);
    float t=-dot(n,pole)/(cosPole+.000001);
    float r=length(n+t*L);
    if(t>0.&&r>1.16&&r<2.34)diff*=1.-texture2D(band,vec2((r-1.16)/1.18,.5)).a*.82;
    base=vec3(1.,.99,1.)*((tex-.64)*1.49+.60);glow=.33;
 }
 if(id==7||id==8){
    float y=uv.y*3.14159265;
    vec2 s=uv+vec2(.0031*sin(y*34.+time*.30),.0014*cos(uv.x*64.+time*.21));
    base=texture2D(giant,s).rgb+vec3(.009*sin(y*59.+sin(uv.x*50.)*.44));
    glow=.83;
 }
 if(id==22)glow=.98;
 if(id>=25&&id<=30&&!original){
   float line=id==25?.357:id==26?.443:id==27?.28:id==28?.425:id==29?.308:.615;
   float k=smoothstep(line-.095,line+.025,uv.y);
   float s=uv.x+.21+.039*sin(uv.y*17.)+.02*sin(uv.x*TAU*3.);
   vec2 fillUV=vec2(s,.08+line*.64*(1.-smoothstep(line-.12,1.,uv.y))+.039*sin(uv.x*TAU*4.+uv.y*14.));
   vec3 extraTex=texture2D(giant,fillUV).rgb;
   vec3 mean=id==30?vec3(.69,.66,.68):id==28||id==29?vec3(.50,.45,.42):vec3(.45);
   base=mix(tex,mix(extraTex,mean,.52+.2*uv.y),k);
   base=(base-.47)*(id==27?1.39:1.16)+.48;
   if(id==30)glow=.14;
 }
 if((id==9||id==24)&&!original){
   float valid=smoothstep(.04,.21,tex.r+tex.g+tex.b);
   float fill=1.-smoothstep(.0,.44,uv.y);
   vec2 south=vec2(uv.x+.11*fill+.019*sin(uv.y*34.),.805-.77*uv.y+.014*cos(uv.x*TAU*3.));
   vec3 alt=texture2D(giant,south).rgb;
   if(id==24){
     float edge=.399-.084*(1.-smoothstep(.01,.105,abs(uv.x-.45)));
     valid*=smoothstep(edge,edge+.064,uv.y);
     alt=mix(alt,vec3(.69),.19+.44*fill);
   }
   base=mix(alt*.90,tex,valid);glow=id==9?.20:0.;
   if(id==24)base*=mix(vec3(1.,.98,.97),vec3(.98,.7,.53),smoothstep(.785,.9,uv.y));
 }
 if(id==11||id==12)base=base*vec3(1.13,1.04,.94);
 if(id==10||id==16||id==23)base*=1.26;
 if(block.w>0.){
   vec3 offset=block.xyz-(P-center)/planetR;
   float t=dot(offset,L);
   if(t>0.){
     float x=length(offset-L*t);
     float softness=max(.0006,pen);
     float mask=(1.-smoothstep(block.w-softness,block.w+softness,x))*min(1.,block.w*block.w/(softness*softness));
     diff*=1.-.977*mask;
   }
 }
 vec3 col=base*(vec3(.013,.016,.028)+model*.15+diff*(1.15-.12*model))+illum;
 col+=base*fillLight*(.22+.52*mu)*(1.-smoothstep(-.26,.4,ca));
 col+=rim*glow*pow(limb,3.8)*smoothstep(-.21,.36,ca)*.76;
 col+=rim*glow*pow(limb,1.8)*.11*sunlit;
 col+=rim*model*.03*limb;
 gl_FragColor=vec4(col,1.);
}

`;

const RINGVERT = `

 varying vec3 local;
 varying vec3 worldPos;
 void main(){
   local=position;
   vec4 w=modelMatrix*vec4(position,1.);
   worldPos=w.xyz;
   gl_Position=projectionMatrix*viewMatrix*w;
 }
`;

const RINGFRAG = `

 uniform vec3 lightDir,center;
 uniform float radius;
 uniform sampler2D band;
 varying vec3 local,worldPos;
 void main(){
   float d=(length(local.xy)-1.16)/1.18;
   vec4 tex=texture2D(band,vec2(d,.5));
   if(tex.a<.025)discard;
   vec3 rel=(worldPos-center)/radius;
   float t=-dot(rel,lightDir);
   float shadow=t>0.?smoothstep(.973,1.023,length(rel+lightDir*t)):1.;
   vec3 color=tex.rgb*1.44+vec3(.16,.13,.087);
   color*=mix(.18,1.,shadow);
   gl_FragColor=vec4(color,min(1.,tex.a*1.21));
 }
`;

const AIRFRAG = `

 varying vec3 P,N;
 uniform vec3 lightDir,rim;
 uniform float opacity;
 void main(){
   vec3 V=normalize(cameraPosition-P);
   float crossNorm=abs(dot(normalize(N),V));
   float fres=smoothstep(.0,.215,crossNorm);
   float lit=smoothstep(-.22,.6,dot(normalize(N),lightDir));
   gl_FragColor=vec4(rim,opacity*fres*(.05+.95*lit));
 }
`;

const STARVERT = `

 varying vec2 tex;
 void main(){
   tex=uv;
   vec4 p=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);
   gl_Position=p.xyww;
 }
`;

const STARFRAG = `

 varying vec2 tex;uniform sampler2D stars;
 void main(){
   vec3 s=texture2D(stars,tex,2.1).rgb;
   float x=exp(-pow(abs(tex.y-.5)*8.,2.));
   vec3 space=vec3(.003,.005,.009)+vec3(.009,.014,.025)*x;
   gl_FragColor=vec4(space+min(vec3(.069),pow(s,vec3(.76))*.13),1.);
 }
`;

const SOLFRAG = `
varying vec3 N,P;
varying vec3 unitPos;
uniform vec3 slicer;
varying vec2 tc;
uniform sampler2D giant,grain;
uniform float time,details;
uniform vec3 flareLocations[6];
uniform float pulses[6];
float f(vec2 p){return texture2D(grain,p/256.).x;}
float spot(vec2 p,vec2 c,float r,float detail){
 vec2 x=vec2(2.,1.)*(p-c);
 float d=length(x)/r*(.92+detail*.36);
 return .39*(1.-smoothstep(.68,1.08,d))+.56*(1.-smoothstep(.31,.58,d));
}
void main(){
 if(slicer.y>1. && dot(slicer.xz,unitPos.xz)>(slicer.y-1.)*length(unitPos.xz))discard;
 if(details<.003){gl_FragColor=vec4(1.,.992,.932,1.);return;}
 vec3 n=normalize(N);
 float mu=max(0.,dot(n,normalize(cameraPosition-P)));
 vec2 q=tc, p=q*vec2(304.,152.);
 float t=time*.36;
 vec2 cell=texture2D(grain,(p*.26+vec2(.09*t,-.14*t))/256.).gb-.5;
 float wave=f(p+.21*t+cell*3.)-.5;
 vec2 turbulence=vec2(sin(5.*wave+cell.x*8.+t),cos(wave*6.+t*.73+cell.y*7.));
 vec2 warped=q+vec2(.00039,.00078)*turbulence;
 vec3 pic=texture2D(giant,warped,-.34).rgb;
 float k=dot(pic,vec3(.195,.664,.141));
 vec2 coord=p*4.25+cell*3.1+turbulence*.63;
 float grains=f(coord+vec2(0.,t*.11));
 float small=f(coord*2.85+1.6*grains);
 float plasma=f(p*.52+cell*2.8+wave*.85);
 float facula=smoothstep(.71,.95,k+wave*.13);
 float lum=clamp(.06+.80*k+.2*(plasma-.5)+.19*wave+.215*(grains-.5)+.107*(small-.5),0.,1.2);
 float spots=spot(warped,vec2(.399,.555),.011,grains)+spot(warped,vec2(.405,.556),.004,plasma)
   +spot(warped,vec2(.279,.44),.0075,grains)+spot(warped,vec2(.274,.444),.003,small)
   +spot(warped,vec2(.559,.61),.012,plasma)+spot(warped,vec2(.821,.46),.008,plasma);
 vec3 c=mix(vec3(.44,.037,.008),vec3(1.,.346,.022),smoothstep(.06,.43,lum));
 c+=vec3(.17,.61,.20)*smoothstep(.36,.88,lum)+vec3(.24,.23,.47)*facula;
 c*=1.-min(.946,spots);
 c*=.77+.23*sqrt(mu);
 c+=vec3(1.,.31,.026)*pow(1.-mu,5.)*(.44+grains*.47);
 for(int i=0;i<6;i++){
   vec3 d=n-flareLocations[i];
   float r=dot(d,d);
   c+=vec3(1.05,.51,.18)*pulses[i]*(exp(-r*96.)*.58+exp(-r*1230.)*2.)*smoothstep(.14,.66,k+plasma*.41);
 }
 gl_FragColor=vec4(mix(vec3(1.,.985,.9),c,details),1.);
}

`;

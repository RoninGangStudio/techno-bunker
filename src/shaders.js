/* ───────────── TECHNO BUNKER · shaders ───────────── */
const VS = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;
const HEAD = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DArray;
#define PI 3.14159265
#define sat(x) clamp(x,0.,1.)
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
`;

/* ── 1. Material maps: height → normal + roughness + albedo ── */
const FS_HEIGHT = HEAD + `
uniform int uLayer;out vec4 o;
float vn(vec2 p,float per){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
 vec2 a=mod(i,per),b=mod(i+1.,per);
 return mix(mix(h21(a),h21(vec2(b.x,a.y)),f.x),mix(h21(vec2(a.x,b.y)),h21(b),f.x),f.y);}
float fbm(vec2 uv,float per,int n){float s=0.,a=.5;for(int i=0;i<n;i++){s+=a*vn(uv*per,per);per*=2.;a*=.5;}return s;}
float pits(vec2 uv,float per,float dens){vec2 p=uv*per,i=floor(p),f=fract(p);float d=1.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=mod(i+g,per);vec2 h=h22(c+7.3);
  float r=.12+.3*h21(c+3.1);if(h21(c+9.7)<dens)d=min(d,length(g+h-f)/r);}return smoothstep(1.,.5,d);}
void main(){vec2 uv=gl_FragCoord.xy/1024.;float h=0.,r=.5,a=.5;
 if(uLayer==0){ // board-formed concrete
  vec2 q=uv*vec2(2,4),i=floor(q),f=fract(q);
  float seam=min(min(f.x,1.-f.x)*2.,min(f.y,1.-f.y));
  float sm=smoothstep(.0,.014,seam);
  vec2 e=vec2(min(f.x,1.-f.x)*2.,min(f.y,1.-f.y));float hole=length(e-vec2(.24,.22));
  float hm=smoothstep(.035,.05,hole);
  float st=fbm(uv,4.,7),gr=fbm(uv+.37,64.,4),dr=fbm(uv*vec2(1,1)+.1,8.,3);
  float drip=vn(vec2(uv.x*48.,uv.y*2.),48.)*vn(vec2(uv.x*12.,uv.y*2.),12.);
  float p1=pits(uv,34.,.35),p2=pits(uv,90.,.3);
  h=sm*.35+hm*.5+st*.45+gr*.22-p1*.22-p2*.09+h21(i)*.12;
  a=.62+.5*(st-.5)+.22*(gr-.5)-drip*.34-(1.-hm)*.4-(1.-sm)*.25-p1*.18+(h21(i+4.)-.5)*.14;
  r=.72+.3*(gr-.5)-drip*.42-.25*smoothstep(.55,.7,dr);
 }else if(uLayer==1){ // brushed steel with rust
  float b=vn(uv*vec2(8,512),512.)*.6+vn(uv*vec2(16,1024),1024.)*.4;
  float d=fbm(uv,6.,5),ru=smoothstep(.52,.72,fbm(uv+.21,5.,7));
  float sc=0.;for(int k=0;k<10;k++){float fk=float(k);vec2 c=h22(vec2(fk,2.));float an=h11(fk+5.)*PI;
   vec2 q=fract(uv-c+.5)-.5;q=rot(an)*q;sc=max(sc,smoothstep(.0012,.0,abs(q.y+.01*sin(q.x*9.)))*smoothstep(.25,.1,abs(q.x)));}
  h=b*.05+d*.25-sc*.08+ru*fbm(uv,64.,4)*.35;
  r=.24+.16*b+.2*(d-.4)+ru*.5+sc*.1;a=1.-ru;
 }else if(uLayer==2){ // industrial floor with puddles
  float d=fbm(uv,3.,7),g=fbm(uv+.3,96.,3);float pd=smoothstep(.47,.53,d);
  h=mix(d*.5,d*.5+g*.35-pits(uv,70.,.4)*.15,pd);r=mix(.04,.62+.25*(g-.5),pd);a=pd;
 }else{ // machined plate
  vec2 q=uv*8.,i=floor(q),f=fract(q);float s=h21(mod(i,8.));
  float w=s>.55?1.:0.;vec2 g=s>.3?fract(f*vec2(1.+w,1.)):f;vec2 e=min(g,1.-g);float ed=min(e.x/(1.+w),e.y);
  float pan=smoothstep(.0,.03,ed);float bolt=smoothstep(.045,.03,length(min(f,1.-f)-.12));
  float vent=(s>.8)?smoothstep(.2,.3,abs(fract(f.y*7.)-.5))*step(.2,f.x)*step(f.x,.8)*step(.2,f.y)*step(f.y,.8):0.;
  float gr=fbm(uv,48.,4),d=fbm(uv,5.,6);
  h=pan*.35+bolt*.25-vent*.4+gr*.015+h21(mod(i,8.)+3.)*.25+d*.1;
  r=.3+.25*(d-.4)+.15*(gr-.5)+(1.-pan)*.3+.12*(h21(mod(i,8.)+8.)-.5);a=.92-(1.-pan)*.5-vent*.4-.25*smoothstep(.5,.7,d);
 }
 o=vec4(h,sat(r),sat(a),1);}`;
const FS_NORMAL = HEAD + `
uniform sampler2D uT;uniform int uLayer;out vec4 o;
void main(){ivec2 p=ivec2(gl_FragCoord.xy);
#define H(x,y) texelFetch(uT,(p+ivec2(x,y))&1023,0).r
 vec2 g=vec2(H(1,0)-H(-1,0),H(0,1)-H(0,-1))*vec2(uLayer==1?5.:7.);
 vec3 n=normalize(vec3(-g,1));vec4 c=texelFetch(uT,p,0);o=vec4(n.xy*.5+.5,c.g,c.b);}`;

/* ── 2. Procedural studio HDRI + GGX prefiltering (IBL split-sum) ── */
const FS_ENV = HEAD + `
uniform int uScene;out vec4 o;
float box(vec2 p,vec2 c,vec2 b,float s){vec2 d=abs(p-c)-b;d.x=abs(p.x-c.x)>.5?min(abs(p.x-c.x+1.),abs(p.x-c.x-1.))-b.x:d.x;return smoothstep(s,-s,max(d.x,d.y));}
void main(){vec2 uv=gl_FragCoord.xy/vec2(512,256);float up=uv.y;vec3 c;
 if(uScene==0){c=mix(vec3(.010,.013,.017),vec3(.05,.065,.08),smoothstep(.45,1.,up));
  for(int i=0;i<12;i++)c+=vec3(.8,.94,1.)*7.*box(uv,vec2((float(i)+.5)/12.,.6),vec2(.0025,.13),.002);
  c+=vec3(.75,.9,1.)*2.6*smoothstep(.9,.99,up);c+=vec3(1.,.06,.02)*.05*smoothstep(.5,.2,up);}
 else if(uScene==1){c=mix(vec3(.02,.013,.008),vec3(.06,.04,.022),up);
  c+=vec3(1.,.55,.18)*5.*box(uv,vec2(.25,.9),vec2(.1,.015),.01);c+=vec3(1.,.55,.18)*5.*box(uv,vec2(.75,.9),vec2(.1,.015),.01);
  for(int i=0;i<8;i++)c+=vec3(1.,.7,.4)*2.5*box(uv,vec2((float(i)+.5)/8.,.5),vec2(.004,.2),.004);}
 else{c=mix(vec3(.004,.008,.007),vec3(.03,.036,.036),smoothstep(.3,1.,up));
  c+=vec3(.9,.97,1.)*9.*box(uv,vec2(.15,.78),vec2(.045,.07),.012);c+=vec3(.6,.8,.85)*3.*box(uv,vec2(.62,.6),vec2(.012,.28),.006);
  c+=vec3(.6,.8,.85)*2.*box(uv,vec2(.88,.55),vec2(.006,.3),.004);c+=vec3(.25,.9,.5)*.09*smoothstep(.6,.1,up);}
 o=vec4(c,1);}`;
const DIR = `
vec2 d2uv(vec3 d){return vec2(atan(d.z,d.x)/(2.*PI)+.5,asin(clamp(d.y,-1.,1.))/PI+.5);}
vec3 uv2d(vec2 u){float a=(u.x-.5)*2.*PI,b=(u.y-.5)*PI;return vec3(cos(a)*cos(b),sin(b),sin(a)*cos(b));}`;
const FS_PREF = HEAD + DIR + `
uniform sampler2D uT;uniform float uRough;uniform vec2 uRes;out vec4 o;
float ri(uint b){b=(b<<16u)|(b>>16u);b=((b&0x55555555u)<<1u)|((b&0xAAAAAAAAu)>>1u);b=((b&0x33333333u)<<2u)|((b&0xCCCCCCCCu)>>2u);b=((b&0x0F0F0F0Fu)<<4u)|((b&0xF0F0F0F0u)>>4u);b=((b&0x00FF00FFu)<<8u)|((b&0xFF00FF00u)>>8u);return float(b)*2.3283064365386963e-10;}
void main(){vec3 n=uv2d(gl_FragCoord.xy/uRes);vec3 u=abs(n.y)<.99?vec3(0,1,0):vec3(1,0,0),t=normalize(cross(u,n)),b=cross(n,t);
 float a=uRough*uRough,w=0.;vec3 c=vec3(0);
 for(uint i=0u;i<256u;i++){vec2 x=vec2(float(i)/256.,ri(i));float ct=sqrt((1.-x.y)/(1.+(a*a-1.)*x.y)),st=sqrt(1.-ct*ct),ph=2.*PI*x.x;
  vec3 h=t*st*cos(ph)+b*st*sin(ph)+n*ct,l=2.*dot(n,h)*h-n;float nl=dot(n,l);
  if(nl>0.){c+=min(textureLod(uT,d2uv(l),uRough*4.5).rgb,60.)*nl;w+=nl;}}
 o=vec4(c/max(w,1e-3),1);}`;

/* ── 3. Scenes ── */
const SDF = `
float bx(vec3 p,vec3 b){vec3 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.);}
float bx2(vec2 p,vec2 b){vec2 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,q.y),0.);}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float smax(float a,float b,float k){return -smin(-a,-b,k);}
float ell(vec3 p,vec3 r){float a=length(p/r),b=length(p/(r*r));return a*(a-1.)/b;}
float cap(vec3 p,vec3 a,vec3 b,float r){vec3 pa=p-a,ba=b-a;return length(pa-ba*sat(dot(pa,ba)/dot(ba,ba)))-r;}
vec2 pol(vec2 p,float n,out float id){float s=2.*PI/n,a=atan(p.y,p.x);id=floor(a/s+.5);a-=id*s;id=mod(id,n);return length(p)*vec2(cos(a),sin(a));}
float gM=0.;/* 1 while marching: do not skip the neighbouring cell */
float cel(float d,vec2 s,float n,float lb){return gM>.5?min(d,max(max(s.x*sin(PI/n)-abs(s.y),0.)+.05+.055*s.x,lb)):d;}
#define U(d2,i2) {float _d=d2;if(_d<r.x)r=vec2(_d,i2);}
`;
const UNI = `
uniform vec2 uRes,uJit;uniform float uT,uTP;uniform vec3 uCP,uCR,uCU,uCF,uPP,uPR,uPU,uPF;uniform float uFoc,uFocP;
uniform vec4 uA,uB,uAP,uBP;uniform vec4 uK,uKP;uniform float uFrame;uniform sampler2DArray uMat;uniform sampler2D uEnv;uniform float uEnvRot,uEnvGain;
/* uA: low, mid, high, kick · uB: snare, hat, energy, phase · uK: accumulators */
`;
/* RELIQUARY */
const SC_A = `
#define TMAX 46.
#define NL 3
float ribA(float T,vec4 K){return T*.09+K.x*.05;}
vec3 ringR(vec3 p,float k,float a){p.y-=6.;p.xy*=rot(.35+k*.9);p.yz*=rot(a*(.7+k*.45)*(k==1.?-1.:1.));return p;}
vec3 ringI(vec3 p,float k,float a){p.yz*=rot(-a*(.7+k*.45)*(k==1.?-1.:1.));p.xy*=rot(-(.35+k*.9));p.y+=6.;return p;}
float ringAng(float T,vec4 K){return T*.22+K.x*.16;}
float cabR(vec2 q,float r,float f,float df,float th){return length(vec2((r-f)/sqrt(1.+df*df),q.y))-th;}
vec2 map(vec3 p){vec2 r=vec2(p.y,5.);float id,rad=length(p.xz);
 vec2 q=pol(p.xz,12.,id);
 /* hall */
 float hall=14.-q.x;hall=min(hall,17.-p.y);
 hall=min(hall,bx(vec3(q.x-12.7,p.y-8.,q.y),vec3(1.5,12.,.75))-.04);
 float by=p.y-5.6*clamp(round(p.y/5.6),1.,3.);hall=min(hall,bx2(vec2(q.x-13.4,by),vec2(.95,.32))-.03);
 float ocu=max(p.y-17.4,3.4-rad);hall=max(hall,-max(rad-3.2,15.-p.y));U(hall,1.)
 U(bx2(vec2(rad-3.3,p.y-16.7),vec2(.18,.4))-.02,2.)
 U(bx(vec3(q.x-11.12,p.y-6.,q.y),vec3(.06,4.7,.13))-.01,2.)
 U(bx(vec3(q.x-11.03,p.y-6.,q.y),vec3(.03,4.5,.045)),10.)
 /* sunken slabs */
 {float k;vec2 s=pol(p.xz*rot(.4),5.,k);vec3 b=vec3(s.x-8.3-h11(k)*1.2,p.y+.12,s.y-(h11(k+3.)-.5)*3.);b.xy*=rot(.13+.2*h11(k+7.));b.xz*=rot(k*1.7);U(bx(b,vec3(1.5,.16,.85))-.02,1.)}
 /* reactor */
 float bound=length((p-vec3(0,6,0))*vec3(1,.7,1))-3.9;
 if(bound<.6){
  vec3 b=p-vec3(0,6,0);b.xz*=rot(ribA(uT,uK));float k;
  float br=1.+.05*uA.x;
  vec2 s=pol(b.xz,11.,k);float e=ell(vec3(s.x,b.y,0),vec3(2.75*br,4.3,1));
  float seg=abs(fract(b.y*2.2+.5)-.5);float tw=.085+.05*smoothstep(.12,.2,seg);
  float rib=bx2(vec2(e+.05,s.y),vec2(.13+.1*smoothstep(4.2,0.,abs(b.y)),tw))-.025;
  rib=max(rib,.42-abs(b.y-.2*sin(k*2.4)));/* broken ribs */
  U(rib*.8,2.)
  float e2=ell(vec3(s.x,b.y,0),vec3(1.75*br,3.3,1));vec2 s2=pol(b.xz*rot(.28),11.,k);
  U((bx2(vec2(e2,s2.y),vec2(.05,.03))-.012)*.8,3.)
  U(bx2(vec2(length(b.xz)-.75,abs(b.y)-4.05),vec2(.22,.3))-.03,2.)
  U(bx2(vec2(length(b.xz)-.5,abs(b.y)-3.55),vec2(.16,.12))-.02,2.)
  float A=ringAng(uT,uK);
  for(int i=0;i<3;i++){float f=float(i);vec3 g=ringR(p,f,A);float R=1.25+f*.3;
   U(bx2(vec2(length(g.xz)-R,g.y),vec2(.035,.075))-.012,20.+f)}
  float c=length(b*vec3(1,.62,1))-.62-.1*uA.w;c+=.05*sin(b.x*7.+uT)*sin(b.y*5.-uT*1.3)*sin(b.z*7.);U(c*.62,11.)
 }else U(bound,2.)
 /* cables */
 if(p.y>9.4){float h=(p.y-9.9)/6.8;for(int i=0;i<3;i++){float f=float(i),n=13.+f*6.,k;
   vec2 s=pol(p.xz*rot(f*1.3+h*(.5-f*.45)),n,k);float z=h11(k+f*31.);float hh=max(h,0.);
   float m=(1.9+z*1.1);float F=.28+f*.12+m*hh*hh*(1.4-.4*hh);U(cel(cabR(s,s.x,F,m*2.*hh/6.8,.022+.045*z*z)*.85,s,n,(s.x-.6-3.05*hh*hh*(1.4-.4*hh))*.6),3.)}}
 if(p.y>3.){for(int i=0;i<2;i++){float f=float(i),n=17.+f*8.,k;vec2 s=pol(p.xz*rot(f*.7),n,k);float z=h11(k*1.7+f*17.);
   float x=sat((s.x-.7)/13.2),y1=8.6+z*5.5;float Y=mix(9.9+f*.25,y1,x)-(2.2+3.2*h11(k+f*9.+2.))*4.*x*(1.-x)*.62;
   float dY=((y1-9.9)-(2.2+3.2*h11(k+f*9.+2.))*2.48*(1.-2.*x))/13.2;
   U(cel(length(vec2((p.y-Y)/sqrt(1.+dY*dY),s.y+.12*sin(x*PI)*(z-.5)))-.02-.035*z*z,s,n,max(p.y-14.3,5.4-p.y)),4.)}}
 if(p.y<2.6){for(int i=0;i<2;i++){float f=float(i),n=11.+f*8.,k;float h=sat(p.y/2.2);vec2 s=pol(p.xz*rot(f*.4+(1.-h)*.5),n,k);float z=h11(k*2.3+f*5.);
   float m=1.2+3.4*z,u=1.-h;float F=.3+f*.16+m*u*u*u;U(cel(cabR(s,s.x,F,3.*m*u*u/2.2,.028+.05*z*z)*.8,s,n,(s.x-.55-4.6*u*u*u)*.5),3.)}}
 return r;}
vec3 prevP(vec3 p,float id){
 if(id>19.5&&id<23.){float k=id-20.;return ringI(ringR(p,k,ringAng(uT,uK)),k,ringAng(uTP,uKP));}
 if(id==2.&&length(p.xz)<3.4&&p.y<11.&&p.y>1.){p.xz*=rot(ribA(uT,uK));p.xz*=rot(-ribA(uTP,uKP));}
 return p;}
vec3 locP(vec3 p,float id){if(id>19.5)return ringR(p,id-20.,ringAng(uT,uK));if(id==2.&&length(p.xz)<3.4&&p.y<11.)p.xz*=rot(ribA(uT,uK));return p;}
void matl(vec3 p,float id,out float ly,out float sc,out vec3 al,out float me,out float ro,out float bu){
 ly=0.;sc=.2;al=vec3(.36,.37,.37);me=0.;ro=1.;bu=1.;
 if(id==1.){ro=mix(.35,1.,smoothstep(.1,1.8,p.y));al*=mix(.45,1.,smoothstep(.0,1.4,p.y));}
 else if(id==2.||id>19.5){ly=id==2.&&length(p.xz)<4.?3.:1.;sc=.3;al=vec3(.62,.63,.64);me=1.;ro=.95;bu=.55;}
 else if(id==3.||id==4.){ly=1.;sc=1.4;al=vec3(.028);ro=1.5;bu=.3;}
 else if(id==11.){ly=0.;sc=.8;al=vec3(.03);ro=.6;}
 else {al=vec3(.02);ro=.5;}}
vec3 emis(vec3 p,float id){
 if(id==10.){float fl=.82+.3*uA.z+.25*uB.y;return vec3(.80,.93,1.)*26.*fl*smoothstep(4.55,4.35,abs(p.y-6.));}
 if(id==11.){vec3 q=p*3.2;float n=abs(sin(q.x+1.7*sin(q.y*1.3+uT*.6)))*abs(sin(q.z*1.1+1.4*sin(q.x*1.2-uT*.4)));float c=smoothstep(.34,.0,n);
  return vec3(1.,.075,.02)*(1.2+c*46.*(.35+.9*uA.w+.35*uA.x))+vec3(1.,.35,.12)*c*c*c*22.*uA.w;}
 if(id==4.){float r=length(p.xz),a=atan(p.z,p.x),k=floor(a*17./6.2832+.5);float ph=fract(r*.09-uK.y*.35-h11(k)*3.);
  return vec3(1.,.08,.03)*24.*smoothstep(.05,.0,abs(ph-.5))*uA.y*step(.55,h11(k+2.));}
 return vec3(0);}
void light(int i,vec3 p,out vec3 a,out vec3 b,out vec3 c,out float sh){sh=0.;
 if(i==0){a=b=vec3(0,6,0);c=vec3(1.,.07,.022)*(26.+95.*uA.w+30.*uA.x);sh=1.;}
 else if(i==1){a=vec3(-1.6,16.4,0);b=vec3(1.6,16.4,0);c=vec3(.72,.88,1.)*150.;sh=1.;}
 else{float s=PI/6.,t=(floor(atan(p.z,p.x)/s+.5))*s;vec2 d=vec2(cos(t),sin(t))*10.8;a=vec3(d.x,1.5,d.y);b=vec3(d.x,10.5,d.y);c=vec3(.80,.93,1.)*(9.+4.*uA.z);}}
float volVis(int i,vec3 p){if(i!=0)return 1.;vec3 q=p-vec3(0,6,0);if(length(q*vec3(1,.65,1))<2.6)return .8;q.xz*=rot(ribA(uT,uK));float k;vec2 s=pol(q.xz,11.,k);return .12+.88*smoothstep(.035,.11,abs(atan(s.y,s.x))-.02);}
float dens(vec3 p){return .016+.05*exp(-max(p.y,0.)*.9)+.012*sin(p.x*.5+uT*.1)*sin(p.z*.45-uT*.13)*exp(-p.y*.2);}
const vec3 FOGA=vec3(.010,.014,.019);
vec3 waterN(vec3 p,float t){vec2 q=p.xz;float r=length(q);vec2 g=vec2(0);float f=1.;float a=.010;
 for(int i=0;i<4;i++){vec2 d=vec2(cos(f*2.4+1.),sin(f*2.4+1.));g+=d*cos(dot(q,d)*f*2.1+uT*(.5+f*.35))*a;f*=1.75;a*=.72;q+=g*1.5;}
 g+=p.xz/max(r,.1)*cos(r*5.-uT*4.5)*.035*exp(-r*.18)*(.25+uA.w+uA.x*.4);
 g*=1./(1.+t*.05);return normalize(vec3(-g.x,1.,-g.y));}
`;
/* AIRLOCK */
const SC_B = `
#define TMAX 44.
#define NL 3
#define LZ 9.
float ww(float z){return .5-.5*cos(6.2831853*z/108.);}
float tws(float z){return 2.2*sin(6.2831853*z/108.)*ww(z);}
float apert(float c,float cz){float d=c*LZ-cz;return mix(.05,2.32,smoothstep(11.5,4.6,d));}
vec2 map(vec3 p){vec2 r=vec2(1e3,1.);float w=ww(p.z);
 float fl=p.y+1.95+w*2.6;
 vec3 q=p;q.xy*=rot(tws(p.z));
 float a=atan(q.y,q.x),rad=length(q.xy),k;
 vec2 o8=pol(q.xy*rot(.3927),8.,k);
 float lob=.42*w*sin(3.*a+p.z*.55)+.22*w*sin(5.*a-p.z*.9);
 float wall=mix(3.35-o8.x,3.45-rad+lob,smoothstep(.05,.6,w));
 float rz=abs(mod(p.z+.75,1.5)-.75);
 float rib=bx2(vec2(wall,rz),vec2(.30+.28*w,.13-.05*w))-.03-.05*w;
 float panel=wall-.05*smoothstep(.03,.06,abs(abs(o8.y)-.75))*(1.-w);
 r=vec2(panel,1.);r.x=smin(r.x,rib,.02+.5*w);if(rib<panel)r.y=mix(2.,2.,w);
 /* pipes and cables */
 {float n;vec2 s=pol(q.xy*rot(.12),14.,n);float z=h11(n*3.1);float th=.045+.085*z*z;
  U(length(vec2(s.x-(3.02+lob*.8-.1*z+.05*w*sin(p.z*2.+n)),s.y))-th,n<7.&&z>.35?2.:3.)
  float cz=abs(mod(p.z+.75,1.5)-.75);U(bx(vec3(s.x-3.02-lob*.8,s.y,cz-.55),vec3(th+.07,th+.04,.045))-.01,2.)}
 U(fl,6.)
 /* gate */
 float c=floor(p.z/LZ+.5);float z=p.z-c*LZ;float cm=mod(c,12.);
 if(abs(z)<1.6){float A=apert(c,uCP.z);
  float fr=bx2(vec2(rad-3.35,z),vec2(.92+.1*w,.36))-.04;
  {float n;vec2 s=pol(q.xy,20.,n);fr=min(fr,length(vec3(s.x-2.95,s.y,abs(z)-.42))-.075);
   fr=max(fr,-bx(vec3(s.x-2.62,s.y,abs(z)-.42),vec3(.06,.26,.05)));}
  U(fr,7.)
  float N=mix(9.,5.,step(.35,ww(c*LZ)));N=mix(N,3.,step(.85,ww(c*LZ)));
  vec2 v=q.xy*rot(A*.75+c);float n;vec2 s=pol(v,N,n);
  float hole=s.x-A*mix(1.,.93,step(N,4.));
  float zz=z-.10*s.y;
  float bl=max(max(-hole,rad-2.6),abs(zz)-.055-.03*smoothstep(.0,.08,hole)+.02*smoothstep(.02,.0,abs(fract(hole*2.4)-.5)));
  U(bl*.8,8.)
  U(bx2(vec2(rad-2.44,abs(z)-.43),vec2(.035,.03)),10.)
 }else U(abs(z)-1.3,2.)
 /* sodium tubes */
 {float zc=p.z-(floor(p.z/LZ)+.5)*LZ;vec3 l=vec3(abs(q.x)-1.15,q.y-2.72,zc);
  U(bx(l-vec3(0,.12,0),vec3(.16,.06,1.5))-.015,2.)U(cap(l,vec3(0,0,-1.35),vec3(0,0,1.35),.035),12.)}
 r.x*=mix(.95,.72,w);return r;}
vec3 prevP(vec3 p,float id){if(id==8.){float c=floor(p.z/LZ+.5);float d=apert(c,uCP.z)-apert(c,uPP.z);
  float t=tws(p.z);p.xy*=rot(t);p.xy*=rot(d*.75);p.xy*=rot(-t);}return p;}
vec3 locP(vec3 p,float id){p.xy*=rot(tws(p.z));if(id==8.){float c=floor(p.z/LZ+.5);p.xy*=rot(apert(c,uCP.z)*.75+c);}return p;}
void matl(vec3 p,float id,out float ly,out float sc,out vec3 al,out float me,out float ro,out float bu){float w=ww(p.z);
 ly=0.;sc=.25;al=vec3(.34,.33,.31);me=0.;ro=mix(.9,.5,w);bu=1.;
 if(id==2.){ly=1.;sc=.5;al=vec3(.5,.49,.47);me=1.;bu=.8;}
 else if(id==3.){ly=1.;sc=1.4;al=vec3(.03);ro=1.4;bu=.3;}
 else if(id==6.){ly=2.;sc=.16;al=vec3(.13,.125,.12);bu=.7;}
 else if(id==7.){ly=3.;sc=.3;al=vec3(.42,.41,.40);me=1.;ro=1.1;}
 else if(id==8.){ly=3.;sc=.21;al=vec3(.50,.49,.48);me=1.;ro=1.05;bu=.6;}
 else if(id>9.){al=vec3(.02);}
 if(id==1.){me=smoothstep(.45,.9,w)*.95;al=mix(al,vec3(.34,.35,.36),me);ro*=mix(1.,.5,me);}}
vec3 hue(float z){return mix(vec3(1.,.42,.09),vec3(.86,.95,1.),smoothstep(.12,.8,ww(z)));}
vec3 emis(vec3 p,float id){
 if(id==10.){float c=floor(p.z/LZ+.5);return hue(p.z)*(4.+13.*uA.w+3.*uA.x);}
 if(id==12.){float c=floor(p.z/LZ);float f=h11(mod(c,12.)+3.)>.7?.35+.65*step(.3,fract(sin(uT*3.+c)*2.)):1.;return hue(p.z)*22.*f;}
 return vec3(0);}
void light(int i,vec3 p,out vec3 a,out vec3 b,out vec3 c,out float sh){sh=0.;
 if(i==0){float zc=(floor(p.z/LZ)+.5)*LZ;vec3 l=vec3(0,2.55,zc);l.xy*=rot(-tws(zc));a=l-vec3(0,0,1.35);b=l+vec3(0,0,1.35);c=hue(p.z)*mix(13.,5.,ww(p.z));sh=1.;}
 else{float g=floor(p.z/LZ+.5);float z=g*LZ;if(i==2)z+=p.z>z?LZ:-LZ;vec2 d=p.xy/max(length(p.xy),.001)*2.42;
  float s=p.z>z?.55:-.55;a=b=vec3(d,z+s);c=hue(z)*(.9+3.6*uA.w+.9*uA.x);}}
float volVis(int i,vec3 p){return 1.;}
float dens(vec3 p){return .016+.014*uA.x+.03*exp(-max(p.y+1.95,0.)*1.6)+.012*sin(p.z*.8+uT*.4+sin(p.x*1.3)*1.2);}
const vec3 FOGA=vec3(.016,.012,.009);
vec3 waterN(vec3 p,float t){return vec3(0,1,0);}
`;
/* WATCHER */
const SC_C = `
#define TMAX 48.
#define NL 3
#define SP .135
vec3 scr(vec3 p,float T){p.xz*=rot(-.942+.22*sin(T*.06));return p;}
float expl(float T,vec4 B,vec4 K){return sat(.01+.6*B.x*B.x+.8*smoothstep(.45,.95,sin(T*.21-1.2)));}
vec2 slT(float i,float T,vec4 B,vec4 K){float e=expl(T,B,K),h=h11(i+40.);
 return vec2(e*(h-.5)*2.3+.05*sin(T*.5+i*.35)+(h>.94?1.4*sin(T*.13+i):0.),e*.3*h11(i+71.)+(h<.04?.25:0.));}
float cone(vec3 p,vec3 a,vec3 b,float r0,float r1){vec3 pa=p-a,ba=b-a;float h=sat(dot(pa,ba)/dot(ba,ba));return length(pa-ba*h)-mix(r0,r1,h);}
float head(vec3 p){vec3 m=vec3(abs(p.x),p.yz);
 float d=ell(p-vec3(0,1.0,-.4),vec3(1.66,1.85,2.0));
 d=smin(d,ell(p-vec3(0,-.45,.25),vec3(1.28,2.0,1.45)),.6);
 d=smin(d,ell(p-vec3(0,-1.65,.55),vec3(.88,.85,1.0)),.45);
 d=smin(d,length(m-vec3(.72,-.28,1.02))-.36,.45);
 d=smin(d,cone(m,vec3(.1,.60,1.62),vec3(.92,.66,1.18),.17,.12),.28);
 d=smax(d,-ell(m-vec3(.56,.22,1.86),vec3(.46,.30,.46)),.22);
 d=smin(d,length(m-vec3(.55,.17,1.17))-.33,.07);
 d=smin(d,cone(p,vec3(0,.52,1.52),vec3(0,-.52,2.02),.13,.19),.2);
 d=smin(d,length(m-vec3(.19,-.60,1.80))-.13,.12);
 d=smin(d,ell(p-vec3(0,-1.08,1.62),vec3(.44,.12,.2)),.1);
 d=smin(d,ell(p-vec3(0,-1.32,1.58),vec3(.36,.13,.2)),.1);
 d=smax(d,-ell(p-vec3(0,-1.195,1.86),vec3(.5,.028,.24)),.05);
 d=smin(d,length(p-vec3(0,-1.98,1.25))-.3,.35);
 d=smin(d,max(length((p.xz-vec2(0,-.35))*vec2(1,.9))-.8,p.y+1.0),.4);
 return max(d,-p.y-3.8);}
vec3 slL(vec3 p,float i){vec2 s=slT(i,uT,uB,uK);p.xz*=rot(s.x);p.z-=s.y;p.x-=s.y*(h11(i+9.)-.5)*1.4;return p;}
float slice(vec3 p,float i){vec3 q=slL(p,i);float y=p.y-i*SP;float h=head(vec3(q.x,i*SP+y*.5,q.z));
 float d=max(h,-(h+.3));
 float c=h11(i+123.);if(c>.80){float an=c*40.;d=max(d,.09-abs(dot(q.xz,vec2(cos(an),sin(an)))+(c-.9)*5.));}
 return smax(d,abs(y)-.054,.018);}
vec2 map(vec3 p){vec2 r=vec2(1e3,1.);float id,rad=length(p.xz);
 vec2 q=pol(p.xz,16.,id);
 float ry=p.y-5.*round(p.y/5.);
 float w=11.-q.x;w=min(w,bx2(vec2(q.x-11.,ry),vec2(.95,.28))-.04);w=min(w,bx2(vec2(q.x-11.,abs(q.y)-2.15),vec2(.45,.2))-.03);U(w,1.)
 {float k;vec2 s=pol(p.xz*rot(.39),4.,k);U(bx2(vec2(s.x-10.42,s.y),vec2(.05,.11))-.01,2.)U(max(bx2(vec2(s.x-10.36,s.y),vec2(.02,.035)),.6-abs(ry)),10.)
  vec2 t=pol(p.xz*rot(.16),9.,k);float z=h11(k+3.);U(length(vec2(t.x-9.2-z*.6,t.y+.12*sin(p.y*.3+z*9.)))-.03-.05*z,3.)}
 float bd=length(p*vec3(1,.78,1))-3.75;
 if(bd<.5){float i=clamp(round(p.y/SP),-28.,22.);float o=p.y/SP-i;
  float s=slice(p,i);s=min(s,slice(p,clamp(i+(o>0.?1.:-1.),-28.,22.)));U(s*.78,20.)
  U(cap(p,vec3(0,-3.7,-.2),vec3(0,2.5,-.2),.045+.03*uA.w),11.)
  float k;vec2 t=pol(p.xz+vec2(0,.2),5.,k);U(bx2(vec2(t.x-.42,t.y),vec2(.035,.035))+max(0.,p.y-2.6),2.)
 }else U(bd,20.)
 /* cables: from crown to ceiling, from neck to void */
 {float h=max(p.y-2.4,0.),g=max(-p.y-3.4,0.);if(p.y>2.3||p.y<-3.3){float u=p.y>0.?h:g;
  for(int i=0;i<2;i++){float f=float(i),k;vec2 s=pol((p.xz+vec2(0,.25))*rot(f*1.1+u*.07),9.+f*7.,k);float z=h11(k+f*20.);
   float F=.22+f*.3+z*.25+u*u*(.012+.03*z)/(1.+u*.12);U(length(vec2((s.x-F)*.9,s.y))-.02-.045*z*z,3.)}}}
 /* broken screens */
 {float k;float y=p.y;vec3 s3=scr(p,uT);vec2 s=pol(s3.xz,5.,k);float z=h11(k+60.);
  vec3 b=vec3(s.x-5.1-z*.9,y-(k<.5?3.3:k<1.5?-3.4:(z-.5)*6.)-.25*sin(uT*.4+k*2.),s.y);b.xy*=rot((z-.5)*.6);b.yz*=rot((h11(k+80.)-.5)*.7);
  float br=dot(b.yz,normalize(vec2(.6,z-.4)))-.62;
  U(max(bx(b,vec3(.07,1.05,.62)),br)-.01,2.)U(max(bx(b+vec3(.085,0,0),vec3(.012,.98,.56)),br+.03),30.+k)}
 return r;}
vec3 prevP(vec3 p,float id){
 if(id==20.){float i=clamp(round(p.y/SP),-28.,22.);vec3 q=slL(p,i);vec2 s=slT(i,uTP,uBP,uKP);q.z+=s.y;q.x+=s.y*(h11(i+9.)-.5)*1.4;q.xz*=rot(-s.x);return q;}
 if(id>=30.){p.xz*=rot(.22*(sin(uT*.06)-sin(uTP*.06)));}return p;}
vec3 locP(vec3 p,float id){if(id==20.){float i=clamp(round(p.y/SP),-28.,22.);return slL(p,i)+vec3(h11(i)*3.,0,0);}return p;}
void matl(vec3 p,float id,out float ly,out float sc,out vec3 al,out float me,out float ro,out float bu){
 ly=0.;sc=.2;al=vec3(.12,.13,.13);me=0.;ro=.85;bu=1.;
 if(id==20.){ly=1.;sc=.55;al=vec3(.56,.57,.58);me=.78;ro=1.05;bu=.4;}
 else if(id==2.){ly=3.;sc=.5;al=vec3(.4);me=1.;ro=1.;}
 else if(id==3.){ly=1.;sc=1.4;al=vec3(.028);ro=1.4;bu=.3;}
 else if(id>9.){al=vec3(.015);ro=.3;bu=.1;}}
const vec3 PH=vec3(.24,1.,.50);
vec3 emis(vec3 p,float id){
 if(id==11.)return PH*(12.+40.*uA.w+10.*uA.x);
 if(id==10.)return vec3(.72,.9,1.)*7.*(.6+.6*uA.z);
 if(id>=30.&&id<36.){float k=id-30.;vec3 s3=scr(p,uT);float kk;vec2 s=pol(s3.xz,5.,kk);
  vec2 g=vec2(s.y,p.y);vec2 c=floor(g*vec2(26.,34.));float row=c.y+floor(uK.y*6.+uT*2.);
  float on=step(.52,h21(vec2(floor(c.x/(1.+floor(h11(row)*4.))),row)))*step(h11(row*1.7),.72);
  float scan=.65+.35*sin(p.y*210.);float bar=smoothstep(.12,.0,abs(fract(p.y*.4-uT*.12)-.5));
  float gl=h11(k+floor(uT*7.))>.9?.25:1.;return PH*(on*3.6*scan+.12+bar*.7)*gl*(.5+uA.y);}
 return vec3(0);}
void light(int i,vec3 p,out vec3 a,out vec3 b,out vec3 c,out float sh){sh=0.;
 if(i==0){a=vec3(-4.4,6.8,5.);b=vec3(-6.6,3.6,3.4);c=vec3(.90,.96,1.)*230.;sh=1.;}
 else if(i==1){a=vec3(0,-3.4,-.2);b=vec3(0,2.4,-.2);c=PH*(2.5+11.*uA.w+3.*uA.x);sh=1.;}
 else{float s=PI/2.,t=floor((atan(p.z,p.x)+.39)/s+.5)*s-.39;vec2 d=vec2(cos(t),sin(t))*10.2;float y=5.*round((p.y-2.5)/5.)+2.5;a=vec3(d.x,y-1.9,d.y);b=vec3(d.x,y+1.9,d.y);c=vec3(.72,.9,1.)*3.2;}}
float volVis(int i,vec3 p){if(i!=1)return 1.;float r=length(p.xz);if(abs(p.y)>4.)return .5;float y=fract(p.y/SP+.5)-.5;
 return mix(.25+.75*smoothstep(.28,.42,abs(y)),.45,smoothstep(3.,7.,r));}
float dens(vec3 p){return .011+.03*smoothstep(-2.,-12.,p.y)+.006*sin(p.x*.6+uT*.15)*sin(p.y*.5-uT*.2)*sin(p.z*.55);}
const vec3 FOGA=vec3(.007,.012,.012);
vec3 waterN(vec3 p,float t){return vec3(0,1,0);}
`;
const ENVROT = `vec3 er(vec3 d){d.xz*=rot(uEnvRot);return d;}`;

/* ── 4. Main pass: PBR raymarch + G-buffer (depth and velocity) ── */
const FS_MAIN = (scene, hi) => HEAD + DIR + SDF + UNI + [SC_A, SC_B, SC_C][scene] + ENVROT + `
#define STEPS ${hi ? 170 : 110}
#define RSTEPS ${hi ? 60 : 40}
#define BOUNCE ${hi ? 3 : 2}
#define SHN ${hi ? 24 : 14}
#define CON ${hi ? 7 : 5}
#define VOL ${hi ? 14 : 9}
layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;
uniform int ZERO;
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec3 nrm(vec3 p,float e){vec3 n=vec3(0);for(int i=ZERO;i<4;i++){vec3 k=.5773*(2.*vec3((((i+3)>>1)&1),((i>>1)&1),(i&1))-1.);n+=k*map(p+k*e).x;}return normalize(n);}
/* soft penumbra + contact shadow in a single march */
float shadow(vec3 p,vec3 l,float d,float j,int n,float k){float s=1.,t=.02+.03*j;
 for(int i=ZERO;i<n;i++){float h=map(p+l*t).x;s=min(s,.5+.5*h*k/t);if(s<0.||t>d)break;t+=clamp(h,.015,float(n)>20.?.7:1.4);}
 s=max(s,0.);return s*s*(3.-2.*s);}
float ao(vec3 p,vec3 n,float j){float o=0.,s=1.;for(int i=ZERO;i<5;i++){float h=.02+(float(i)+j*.6)*.13;o+=max(h-map(p+n*h).x,0.)*s;s*=.78;}return sat(1.-1.35*o);}
float D(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(PI*d*d);}
float V(float nv,float nl,float a){return .5/(nl*sqrt(nv*nv*(1.-a*a)+a*a)+nv*sqrt(nl*nl*(1.-a*a)+a*a)+1e-4);}
vec2 envB(float r,float nv){vec4 c=r*vec4(-1,-.0275,-.572,.022)+vec4(1,.0425,1.04,-.04);float a=min(c.x*c.x,exp2(-9.28*nv))*c.x+c.y;return vec2(-1.04,1.04)*a+c.zw;}
vec4 tri(vec3 p,vec3 n,float ly,float lod,out vec3 dn){vec3 w=pow(abs(n),vec3(5));w/=w.x+w.y+w.z;
 vec4 a=textureLod(uMat,vec3(p.zy,ly),lod),b=textureLod(uMat,vec3(p.xz,ly),lod),c=textureLod(uMat,vec3(p.xy,ly),lod);
 vec2 x=a.xy*2.-1.,y=b.xy*2.-1.,z=c.xy*2.-1.;dn=w.x*vec3(0,x.y,x.x)+w.y*vec3(y.x,0,y.y)+w.z*vec3(z.xy,0);return a*w.x+b*w.y+c*w.z;}
void main(){vec2 fc=gl_FragCoord.xy;vec2 uv=(fc+uJit-.5*uRes)/uRes.y;
 vec3 ro=uCP,rd=normalize(uCR*uv.x+uCU*uv.y+uCF*uFoc);
 float j1=fract(ign(fc)+uFrame*.61803399),j2=fract(ign(fc.yx+17.3)+uFrame*.7548777);
 vec3 col=vec3(0),thr=vec3(1);float T0=TMAX;vec3 P0=ro+rd*TMAX;float I0=0.;float travel=0.;vec3 rd0=rd;
 for(int b=ZERO;b<BOUNCE;b++){
  float t=b==0?.05:.03;vec2 h=vec2(0);bool hit=false;int N=b==0?STEPS:RSTEPS;gM=1.;
  for(int i=ZERO;i<N;i++){h=map(ro+rd*t);float e=(b==0?.0006:.002)*t+.0004;if(h.x<e){hit=true;break;}t+=h.x*(b==0?.96:1.05);if(t>TMAX)break;}
  gM=0.;if(!hit&&t<TMAX&&map(ro+rd*t).x<.08*(1.+t*.1))hit=true;
  if(b==0){T0=min(t,TMAX);P0=ro+rd*T0;I0=h.y;}
  if(!hit){vec3 e=textureLod(uEnv,d2uv(er(rd)),b==0?3.:1.).rgb*uEnvGain;col+=thr*e*(b==0?.15:.6);break;}
  vec3 p=ro+rd*t;travel+=t;float id=h.y;
  vec3 em=emis(p,id);col+=thr*(b==0?em:min(em,vec3(14)));
  float ly,sc,me,rm,bu;vec3 al;matl(p,id,ly,sc,al,me,rm,bu);
  vec3 n=nrm(p,max(.0012,.0007*t)),ng=n;float ro_;
  float px=t/(uRes.y*uFoc);
  if(id==5.){n=waterN(p,t);ro_=.03;al=vec3(.004,.006,.006);me=0.;}
  else{vec3 dn;float lod=log2(max(px*sc*1024./max(dot(n,-rd),.25),1.));vec4 m=tri(locP(p,id)*sc,n,ly,lod,dn);
   n=normalize(n+dn*bu/(1.+.35*lod));ro_=clamp(sqrt(m.z*m.z*rm*rm+min(lod*.022*bu,.12)),.06,1.);
   if(ly==0.)al*=m.w*1.35;else if(ly==1.){if(me>.5&&bu>.45){al=mix(vec3(.20,.085,.04)*.8,al,m.w);me*=mix(.25,1.,m.w);}}
   else if(ly==2.){al*=mix(.35,1.,m.w);n=normalize(mix(ng,n,m.w));}else al*=mix(.35,1.,m.w);}
  float nv=max(dot(n,-rd),.04);float a=max(ro_*ro_,.004);vec3 F0=mix(vec3(id==5.?.03:.045),al,me),df=al*(1.-me)/PI;
  vec3 r=reflect(rd,n);float AO=id==5.?1.:ao(p,ng,j2);
  /* area lights */
  for(int i=ZERO;i<NL;i++){vec3 la,lb,lc;float sh;light(i,p,la,lb,lc,sh);
   vec3 s=lb-la;float L=length(s);vec3 A=la-p;float tt=L>1e-3?sat(dot(-A,s)/(L*L)):0.;vec3 cp=A+s*tt;float d=length(cp);vec3 l=cp/d;
   float at=1./(d*sqrt(d*d+L*L*.25)+.15);
   vec3 sp=cp;if(L>1e-3){float rs=dot(r,s),ts=sat((dot(r,A)*rs-dot(s,A))/(L*L-rs*rs+1e-3));sp=A+s*ts;}
   vec3 ls=normalize(sp);float nl=sat(dot(n,l)),ns=sat(dot(n,ls));
   if(nl+ns<=0.)continue;
   float S=1.;if(b==0&&dot(ng,l)>-.1){bool full=sh>.5;S=shadow(p+ng*(.006+.001*t),l,full?d*.92:.6,j1,full?SHN:CON,full?11.:16.);}
   else if(b>0)S=.75;
   vec3 hv=normalize(ls-rd);float nh=sat(dot(n,hv)),vh=sat(dot(-rd,hv));float a2=sat(a+.12/(1.+length(sp)));float nz=(a/a2);
   vec3 F=F0+(1.-F0)*pow(1.-vh,5.);
   col+=thr*lc*at*S*(nl*df*(1.-F)+min(ns*D(nh,a2)*V(nv,max(ns,.01),a2)*nz*(L>1e-3?1.:nz),12.)*F);}
  /* HDRI lighting */
  vec3 ir=textureLod(uEnv,d2uv(er(n)),6.).rgb*uEnvGain;col+=thr*ir*al*(1.-me)*AO;
  vec2 eb=envB(ro_,nv);vec3 sb=F0*eb.x+eb.y;float so=sat(pow(nv+AO,exp2(-16.*ro_-1.))-1.+AO);
  float tr=smoothstep(.62,.42,ro_);bool last=b==BOUNCE-1||lum(thr*sb)*tr<.012;
  vec3 es=textureLod(uEnv,d2uv(er(r)),ro_*5.).rgb*uEnvGain;
  col+=thr*es*sb*so*(last?1.:1.-tr);
  if(last)break;
  /* traced reflection: GGX sampling, resolved by the TAA */
  {float x=j2*.85;float ct=sqrt((1.-x)/(1.+(a*a-1.)*x)),st=sqrt(max(0.,1.-ct*ct)),ph=6.2831853*j1;vec3 u=abs(n.y)<.99?vec3(0,1,0):vec3(1,0,0),tg=normalize(cross(u,n));
   vec3 hh=tg*st*cos(ph)+cross(n,tg)*st*sin(ph)+n*ct;r=reflect(rd,hh);if(dot(r,ng)<.01)r=reflect(rd,ng);}
  thr*=sb*so*tr;ro=p+ng*(.012+.001*t);rd=r;}
 /* atmosphere: scattering of every light along the ray */
 {float ds=T0/float(VOL),tr=1.;vec3 sc=vec3(0);
  for(int i=ZERO;i<VOL;i++){float t=(float(i)+j1)*ds;vec3 p=uCP+rd0*t;float de=max(dens(p),0.);vec3 L=FOGA*uEnvGain*3.;
   for(int k=0;k<NL;k++){vec3 la,lb,lc;float sh;light(k,p,la,lb,lc,sh);vec3 s=lb-la;float q=dot(s,s);vec3 A=la-p;vec3 cp=A+s*(q>1e-5?sat(dot(-A,s)/q):0.);
    float d2=dot(cp,cp);float g=.45,mu=dot(rd0,cp)/sqrt(d2+1e-4);float phs=(1.-g*g)/(4.*PI*pow(1.+g*g-2.*g*mu,1.5));
    float vis=volVis(k,p);${hi ? 'if(k==0){float d=sqrt(d2);vis*=shadow(p,cp/d,d*.92,j2,6,10.);}' : ''}
    L+=lc*phs*vis/(d2+sqrt(q*d2)*.5+.35);}
   sc+=tr*de*L*ds;tr*=exp(-de*ds);}
  col=col*tr+sc;}
 /* screen velocity (camera + object) */
 vec3 pp=prevP(P0,I0);vec3 c=P0-uCP,q=pp-uPP;
 vec2 s0=vec2(dot(c,uCR),dot(c,uCU))/dot(c,uCF)*uFoc,s1=vec2(dot(q,uPR),dot(q,uPU))/max(dot(q,uPF),.01)*uFocP;
 vec2 vel=(s0-s1)*vec2(uRes.y/uRes.x,1.);
 if(any(isnan(col))||any(isinf(col)))col=vec3(0);
 o0=vec4(min(col,90.),T0);o1=vec4(vel,I0,1);}`;

/* ── 5. Post-processing ── */
const FS_TAA = HEAD + `
uniform sampler2D uC,uV,uH;uniform vec2 uRes;uniform float uReset,uBlend;out vec4 o;
vec3 Y(vec3 c){return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0,-.5)),dot(c,vec3(-.25,.5,-.25)));}
vec3 R(vec3 c){float t=c.x-c.z;return vec3(t+c.y,c.x+c.z,t-c.y);}
vec3 tm(vec3 c){return c/(1.+max(c.r,max(c.g,c.b)));}vec3 it(vec3 c){return c/max(1.-max(c.r,max(c.g,c.b)),.004);}
vec4 cr(vec2 uv){vec2 p=uv*uRes,c=floor(p-.5)+.5,f=p-c;vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2;
 vec2 a=(c-1.)/uRes,b=(c+w2/w)/uRes,d=(c+2.)/uRes;
 vec4 s=texture(uH,vec2(b.x,a.y))*w.x*w0.y+texture(uH,vec2(a.x,b.y))*w0.x*w.y+texture(uH,b)*w.x*w.y+texture(uH,vec2(d.x,b.y))*w3.x*w.y+texture(uH,vec2(b.x,d.y))*w.x*w3.y;
 return max(s/(w.x*w0.y+w0.x*w.y+w.x*w.y+w3.x*w.y+w.x*w3.y),0.);}
void main(){ivec2 p=ivec2(gl_FragCoord.xy),mx=ivec2(uRes)-1;vec4 c=texelFetch(uC,p,0);vec3 m=vec3(0),m2=vec3(0);float dm=1e9;ivec2 bp=p;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 q=clamp(p+ivec2(x,y),ivec2(0),mx);vec4 s=texelFetch(uC,q,0);vec3 k=Y(tm(s.rgb));m+=k;m2+=k*k;if(s.a<dm){dm=s.a;bp=q;}}
 m/=9.;vec3 sd=sqrt(max(m2/9.-m*m,0.));vec2 v=texelFetch(uV,bp,0).xy;vec2 uv=gl_FragCoord.xy/uRes-v;
 vec3 cur=Y(tm(c.rgb));vec3 h=Y(cr(uv).rgb);vec3 e=sd*1.35+.0015;vec3 d=h-m,u=abs(d/e);float k=max(u.x,max(u.y,u.z));if(k>1.)h=m+d/k;
 float off=any(lessThan(uv,vec2(0)))||any(greaterThan(uv,vec2(1)))?1.:0.;
 float b=max(max(uReset,off),uBlend+.12*sat(length(v*uRes)*.04));
 o=vec4(max(R(mix(h,cur,b)),0.),c.a);}`;
const FS_DOF = HEAD + `
uniform sampler2D uC,uV;uniform vec2 uRes;uniform float uFocus,uAper,uMB,uFrame;out vec4 o;
vec3 it(vec3 c){return c/max(1.-max(c.r,max(c.g,c.b)),.004);}
float coc(float d){return clamp(abs(d-uFocus)/max(d,.1)*uAper,0.,9.)*uRes.y/1080.;}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){vec2 uv=gl_FragCoord.xy/uRes;vec4 c=texture(uC,uv);vec3 s=it(c.rgb);float w=1.;float j=ign(gl_FragCoord.xy+uFrame*5.588);
 float R=max(coc(c.a),uAper>0.?2.:0.);
 if(uAper>0.)for(int i=0;i<22;i++){float r=sqrt((float(i)+.5)/22.)*R*1.6,a=float(i)*2.399963+j*6.283;vec2 q=uv+vec2(cos(a),sin(a))*r/uRes;
  vec4 x=texture(uC,q);float k=x.a>c.a?min(coc(x.a),coc(c.a)+.5):coc(x.a);float m=smoothstep(r-.7,r+.7,k*1.6);s+=mix(s/w,it(x.rgb),m);w+=1.;}
 vec3 col=s/w;
 /* velocity motion blur: picks the largest in the neighbourhood */
 if(uMB>0.){vec2 v=texture(uV,uv).xy;for(int i=0;i<8;i++){float a=float(i)*.785+j;vec2 q=texture(uV,uv+vec2(cos(a),sin(a))*(6.+10.*float(i&1))*uRes.y/1080./uRes).xy;if(dot(q,q)>dot(v,v))v=q;}
  v*=uMB;float l=length(v*uRes);v*=min(1.,uRes.y*.045/max(l,1e-3));if(l>.6){vec3 a=col;float n=1.;for(int i=0;i<12;i++){float t=(float(i)+j)/12.-.5;vec2 q=uv+v*t;vec4 x=texture(uC,q);
   float k=sat(1.-(x.a-c.a)*1.5)*.85+.15;vec2 vq=texture(uV,q).xy*uMB;k*=max(sat(length(vq*uRes)/max(l,1.)),step(c.a,x.a));a+=it(x.rgb)*k;n+=k;}col=a/n;}}
 o=vec4(col,1);}`;
const FS_DOWN = HEAD + `
uniform sampler2D uC;uniform vec2 uPx;uniform float uFirst;out vec4 o;
void main(){vec2 uv=gl_FragCoord.xy*uPx*2.;
#define S(x,y) texture(uC,uv+vec2(x,y)*uPx).rgb
 uv=gl_FragCoord.xy/vec2(textureSize(uC,0)/2);
 vec3 a=S(-2,2),b=S(0,2),c=S(2,2),d=S(-2,0),e=S(0,0),f=S(2,0),g=S(-2,-2),h=S(0,-2),i=S(2,-2),j=S(-1,1),k=S(1,1),l=S(-1,-1),m=S(1,-1);
 if(uFirst>.5){vec3 q=(j+k+l+m)*.125+e*.125+(a+c+g+i)*.03125+(b+d+f+h)*.0625;q=min(q,vec3(40));o=vec4(q/(1.+.02*lum(q)),1);}
 else o=vec4((j+k+l+m)*.125+e*.125+(a+c+g+i)*.03125+(b+d+f+h)*.0625,1);}`;
const FS_UP = HEAD + `
uniform sampler2D uC;uniform vec2 uRes;uniform float uW;out vec4 o;
void main(){vec2 uv=gl_FragCoord.xy/uRes,p=1./vec2(textureSize(uC,0));vec3 s=texture(uC,uv).rgb*4.;
 s+=(texture(uC,uv+p*vec2(1,0)).rgb+texture(uC,uv-p*vec2(1,0)).rgb+texture(uC,uv+p*vec2(0,1)).rgb+texture(uC,uv-p*vec2(0,1)).rgb)*2.;
 s+=texture(uC,uv+p).rgb+texture(uC,uv-p).rgb+texture(uC,uv+p*vec2(1,-1)).rgb+texture(uC,uv-p*vec2(1,-1)).rgb;o=vec4(s/16.*uW,1);}`;
const FS_FINAL = HEAD + `
uniform sampler2D uC,uB;uniform vec2 uRes;uniform float uExp,uBloom,uFrame,uCA,uSharp;uniform vec3 uTint;out vec4 o;
/* ACES (RRT+ODT fit by Hill) */
vec3 aces(vec3 v){v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.432951)+.238081;
 return sat(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b));}
vec3 g(vec2 uv){return texture(uC,uv).rgb;}
void main(){vec2 uv=gl_FragCoord.xy/uRes,c=uv-.5;float r2=dot(c,c);vec2 k=c*r2*uCA*.014;
 vec3 x=vec3(g(uv+k).r,g(uv).g,g(uv-k).b);
 if(uSharp>0.){vec2 p=1./vec2(textureSize(uC,0));vec3 n=(g(uv+vec2(p.x,0))+g(uv-vec2(p.x,0))+g(uv+vec2(0,p.y))+g(uv-vec2(0,p.y)))*.25;vec3 d=x-n;x=max(x+d*uSharp/(1.+lum(x)*1.5),0.);}
 vec3 b=texture(uB,uv).rgb;x=mix(x,b,uBloom);
 x*=uExp*(1.-r2*1.15);x=aces(x*1.35);
 float l=lum(x);x=mix(vec3(l),x,.94);x=mix(x,x*uTint,sat(1.-l*2.)*.55);
 x=mix(12.92*x,1.055*pow(max(x,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,x));
 float n=h21(gl_FragCoord.xy+fract(uFrame*.137)*911.)+h21(gl_FragCoord.xy*1.3+fract(uFrame*.271)*577.)-1.;
 x+=n*(.026*(1.-l)*sqrt(l+.02)+.0035);o=vec4(x,1);}`;

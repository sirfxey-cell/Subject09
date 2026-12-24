// Original faces: a sculpted distance field lit like a bad flash photo. gcc -O3 -march=native -ffast-math face.c -lm -o face ; ./face <n> <frame> > out.raw (W*H*4 floats: r g b a)
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#define W 384
#define H 512
typedef struct {float x,y,z;} v3; static v3 V(float x,float y,float z){v3 a={x,y,z};return a;} static v3 add(v3 a,v3 b){return V(a.x+b.x,a.y+b.y,a.z+b.z);} static v3 mul(v3 a,float k){return V(a.x*k,a.y*k,a.z*k);} static float dot(v3 a,v3 b){return a.x*b.x+a.y*b.y+a.z*b.z;} static float len(v3 a){return sqrtf(dot(a,a));} static v3 nrm(v3 a){return mul(a,1.f/(len(a)+1e-9f));}
static float mx(float a,float b){return a>b?a:b;} static float mn(float a,float b){return a<b?a:b;} static float cl(float x,float a,float b){return mx(a,mn(b,x));}
static float su(float a,float b,float k){float h=cl(.5f+.5f*(b-a)/k,0,1);return b+(a-b)*h-k*h*(1-h);} static float ss(float a,float b,float k){return -su(-a,b,k);}
static float hs(int x,int y,int z){unsigned n=x*374761393u+y*668265263u+z*2147483647u;n=(n^(n>>13))*1274126177u;return ((n^(n>>16))&0xffff)/65535.f;}
static float ns(v3 p){int x=floorf(p.x),y=floorf(p.y),z=floorf(p.z);float u=p.x-x,v=p.y-y,w=p.z-z;u=u*u*(3-2*u);v=v*v*(3-2*v);w=w*w*(3-2*w);float r=0;for(int i=0;i<8;i++){int a=i&1,b=i>>1&1,c=i>>2;r+=hs(x+a,y+b,z+c)*(a?u:1-u)*(b?v:1-v)*(c?w:1-w);}return r;}
static float ell(v3 p,v3 r){v3 q=V(p.x/r.x,p.y/r.y,p.z/r.z);float k=len(q);return (k-1)*mn(r.x,mn(r.y,r.z));}
/* long, wide, jaw, eyeX, eyeY, open(width), lid(height), pupil, look, mouthY, mouthW, mouthH, curve, teeth, toothLen, nose, twist, wrinkle, tilt, uneven, skin, deep(eye sockets) */
enum {LONG,WIDE,JAW,EX,EY,EW,LID,PUP,LK,MY,MW,MH,CU,TN,TL,NO,TW,WR,TI,UN,SK,DEEP,NP};
static float F[12][NP]={
 {1.05,.92,.46,.27,.10,.150,.075,.055,0,   -.50,.40,.050,.75,15,.055,1.0,.03,.020,.12,.05,0,.6},   /* a polite smile, held too long */
 {1.28,.82,.38,.25,.24,.120,.085,.018,.02, -.66,.16,.36,.0,8,.045,.9,-.03,.022,-.06,.03,1,.9},     /* mouth hanging open */
 {.98,1.02,.54,.33,.06,.170,.115,.016,0,   -.42,.56,.060,.95,22,.060,.7,.02,.010,.03,.03,2,.3},    /* smile up into the cheeks, eyes wide open */
 {1.12,.88,.42,.27,.10,.0,.0,0,0,          -.54,.26,.022,-.5,0,0,1.0,.05,.026,.16,.08,0,1.0},      /* no eyes. skin grew over */
 {1.16,.86,.46,.22,.32,.110,.070,.045,-.02,-.36,.30,.24,.35,11,.090,.0,.0,.022,-.10,.06,3,.7},     /* no nose, eyes too high */
 {1.05,.95,.48,.29,.12,.185,.145,.013,.0,  -.52,.50,.030,1.3,18,.035,.9,-.05,.024,-.26,.04,1,.4},  /* staring, a thin smile that goes too far */
 {1.52,.74,.32,.21,.26,.100,.060,.050,0,   -.86,.20,.22,.20,7,.100,1.2,.03,.022,.05,.04,3,1.0},    /* far too long */
 {1.02,1.00,.52,.42,.04,.130,.090,.040,.03,-.46,.24,.17,-.30,11,.055,.8,.10,.030,.0,.12,2,.6},     /* eyes sliding apart */
 {1.10,.90,.42,.26,.14,.140,.070,.060,.02, -.50,.42,.0,.0,0,0,1.0,-.02,.018,.10,.03,0,1.0},         /* no mouth */
 {1.14,.94,.52,.28,.16,.150,.040,.050,0,   -.50,.42,.28,.60,14,.100,1.0,.05,.030,.24,.06,1,.8},    /* laughing with its eyes nearly shut */
 {.92,1.12,.60,.31,.20,.150,.095,.014,-.03,-.28,.66,.075,.25,24,.050,.0,-.07,.012,-.05,.08,2,.5}, /* mouth from ear to ear */
 {1.20,.88,.38,.26,.14,.140,.060,.045,.02, -.62,.32,.10,.9,9,.080,1.3,-.10,.036,-.16,.12,3,.9}};  /* old, and pleased to see you */
static float *P,mhk=1,mwk=1; static int fr;
static float mouthD(v3 p,float *tooth,float *in){float x=p.x-.03f*P[UN]*8*p.y,mw=P[MW]*mwk,mh=P[MH]*mhk; if(mh<=0){*tooth=9;*in=9;return 9;} float t=x/mw,cy=P[MY]+P[CU]*x*x+.03f*sinf(x*9+P[UN]*20),e=sqrtf(mx(0,1-t*t)),half=mh*e+.004f,dy=p.y-cy; float d=fabsf(t)<1?fabsf(dy)-half:hypotf(fabsf(x)-mw,dy); d=mx(d,.18f-p.z); *in=d; *tooth=9; if(P[TN]>0&&fabsf(t)<.97f){float n=P[TN],u=(t*.5f+.5f)*n;int i=floorf(u);float f=u-i-.5f;for(int s=-1;s<=1;s+=2){float l=P[TL]*(s>0?1.25f:.8f)*(.75f+.5f*hs(i,s,7))*(.45f+.55f*e),ed=cy+s*half,yy=(p.y-ed)*-s; /* depth from the lip into the mouth */ float w=mw/n*(.90f-.30f*cl(yy/(l+.001f),0,1)*hs(i,s,3)-.10f*hs(i,s,4)); float dd=mx(fabsf(f)*2*mw/n-w+.004f,mx(yy-l,-yy-.05f)); if(hs(i,s,11)<.10f)dd=9; float zf=.60f-.62f*x*x-.025f*hs(i,s,5); dd=mx(dd,fabsf(p.z-zf)-.05f); *tooth=mn(*tooth,dd);} } return d;}
static int mat; static v3 warp(v3 p){float a=P[TW]*2.2f*p.y,c=cosf(a),s=sinf(a);p=V(p.x*c-p.z*s*.5f,p.y,p.z*c+p.x*s*.5f);p.x+=.07f*P[UN]*sinf(p.y*4+1)*2;p.y+=P[UN]*.45f*p.x*(p.y>-.1f?1:.4f);return p;}
static float ballR(int k){return .165f*(P[EW]/.15f);} static v3 eyeC(int k){return V(k*P[EX],P[EY]+k*P[UN]*.14f,.60f-.55f*P[EX]*P[EX]-ballR(k)*.93f);}
static float map(v3 q){v3 p=warp(q);float L=P[LONG],w=P[WIDE];
 float d=ell(add(p,V(0,-.26f*L,.10f)),V(.66f*w,.72f*L,.76f)); d=su(d,ell(add(p,V(0,.05f,-.12f)),V(.53f*w,.52f*L,.54f)),.18f); d=su(d,ell(add(p,V(0,.62f*L,-.20f)),V(P[JAW]*.92f,.36f*L,.42f)),.24f); d=su(d,ell(add(p,V(0,.90f*L,-.44f)),V(.13f,.10f,.13f)),.14f);
 for(int s=-1;s<=1;s+=2){d=su(d,ell(add(p,V(-s*.40f*w,.17f,-.42f)),V(.15f,.09f,.15f)),.14f); /* cheekbone */ d=ss(d,ell(add(p,V(-s*.44f*w,.48f*L,-.56f)),V(.12f,.24f,.20f)),.18f); /* hollow cheek */ d=ss(d,ell(add(p,V(-s*.60f*w,-.34f,-.30f)),V(.09f,.20f,.24f)),.16f); /* temple */
  d=ss(d,ell(add(p,V(-s*P[EX],-P[EY]-.01f-s*P[UN]*.14f,-.74f+.4f*P[EX]*P[EX])),V(mx(P[EW],.12f)*1.25f,.13f+.05f*P[DEEP],.13f+.13f*P[DEEP])),.13f); /* socket */ {v3 bq=add(p,V(-s*P[EX]*.92f,-P[EY]-.205f,-.52f+.75f*P[EX]*P[EX]));bq.y+=.35f*bq.x*bq.x+.10f*s*bq.x;d=su(d,ell(bq,V(.15f,.045f,.10f)),.11f);} /* brow */}
 if(P[NO]>0){float n=P[NO];d=su(d,ell(add(p,V(0,-(P[EY]-.10f),-.60f)),V(.050f,.20f,.13f*n)),.08f);d=su(d,ell(add(p,V(0,-(P[EY]-.30f),-.70f)),V(.070f,.060f,.12f*n)),.06f);for(int s=-1;s<=1;s+=2){d=su(d,ell(add(p,V(-s*.075f,-(P[EY]-.325f),-.65f)),V(.045f,.045f,.07f)),.04f);d=ss(d,ell(add(p,V(-s*.045f,-(P[EY]-.365f),-.70f)),V(.026f,.030f,.07f)),.02f);}} else for(int s=-1;s<=1;s+=2)d=ss(d,ell(add(p,V(-s*.040f,-(P[EY]-.26f),-.62f)),V(.020f,.065f,.12f)),.03f);
 float th,in,m=mouthD(p,&th,&in); if(in<8){d=su(d,mx(fabsf(in-.035f)-.022f,mx(fabsf(p.z-.56f+.6f*p.x*p.x)-.05f,d-.03f)),.05f);d=ss(d,m,.03f);} 
 d=su(d,mx(hypotf(p.x*.95f,p.z+.16f)-.22f,mx(p.y+.6f,-p.y-1.9f)),.2f);
 /* lids: a skin shell over the ball, with an almond hole in it */
 if(P[EW]>0)for(int s=-1;s<=1;s+=2){v3 e=eyeC(s),l=add(p,mul(e,-1));float R=ballR(s);d=ss(d,len(l)-R*1.02f,.02f);float sh=fabsf(len(l)-R*1.10f)-.014f;float t=l.x/P[EW],al=fabsf(l.y+.03f*l.x*s)-P[LID]*mx(0,1-t*t);sh=mx(sh,mn(-al,l.z));sh=mx(sh,-l.z);d=su(d,sh,.018f);}
 d-=P[WR]*1.1f*(ns(mul(V(p.x*1.3f,p.y*1.9f,p.z),6))-.5f)+.006f*(ns(mul(p,30))-.5f);float cr=sinf((hypotf(fabsf(p.x)-P[MW]*.2f,p.y-P[MY]+.05f))*40);d-=P[WR]*.22f*cr*cl(1-fabsf(hypotf(p.x,p.y-P[MY])-P[MW]*1.2f)*6,0,1); mat=0;
 if(P[EW]>0)for(int s=-1;s<=1;s+=2){float b=len(add(p,mul(eyeC(s),-1)))-ballR(s);if(b<d){d=b;mat=1;}} if(th<d){d=th;mat=2;} return d*.6f;}
int main(int c,char**v){int n=atoi(v[1]);fr=atoi(v[2]);P=F[n];if(fr){mhk=1.35f;mwk=1.08f;P[LK]*=-1;P[TI]*=-.6f;if(P[PUP]>0)P[PUP]*=.7f;P[LID]*=1.35f;} static float out[W*H*4];
 float sk[4][3]={{.80,.70,.58},{.70,.72,.66},{.86,.76,.70},{.66,.58,.50}};v3 l1=nrm(V(-.22,-.30,.9)),l2=nrm(V(.7,.35,.5));float ct=cosf(P[TI]),st=sinf(P[TI]);
#pragma omp parallel for
 for(int y=0;y<H;y++)for(int x=0;x<W;x++){float a=(x+.5f-W/2)/(H/2.f)*1.42f,b=-(y+.5f-H/2)/(H/2.f)*1.42f-.10f;float X=a*ct-b*st,Y=a*st+b*ct;v3 o=V(X*.55f,Y*.6f,4.2f),dir=nrm(V(X*.45f,Y*.4f,-4.2f+.4f));float t=2.4f;int hit=0;v3 p;for(int i=0;i<150;i++){p=add(o,mul(dir,t));float d=map(p);if(d<.0012f){hit=1;break;}t+=d;if(t>6.4f)break;}float*q=out+(y*W+x)*4;if(!hit)continue;map(p);int m=mat;float e=.003f;v3 g=V(map(add(p,V(e,0,0)))-map(add(p,V(-e,0,0))),map(add(p,V(0,e,0)))-map(add(p,V(0,-e,0))),map(add(p,V(0,0,e)))-map(add(p,V(0,0,-e))));g=nrm(g);float ao=0,sc=1;for(int i=1;i<6;i++){float h=.05f*i;ao+=(h/.62f*.62f-map(add(p,mul(g,h))))*sc;sc*=.72f;}ao=cl(1-1.9f*ao,0,1);
  float sh=1,tt=.03f;for(int i=0;i<34;i++){float d=map(add(p,mul(l1,tt)));sh=mn(sh,14*d/tt);tt+=mx(d,.015f);if(sh<.02f||tt>2)break;}sh=cl(sh,0,1);float df=mx(0,dot(g,l1))*sh*1.15f+.16f*mx(0,dot(g,l2))+.035f,sp=powf(mx(0,dot(g,nrm(add(l1,V(0,0,1))))),m?90:16)*(m==1?.9f:m?.25f:.16f)*sh;v3 w=warp(p);float r,G,B,th,in;if(m==1){int s=w.x>0?1:-1;v3 ec=eyeC(s);float dx=w.x-ec.x-P[LK],dy=w.y-ec.y,rr=hypotf(dx,dy),vn=ns(V(atan2f(dy,dx)*6,rr*50,3)),R=ballR(s);r=.62f;G=.57f;B=.47f;float ed=cl((rr/R-.45f)*1.6f,0,1);r*=1-.35f*ed;G*=1-.70f*ed;B*=1-.72f*ed;if(vn>.60f&&rr>R*.40f){G*=.5f;B*=.45f;}float ir=mx(P[PUP]*1.7f,.045f);if(rr<ir){float u=rr/ir;r=.16f+.10f*u;G=.15f+.10f*u;B=.13f+.09f*u;if(u>.85f)r=G=B=.03f;}if(rr<P[PUP])r=G=B=.003f;ao=.25f+.75f*ao;}
  else if(m==2){float gr=ns(mul(w,30));r=.62f-.30f*gr;G=.52f-.32f*gr;B=.36f-.26f*gr;}else{float*k=sk[(int)P[SK]];float nz=ns(mul(w,9)),n2=ns(mul(w,38));r=k[0]*(.72f+.4f*nz)*(.86f+.24f*n2);G=k[1]*(.66f+.46f*nz)*(.84f+.26f*n2);B=k[2]*(.62f+.5f*nz)*(.82f+.28f*n2);mouthD(w,&th,&in);if(in<.0f){r*=.14f;G*=.05f;B*=.05f;}else if(in<.055f){float u=1-in/.055f;r*=1-.35f*u;G*=1-.72f*u;B*=1-.68f*u;}for(int s=-1;s<=1;s+=2){float es=hypotf(w.x-s*P[EX],(w.y-P[EY])*1.1f)/.22f;float u=cl(1.5f-es,0,1)*(.4f+.6f*P[DEEP]);r*=1-.55f*u;G*=1-.70f*u;B*=1-.62f*u;}}
  float fall=cl(1.25f-.30f*len(V(p.x,p.y*.62f+.1f,0)),0,1)*cl((p.z+.55f)*1.3f,0,1);fall*=cl((p.y+1.55f)*1.6f,0,1);df*=ao*fall;q[0]=r*df+sp*fall;q[1]=G*df+sp*.95f*fall;q[2]=B*df+sp*.85f*fall;q[3]=1;}
 fwrite(out,4,W*H*4,stdout);return 0;}

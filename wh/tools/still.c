// The black-and-white one. A whole body, sculpted as a distance field and lit like a flash photo of something that should not be standing there.
// gcc -O3 -march=native -ffast-math -fopenmp still.c -lm -o still ; ./still <pose 0..5> > out.raw (W*H*2 floats: light, alpha)
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#define W 576
#define H 720
typedef struct {float x,y,z;} v3; static v3 V(float x,float y,float z){v3 a={x,y,z};return a;} static v3 add(v3 a,v3 b){return V(a.x+b.x,a.y+b.y,a.z+b.z);} static v3 sub(v3 a,v3 b){return V(a.x-b.x,a.y-b.y,a.z-b.z);} static v3 mul(v3 a,float k){return V(a.x*k,a.y*k,a.z*k);} static float dot(v3 a,v3 b){return a.x*b.x+a.y*b.y+a.z*b.z;} static float len(v3 a){return sqrtf(dot(a,a));} static v3 nrm(v3 a){return mul(a,1.f/(len(a)+1e-9f));}
static float mx(float a,float b){return a>b?a:b;} static float mn(float a,float b){return a<b?a:b;} static float cl(float x,float a,float b){return mx(a,mn(b,x));}
static float su(float a,float b,float k){float h=cl(.5f+.5f*(b-a)/k,0,1);return b+(a-b)*h-k*h*(1-h);} static float ss(float a,float b,float k){return -su(-a,b,k);}
static float hs(int x,int y,int z){unsigned n=x*374761393u+y*668265263u+z*2147483647u;n=(n^(n>>13))*1274126177u;return ((n^(n>>16))&0xffff)/65535.f;}
static float ns(v3 p){int x=floorf(p.x),y=floorf(p.y),z=floorf(p.z);float u=p.x-x,v=p.y-y,w=p.z-z;u=u*u*(3-2*u);v=v*v*(3-2*v);w=w*w*(3-2*w);float r=0;for(int i=0;i<8;i++){int a=i&1,b=i>>1&1,c=i>>2;r+=hs(x+a,y+b,z+c)*(a?u:1-u)*(b?v:1-v)*(c?w:1-w);}return r;}
static float ell(v3 p,v3 c,v3 r){v3 q=V((p.x-c.x)/r.x,(p.y-c.y)/r.y,(p.z-c.z)/r.z);return (len(q)-1)*mn(r.x,mn(r.y,r.z));}
static float cap(v3 p,v3 a,v3 b,float r0,float r1){v3 pa=sub(p,a),ba=sub(b,a);float h=cl(dot(pa,ba)/dot(ba,ba),0,1);return len(sub(pa,mul(ba,h)))-(r0+(r1-r0)*h);}
/* joints for each pose: neck, head, then two arms (shoulder, elbow, second elbow, wrist) and two legs (hip, knee, hock, foot) */
typedef struct {v3 pel,chest,neck,head;float roll,open;v3 a[2][4],l[2][4];} Pose;
static Pose PS[6]={
 {{0,1.32,0},{.03,1.92,.10},{.10,2.22,.24},{.20,2.46,.40},.42,1.0,{{{-.27,2.02,.08},{-.50,1.50,.06},{-.40,.96,.18},{-.47,.36,.22}},{{.30,2.05,.08},{.44,1.44,.00},{.60,.92,.10},{.52,.22,.20}}},{{{-.13,1.28,0},{-.20,.80,.12},{-.15,.36,-.10},{-.19,.03,.06}},{{.13,1.28,0},{.17,.76,.10},{.24,.34,-.12},{.20,.03,.04}}}},
 {{0,1.28,0},{-.06,1.84,.16},{-.14,2.10,.34},{-.26,2.28,.56},-.55,1.25,{{{-.30,1.96,.10},{-.62,2.10,.24},{-.86,1.70,.42},{-.98,1.16,.60}},{{.24,1.98,.10},{.56,1.62,-.10},{.72,1.10,-.04},{.62,.60,.14}}},{{{-.12,1.24,0},{-.34,.88,.34},{-.30,.42,.10},{-.36,.12,.30}},{{.13,1.24,0},{.22,.70,-.10},{.38,.36,-.38},{.42,.10,-.44}}}},
 {{.04,1.18,0},{.12,1.66,.26},{.16,1.86,.50},{.10,1.98,.76},.95,1.5,{{{-.18,1.82,.18},{-.46,1.36,.40},{-.40,.80,.66},{-.52,.30,.80}},{{.40,1.80,.18},{.78,2.02,.30},{1.02,1.56,.50},{1.02,.96,.72}}},{{{-.09,1.14,0},{-.18,.66,-.16},{-.32,.34,-.44},{-.30,.10,-.50}},{{.17,1.14,0},{.38,.80,.36},{.34,.36,.14},{.44,.08,.34}}}},
 {{-.03,1.36,0},{-.02,1.98,.12},{.02,2.36,.26},{.10,2.66,.44},-1.15,1.8,{{{-.30,2.10,.10},{-.70,2.36,.20},{-1.0,2.02,.46},{-1.06,1.46,.70}},{{.28,2.10,.10},{.70,2.40,.22},{.98,2.14,.50},{1.08,1.60,.74}}},{{{-.14,1.32,0},{-.28,.86,.26},{-.22,.40,.00},{-.30,.06,.20}},{{.12,1.32,0},{.24,.90,-.06},{.40,.48,-.34},{.36,.20,-.44}}}},
 {{0,1.05,0},{.02,1.42,.34},{.02,1.52,.62},{-.06,1.50,.92},1.7,2.0,{{{-.26,1.56,.30},{-.70,1.30,.40},{-.62,.70,.70},{-.76,.12,.84}},{{.30,1.54,.30},{.72,1.24,.36},{.70,.66,.72},{.78,.10,.92}}},{{{-.12,1.0,0},{-.40,.90,.20},{-.42,.40,-.10},{-.46,.05,.04}},{{.13,1.0,0},{.42,.86,.16},{.40,.36,-.14},{.50,.05,.0}}}},
 {{0,1.30,0},{.0,1.86,.20},{.0,2.06,.46},{.0,2.10,.86},.1,2.6,{{{-.28,1.98,.16},{-.56,1.90,.52},{-.42,1.86,.98},{-.34,1.80,1.40}},{{.28,1.98,.16},{.62,1.86,.52},{.52,1.76,.98},{.40,1.66,1.44}}},{{{-.13,1.26,0},{-.24,.80,.24},{-.18,.38,.00},{-.24,.05,.16}},{{.13,1.26,0},{.26,.76,-.08},{.36,.40,-.36},{.36,.12,-.44}}}}};
static Pose*Q;static int mat;
static v3 hd(v3 p){v3 q=sub(p,Q->head);float c=cosf(Q->roll),s=sinf(Q->roll);return V(q.x*c+q.y*s,-q.x*s+q.y*c,q.z);}
static float mouth(v3 q){float o=Q->open;return ell(q,V(.015f,-.12f-.09f*o,.17f),V(.062f+.012f*o,.085f+.075f*o,.17f));}
static float map(v3 p){float d=9;
 /* trunk: pelvis like a bowl, a waist you could close a hand round, a cage of ribs */
 d=ell(p,Q->pel,V(.17f,.13f,.12f));d=su(d,cap(p,Q->pel,Q->chest,.062f,.085f),.07f);v3 m=add(mul(Q->chest,.72f),mul(Q->pel,.28f));d=su(d,ell(p,V(Q->chest.x,Q->chest.y-.10f,Q->chest.z-.02f),V(.23f,.31f,.15f)),.08f);
 v3 r=sub(p,Q->chest);float rib=sinf((r.y+.22f*fabsf(r.x)+.05f*r.z)*52)*.5f+.5f;float zone=cl(1-fabsf(r.y+.12f)/.26f,0,1)*cl((r.z+.12f)*7,0,1);d+=.024f*rib*zone;d=ss(d,ell(p,V(m.x,m.y-.03f,m.z+.15f),V(.12f,.13f,.10f)),.07f);
 for(int s=-1;s<=1;s+=2){d=su(d,cap(p,V(Q->chest.x,Q->chest.y+.15f,Q->chest.z+.07f),Q->a[s>0][0],.022f,.030f),.03f);}
 d=su(d,cap(p,V(Q->chest.x,Q->chest.y+.16f,Q->chest.z),Q->neck,.060f,.046f),.05f);d=su(d,cap(p,Q->neck,Q->head,.044f,.052f),.03f);for(int s=-1;s<=1;s+=2)d=su(d,cap(p,add(Q->neck,V(s*.045f,-.13f,.02f)),add(Q->head,V(s*.04f,-.05f,0)),.012f,.012f),.02f);
 for(int s=0;s<2;s++){v3*a=Q->a[s];d=su(d,cap(p,a[0],a[1],.050f,.030f),.05f);d=su(d,cap(p,a[1],a[2],.036f,.022f),.02f);d=su(d,cap(p,a[2],a[3],.030f,.020f),.018f);
  v3 dir=nrm(sub(a[3],a[2]));d=su(d,ell(p,add(a[3],mul(dir,.03f)),V(.036f,.055f,.028f)),.03f);for(int f=0;f<5;f++){float o=(f-2)*.030f;v3 k0=add(a[3],V(o*.7f,-.02f,.01f)),k1=add(add(a[3],mul(dir,.16f+.02f*(f%3))),V(o*1.9f,.0f,.035f)),k2=add(add(a[3],mul(dir,.33f+.05f*((f*2)%3))),V(o*2.3f,0,-.01f));d=su(d,cap(p,k0,k1,.0125f,.0095f),.012f);d=su(d,cap(p,k1,k2,.0110f,.0040f),.006f);}
  v3*l=Q->l[s];d=su(d,cap(p,l[0],l[1],.075f,.036f),.06f);d=su(d,cap(p,l[1],l[2],.042f,.022f),.02f);d=su(d,cap(p,l[2],l[3],.026f,.020f),.02f);d=su(d,cap(p,l[3],add(l[3],V(s?.03f:-.03f,-.02f,.24f)),.022f,.012f),.03f);}
 /* the head: too long, pulled to one side, the mouth where the throat should be */
 v3 q=hd(p);q.x+=.35f*q.y*q.y+.10f*q.y;float h=ell(q,V(0,.07f,0),V(.125f,.185f,.150f));h=su(h,ell(q,V(.01f,-.14f-.06f*Q->open,.02f),V(.085f,.17f+.05f*Q->open,.10f)),.08f);for(int s=-1;s<=1;s+=2){h=ss(h,ell(q,V(s*.056f,.045f+s*.028f,.135f),V(.036f+.006f*s,.042f+.012f*s,.070f)),.030f);h=ss(h,ell(q,V(s*.105f,-.08f,.09f),V(.03f,.09f,.06f)),.04f);}h=ss(h,ell(q,V(0,-.03f,.155f),V(.012f,.030f,.04f)),.012f);d=su(d,h,.035f);d=ss(d,mouth(q),.022f);
 d-=.010f*(ns(mul(p,17))-.5f)+.006f*(ns(mul(V(p.x,p.y*.3f,p.z),44))-.5f);mat=0;
 {float o=Q->open,mw=.058f+.010f*o;for(int k=0;k<2;k++)for(int i=-4;i<=4;i++){float t=i/4.6f,y0=-.12f-.09f*o+(k?-1:1)*(.078f+.070f*o)*sqrtf(1-t*t);v3 b=V(.015f+t*mw,y0,.118f-.05f*t*t),e=add(b,V(.004f*(hs(i,k,1)-.5f),(k?1:-1)*(.030f+.034f*hs(i,k,3)),.012f));float g=cap(q,b,e,.0085f,.0030f);if(g<d){d=g;mat=2;}}}
 for(int s=-1;s<=1;s+=2){float b=len(sub(q,V(s*.054f,.042f+s*.028f,.098f)))-.0095f;if(b<d){d=b;mat=1;}} return d*.72f;}
int main(int c,char**v){Q=&PS[atoi(v[1])];static float out[W*H*2];v3 l1=nrm(V(-.16f,-.10f,1)),l2=nrm(V(.9f,.7f,.1f));
#pragma omp parallel for schedule(dynamic,8)
 for(int y=0;y<H;y++)for(int x=0;x<W;x++){float a=(x+.5f-W/2)/(H/2.f)*1.56f,b=1.42f-(y+.5f-H/2)/(H/2.f)*1.56f;v3 o=V(a*.30f,1.35f+(b-1.35f)*.30f,6.5f),dir=nrm(sub(V(a,b,0),o));float t=4.2f;int hit=0;v3 p;for(int i=0;i<220;i++){p=add(o,mul(dir,t));float d=map(p);if(d<.0010f){hit=1;break;}t+=d;if(t>8.5f)break;}if(!hit)continue;map(p);int m=mat;float e=.0025f;v3 g=nrm(V(map(add(p,V(e,0,0)))-map(add(p,V(-e,0,0))),map(add(p,V(0,e,0)))-map(add(p,V(0,-e,0))),map(add(p,V(0,0,e)))-map(add(p,V(0,0,-e)))));
  float ao=0,sc=1;for(int i=1;i<6;i++){float h=.022f*i;ao+=(h-map(add(p,mul(g,h)))/.72f)*sc;sc*=.75f;}ao=cl(1-6.f*ao,0,1);float sh=1,tt=.02f;for(int i=0;i<30;i++){float d=map(add(p,mul(l1,tt)));sh=mn(sh,16*d/tt);tt+=mx(d,.01f);if(sh<.02f||tt>1.4f)break;}sh=cl(sh,0,1);
  float df=powf(mx(0,dot(g,l1)),1.25f)*sh*1.05f+.10f*mx(0,dot(g,l2))+.02f,sp=powf(mx(0,dot(g,nrm(add(l1,V(0,0,1))))),20)*.22f*sh;v3 q=hd(p);float sk=.60f+.50f*ns(mul(p,11));sk*=.80f+.36f*ns(mul(V(p.x,p.y*.25f,p.z),50));float in=mouth(V(q.x+.35f*q.y*q.y+.10f*q.y,q.y,q.z));if(in<.004f)sk*=.03f;else if(in<.03f)sk*=.35f+in*20;float L=m==1?1.3f:m==2?.42f*sh+.05f:sk*df*ao+sp*ao;L*=cl(.30f+p.y*.42f,0,1);out[(y*W+x)*2]=L;out[(y*W+x)*2+1]=1;}
 fwrite(out,4,W*H*2,stdout);return 0;}

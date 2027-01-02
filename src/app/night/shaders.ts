/**
 * The fogged window.
 *
 * It is a still picture with a depth map. A ray is walked from the nearest
 * depth to the farthest until it meets the picture, so the camera can push into
 * it and near things pass in front of far ones.
 */
export const VERT = `#version 300 es
in vec2 a;out vec2 vS;uniform vec2 uRes;
void main(){vS=a*.5*vec2(uRes.x/uRes.y,-1.);gl_Position=vec4(a,0.,1.);}`;

const COMMON = `#version 300 es
precision highp float;precision highp sampler2D;
in vec2 vS;out vec4 o;
uniform vec2 uRes,uV,uO,uM;uniform vec3 uC;
uniform float uA,uK,uH,uT,uAlpha,uFade,uBeat,uCalm;
uniform sampler2D uPic,uDep;
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
float fbm(vec2 p){return ns(p)*.55+ns(p*2.1+7.)*.28+ns(p*4.3+3.)*.17;}
vec2 uvOf(vec2 p){return vec2(p.x/uA+.5,p.y+.5);}
/* Where the view ray crosses the layer whose distance is 1/m of the far wall. */
vec2 at(vec2 s,float m){vec2 P=uC.xy+(s*uH+uO)*(uC.z-1.+1./m);return uV+(P-uV)*m;}
float dep(vec2 p){return textureLod(uDep,uvOf(p),0.).r;}
/* xy is the picture position that was hit, z how near it is. */
vec3 hit(vec2 s){
  float top=min(1.,(1./max(1.03-uC.z,.02)-1.)/uK),q=top,last=top;
  const int N=30;
  for(int i=0;i<N;i++){last=q;q=top*(1.-float(i+1)/float(N));if(dep(at(s,1.+uK*q))>=q)break;}
  float a=last,b=q;
  for(int i=0;i<4;i++){float c=(a+b)*.5;if(dep(at(s,1.+uK*c))>=c)b=c;else a=c;}
  vec2 p=at(s,1.+uK*b),go=p-at(s,1.+uK*(b+.05));float len=length(go);
  if(len>1e-5){
    /* The ray met the side of something near. That gap was never in the picture,
       so fill it with what is beside it, folded over the edge. */
    go/=len;float back=dep(p-go*.011),jump=dep(p+go*.009)-back;
    float side=smoothstep(.05,.13,jump)*smoothstep(.02,.06,dep(p+go*.009)-b);
    if(side>0.){vec2 under=at(s,1.+uK*back);p=mix(p,p-go*.011-(under-p),side);b=mix(b,back,side);}
  }
  return vec3(p,b);
}
vec3 pic(vec2 p){return texture(uPic,uvOf(p)).rgb;}
vec3 soft(vec2 p,float l){vec2 u=uvOf(p),e=exp2(l)*.8/vec2(textureSize(uPic,0));
  vec3 c=textureLod(uPic,u,l).rgb*2.;
  for(int i=0;i<6;i++){float a=float(i)*1.0472+.4;c+=textureLod(uPic,u+e*vec2(cos(a),sin(a))*1.6,l).rgb;}
  return c/8.;}
float lum(vec3 c){return dot(c,vec3(.3,.6,.1));}
/* Rain in the air, in three layers, lit by whatever is behind it. */
float fall(vec2 s){
  float r=0.;
  for(int i=0;i<3;i++){float f=float(i),z=9.+f*8.;vec2 g=s;g.x+=g.y*.07;g*=vec2(z*1.7,z*.32);
    float c=floor(g.x);g.y-=uT*(3.2+f*.7)+h1(c+f*31.)*9.;
    float n=h2(vec2(c,floor(g.y))+f*17.);vec2 q=fract(g);
    float w=abs(q.x-.2-.6*h1(n*91.));
    r+=step(.62,n)*smoothstep(.055,.0,w)*smoothstep(0.,.55,q.y)*smoothstep(1.,.8,q.y)*(1.-f*.24);}
  return r*uCalm;
}
void done(vec3 c,vec2 s){
  float asp=uRes.x/uRes.y;vec2 v=s/vec2(max(asp,1.),1.);
  c*=1.-smoothstep(.34,.86,length(v))*.5;
  c+=(h2(gl_FragCoord.xy+fract(uT)*61.*uCalm)-.5)*.022;
  o=vec4(max(c,0.)*uFade,1.)*uAlpha;
}
`;

/** Ali at the window. Fog on the glass, rain running down it, a name in it. */
export const WINDOW = `${COMMON}
uniform sampler2D uAli,uWipe,uName;uniform vec4 uRect,uSheet,uDot;uniform vec3 uAliAt;uniform float uLamp,uBob,uMA,uMG,uNear,uRush;
vec3 beads(vec2 p){
  vec3 r=vec3(0.);
  for(int i=0;i<2;i++){float f=float(i),z=34.+f*31.;vec2 g=p*z,id=floor(g);float n=h2(id+f*9.);
    vec2 q=fract(g)-.5-(vec2(h1(n*31.),h1(n*77.))-.5)*.5;
    float a=fract(n*7.+uT*.03*uCalm),R=(.06+.13*h1(n*13.))*smoothstep(0.,.25,a)*smoothstep(1.,.86,a)*step(.55,n);
    float d=length(q);r.xy+=q*step(d,R);r.z+=smoothstep(R,R*.5,d)*step(.001,R);}
  return r;
}
/* Up close the fog is thousands of drops, each with the lamp in it. */
vec4 dew(vec2 p){
  vec4 r=vec4(0.);
  for(int i=0;i<3;i++){float f=float(i),z=150.*pow(1.9,f);vec2 g=p*z+f*13.7,id=floor(g);float n=h2(id+f*5.);
    vec2 q=fract(g)-.5-(vec2(h1(n*31.),h1(n*77.))-.5)*.5;float R=(.16+.2*h1(n*13.))*step(.3,n),d=length(q);
    float in1=smoothstep(R,R*.86,d)*step(.001,R);
    r=mix(r,vec4(q/max(R,.01),in1,n),in1);}
  return r;
}
vec3 run(vec2 p,float cols,float k){
  vec2 g=p*vec2(cols,2.3);float c=floor(g.x),r=h1(c+k);
  float t=uT*uCalm*(.05+.12*r);t+=sin(t*9.+r*40.)*.05;g.y-=t*2.3+r*9.;
  float n=h2(vec2(c,floor(g.y))+k);vec2 f=fract(g);
  float x=.5+(h1(n*57.)-.5)*.5+sin(p.y*30.+n*40.)*.05,y=.8,on=step(.62,n);
  vec2 q=vec2((f.x-x)/cols,(f.y-y)/2.3);q.y*=q.y<0.?.55:1.1;
  float R=.0044+.0042*h1(n*3.),d=length(q);
  float drop=smoothstep(R,R*.7,d)*on;
  float w=abs(f.x-x)/cols,trail=smoothstep(R*.75,R*.35,w)*smoothstep(y,y-.05,f.y)*smoothstep(0.,.55,f.y)*on;
  return vec3(q/R*drop,max(drop,trail));
}
void main(){
  vec2 s=vS;
  /* The dot. Inside it there is no window left to draw. */
  vec2 dq0=at(s,uMG)-uDot.xy;float da=atan(dq0.y,dq0.x);
  float dr=length(dq0)/(uDot.z*(1.+.035*sin(da*2.+.7)+.03*sin(da*3.+2.)+.012*sin(da*7.)));
  float clearDot=smoothstep(1.,.95,dr)*uDot.w;
  if(dr<.8&&uDot.w>.999){o=vec4(0.);return;}
  s*=1.+(h2(gl_FragCoord.xy+fract(uT)*37.)-.5)*uRush*smoothstep(1.1,2.2,dr);
  vec3 h=hit(s);vec2 p=h.xy,uv=uvOf(p),pg=at(s,uMG);
  float above=smoothstep(.02,-.1,uv.y);
  float glass=max(texture(uDep,uv).g,above);
  vec2 fr=(pg-uRect.xy)/uRect.zw;
  vec2 fn=(pg-uSheet.xy)/uSheet.zw;
  float palm=texture(uName,fn).g*(.72+.5*ns(vec2(pg.x*3.,pg.y*150.)));
  float wipe=max(smoothstep(.16,.66,texture(uWipe,fr).r+(fbm(pg*26.)-.5)*.2),smoothstep(.2,.8,palm)*.94);
  vec2 e=vec2(.0018/uRect.z,.0018/uRect.w)*1.6;
  float nm=texture(uName,fn).r,nx=texture(uName,fn+vec2(e.x,0)).r-texture(uName,fn-vec2(e.x,0)).r,ny=texture(uName,fn+vec2(0,e.y)).r-texture(uName,fn-vec2(0,e.y)).r;
  vec3 b=beads(pg),r1=run(pg,9.,3.),r2=run(pg+.37,14.,11.);
  float runs=max(r1.z,r2.z),name=smoothstep(.3,.62,nm);
  float clear=max(max(wipe,name),max(runs*.95,b.z*.2));
  vec2 bend=(b.xy*.05+(r1.xy+r2.xy)*.03+vec2(nx,ny)*.02)*glass;
  vec3 sharp=pic(p+bend);
  float hot=smoothstep(.16,.6,lum(sharp));
  sharp*=1.12+hot*(uBeat*1.5+.25*sin(uT*2.+h2(floor(p*70.))*40.)*uCalm);
  vec3 mist=soft(p,above>.5?6.:4.6);
  float glow=exp(-dot((s-vec2(-.35*uRes.x/uRes.y,-.12))*vec2(.8,1.2),(s-vec2(-.35*uRes.x/uRes.y,-.12))*vec2(.8,1.2))*2.1);
  float grainy=.86+.28*fbm(pg*vec2(5.,3.5)+2.)+.06*ns(pg*190.);
  vec3 haze=mix(vec3(.045,.031,.021),vec3(.40,.245,.125),glow*uLamp+.1*uLamp)*grainy;
  vec3 fog=mist*(1.15+uBeat*.6)+haze*mix(1.,.55,smoothstep(.35,.95,uv.y));
  float amt=glass*(1.-clear)*.96;
  vec3 c=mix(sharp,fog,amt);
  if(uNear>0.){
    vec4 w=dew(pg);float on=w.z*uNear*amt;
    vec3 lens=soft(p-w.xy*.02,3.).rgb*1.5+haze*.5;
    c=mix(c,mix(c*(1.-.5*dot(w.xy,w.xy)),lens,.45),on);
    c+=on*vec3(1.,.72,.4)*uLamp*(.5*smoothstep(.34,.12,length(w.xy-vec2(-.34,-.38)))+.2*smoothstep(.55,.95,w.y)*smoothstep(1.,.9,length(w.xy)));
  }
  /* Water pushed to the edge of a finger stroke catches the lamp. */
  float rim=smoothstep(.02,.3,nm)*smoothstep(.75,.35,nm);
  c+=glass*rim*vec3(.95,.62,.3)*(.12*(1.-.8*uNear)+.34*clamp(-ny*2.4-nx*.8,0.,1.))*uLamp;
  c+=glass*(r1.z*max(-r1.y,0.)+r2.z*max(-r2.y,0.))*vec3(.9,.55,.25)*.22*(uLamp*.6+.4);
  c+=glass*b.z*(1.-name)*(1.-wipe)*vec3(1.,.68,.36)*.16*smoothstep(.0,-.12,b.x+b.y)*uLamp;
  c*=mix(.34,1.,uLamp*.75+.25*glass);
  /* Ali, on a layer of his own between the camera and the glass. */
  vec2 pa=at(s,uMA),ua=vec2(.8,1.)+(uvOf(pa)-vec2(.8,1.)-uAliAt.xy)/uAliAt.z;
  ua.y-=sin(uT*1.15)*.0011*uCalm*smoothstep(1.,.5,ua.y);
  vec2 pv=vec2(.80,.60);float bend2=uBob*.02*smoothstep(.68,.5,ua.y);
  vec2 dq=(ua-pv)*vec2(uA,1.);dq=mat2(cos(bend2),-sin(bend2),sin(bend2),cos(bend2))*dq;ua=pv+dq/vec2(uA,1.);
  vec2 aq=vec2((ua.x-.52)/.48,ua.y);
  if(aq.x>0.&&aq.y>0.){
    aq.y=min(aq.y,.995);aq.x=min(aq.x,.998);
    vec4 k=texture(uAli,aq)*smoothstep(.015,.07,uC.z-1.+1./uMA);k.rgb*=mix(.35,1.06,uLamp)+uBeat*.3;
    c=c*(1.-k.a)+k.rgb;
  }
  /* The water round the dot bends the light of what is behind it. */
  float ring=smoothstep(.8,.97,dr)*smoothstep(1.2,1.,dr)*uDot.w,up=dot(normalize(dq0+1e-6),normalize(vec2(-.5,-.85)));
  c=mix(c,c*.35,ring*.6);
  c+=ring*vec3(1.,.66,.3)*(.12+.95*pow(max(up,0.),3.)+.5*pow(max(-up,0.),5.));
  c+=vec3(1.,.55,.2)*exp(-max(dr-1.,0.)*2.6)*.32*uDot.w*(1.-clearDot)*(1.+uBeat);
  done(c,s);
  float gone=clearDot*(1.-ring*.75);
  o=vec4(o.rgb*(1.-gone),1.-gone);
}`;

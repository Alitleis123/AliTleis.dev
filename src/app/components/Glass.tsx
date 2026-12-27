"use client";

import { useEffect, useRef } from "react";
import { withBasePath } from "../data";

/**
 * The same window, all the way down the page. The glass moves with the page
 * and the city stands still behind it, so scrolling goes from the sky down to
 * the river at the bottom. The cursor wipes the fog off for a few seconds.
 */
const VERT = `#version 300 es
in vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;

const FRAG = `#version 300 es
precision highp float;out vec4 o;
uniform vec2 uRes,uSky;uniform float uScale,uY,uT,uTop,uEnd,uPage,uText;uniform sampler2D uWipe,uCity;
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
float fbm(vec2 p){return ns(p)*.6+ns(p*2.3+7.)*.28+ns(p*5.1+3.)*.12;}
/* The skyline, through fog that has blurred it. */
vec3 soft(vec2 q,float l){vec2 e=exp2(l)*1.1/vec2(textureSize(uCity,0));vec3 c=textureLod(uCity,q,l).rgb*2.;
  for(int i=0;i<6;i++){float a=float(i)*1.0472+.4;c+=textureLod(uCity,q+e*vec2(cos(a),sin(a)),l).rgb;}
  return c/8.;}
/* Drops that run down the glass and leave a clear line behind them. */
vec3 run(vec2 p,float cols,float k){
  vec2 g=p*vec2(cols,2.3);float c=floor(g.x),r=h1(c+k);
  float t=uT*(.05+.12*r);t+=sin(t*9.+r*40.)*.05;g.y-=t*2.3+r*9.;
  float n=h2(vec2(c,floor(g.y))+k);vec2 f=fract(g);
  float x=.5+(h1(n*57.)-.5)*.5+sin(p.y*30.+n*40.)*.05,y=.8,on=step(.62,n);
  vec2 q=vec2((f.x-x)/cols,(f.y-y)/2.3);q.y*=q.y<0.?.55:1.1;
  float R=.0040+.0040*h1(n*3.),d=length(q),drop=smoothstep(R,R*.7,d)*on;
  float w=abs(f.x-x)/cols,trail=smoothstep(R*.75,R*.35,w)*smoothstep(y,y-.05,f.y)*smoothstep(0.,.55,f.y)*on;
  return vec3(q/R*drop,max(drop,trail));
}
vec3 beads(vec2 p){
  vec2 g=p*46.,id=floor(g);float n=h2(id);vec2 q=fract(g)-.5-(vec2(h1(n*31.),h1(n*77.))-.5)*.5;
  float a=fract(n*7.+uT*.03),R=(.06+.12*h1(n*13.))*smoothstep(0.,.25,a)*smoothstep(1.,.86,a)*step(.6,n),d=length(q);
  return vec3(q*step(d,R),smoothstep(R,R*.5,d)*step(.001,R));
}
void main(){
  vec2 px=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uScale,view=uRes/uScale;float page=px.y+uY;
  float alpha=smoothstep(uTop*.5,uTop*1.1,page)*(1.-smoothstep(uEnd-160.,uEnd+140.,page));
  if(alpha<=0.){o=vec4(0.);return;}
  vec2 g=vec2(px.x,page)/900.;float down=clamp((page-uTop)/max(uEnd-uTop,1.),0.,1.);
  vec3 r1=run(g,8.,3.),r2=run(g+.37,13.,11.),b=beads(g);
  float wipe=smoothstep(.12,.7,texture(uWipe,px/view).r+(fbm(g*24.)-.5)*.16),runs=max(r1.z,r2.z),clear=max(wipe,max(runs,b.z*.6));
  vec2 bend=b.xy*.12+(r1.xy+r2.xy)*.035;
  /* It pans along the city and down to the street as the page goes by. */
  float s=clamp(uY/max(uPage-view.y,1.),0.,1.),z=.8;
  vec2 q=vec2(mix(.27,.5,s)+(px.x-view.x*.5)/view.y*z*uSky.x,px.y/view.y*z+s*(1.-z))+bend*vec2(uSky.x,1.);
  vec3 far=soft(q,mix(4.2,3.,down)),near=textureLod(uCity,q,0.).rgb;
  near*=.9+.1*sin(uT*1.7+h2(floor(q*vec2(190.,76.)))*40.);
  vec3 fog=vec3(.092,.056,.030)*(.45+.8*fbm(g*vec2(3.2,2.2)+2.))*mix(1.,.6,down);
  /* The real skyline takes over just before the river. */
  float lit=1.-smoothstep(uEnd-820.,uEnd-240.,page);far*=vec3(1.,.74,.46)*lit;near*=vec3(1.,.86,.66)*lit;
  vec3 c=mix(far*mix(.5,.58,down)+fog,near*.66+fog*.42,clear);
  /* It stays dark where the words are. */
  float side=smoothstep(uText-40.,uText+170.,abs(px.x-view.x*.5));
  c*=mix(.66,1.15,side);
  c+=(r1.z*max(-r1.y,0.)+r2.z*max(-r2.y,0.))*vec3(.9,.55,.25)*.2+b.z*vec3(1.,.68,.36)*.09*smoothstep(0.,-.12,b.x+b.y);
  c+=(h2(gl_FragCoord.xy+fract(uT)*61.)-.5)*.014;
  o=vec4(max(c,0.),1.)*alpha;
}`;

/** How many times a second it moves while nothing else does. */
const RATE = 30;

export default function Glass() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!, gl = canvas.getContext("webgl2", { alpha: true, antialias: false, powerPreference: "low-power" });
    if (!gl) return;
    const program = gl.createProgram();
    for (const [kind, text] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
      const s = gl.createShader(kind)!;
      gl.shaderSource(s, text);
      gl.compileShader(s);
      gl.attachShader(program, s);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(program, "a");
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    const u = (name: string) => gl.getUniformLocation(program, name);
    const uRes = u("uRes"), uScale = u("uScale"), uY = u("uY"), uT = u("uT"), uTop = u("uTop"), uEnd = u("uEnd"), uPage = u("uPage"), uText = u("uText"), uSky = u("uSky");
    gl.uniform1i(u("uCity"), 1);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);

    /* Where the cursor has wiped, a sixth of the size of the window. */
    const wiped = document.createElement("canvas"), x = wiped.getContext("2d")!;
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    let w = 0, h = 0, top = 0, end = 0, page = 0, y = -1, drawn = 0, wet = 0, frame = 0;
    let last: { x: number; y: number } | null = null;

    const measure = () => {
      w = document.documentElement.clientWidth;
      h = window.innerHeight;
      page = document.documentElement.scrollHeight;
      top = document.querySelector<HTMLElement>(".backdrop")?.offsetHeight ?? 0;
      const river = document.querySelector(".river");
      end = river ? river.getBoundingClientRect().top + window.scrollY : page;
      const scale = Math.min(1, 1100 / w, 760 / h);
      const cw = Math.round(w * scale), ch = Math.round(h * scale);
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
        gl.viewport(0, 0, cw, ch);
        wiped.width = Math.ceil(w / 6);
        wiped.height = Math.ceil(h / 6);
        x.lineCap = "round";
      }
      gl.uniform2f(uRes, cw, ch);
      gl.uniform1f(uScale, scale);
      gl.uniform1f(uTop, top);
      gl.uniform1f(uEnd, end);
      gl.uniform1f(uPage, page);
      gl.uniform1f(uText, Math.min(w, 1120) / 2);
      y = -1;
    };
    const draw = (now: number) => {
      if (document.hidden) { frame = 0; return; }
      frame = calm.matches ? 0 : requestAnimationFrame(draw);
      const at = window.scrollY, moved = at !== y;
      if (!moved && now - drawn < 1000 / RATE - 4) return;
      /* Nothing of it shows at the very top or in front of the river. */
      if (at + h < top * 0.5 || at > end + 140) { y = at; canvas.style.visibility = "hidden"; return; }
      canvas.style.visibility = "";
      if (wet > 0) {
        /* The fog comes back, and what was wiped goes up with the page. */
        const gap = Math.min(100, now - drawn);
        if (moved && y >= 0) { x.globalCompositeOperation = "copy"; x.drawImage(wiped, 0, (y - at) / 6); }
        x.globalCompositeOperation = "destination-out";
        x.fillStyle = `rgba(0,0,0,${gap / 1700})`;
        x.fillRect(0, 0, wiped.width, wiped.height);
        x.globalCompositeOperation = "source-over";
        wet -= gap;
        if (wet <= 0) x.clearRect(0, 0, wiped.width, wiped.height);
      }
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, wiped);
      y = at;
      drawn = now;
      gl.uniform1f(uY, at);
      gl.uniform1f(uT, calm.matches ? 40 : 40 + (now / 1000) % 3600);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    /* The reel's own skyline, which is already out of focus. */
    const sky = new Image();
    let ready = false;
    sky.onload = () => {
      gl.activeTexture(gl.TEXTURE1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sky);
      gl.generateMipmap(gl.TEXTURE_2D);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform2f(uSky, sky.height / sky.width, 1);
      ready = true;
      canvas.dataset.on = "";
      wake();
    };
    sky.src = withBasePath("/reel/sky.webp");
    const wake = () => { if (ready && !frame) frame = requestAnimationFrame(draw); };
    const wipe = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || calm.matches) return;
      const p = { x: e.clientX / 6, y: e.clientY / 6 };
      if (last) {
        for (const [size, ink] of [[13, 0.35], [7, 0.9]]) {
          x.strokeStyle = `rgba(255,255,255,${ink})`;
          x.lineWidth = size;
          x.beginPath();
          x.moveTo(last.x, last.y);
          x.lineTo(p.x, p.y);
          x.stroke();
        }
        wet = 9000;
      }
      last = p;
    };
    const lift = () => { last = null; };

    const size = new ResizeObserver(() => { measure(); wake(); });
    size.observe(document.body);
    measure();
    wake();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", wake, { passive: true });
    window.addEventListener("pointermove", wipe, { passive: true });
    document.addEventListener("pointerleave", lift);
    document.addEventListener("visibilitychange", wake);
    calm.addEventListener("change", wake);
    return () => {
      cancelAnimationFrame(frame);
      sky.onload = null;
      size.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", wake);
      window.removeEventListener("pointermove", wipe);
      document.removeEventListener("pointerleave", lift);
      document.removeEventListener("visibilitychange", wake);
      calm.removeEventListener("change", wake);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, []);

  return <canvas ref={ref} aria-hidden className="glass" />;
}

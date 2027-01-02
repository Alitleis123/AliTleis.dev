// The first texture row is the top of the picture. Flip only when presenting.
export const vertex = `#version 300 es
out vec2 uv;
void main() {
  uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(uv*2.0-1.0, 0, 1);
}`;

export const fragment = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
in vec2 uv;
out vec4 color;
uniform sampler2D src, back, wide;
uniform vec2 frame, clock;
uniform vec4 a, b, c;
uniform float amt;
uniform bool full;
#define aspect (frame/frame.y)
float luma(vec3 v) { return dot(v, vec3(.2126,.7152,.0722)); }
float peak(vec3 v) { return max(max(v.r,v.g),v.b); }
vec3 straight(vec4 v) { return v.rgb/max(v.a,.0001); }
vec3 hue(float h) { return clamp(abs(mod(h/60.+vec3(0,4,2),6.)-3.)-1.,0.,1.); }
vec2 unit(float angle) { return vec2(cos(angle),sin(angle)); }
mat2 turn(float angle) { vec2 d = unit(angle); return mat2(d, -d.y, d.x); }
float hash(vec2 p) {
  vec3 q = fract(p.xyx*vec3(.1031,.1030,.0973));
  q += dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
vec4 sampleAt(vec2 p) {
  if (full) return texture(src,p);
  vec2 edge = clamp(min(p,1.-p)*frame+.5,0.,1.);
  return texture(src,p)*edge.x*edge.y;
}
vec4 light(vec4 v, vec3 glow) {
  vec3 g = 1.-exp(-max(glow,vec3(0)));
  return v + (1.-v)*vec4(g,peak(g));
}
vec4 splitAt(vec2 p, vec2 d) {
  vec4 r = sampleAt(p+d), g = sampleAt(p), blue = sampleAt(p-d);
  return vec4(r.r,g.g,blue.b,max(r.a,max(g.a,blue.a)));
}
`;

function adjust(body: string) {
  return `vec4 v = texture(src,uv);
    vec3 rgb = straight(v);
    ${body}
    color = mix(v,vec4(clamp(rgb,0.,1.)*v.a,v.a),amt);`;
}

const key = `
  vec3 v = straight(pixel);
  float hi = peak(v), chroma = hi - min(min(v.r,v.g),v.b);
  float h = hi == v.r ? v.g-v.b : (hi == v.g ? v.b-v.r : v.r-v.g);
  h = h/max(chroma,.0001) + (hi == v.r ? 0. : (hi == v.g ? 2. : 4.));
  float dist = abs(mod(60.*h-a.x+180.,360.)-180.);
  float mask = (1.-smoothstep(a.y*.53,a.y,dist))*smoothstep(.043,.145,chroma);
  mask *= smoothstep(.12,.54,hi);
  vec3 tint = hue(a.x);
  tint *= tint;
`;

const highlights = `
  vec4 pixel = texture(src,uv);
  float high = peak(straight(pixel));
  color = pixel*smoothstep(a.x-.13,a.x+.13,high);`;

export const shaders: Record<string, string> = {
  place: `
    vec2 p = turn(-a.z)*((uv-a.xy)*frame);
    vec2 edge = clamp(b.xy*.5-abs(p)+.5,0.,1.);
    p.x *= a.w;
    vec2 coord = (p/b.xy+.5)*c.zw+c.xy;
    color = texture(src,coord)*edge.x*edge.y;`,
  present: "color = texture(src,vec2(uv.x,1.-uv.y));",
  opacity: "color = texture(src,uv)*amt;",
  adjust: "color = mix(texture(back,uv),texture(src,uv),amt);",
  blend: `
    vec4 top = texture(src,uv)*amt, bottom = texture(back,uv);
    vec3 s = straight(top), d = straight(bottom);
    vec3 mixed = a.x == 0. ? d*s : (a.x == 1. ?
      mix(2.*d*s,1.-2.*(1.-d)*(1.-s),step(.5,d)) : abs(d-s));
    color = top*(1.-bottom.a) + bottom*(1.-top.a) + vec4(mixed,1.)*top.a*bottom.a;`,

  // Fan a short shutter across each tap of the long one to avoid ghost images.
  motion: `
    vec2 p = (uv-c.xy)*aspect;
    float start = -.5 + (.5 + amt*(hash(gl_FragCoord.xy)-.5))/12.;
    vec2 delta = a.xy + b.xy*start;
    p = turn(a.z+b.z*start)*p*exp(a.w+b.w*start);
    mat2 nextTap = turn(b.z/12.)*exp(b.w/12.);
    vec4 sum = vec4(0);
    for (int i=0; i<12; ++i) {
      sum += sampleAt(c.xy+(p+delta)/aspect);
      p = nextTap*p;
      delta += b.xy/12.;
    }
    color = sum/12.;`,

  highlights,
  select: `
    vec4 pixel = texture(src,uv);
    ${key}
    color = vec4(tint,1.)*pixel.a*mask*(.24+.76*hi);`,
  spread: `
    vec2 d = a.xy/aspect;
    color = (texture(src,uv+d)+texture(src,uv-d)+
      texture(src,uv+vec2(d.x,-d.y))+texture(src,uv+vec2(-d.x,d.y)))*.25;`,
  bloom: `
    vec3 g = texture(back,uv).rgb*.52 + texture(wide,uv).rgb*.96;
    color = light(texture(src,uv),amt*g);`,
  glow: `
    vec4 pixel = texture(src,uv);
    ${key}
    vec3 core = tint*(.35+hi)+vec3(.56)*smoothstep(.68,1.,hi);
    pixel.rgb = mix(pixel.rgb,clamp(core,0.,1.)*pixel.a,mask*amt);
    vec3 g = texture(back,uv).rgb*2.25 + texture(wide,uv).rgb*4.4;
    color = light(pixel,amt*g);`,
  beams: `
    vec2 dir = (a.xy-uv)*a.z*.75;
    vec4 sum = vec4(0);
    float jitter = hash(gl_FragCoord.xy);
    for (int i=0; i<24; ++i) {
      float f = (float(i)+jitter)/24.;
      sum += texture(src,uv+dir*f)*(1.-.72*f);
    }
    color = sum/15.36;`,
  rays: "color = light(texture(src,uv),texture(back,uv).rgb*amt*2.4);",
  flash: `
    vec4 v = texture(src,uv);
    vec3 tint = mix(vec3(1),hue(a.x),a.y);
    color = vec4(min(vec3(v.a), v.rgb*(1.+amt*1.5)+tint*v.a*amt*amt),v.a);`,
  vignette: `
    vec4 v = texture(src,uv);
    float falloff = smoothstep(a.x*.65,1.45,length((uv-.5)*2.));
    color = vec4(v.rgb*(1.-amt*falloff),v.a);`,
  grade: adjust(`
    rgb *= exp2(a.x)*vec3(1.+.26*a.w,1.+.035*a.w,1.-.26*a.w);
    rgb = (rgb-.45)*(1.+a.y)+.45;
    rgb = mix(vec3(luma(rgb)),rgb,1.+a.z);`),
  duo: adjust(`
    float y = luma(rgb);
    vec3 mid = mix(hue(a.x)*.42,hue(a.y),smoothstep(.12,.86,y));
    rgb = mix(mid*min(1.,y*4.),vec3(1.),smoothstep(.58,1.,y));`),
  mono: adjust("rgb = vec3(luma(rgb));"),
  // Halfway to a negative is flat grey, so it crosses that quickly.
  invert: `
    vec4 v = texture(src,uv);
    vec3 rgb = straight(v);
    color = vec4(mix(rgb,1.-rgb,smoothstep(.3,.7,amt))*v.a,v.a);`,
  rgb: "color = splitAt(uv,unit(radians(a.x))*.026*amt/aspect);",
  glitch: `
    vec2 tick = vec2(clock.x, floor(clock.y*24.));
    vec2 pos = uv*aspect/(.016+.11*a.x);
    vec2 block = floor(pos*vec2(.18,1.));
    float band = hash(vec2(0,floor(pos.y*3.))+tick);
    float shift = (hash(block+tick)-.5)*step(.55,hash(block.yx+tick+4.));
    shift += (band-.5)*step(.77,band);
    float dx = amt/aspect.x;
    vec2 d = vec2(dx*a.y*(.016+.1*abs(shift)),0);
    color = splitAt(uv+vec2(shift*dx*.36,0),d);`,
  ink: adjust(`
    vec2 d = .0019/aspect;
    float x = luma(texture(src,uv+vec2(d.x,0)).rgb-texture(src,uv-vec2(d.x,0)).rgb);
    float y = luma(texture(src,uv+vec2(0,d.y)).rgb-texture(src,uv-vec2(0,d.y)).rgb);
    float edge = smoothstep(.075,.23,length(vec2(x,y)));
    float tone = smoothstep(a.x-.1,a.x+.44,luma(rgb));
    vec2 grid = fract(turn(.52)*(uv*aspect)/(.005+.018*a.y))-.5;
    float radius = .53*sqrt(1.-tone);
    float aa = min(.35, .7/(frame.y*(.005+.018*a.y)));
    float paper = smoothstep(radius-aa,radius+aa,length(grid));
    paper = mix(paper,1.,smoothstep(.7,1.,tone))*smoothstep(0.,.24,tone);
    rgb = mix(vec3(.018,.013,.025),vec3(1.,.988,.945),paper*(1.-edge));`),
  film: adjust(`
    vec2 p = uv*aspect*(800./(1.+3.*a.x));
    vec2 tick = vec2(clock.x,floor(clock.y*24.));
    float grain = hash(floor(p)+tick)+hash(floor(p*1.6)+tick)-1.;
    float lines = .5+.5*cos(p.y*3.141593);
    rgb = rgb*(1.-.35*a.y*lines)+.21*grain;`),
  mirror: `
    vec2 n = unit(radians(a.x));
    float d = dot((uv-.5)*aspect,n)-a.y;
    color = mix(texture(src,uv),sampleAt(uv-2.*max(d,0.)*n/aspect),amt);`,
  pixel: `
    vec2 stepSize = (.001+amt*(.012+.085*a.x))/aspect;
    vec2 p = (floor((uv-.5)/stepSize)+.5)*stepSize+.5;
    color = mix(texture(src,uv),texture(src,p),smoothstep(0.,.22,amt));`,
  dip: `
    vec4 v = texture(src,uv);
    color = vec4(v.rgb*(1.-amt),v.a);`,
  slash: `
    float d = uv.x+.28*uv.y-1.28*amt;
    color = mix(texture(src,uv),texture(back,uv)*a.x,smoothstep(-.65/frame.x,.65/frame.x,d));`,
};

import { Color, Mesh, PlaneGeometry, ShaderMaterial, Vector4 } from "three";
import type { Kit } from "../kit";

/** The beats the video covers. scripts/make-reel-footage.py cuts it, with the finished edit on top and the raw footage underneath. */
export const FOOTAGE = { from: 8, to: 32 };

const PLAIN = "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }";
/** Both halves of the video. Video comes in as it is stored, and everything else here is in linear light. */
export const HALVES = /* glsl */ `
  uniform sampler2D uTex;
  vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
  vec3 done(vec2 q){ q = clamp(q, .002, .998); return lin(texture2D(uTex, vec2(q.x, .5 + q.y * .5)).rgb); }
  vec3 raw(vec2 q){ q = clamp(q, .002, .998); return lin(texture2D(uTex, vec2(q.x, q.y * .5)).rgb); }`;

/**
 * One shot, filling the screen and going on past the edges as its own soft
 * light. `uDone` is 0 for the raw footage and 1 for the finished shot. `uHole`
 * is for a shot seen inside another one: how big the opening is, in its own
 * heights, or 0 for all of it. `uLight` is how much light there is in there.
 */
export const wall = (kit: Kit, w: number, h: number) => new Mesh(new PlaneGeometry(w * 3, h * 3), new ShaderMaterial({
  transparent: true,
  uniforms: { uTex: { value: kit.textures.making }, uStill: { value: kit.textures["making-stills"] }, uCell: { value: new Vector4(0, 0.5, 0.5, 0.5) }, uLive: { value: 1 }, uDone: { value: 1 }, uGain: { value: 1 }, uHole: { value: 0 }, uSeen: { value: 1 }, uLight: { value: 1 }, uAround: { value: 0 } },
  vertexShader: PLAIN,
  fragmentShader: /* glsl */ `
    ${HALVES} uniform sampler2D uStill; uniform vec4 uCell; uniform float uLive, uDone, uGain, uHole, uSeen, uLight, uAround; varying vec2 v;
    vec3 pic(vec2 q){
      if (uDone > .5) return uLive > .5 ? done(q) : texture2D(uStill, uCell.xy + clamp(q, .002, .998) * uCell.zw).rgb;
      /* Untouched footage is flatter and a little grey. */
      vec3 c = raw(q); return mix(vec3(dot(c, vec3(.3, .55, .15))), c, .72) * .78;
    }
    void main(){
      vec2 q = .5 + (v - .5) * 3., over = max(abs(q - .5) - .5, 0.); float past = length(over * vec2(1.778, 1.)), a = uSeen; vec3 c;
      if (past <= 0.) c = pic(q);
      /* Seen through a hole, it carries on past its edges. */
      else if (uHole > 0.) c = pic(1. - abs(1. - mod(q, 2.))) * exp(-past * 2.5);
      else {
        if (uAround < .5) discard;
        /* Past the edges it is only the light the picture throws. */
        c = vec3(0.); vec2 e = clamp(q, .06, .94);
        for (int i = 0; i < 9; i++) c += pic(e + (vec2(mod(float(i), 3.), floor(float(i) / 3.)) - 1.) * (.03 + past * .16)) / 9.;
        c *= .8 * exp(-past * 3.8);
      }
      if (uHole > 0.) { float r = length((q - .5) * vec2(1.778, 1.)) / uHole; a *= smoothstep(1., .82, r); c *= mix(1., smoothstep(1., .3, r), smoothstep(1.6, .7, uHole)) * uLight; }
      gl_FragColor = vec4(c * uGain, a);
    }`,
}));

/**
 * What he added to a shot, lifted off it. The finished frame minus the raw one,
 * on two sheets: 0 is the light he put on it, and 1 is the part it is named
 * after. `uShot` is 1 for the green in the eyes, 2 for the word and 3 for the
 * second scene inside the first.
 */
export const layer = (kit: Kit, w: number, h: number, n: number) => {
  const m = new Mesh(new PlaneGeometry(w, h), new ShaderMaterial({
    transparent: true, depthWrite: false, side: 2,
    uniforms: { uTex: { value: kit.textures.making }, uShot: { value: 1 }, uKey: { value: n }, uA: { value: 1 }, uC: { value: new Color("#ffb04a") } },
    vertexShader: PLAIN,
    fragmentShader: /* glsl */ `
      ${HALVES} uniform float uShot, uKey, uA; uniform vec3 uC; varying vec2 v;
      float key(vec2 q){
        vec3 a = done(q), b = raw(q);
        if (uShot < 1.5) return max(smoothstep(.03, .16, a.g - max(a.r, a.b * .9)), smoothstep(.12, .3, min(a.r, a.b)) * smoothstep(.075, .055, abs(q.y - .105)) * smoothstep(.13, .1, abs(q.x - .505)));
        if (uShot < 2.5) return smoothstep(.03, .1, max(abs(a.r - b.r), abs(a.b - b.b))) * smoothstep(.36, .32, q.y) * smoothstep(.06, .1, q.y);
        return smoothstep(1.02, .94, length((q - vec2(.5, .39)) / vec2(.245, .47))) * step(.13, q.y);
      }
      void main(){
        vec3 a = done(v); float k = key(v), on = k;
        if (uKey < .5) {
          /* Read in a few places, so it is a soft light and not the edges of things. */
          float l = 0.;
          for (int i = 0; i < 9; i++) { vec2 q = v + (vec2(mod(float(i), 3.), floor(float(i) / 3.)) - 1.) * vec2(.012, .02); l += max(0., dot(done(q) - raw(q), vec3(.33))) / 9.; }
          on = smoothstep(.015, .16, l) * (1. - k) * .8;
          a = a * .7 + uC * l * .9;
        }
        /* The edge of the sheet it is on. */
        vec2 e = abs(v - .5) * 2., px = fwidth(v) * 2.;
        float rim = max(smoothstep(1. - .0025 - px.x, 1. - .0025, e.x), smoothstep(1. - .0045 - px.y, 1. - .0045, e.y));
        gl_FragColor = vec4(mix(a * mix(1., 1.6, uKey), vec3(1., .86, .7) * .5, rim * (1. - on)), max(on, rim * .5) * uA);
      }`,
  }));
  m.renderOrder = 4 + n;
  return m;
};

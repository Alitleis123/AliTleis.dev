import { Mesh, PlaneGeometry, ShaderMaterial, Vector2 } from "three";
import type { Kit } from "../kit";

/** The beats the video covers. scripts/make-reel-footage.py cuts it, with the finished edit on top and the raw footage underneath. */
export const FOOTAGE = { from: 8, to: 32 };
/** How far a picture is seen past its own edges when it sits in a round hole, in picture heights from its middle. Enough to cover a wide screen. */
export const REACH = 1.4;
const SPAN = REACH * 2.44;

/**
 * One picture from the edit. It can be running or stopped, raw or finished,
 * with a line between the two. Around its edges it carries on as a dim
 * reflection of itself, so it can fill a hole that is not its own shape.
 * `n` is which of the four stopped frames is its own.
 */
export function shot(kit: Kit, n: number, h: number) {
  return new Mesh(new PlaneGeometry(h * SPAN, h * SPAN), new ShaderMaterial({
    transparent: true,
    uniforms: {
      uTex: { value: kit.textures.making }, uStill: { value: kit.textures["making-stills"] }, uCell: { value: new Vector2((n % 2) / 2, n < 2 ? 0.5 : 0) },
      /** 1 while it runs, 0 once it has stopped. */
      uLive: { value: 1 },
      /** How far the line has got. Finished to the left of it, raw to the right. */
      uLine: { value: 1 },
      /** Half the width and height of the hole it is seen through, in picture heights. */
      uHole: { value: new Vector2(REACH, REACH) },
      /** How much of the reflection shows. */
      uRest: { value: 1 }, uA: { value: 1 }, uGain: { value: 1 },
    },
    vertexShader: "varying vec2 p; void main(){ p = (uv - .5) * " + SPAN.toFixed(3) + "; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: /* glsl */ `
      uniform sampler2D uTex, uStill; uniform vec2 uCell, uHole; uniform float uLive, uLine, uRest, uA, uGain; varying vec2 p;
      vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
      void main(){
        vec2 v = p * vec2(9. / 16., 1.) + .5, over = max(abs(v - .5) - .5, 0.) * vec2(16. / 9., 1.);
        float past = length(over);
        if (past > 0. && uRest <= .001) discard;
        vec2 q = clamp(1. - abs(1. - abs(v)), .002, .998);
        vec3 done = uLive > .5 ? lin(texture2D(uTex, vec2(q.x, .5 + q.y * .5)).rgb) : texture2D(uStill, uCell + q * .5).rgb;
        vec3 raw = lin(texture2D(uTex, vec2(q.x, q.y * .5)).rgb);
        float line = uLine * 1.02 - .01;
        /* Untouched footage sits back a little. */
        vec3 c = mix(raw * .82, done, step(v.x, line));
        float d = abs(v.x - line), on = step(.001, uLine) * step(uLine, .999);
        c += vec3(1., .6, .18) * (exp(-d * 420.) * 3.4 + exp(-d * 46.) * .45) * on;
        c *= past > 0. ? .2 * exp(-past * 3.) * uRest : 1.;
        float r = length(p / uHole), a = smoothstep(1., .955, r) * uA;
        if (a < .004) discard;
        /* A dark rim, like the edge of a pupil. */
        gl_FragColor = vec4(c * uGain * mix(1., smoothstep(1., .8, r), .6), a);
      }`,
  }));
}

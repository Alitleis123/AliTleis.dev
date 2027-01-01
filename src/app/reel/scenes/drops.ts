import { DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial, type Vector3 } from "three";
import type { Kit } from "../kit";
import { VIDEO, type Cell } from "./footage";

/** `long` is how much taller than wide it is, and `shot` goes from the city upside down to a picture from his edits. */
export type Drop = { x: number; y: number; z: number; r: number; cell: Cell; long?: number; shot?: number; gain?: number; seen?: number };

/**
 * Drops of water, big enough to look into. Each one is worked out exactly from
 * the line of sight through it, so it stays round however close the camera gets.
 */
export function drops(kit: Kit, max: number) {
  const g = new InstancedBufferGeometry(), q = new PlaneGeometry(2, 2);
  g.index = q.index;
  g.setAttribute("position", q.getAttribute("position"));
  const make = (name: string) => { const a = new InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(DynamicDrawUsage); g.setAttribute(name, a); return a; };
  const at = make("aAt"), cell = make("aCell"), how = make("aHow");
  const mesh = new Mesh(g, new ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTex: { value: kit.textures.making }, uPosts: { value: kit.textures.posts }, uCity: { value: kit.textures.night }, uFocus: { value: 2 }, uSoft: { value: 0.02 }, uLit: { value: 1 }, uAmber: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute vec4 aAt, aCell, aHow; uniform float uFocus, uSoft;
      varying vec3 vW, vC, vS, vSide, vUp; varying vec4 vCell; varying vec3 vHow; varying float vBlur;
      void main(){
        float r = aAt.w, s = aHow.x; vC = aAt.xyz; vS = vec3(r / sqrt(s), r * s, r / sqrt(s)); vCell = aCell; vHow = aHow.yzw;
        vec3 to = cameraPosition - vC; float d = length(to), big = max(vS.x, vS.y); to /= d;
        /* What is nearer or further than the one being looked at goes soft. */
        vBlur = min(1.1, uSoft * abs(1. - d / uFocus) / r);
        vec3 top = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vSide = normalize(cross(top, to)); vUp = cross(to, vSide);
        float reach = big * (1.04 + vBlur) * d / sqrt(max(d * d - big * big, d * d * .05));
        vW = vC + (vSide * position.x + vUp * position.y) * reach;
        gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
        if (d < big * 1.02) gl_Position = vec4(2., 2., 2., 1.);
      }`,
    fragmentShader: /* glsl */ `
      ${VIDEO} uniform sampler2D uCity, uPosts; uniform float uLit, uAmber;
      varying vec3 vW, vC, vS, vSide, vUp; varying vec4 vCell; varying vec3 vHow; varying float vBlur;
      vec3 look(vec2 q){
        vec3 c = vec3(0.);
        if (vHow.x < 1.) c += texture2D(uCity, clamp(.5 - q * vec2(.42, .66), .004, .996)).rgb * 1.5 * (1. - vHow.x);
        if (vHow.x > 0.) c += (vCell.z > .9 ? done(.5 + q * vec2(.5625, 1.) * .74) : texture2D(uPosts, vCell.xy + clamp(.5 + q * vec2(.66, .495), .02, .98) * vCell.zw).rgb * 1.15) * vHow.x;
        return c;
      }
      float pane(vec2 p, vec2 h){ vec2 d = abs(p) - h; return smoothstep(.012, -.012, max(d.x, d.y)); }
      void main(){
        vec3 d = normalize(vW - cameraPosition), o = (cameraPosition - vC) / vS, e = normalize(d / vS), foot = o - e * dot(o, e);
        float b = length(foot), w = max(fwidth(b), vBlur), a = smoothstep(1. + w * .5, 1. - w * .5 - fwidth(b), b);
        if (a <= .002) discard;
        float bb = min(b, .996); foot *= bb / max(b, 1e-4);
        vec3 hit = foot - e * sqrt(1. - bb * bb), n = normalize(hit / vS), to = normalize(cameraPosition - vC);
        vec3 l = normalize(refract(d, n, .75) / vS); float t = (-.25 - dot(hit, to)) / min(dot(l, to), -.05);
        vec3 back = hit + l * t; vec2 q = vec2(dot(back, vSide), dot(back, vUp));
        vec3 c = look(q);
        if (vBlur > .12) { float s = min(.5, vBlur * .5); c = (c + look(q + vec2(s, s * .4)) + look(q + vec2(-s * .4, s)) + look(q + vec2(-s, -s * .4)) + look(q + vec2(s * .4, -s))) / 5.; }
        /* The rim is dark, with a line of light just inside it. */
        float rim = smoothstep(.6, 1., bb); vec2 way = vec2(dot(n, vSide), dot(n, vUp)); way /= max(length(way), 1e-3);
        vec3 spill = look(-way * .45);
        c *= mix(1.12, .1, rim * rim);
        c += spill * smoothstep(.8, .95, bb) * smoothstep(1., .965, bb) * (.35 + .9 * max(0., dot(way, vec2(.6, -.8))));
        vec3 r = reflect(d, n), rr = vec3(dot(r, vSide), dot(r, vUp), dot(r, to));
        float f = .02 + .98 * pow(1. - max(0., dot(n, -d)), 5.);
        c += texture2D(uCity, clamp(vec2(.5 + rr.x * .4, .45 + rr.y * .4), .01, .99)).rgb * f * 1.2 * uAmber;
        /* His window, on the outside of it and again, small, on the far side. */
        if (vBlur < .5) {
          vec2 g = rr.xy / (1. + max(rr.z, -.6)) - vec2(-.44, .46); g = mat2(.97, .24, -.24, .97) * g;
          float win = pane(g, vec2(.085, .125)) * (1. - pane(g, vec2(.006, .2))) * (1. - pane(g - vec2(0., .02), vec2(.2, .006)));
          vec2 g2 = (vec2(dot(foot, vSide), dot(foot, vUp)) - vec2(.52, -.56)) * vec2(1., 1.); g2 = mat2(.8, .6, -.6, .8) * g2;
          c += vec3(1., .8, .56) * (win * 1.5 + pane(g2, vec2(.03, .055)) * .35) * uLit * (1. - vBlur * 2.);
        }
        gl_FragColor = vec4(c * vHow.y, a * vHow.z);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 8;
  mesh.layers.set(1);
  let list: Drop[] = [];
  return Object.assign(mesh, {
    put(d: Drop) { if (list.length < max) list.push(d); },
    /** Hands them over, furthest first. */
    flush(eye: Vector3) {
      const far = new Map(list.map((d) => [d, (d.x - eye.x) ** 2 + (d.y - eye.y) ** 2 + (d.z - eye.z) ** 2]));
      list.sort((a, b) => far.get(b)! - far.get(a)!).forEach((d, i) => {
        at.setXYZW(i, d.x, d.y, d.z, d.r);
        cell.setXYZW(i, ...d.cell);
        how.setXYZW(i, d.long ?? 1, d.shot ?? 1, d.gain ?? 1, d.seen ?? 1);
      });
      g.instanceCount = list.length;
      for (const a of [at, cell, how]) a.needsUpdate = true;
      list = [];
    },
  });
}
export type Drops = ReturnType<typeof drops>;

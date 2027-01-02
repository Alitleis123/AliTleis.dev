import { AdditiveBlending, CylinderGeometry, ExtrudeGeometry, Group, Mesh, MeshStandardMaterial, PlaneGeometry, ShaderMaterial, Shape, ShapeGeometry, Vector2, Vector3, Vector4, type BufferGeometry } from "three";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import type { Kit } from "../kit";
import { BEAT } from "../cuts";
import { FOOTAGE, SECOND, VIDEO } from "./footage";

/** An iPhone, one unit tall, with its real proportions. */
const W = 0.479, D = 0.058, EDGE = 0.014;
/** Its screen, and how many points that is. */
export const SCREEN = { w: 0.444, h: 0.9653 }, PT = { w: 402, h: 874 };
export const FRONT = D / 2 + 0.001;
/** Where the posts are on the profile, in points. scripts/make-reel-profile.py draws it. */
const GRID = { y: 381, w: 133, h: 177, gap: 1.5 };
export const TILES = 9;
export const TILE = { w: (GRID.w / PT.w) * SCREEN.w, h: (GRID.h / PT.h) * SCREEN.h };
const corner = (i: number) => [(i % 3) * (GRID.w + GRID.gap), GRID.y + Math.floor(i / 3) * (GRID.h + GRID.gap)];
/** The middle of a post, from the middle of the phone. */
export const tileAt = (i: number, to = new Vector3()) => { const [x, y] = corner(i); return to.set(((x + GRID.w / 2) / PT.w - 0.5) * SCREEN.w, (0.5 - (y + GRID.h / 2) / PT.h) * SCREEN.h, FRONT); };

/** A rounded rectangle whose corners ease into its sides, the way Apple draws them. */
function plate(w: number, h: number, r: number) {
  const s = new Shape(), x = w / 2, y = h / 2, l = r * 1.28, c = l * 0.36;
  s.moveTo(-x + l, -y).lineTo(x - l, -y).bezierCurveTo(x - c, -y, x, -y + c, x, -y + l).lineTo(x, y - l).bezierCurveTo(x, y - c, x - c, y, x - l, y)
    .lineTo(-x + l, y).bezierCurveTo(-x + c, y, -x, y - c, -x, y - l).lineTo(-x, -y + l).bezierCurveTo(-x, -y + c, -x + c, -y, -x + l, -y);
  return s;
}
const slab = (w: number, h: number, r: number, d: number, edge: number, fine = 7): BufferGeometry => {
  const g = new ExtrudeGeometry(plate(w - edge * 2, h - edge * 2, r - edge), { depth: d - edge * 2, curveSegments: 18, bevelEnabled: true, bevelThickness: edge, bevelSize: edge, bevelSegments: fine });
  g.translate(0, 0, -d / 2 + edge);
  return toCreasedNormals(g, 0.6);
};

export function iphone(kit: Kit) {
  const group = new Group();
  const metal = new MeshStandardMaterial({ color: "#a79c8e", metalness: 1, roughness: 0.3, envMapIntensity: 1.5 }), black = new MeshStandardMaterial({ color: "#030303", roughness: 0.12, metalness: 0 });
  const add = (g: BufferGeometry, m: MeshStandardMaterial, x = 0, y = 0, z = 0) => { const o = new Mesh(g, m); o.position.set(x, y, z); group.add(o); return o; };
  add(slab(W, 1, 0.082, D, EDGE), metal);
  add(new ShapeGeometry(plate(W - 0.016, 0.984, 0.076), 18), black, 0, 0, D / 2 + 0.0003);
  /* The buttons on its sides. */
  for (const [side, y, h] of [[1, 0.14, 0.115], [-1, 0.285, 0.04], [-1, 0.2, 0.075], [-1, 0.105, 0.075]]) add(slab(0.008, h, 0.0039, 0.02, 0.0018, 3), metal, side * (W / 2 + 0.0012), y, 0);
  /* Its back: matte glass, and the cameras on their plateau. */
  const back = add(new ShapeGeometry(plate(W - 0.02, 0.98, 0.074), 18), new MeshStandardMaterial({ color: "#5d564d", roughness: 0.55, metalness: 0.35, envMapIntensity: 0.9 }), 0, 0, -D / 2 - 0.0003);
  back.rotation.y = Math.PI;
  const hump = new Group();
  hump.position.set(0, 0.365, -D / 2);
  hump.rotation.y = Math.PI;
  hump.add(new Mesh(slab(W - 0.05, 0.205, 0.062, 0.036, 0.008, 4), metal));
  const lens = new CylinderGeometry(0.043, 0.045, 0.018, 48).rotateX(Math.PI / 2), eye = new CylinderGeometry(0.035, 0.035, 0.019, 48).rotateX(Math.PI / 2), glass = new MeshStandardMaterial({ color: "#05060c", roughness: 0.04, metalness: 0.6, envMapIntensity: 2.4 });
  for (const [x, y] of [[-0.145, 0.047], [-0.145, -0.047], [-0.058, 0]]) for (const [g, m] of [[lens, metal], [eye, glass]] as const) { const o = new Mesh(g, m); o.position.set(x, y, 0.026); hump.add(o); }
  const lamp = new Mesh(new CylinderGeometry(0.013, 0.013, 0.004, 24).rotateX(Math.PI / 2), new MeshStandardMaterial({ color: "#efe6d2", roughness: 0.5 }));
  lamp.position.set(0.15, 0.05, 0.019);
  hump.add(lamp);
  group.add(hump);

  const flat = new ShapeGeometry(plate(SCREEN.w, SCREEN.h, 0.066), 18);
  const at = flat.getAttribute("position"), uv = flat.getAttribute("uv");
  for (let i = 0; i < at.count; i++) uv.setXY(i, at.getX(i) / SCREEN.w + 0.5, at.getY(i) / SCREEN.h + 0.5);
  const screen = new Mesh(flat, new ShaderMaterial({
    uniforms: { uUI: { value: kit.textures.profile }, uPost: { value: Array.from({ length: TILES }, () => new Vector3()) }, uTop: { value: 0 }, uDim: { value: 0 }, uTap: { value: new Vector3(0, 0, -1) }, uAsk: { value: new Vector2() } },
    vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: /* glsl */ `
      uniform sampler2D uUI; uniform vec3 uPost[${TILES}], uTap; uniform vec2 uAsk; uniform float uTop, uDim; varying vec2 v;
      void main(){
        vec2 p = vec2(v.x, 1. - v.y) * vec2(${PT.w}., ${PT.h}.), size = vec2(${GRID.w}., ${GRID.h}.), step1 = size + ${GRID.gap};
        vec3 c = texture2D(uUI, v).rgb;
        if (p.y > ${GRID.y}. && p.y < 790.) {
          /* Each post is a dark gap until its drop gets here. */
          vec2 g = p - vec2(0., ${GRID.y}.), n = floor(g / step1), q = (g - n * step1) / size; vec3 on = uPost[int(n.y * 3. + n.x + .5)];
          vec2 b = (q - .5) / max(on.x, .001) + .5; vec3 gap = vec3(.007 * uTop);
          if (on.x <= 0. || any(lessThan(b, vec2(0.))) || any(greaterThan(b, vec2(1.)))) c = gap;
          else { vec2 s = (vec2(0., ${GRID.y}.) + n * step1 + b * size) / vec2(${PT.w}., ${PT.h}.); c = textureGrad(uUI, vec2(s.x, 1. - s.y), dFdx(v), dFdy(v)).rgb; }
          c = c * (1. + on.y * 1.6) + vec3(1., .86, .66) * on.y * .28;
          /* The two you can open have a warm edge while the phone is yours to hold. */
          float ask = n.y > .5 ? 0. : n.x < .5 ? uAsk.x : n.x < 1.5 ? uAsk.y : 0.; vec2 e = min(q, 1. - q) * size;
          c = mix(c * (1. + ask * .22), vec3(1.15, .74, .34), min(1., ask) * smoothstep(3.2, 2.2, min(e.x, e.y)));
        } else c *= smoothstep(0., 90., uTop * 980. - (p.y > 780. ? 300. : p.y));
        /* Where a finger touches it. */
        if (uTap.z >= 0.) { float d = length(p - uTap.xy), r = 14. + uTap.z * 190.; c += vec3(.9) * (smoothstep(7., 0., abs(d - r)) * .55 + smoothstep(r, r * .2, d) * .16) * exp(-uTap.z * 5.); }
        c *= 1. - uDim;
        vec2 i = abs(p - vec2(${PT.w / 2}., 32.5)) - vec2(44.5, 0.); c *= smoothstep(-.7, .7, length(vec2(max(i.x, 0.), i.y)) - 18.5);
        gl_FragColor = vec4(c, 1.);
      }`,
  }));
  screen.position.z = D / 2 + 0.0008;
  /* What the glass over all of it reflects. */
  const sheen = new Mesh(flat, new MeshStandardMaterial({ color: "#000000", roughness: 0.06, metalness: 0, envMapIntensity: 1.1, transparent: true, blending: AdditiveBlending, depthWrite: false }));
  sheen.position.z = D / 2 + 0.0012;
  group.add(screen, sheen);
  return Object.assign(group, { sheen, screen, ui: screen.material.uniforms, tap: (i: number, s: number) => { const [x, y] = corner(i); screen.material.uniforms.uTap.value.set(x + GRID.w / 2, y + GRID.h / 2, s); } });
}

export type Phone = ReturnType<typeof iphone>;

/** A post that has been opened. It starts as its cover on the profile, and is the edit itself once it is big. */
export function opened(kit: Kit) {
  const m = new Mesh(new PlaneGeometry(1, 1), new ShaderMaterial({
    uniforms: { uTex: { value: kit.textures.making }, uUI: { value: kit.textures.profile }, uCover: { value: new Vector4() }, uShape: { value: 1 }, uPlay: { value: 0 } },
    vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: /* glsl */ `
      ${VIDEO} uniform sampler2D uUI; uniform vec4 uCover; uniform float uShape, uPlay; varying vec2 v;
      vec2 fill(float whole){ return .5 + (v - .5) * vec2(min(1., uShape / whole), min(1., whole / uShape)); }
      void main(){
        vec3 c = done(fill(16. / 9.));
        if (uPlay < 1.) c = mix(texture2D(uUI, uCover.xy + fill(${(TILE.w / TILE.h).toFixed(5)}) * uCover.zw).rgb, c, uPlay);
        gl_FragColor = vec4(c, 1.);
      }`,
  }));
  const video = kit.textures.making.image as HTMLVideoElement;
  let seen = -1;
  /** Which post it is, how wide and high it is now, and how much of the edit has come in over the cover. */
  const show = (i: number, w: number, h: number, play: number) => {
    const [x, y] = corner(i), u = m.material.uniforms;
    m.scale.set(w, h, 1);
    u.uShape.value = w / h;
    /* While the video looks for its place the last picture stays up, as long as it is from the same edit. Until there is one, the cover does. */
    if (!video.seeking && video.readyState > 1) seen = video.currentTime > (SECOND - FOOTAGE.from) * BEAT - 0.02 ? 1 : 0;
    u.uPlay.value = seen === i ? play : 0;
    u.uCover.value.set(x / PT.w, 1 - (y + GRID.h) / PT.h, GRID.w / PT.w, GRID.h / PT.h);
  };
  return Object.assign(m, { show });
}

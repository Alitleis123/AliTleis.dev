import { Color, Group, Mesh, Object3D, PlaneGeometry, Quaternion, ShaderMaterial, Vector2, Vector3, Vector4 } from "three";
import { beat } from "../cuts";
import { back, facing, fit, hit, into, lerp3, mix, ramp, rise, sign, smooth, speed, type Kit, type Scene } from "../kit";
import { haze } from "../world";
import { FIT } from "./upflow";

const W = 3.3, H = W * 2.5;
/** How much of the page the iPad shows, from the top. The camera starts on exactly that much. */
export const PAGE = 0.3;
/** Four passages on the page, as top and height in page fractions. Each one is a bullet in the panel. */
const LINES: [number, number][] = [[0.4815, 0.0845], [0.6345, 0.0655], [0.756, 0.0495], [0.8193, 0.0825]];
/** The answer comes from the second. */
const PROOF = 1;
/** Where those bullets sit on the panel, as top and height of the half that shows. */
const BULLETS: [number, number][] = [[0.395, 0.185], [0.586, 0.125], [0.716, 0.129], [0.849, 0.129]];
const CARD = 3;
const PAPER = "vec3(.8, .772, .72)";
const PLAIN = "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }";

/** A page that goes on forever. The lines that matter leave it for a short version, and an answer points back to its line. */
export function summary(kit: Kit): Scene {
  const group = new Group();
  const page = new Mesh(new PlaneGeometry(W, H, 1, 160), new ShaderMaterial({
    side: 2,
    uniforms: { uTex: { value: kit.textures.page }, uFold: { value: 0 }, uMark: { value: 0 }, uGone: { value: 0 }, uProof: { value: 0 }, uDim: { value: 0 }, uCrop: { value: new Vector2(0, 1) }, uC: { value: new Color("#ffae3d") }, uLines: { value: LINES.map(([y, h]) => new Vector4(y, h, 0, 0)) } },
    vertexShader: /* glsl */ `
      uniform float uFold; varying vec2 v; varying float vShade;
      void main(){
        v = uv; float H = ${H.toFixed(3)}, n = 12.;
        /* Folds like a concertina and drops into the water. */
        float a = uFold * 1.46, y = uv.y * n, f = fract(y), z = abs(f - .5) * 2.;
        vec3 p = position; float up = (floor(y) + f) / n * H * cos(a);
        p.y = up - H * .5; p.z = (z - .5) * H / n * sin(a) * .9 + sin(uv.y * 2.6) * .28 * (1. - uFold);
        vShade = mix(1., mix(.45, 1.05, step(.5, f)), smoothstep(0., .25, uFold));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTex; uniform float uMark, uGone, uProof, uDim; uniform vec2 uCrop; uniform vec3 uC; uniform vec4 uLines[4]; varying vec2 v; varying float vShade;
      void main(){
        float y = 1. - v.y;
        if (y < uCrop.x || y > uCrop.y) discard;
        vec3 c = texture2D(uTex, v).rgb * ${PAPER} * (1. - uDim);
        for (int i = 0; i < 4; i++) {
          float on = clamp(uMark - float(i), 0., 1.);
          if (i == ${PROOF}) on = max(on, uProof);
          float row = (y - uLines[i].x) / uLines[i].y;
          float inside = step(0., row) * step(row, 1.) * step(.04, v.x) * step(v.x, .96);
          c = mix(c, c * uC * 1.35, inside * step(v.x, on * 1.05) * .95);
          /* What has left the page leaves a gap. */
          if (i != ${PROOF} || uProof <= 0.) c = mix(c, ${PAPER} * .5 * (1. - uDim), inside * step(float(i) + .5, uGone));
        }
        gl_FragColor = vec4(c * vShade * (gl_FrontFacing ? 1. : .5), 1.);
      }`,
  }));
  const strips = LINES.map(([y, h]) => {
    const m = new Mesh(new PlaneGeometry(W * 0.92, h * H), new ShaderMaterial({
      transparent: true, side: 2, uniforms: { uTex: { value: kit.textures.page }, uC: { value: new Color("#ffae3d") }, uRow: { value: new Vector2(y, h) }, uA: { value: 1 } },
      vertexShader: PLAIN,
      fragmentShader: /* glsl */ `
        uniform sampler2D uTex; uniform vec3 uC; uniform vec2 uRow; uniform float uA; varying vec2 v;
        void main(){ gl_FragColor = vec4(texture2D(uTex, vec2(.04 + v.x * .92, 1. - uRow.x - (1. - v.y) * uRow.y)).rgb * ${PAPER} * uC * 1.45, uA); }`,
    }));
    m.renderOrder = 4;
    return m;
  });
  /* The panel, half of it at a time. Bullets show up as their lines land, then it scrolls to the question. */
  const card = new Mesh(new PlaneGeometry(CARD, CARD), new ShaderMaterial({
    side: 2, uniforms: { uTex: { value: kit.textures.chat }, uScroll: { value: 0 }, uShown: { value: 0 }, uTalk: { value: 0 }, uTap: { value: -1 }, uC: { value: new Color("#ffae3d") }, uRows: { value: BULLETS.map(([y, h]) => new Vector4(y / 2, h / 2, 0, 0)) } },
    vertexShader: PLAIN,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTex; uniform float uScroll, uShown, uTalk, uTap; uniform vec3 uC; uniform vec4 uRows[4]; varying vec2 v;
      void main(){
        float y = (1. - v.y) * .5 + uScroll * .5;
        vec3 c = texture2D(uTex, vec2(v.x, 1. - y)).rgb;
        vec3 bare = vec3(.0072, .0072, .0095);
        for (int i = 0; i < 4; i++) {
          float inside = step(uRows[i].x, y) * step(y, uRows[i].x + uRows[i].y);
          float on = clamp(uShown - float(i), 0., 1.);
          c = mix(c, bare, inside * step(on, .001));
          c += uC * inside * .5 * on * (1. - on) * 2.;
        }
        /* The question, the answer, then the source it came from. */
        c = mix(c, bare, step(.58, y) * step(y, .648) * step(uTalk, .001));
        float line = clamp((y - .655) / .2, 0., 1.);
        c = mix(c, bare, step(.655, y) * step(y, .935) * step(uTalk - .3, line * .7));
        vec2 d = vec2((v.x - .2265), (y - .9105) * 2.);
        float r = length(d);
        if (uTap >= 0.) { c = mix(c, uC, smoothstep(.034, .03, r) * exp(-uTap * 1.2) * .75); c += uC * smoothstep(.012, .0, abs(r - .035 - uTap * .16)) * exp(-uTap * 3.5) * 2.; }
        gl_FragColor = vec4(c * 1.45, 1.);
      }`,
  }));
  const top = new Object3D(), ask = new Object3D();
  ask.position.set(0, -CARD * 0.4375, 0.01);
  card.add(ask);
  /* From the source under the answer back to the passage it came from. */
  const thread = new Mesh(new PlaneGeometry(1, 1, 60, 1), new ShaderMaterial({
    transparent: true, side: 2, depthTest: false, uniforms: { uA: { value: new Vector3() }, uB: { value: new Vector3() }, uE: { value: new Vector3() }, uF: { value: new Vector3() }, uP: { value: 0 }, uC: { value: new Color("#ffae3d") } },
    vertexShader: /* glsl */ `
      uniform vec3 uA, uB, uE, uF; varying vec2 v;
      vec3 on(float t){ vec3 c = uA + uE, d = uB + uF; float s = 1. - t; return s*s*s*uA + 3.*s*s*t*c + 3.*s*t*t*d + t*t*t*uB; }
      void main(){ v = uv; vec3 p = on(uv.x), w = normalize(on(min(uv.x + .01, 1.01)) - on(uv.x - .01)); p += vec3(-w.y, w.x, 0.) * (uv.y - .5) * .075; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: "uniform float uP; uniform vec3 uC; varying vec2 v; void main(){ if (v.x > uP) discard; float a = smoothstep(.5, .3, abs(v.y - .5)); gl_FragColor = vec4(uC * (1.5 + 3. * exp(-(uP - v.x) * 14.) * step(uP, .999)), a); }",
  }));
  thread.frustumCulled = false;
  thread.renderOrder = 6;
  const long = kit.letters("Too long", 1), short = kit.letters("tl;dr", 1), source = sign(kit, ["Shows its source"]);
  const glow = haze("#ffd9a0", 14);
  glow.position.set(0, 3, -5);
  group.add(page, card, ...strips, long, short, source, thread, glow);
  const p0 = new Vector3(), p1 = new Vector3(), q1 = new Quaternion();
  const leaves = (i: number) => beat(48.75 + i * 0.5), lands = (i: number) => beat(49.75 + i * 0.5);

  return {
    group,
    jolts: [[51.5, 0.9]],
    shots: [
      { k: 45, view: (u, s, tall, va) => {
        const f = facing(top, W, PAGE * H, FIT, va, 0.94), r = smooth(ramp(u, 0, 0.62));
        const pos = lerp3(f.pos, tall ? [0.4, 1.0, 10.4] : [mix(-1.2, -0.6, u), 1.0, 9.2], r), look = lerp3(f.look, tall ? [0, 3.5, 0] : [-0.7, 3.15, 0], r);
        return { pos, look, roll: Math.sin(r * Math.PI) * 0.08, fov: 0, half: mix(FIT, tall ? 0.62 : 0.44, r), shift: [0, 0.36 * r] };
      } },
      { k: 48.6, join: { how: "move", pre: 0.4, post: 1.1 }, view: (u, s, tall) => { const r = speed(u, 0.5); return { pos: lerp3([tall ? 0.6 : 1.2, 1.5, tall ? 9.4 : 8.6], [tall ? 1.3 : 2.6, 1.8, tall ? 8.9 : 7.7], r), look: tall ? [0, 2.6, 0] : [mix(1.9, 2.1, r), 2.25, 0], fov: tall ? 21 : 36, roll: mix(0.02, -0.01, r) }; } },
      { k: 53, join: { how: "move", pre: 0.35, post: 0.7 }, view: (u, s, tall) => { const r = smooth(ramp(u, 0, 0.6)); return { pos: lerp3([tall ? 1.2 : 3.4, tall ? 2.2 : 1.7, tall ? 8 : 7.9], [tall ? 0.2 : 2.3, tall ? 2.1 : 1.75, tall ? 7.8 : 7.9], r), look: tall ? [0, 2.3, 0] : [mix(2.5, 2.2, r), 2.0, 0], fov: tall ? 21 : 34, roll: 0 }; } },
      /* Down to the box that says "Ask about this page". The next one says what to do. */
      { k: 56.6, join: { how: "move", pre: 0.35, post: 0.5 }, view: (u, s, tall, va) => ({ ...facing(ask, CARD * 1.02, 9, FIT, va, 1), fov: 0, half: FIT, shift: [0, 0] }) },
    ],
    at(t, fx, now, tall) {
      const px = tall ? 0 : 0.9, answered = t > beat(54);
      top.position.set(px, H + 0.12 - (PAGE * H) / 2, 0.1);
      top.rotation.y = -0.16;
      top.updateMatrixWorld();
      const pu = page.material.uniforms;
      const fold = smooth(ramp(t, beat(50.9), beat(51.5)));
      pu.uFold.value = answered ? 0 : fold;
      pu.uMark.value = ramp(t, beat(46.6), beat(48.6)) * 4;
      pu.uGone.value = LINES.filter((_, i) => t > leaves(i)).length;
      /* The page comes back at the passage the answer used. */
      const again = back(ramp(t, beat(54.5), beat(55)), 0.7);
      pu.uProof.value = answered ? ramp(t, beat(55.3), beat(55.7)) : 0;
      pu.uDim.value = answered ? 0.25 : 0;
      if (answered) (pu.uCrop.value as Vector2).set(tall ? 0.6 : 0.5, tall ? 0.735 : 0.86); else (pu.uCrop.value as Vector2).set(0, 1);
      if (answered) { pu.uMark.value = pu.uGone.value = 0; }
      page.visible = answered ? again > 0.01 : fold < 1;
      const line = LINES[PROOF][0] + LINES[PROOF][1] / 2, eye = tall ? 1.15 : 2.35;
      page.position.set(answered ? (tall ? 0 : 0.55) : px, answered ? mix(-6, eye - H / 2 + line * H, again) : H / 2 + 0.12, answered && tall ? 1.2 : 0);
      page.rotation.y = answered ? (tall ? 0 : 0.12) : -0.16;
      page.updateMatrixWorld();

      const s = t - beat(48.7), up = back(ramp(s, 0, 0.55), 1);
      card.visible = s > 0;
      const talk = smooth(ramp(t, beat(52.8), beat(53.35)));
      card.position.set(tall ? 0 : mix(4.1, 3.95, talk), mix(-2.4, tall ? 3.6 : mix(2.4, 2.25, talk), up) + Math.sin(now * 0.9) * 0.02 * (1 - ramp(t, beat(55.8), beat(56.4))), tall ? 0.9 : 0.6);
      card.rotation.y = tall ? 0 : mix(-0.2, -0.12, talk);
      card.updateMatrixWorld();
      const cu = card.material.uniforms;
      cu.uShown.value = LINES.reduce((n, _, i) => n + ramp(t, lands(i) - 0.04, lands(i) + 0.35), 0);
      cu.uScroll.value = talk;
      cu.uTalk.value = ramp(t, beat(53.3), beat(53.31)) * 0.29 + ramp(t, beat(53.5), beat(54.2)) * 0.75;
      cu.uTap.value = t < beat(54.5) ? -1 : t - beat(54.5);

      strips.forEach((m, i) => {
        const [y, h] = LINES[i], [by, bh] = BULLETS[i];
        const u = ramp(t, leaves(i), lands(i)), e = into(u, 2) * 0.35 + smooth(u) * 0.65, lift = Math.sin(u * Math.PI);
        m.visible = u > 0 && t < lands(i) + 0.12;
        p0.set(0, H / 2 - (y + h / 2) * H, 0.06).applyMatrix4(page.matrixWorld);
        p1.set(0.02 * CARD, CARD / 2 - (by + bh / 2) * CARD, 0.05).applyMatrix4(card.matrixWorld);
        card.getWorldQuaternion(q1);
        m.position.lerpVectors(p0, p1, e);
        m.position.z += lift * 1.3;
        m.position.y += lift * 0.5;
        page.getWorldQuaternion(m.quaternion).slerp(q1, e);
        m.rotateX(-lift * 0.35);
        m.rotateZ(lift * (i % 2 ? 0.12 : -0.1));
        m.scale.set(mix(1, (CARD * 0.86) / (W * 0.92), e), mix(1, (bh * CARD) / (h * H), e), 1);
        m.material.uniforms.uA.value = 1 - ramp(t, lands(i) - 0.02, lands(i) + 0.12);
      });

      fit(long, tall ? 3.2 : 4.1);
      fit(short, tall ? 2.6 : 3.3);
      long.position.set(tall ? 0 : -3.3, 0.05, tall ? 2 : 0.8);
      short.position.set(tall ? 0 : 0.6, 0.05, tall ? 2 : 0.7);
      source.stand([tall ? 0 : 1.9, 0, tall ? 2 : 1.3], [tall ? 2.7 : 5], tall);
      rise(long, t - beat(46.2), beat(48.55) - beat(46.2), 0.035);
      rise(short, t - beat(51.35), beat(52.85) - beat(51.35), 0.03);
      source.show(t - beat(54.75), beat(56.35) - beat(54.75), 0.022);
      thread.visible = t > beat(54.8) && t < beat(56.9);
      (thread.material.uniforms.uA.value as Vector3).set(-0.2735 * CARD, CARD * (0.5 - (0.9105 - 0.5) * 2), 0.03).applyMatrix4(card.matrixWorld);
      (thread.material.uniforms.uB.value as Vector3).set(tall ? -0.2 * W : W * 0.465, H / 2 - (tall ? LINES[PROOF][0] : line) * H, 0.12).applyMatrix4(page.matrixWorld);
      (thread.material.uniforms.uE.value as Vector3).set(tall ? 0 : -1.15, tall ? -0.5 : -0.05, 0.3);
      (thread.material.uniforms.uF.value as Vector3).set(tall ? 0 : 0.5, tall ? 0.4 : -0.15, 0.3);
      thread.material.uniforms.uP.value = smooth(ramp(t, beat(54.85), beat(55.3)));
      fx.flash = hit(t, 51.5, 14) * 0.25 + hit(t, 55.3, 9) * 0.1;
      fx.split = hit(t, 48.7, 6) * 0.5 + hit(t, 51.5, 5) * 0.8;
      fx.zoom = hit(t, 51.5, 7) * 0.1;
      fx.sky = 0.7;
      fx.bloom = 0.3;
      fx.env = 0.95;
      fx.turn = 0.6 + (t - beat(45)) * 0.2;
      fx.rays = hit(t, 51.7, 1.8) * 0.4;
      fx.raysAt.set(0.6, 1.2, -0.4);
      fx.rings.push({ x: 0.9, z: 0, age: t - beat(51.4), power: 1.3 }, { x: 4, z: 0.6, age: s, power: 1 }, { x: 0.6, z: 0, age: t - beat(54.6), power: 1 });
      glow.material.uniforms.uP.value = 0.07;
    },
  };
}

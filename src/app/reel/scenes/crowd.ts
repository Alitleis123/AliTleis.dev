import { CapsuleGeometry, Color, CylinderGeometry, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshStandardMaterial, PlaneGeometry, Quaternion, ShaderMaterial, SphereGeometry, Vector3 } from "three";
import { beat, beatOf, kickAt } from "../cuts";
import { fit, hit, lerp3, mix, out, ramp, smooth, type Kit, type Scene, type View } from "../kit";
import { haze } from "../world";
import { VIDEO } from "./footage";
import { FIT, HELD, LAND, RUNS } from "./gallop";
import { FRONT, SCREEN, iphone } from "./iphone";
import { flip } from "./letters";
import { LIFTS, ring } from "./ring";
import { filled, fills } from "./storm";

/** The part of the crowd the camera backs off to, in people. */
const COLS = 144, ROWS = 81;
/** How many more there are on each side, above and below. */
const SIDE = 46, ABOVE = 16, BELOW = 12;
/** The stand goes up this steeply, and the camera ends up square on to it. */
const SLOPE = (50 * Math.PI) / 180, FACE = Math.PI / 2 - SLOPE;
const UP = new Vector3(0, Math.sin(SLOPE), -Math.cos(SLOPE));
/** The glass of one phone. */
const GLASS = { w: 0.8, h: 0.45 };
/** The camera leaves the phone on this beat and has everybody in sight on that one. */
const BACK = [29.7, 32.35];

const f = (x: number) => x.toFixed(4);

function people(kit: Kit) {
  const g = new InstancedBufferGeometry(), q = new PlaneGeometry(1, 1), at: number[] = [], rnd: number[] = [];
  g.index = q.index;
  for (const k of ["position", "uv"]) g.setAttribute(k, q.getAttribute(k));
  let s = 11;
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const x0 = COLS / 2 + SIDE, lo = -BELOW, hi = ROWS + ABOVE;
  for (let y = lo; y < hi; y++) for (let x = -x0; x < x0; x++) {
    const cx = x + 0.5, cy = y - (ROWS - 1) / 2, inside = Math.abs(cx) < COLS / 2 && y >= 0 && y < ROWS;
    if (kit.small && !inside && r() < 0.4) continue;
    at.push(cx, cy);
    rnd.push(r(), r(), r(), r());
  }
  g.setAttribute("aAt", new InstancedBufferAttribute(new Float32Array(at), 2));
  g.setAttribute("aR", new InstancedBufferAttribute(new Float32Array(rnd), 4));
  g.instanceCount = at.length / 2;
  const m = new Mesh(g, new ShaderMaterial({
    side: 2,
    uniforms: {
      uTex: { value: kit.textures.making }, uCuts: { value: kit.textures.cuts },
      uTilt: { value: 0 }, uKick: { value: 0 }, uT: { value: 0 }, uFirst: { value: 1 }, uDark: { value: 0 }, uLit: { value: new Color() }, uCome: { value: 1 },
    },
    vertexShader: /* glsl */ `
      attribute vec2 aAt; attribute vec4 aR;
      uniform float uTilt, uKick, uT, uFirst;
      varying vec2 vL, vG; varying float vD; varying vec4 vR;
      void main(){
        /* A person holding up a phone. */
        vec2 l = vec2(position.x * 1.04, mix(-1.05, .34, position.y + .5));
        vL = l; vR = aR; vG = aAt;
        float yaw = (aR.y - .5) * .5, turn = (aR.z - .5) * .22;
        l = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * l;
        vec3 p = vec3(l.x * cos(yaw), l.y, l.x * sin(yaw));
        p.xy += (vec2(aR.w, aR.x) - .5) * vec2(.16, .2);
        p.y += uKick * .1 * (.4 + aR.y) + sin(uT * 1.7 + aR.x * 40.) * .02;
        vec3 up = vec3(0., cos(uTilt), -sin(uTilt)), out3 = vec3(0., sin(uTilt), cos(uTilt));
        /* The sides of the stand curve round towards you. */
        float over = max(0., abs(aAt.x) - ${COLS / 2}.), bend = over / 58., x = sign(aAt.x) * (min(abs(aAt.x), ${COLS / 2}.) + sin(bend) * 58. + step(.5, over) * 2.);
        vec3 foot = vec3(x, 0., (1. - cos(bend)) * 58.) + aAt.y * vec3(${f(UP.x)}, ${f(UP.y)}, ${f(UP.z)});
        vec4 at = modelMatrix * vec4(foot + vec3(p.x, 0., 0.) + up * p.y + out3 * p.z, 1.);
        vD = length(cameraPosition - at.xyz);
        gl_Position = projectionMatrix * viewMatrix * at;
        if (uFirst > .5 && abs(aAt.x - .5) < .1 && abs(aAt.y) < .1) gl_Position = vec4(2., 2., 2., 1.);
      }`,
    fragmentShader: /* glsl */ `
      ${VIDEO} uniform sampler2D uCuts; uniform vec3 uLit; uniform float uDark, uCome;
      varying vec2 vL, vG; varying float vD; varying vec4 vR;
      float box(vec2 p, vec2 h, float r){ vec2 d = abs(p) - h + r; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r; }
      float limb(vec2 p, vec2 a, vec2 b){ vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0., 1.)); }
      void main(){
        float px = fwidth(vL.y); vec3 c;
        float phone = box(vL, vec2(.43, .255), .045), glass = box(vL, vec2(${f(GLASS.w / 2)}, ${f(GLASS.h / 2)}), .02), far = smoothstep(.02, .075, px), held = step(vR.w, .74);
        vec2 s = vL / vec2(${GLASS.w}, ${GLASS.h}) + .5;
        /* From far away a phone is one patch of light. */
        vec3 on = done(mix(s, .5 + (vR.xy - .5) * .7, step(.3, far))), spill = mix(done(vec2(.5, .45)), vec3(.45, .55, .7), .5);
        if (vR.w > .6) on = texture2D(uCuts, (vec2(floor(vR.x * 3.), floor(vR.y * 2.)) + clamp(s, .02, .98)) / vec2(3., 2.)).rgb;
        on = mix(on, vec3(dot(on, vec3(.33))) * vec3(.8, .95, 1.2), .3 + .3 * far);
        float head = length((vL - vec2(0., -.5)) * vec2(1.08, .92)) - .145, torso = box(vL - vec2(0., -1.06), vec2(.36, .3), .2);
        float arms = held > .5 ? min(limb(vL, vec2(-.32, -.92), vec2(-.41, -.2)), limb(vL, vec2(.32, -.92), vec2(.41, -.2))) - .05 : 1.;
        float who = min(min(head, torso), arms);
        if (held < .5) phone = 1.;
        vec3 body = vec3(.0012, .0016, .0026) + spill * smoothstep(-.03, 0., who) * (who == head ? smoothstep(-.08, .1, vL.y + .5) : .22) * .2;
        c = phone <= 0. ? (glass < 0. ? on : vec3(.002) + spill * .06) : body;
        if (far < 1.) { if (phone > 0. && who > 0.) discard; }
        /* Too small to have edges, so it is a soft light on a dark crowd. */
        vec2 g = vL / vec2(.36, .24);
        float group = .5 + .5 * sin(vG.x * .19 + sin(vG.y * .13) * 2.1) * sin(vG.y * .23 + sin(vG.x * .07) * 1.7), front = exp(-(vG.y + ${(ROWS / 2 + BELOW).toFixed(1)}) * .022);
        vec2 h = (vL - vec2(0., -.48)) / vec2(.2, .17);
        vec3 lot = vec3(.0012, .0016, .0026) + vec3(.02, .034, .07) * exp(-dot(h, h)) * front * (.4 + vR.z);
        lot += on * held * exp(-dot(g, g)) * (.1 + .5 * group * group + 1.5 * pow(vR.y, 9.));
        /* The rest of their phones go off from the middle outwards as the screens grow, and then the light of the ring is on them. */
        float off = smoothstep(0., 14., uDark * 150. - length(vG) - vR.y * 12.), by = exp(-length(vG * vec2(.7, 1.) - vec2(0., 6.)) * .032);
        lot = mix(lot, lot * .1 + uLit * by * (.012 + .12 * exp(-dot(h, h)) * (.3 + vR.z)), off);
        c = mix(c, c * .3 + uLit * by * .05 * smoothstep(-.05, 0., who) * step(who, 0.), off);
        /* It goes dark before it runs out. */
        c = mix(c, lot * smoothstep(0., 16., ${(COLS / 2 + SIDE).toFixed(1)} - abs(vG.x)) * smoothstep(0., 10., ${(ROWS / 2 + ABOVE).toFixed(1)} - vG.y), far);
        /* The air in a big dark place. */
        c = mix(vec3(.004, .007, .014), c, exp(-max(0., vD - 60.) * .0022));
        gl_FragColor = vec4(c * uCome, 1.);
      }`,
  }));
  m.frustumCulled = false;
  return m;
}

/** The phone it turns out to be on, and whoever is holding it. */
function holder(kit: Kit) {
  const group = new Group(), skin = new MeshStandardMaterial({ color: "#3a2419", roughness: 0.55, metalness: 0 }), cloth = new MeshStandardMaterial({ color: "#08090c", roughness: 0.95, metalness: 0 });
  /* On its side, with black at both ends of the edit. */
  const phone = iphone(kit), size = GLASS.h / SCREEN.w;
  phone.scale.setScalar(size);
  phone.rotation.z = Math.PI / 2;
  phone.ui.uDim.value = 1;
  phone.sheen.visible = false;
  const glass = new Mesh(new PlaneGeometry(GLASS.w, GLASS.h), new ShaderMaterial({
    uniforms: { uTex: { value: kit.textures.making }, uShine: { value: 0 } },
    vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: /* glsl */ `
      ${VIDEO} uniform float uShine; varying vec2 v;
      void main(){
        vec3 c = done(v);
        /* A thumb print, which only shows once you can see that it is glass. */
        float smear = smoothstep(.15, 0., length((v - vec2(.86, .24)) * vec2(1.78, 1.))) * (.5 + .5 * sin(length((v - vec2(.88, .22)) * vec2(1.78, 1.)) * 420.));
        c += (smear * .05 + smoothstep(.35, .0, abs(v.x * 1.2 + v.y * .5 - 1.02)) * .025) * uShine;
        gl_FragColor = vec4(c, 1.);
      }`,
  }));
  glass.position.z = FRONT * size + 0.001;
  const hands = new Group();
  hands.scale.x = 1.14;
  group.add(phone, glass, hands);
  const thumbs: Group[] = [];
  const up = new Vector3(0, 1, 0), q = new Quaternion();
  const bone = (a: Vector3, b: Vector3, r: number, m = skin) => { const d = b.clone().sub(a), c = new Mesh(new CapsuleGeometry(r, d.length(), 8, 18), m); c.position.copy(a).add(b).multiplyScalar(0.5); c.quaternion.copy(q.setFromUnitVectors(up, d.normalize())); return c; };
  for (const s of [-1, 1]) {
    const thumb = new Group(), v = (x: number, y: number, z: number) => new Vector3(x * s, y, z);
    thumb.add(bone(v(0.52, -0.21, 0.02), v(0.44, -0.12, 0.052), 0.047), bone(v(0.44, -0.12, 0.052), v(0.365, -0.055, 0.046), 0.041));
    const nail = new Mesh(new SphereGeometry(1, 16, 10), new MeshStandardMaterial({ color: "#a37a66", roughness: 0.3 }));
    nail.scale.set(0.026, 0.034, 0.012);
    nail.position.copy(v(0.352, -0.042, 0.083));
    nail.rotation.z = s * 0.86;
    thumb.add(nail);
    thumbs.push(thumb);
    hands.add(thumb);
    for (let i = 0; i < 4; i++) hands.add(bone(v(0.55, -0.2 + i * 0.105, -0.05), v(0.462, -0.185 + i * 0.1, -0.012), 0.036));
    hands.add(bone(v(0.54, -0.2, -0.02), v(0.52, -0.3, 0.06), 0.075), bone(v(0.52, -0.34, 0.07), v(0.4, -0.86, 0.5), 0.082, cloth), bone(v(0.4, -0.86, 0.5), v(0.3, -0.92, 0.62), 0.12, cloth));
  }
  const head = new Mesh(new SphereGeometry(0.19, 28, 20), new MeshStandardMaterial({ color: "#0b0807", roughness: 0.9 })), back = new Mesh(new CylinderGeometry(0.2, 0.34, 0.7, 24), cloth);
  head.scale.set(0.9, 1.12, 1);
  head.position.set(0, -0.62, 0.62);
  back.position.set(0, -1.2, 0.66);
  back.scale.z = 0.6;
  hands.add(head, back);
  return Object.assign(group, { glass, thumbs, hands });
}

/**
 * The edit is on somebody's phone, and that is one phone in a crowd. Then the
 * phones come out of it in one long ribbon and close up into the ring on the stage.
 */
export function crowd(kit: Kit): Scene {
  const group = new Group(), all = people(kit), hand = holder(kit), show = ring(kit, UP);
  group.add(all, hand, show.group);
  /* The light from the stage, down in front of them. */
  const stage = [["#3a62b8", 210, 0, -38, 44, 0.34], ["#8fb0ff", 90, 0, -36, 48, 0.2]].map(([c, size, x, y, z, p]) => { const m = haze(c as string, size as number); m.position.set(x as number, y as number, z as number); m.scale.y = 0.36; m.renderOrder = 6; m.userData.p = p; m.rotation.x = -FACE; group.add(m); return m; });
  const board = new Group(), views = kit.letters("3.2M views", 1), blue = new Color("#7fb2e6"), gold = new Color("#ffb04a");
  board.rotation.x = -FACE;
  board.add(views);
  group.add(board);

  const dir = new Vector3(), eye = new Vector3(), look = new Vector3();
  const whole = (tall: boolean, va: number) => Math.max((ROWS * 1.0) / 0.64, (COLS * (tall ? 0.74 : 1.12)) / va) / (2 * (tall ? 0.52 : 0.42));
  const away = (k: number) => -3 * Math.sin((k - 32) * 0.5) * ramp(k, 32.4, 33.5), back = (k: number, tall: boolean, va: number, go: number) => { const near = filled(GLASS.w, GLASS.h, va); return near * Math.pow(whole(tall, va) / near, go) * (1 + 0.05 * ramp(k, 32.3, 36)); };
  const shot = (k: number, tall: boolean, va: number): View => {
    const e = smooth(ramp(k, BACK[0], BACK[1])), go = mix(e, Math.pow(e, 1.7), 0.7);
    const d = back(k, tall, va, go) + FRONT * (GLASS.h / SCREEN.w);
    const lift = mix(0.02, FACE, smooth(ramp(go, 0.08, 0.95))), az = away(k) * (Math.PI / 180);
    dir.set(0, Math.sin(lift), Math.cos(lift)).multiplyScalar(Math.cos(az)).add(eye.set(Math.sin(az), 0, 0)).normalize();
    look.set(0.5 * (1 - smooth(ramp(go, 0.4, 0.8))), 0, 0);
    eye.copy(dir).multiplyScalar(d).add(look);
    return { pos: eye.toArray(), look: look.toArray(), up: lerp3([0, 1, 0], UP.toArray(), smooth(ramp(k, 32, 33))), fov: 0, half: mix(FIT, tall ? 0.52 : 0.42, smooth(ramp(go, 0, 0.3))), near: Math.max(0.02, d * 0.04), shift: [0, 0.2 * smooth(ramp(go, 0.1, 0.7))] };
  };
  const goes = { az: (away(33) - away(32.99)) * 100, d: Math.log(back(33, false, 1, 1) / back(32.99, false, 1, 1)) * 100 };
  const see = (k: number, tall: boolean, va: number) => (k < 33 ? shot(k, tall, va) : show.view(k, tall, va, { k: 33, look: [0, 0, 0], el: (FACE * 180) / Math.PI, az: away(33), d: back(33, tall, va, 1) }, goes));
  return {
    group,
    jolts: [[30, 0.5], [LAND, 0.8], [RUNS, 1.1]],
    shots: [{ k: 26, view: (u, s, tall, va) => see(beatOf(beat(26) + s), tall, va) }],
    at(t, fx, now, tall, va) {
      const k = beatOf(t), here = see(k, tall, va);
      hand.visible = k < 32.6;
      hand.position.set(0.5, 0, 0);
      /* The thumbs come in from the edges on 30. Until then nothing says it is a phone. */
      const hold = out(ramp(k, 29.75, 30.25), 2.4);
      hand.thumbs.forEach((m, i) => m.position.set((i ? 1 : -1) * 0.24 * (1 - hold), -0.1 * (1 - hold), 0.02 * (1 - hold)));
      hand.hands.position.y = -0.9 * (1 - fills(va)) * (1 - out(ramp(k, 29.7, 30.5), 2.4));
      hand.rotation.z = Math.sin(now * 0.8) * 0.006 * ramp(k, BACK[0], 30.5);
      hand.glass.material.uniforms.uShine.value = smooth(ramp(k, 29.7, 30.6));

      const u = all.material.uniforms, level = Math.atan2(here.pos[1] - here.look[1], Math.hypot(here.pos[0] - here.look[0], here.pos[2] - here.look[2]));
      u.uT.value = now;
      u.uCome.value = smooth(ramp(k, BACK[0], 30.6));
      all.visible = k > BACK[0];
      u.uTilt.value = k < 33 ? mix(0.02, FACE, smooth(ramp(k, 31, BACK[1]))) : level;
      u.uFirst.value = k < 32.6 ? 1 : 0;
      u.uKick.value = kickAt(t);
      u.uDark.value = ramp(k, LIFTS + 0.45, 34);
      u.uLit.value.copy(blue).lerp(gold, smooth(ramp(k, HELD, HELD + 0.4)) * (1 - ramp(k, 38.6, RUNS)) * 0.8).multiplyScalar(smooth(ramp(k, 33.3, LAND)) * (1 + 1.2 * hit(t, RUNS, 4)) * (1 - 0.6 * smooth(ramp(k, 41.2, 42.4))));
      show.set(t, tall, va, here.pos, u.uLit.value);

      fit(views, COLS * 0.56);
      views.position.set(0, -ROWS * 0.5 + (tall ? 3 : 4), 12);
      flip(views, t - beat(31.7), beat(32.55) - beat(31.7));

      const lights = smooth(ramp(k, 31, 32.2)) * (1 - smooth(ramp(k, 32.9, 33.9)));
      stage.forEach((m) => { m.visible = lights > 0; m.material.uniforms.uP.value = (m.userData.p as number) * lights * (0.85 + 0.25 * kickAt(t)); });
      const off = ramp(k, BACK[0], 30.4);
      fx.water = 0;
      fx.sky = 0;
      fx.rain = 0;
      fx.env = 0.55;
      fx.turn = 2.4;
      fx.clean = (1 - off) * fills(va);
      fx.blur = mix(0.3, 0.22, ramp(k, 30, 31));
      fx.bloom = mix(0.03, 0.34, off) + 0.16 * ramp(k, 31, 32) - 0.16 * ramp(k, 33, 34);
      fx.flash = hit(t, RUNS, 9) * 0.14;
      fx.split = hit(t, LAND, 5) * 0.5 + hit(t, RUNS, 5) * 0.8;
    },
  };
}

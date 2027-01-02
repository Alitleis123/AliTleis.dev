import {
  Color, Euler, ImageBitmapLoader, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, PerspectiveCamera, Quaternion, SRGBColorSpace, Scene as World, Texture, TextureLoader, Vector3, Vector4, VideoTexture, WebGLRenderer,
  type Group, type MeshStandardMaterial, type Object3D,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { BEAT, END, beat, beatOf } from "./cuts";
import { Rain, River, lights, skyline } from "./world";
import { Post } from "./post";
import { clamp, letterLook, mix, typeSetter, type Fx, type Join, type Kit, type Scene, type Shot } from "./kit";
import { SCENES } from "./scenes";
import { FOOTAGE } from "./scenes/footage";
import type { Hold } from "./scenes/hold";
import { loose } from "./scenes/storm";

const SHUTTER = 1 / 30;
const UP = new Vector3(0, 1, 0);
/** Where something from one chapter turns up in the one before it. */
const HANDOVERS = [7.2, 55.2];
/** The beats that take the longest to draw, and how many milliseconds they may take before the picture gets fewer pixels. */
const HEAVY = [3.1, 10.5, 65, 80], SLOW = 15;
/** How many things are put on the graphics card at once. The page behind has to keep moving while it happens. */
const BATCH = 24;
const pause = () => new Promise((r) => setTimeout(r, 0));
const NIGHT = new Color("#030202"), BLACK = new Color(0, 0, 0), DEEP = new Color("#070504"), air = new Color();
/** A camera, boiled down to what two of them need to be mixed. */
type Pose = { pos: Vector3; turn: Quaternion; half: number; sx: number; sy: number; near: number };

/** Footage that follows the reel's clock. */
export class Clip {
  el: HTMLVideoElement;
  tex: VideoTexture;
  private want = false;
  /** Some phones won't play anything by themselves, to save power. There it is moved along by hand. */
  private stuck = false;
  /** How much faster or slower it is going to get back in step. */
  private chase = 0;
  constructor(private src: string) {
    const el = document.createElement("video");
    el.muted = el.playsInline = true;
    el.preload = "auto";
    el.crossOrigin = "anonymous";
    this.el = el;
    this.tex = new VideoTexture(el);
    this.tex.colorSpace = SRGBColorSpace;
    this.tex.minFilter = LinearFilter;
    this.tex.generateMipmaps = false;
  }
  /**
   * It is the biggest download there is and nobody sees it for the first few seconds, so it waits for the rest. Its first
   * picture goes to the graphics card as soon as it is there, because starting the decoder takes longer than a frame.
   */
  fetch(renderer: WebGLRenderer) {
    this.el.addEventListener("loadeddata", () => { if (this.el.src) { this.tex.needsUpdate = true; renderer.initTexture(this.tex); } }, { once: true });
    this.el.src = this.src;
  }
  /**
   * `at` is where the clip should be. While the reel plays, so does the clip. A jump would show, so when the two are apart
   * it goes a touch faster or slower, at one speed until it is there, because every change of speed can cost a picture.
   * Scrolling by hand goes both ways and at any speed, so there it is put in place.
   */
  run(on: boolean, at: number, playing: boolean) {
    const el = this.el, go = on && playing && !this.stuck;
    /* The browser can pause it too, and so does getting to the end. */
    if (go !== this.want || (go && el.paused && !el.ended && !el.error)) {
      this.want = go;
      if (go) this.play();
      else el.pause();
    }
    if (el.readyState < 1 || el.seeking) return;
    if (!on) { if (at < 0 && el.currentTime > 0.05) el.currentTime = 0; return; }
    const off = clamp(at, 0, el.duration - 0.05) - el.currentTime;
    if (!go) { if (Math.abs(off) > 0.01) el.currentTime += off; return; }
    if (Math.abs(off) > 0.3) { el.currentTime += off; this.chase = 0; }
    else if (this.chase ? off * this.chase > 0 : Math.abs(off) < 0.03) return;
    else this.chase = this.chase ? 0 : clamp(off, -0.12, 0.12);
    if (el.playbackRate !== 1 + this.chase) el.playbackRate = 1 + this.chase;
  }
  /** Phones only let a video start from a tap, so every clip gets started on the first one. */
  wake() { this.stuck = false; this.play(); }
  rest() { this.want = false; if (!this.el.paused) this.el.pause(); }
  private play() { this.el.play().then(() => { if (!this.want) this.el.pause(); }, (e: DOMException) => { if (e.name === "NotAllowedError") this.stuck = true; }); }
}

/** The hole the reel is seen through: where its middle is, from -1 to 1, and how wide, in screen heights. */
export type Door = { at: [number, number]; r: number };
export type Tick = { t: number; rate: number; now: number; dt: number; lean: [number, number]; beat: number; door?: Door };

export class Reel {
  private renderer: WebGLRenderer;
  private world = new World();
  camera = new PerspectiveCamera(30, 1, 0.05, 1200);
  private post: Post;
  private river = new River();
  private rain: Rain;
  private sky?: Mesh;
  private scenes: (Scene | undefined)[] = [];
  private kit: Kit = { small: false, models: {}, textures: {}, letters: () => { throw new Error("letters are not ready"); }, shared: new Map() };
  private clips: Record<string, Clip> = {};
  private before = new Matrix4();
  private view = new Matrix4();
  private eye = new PerspectiveCamera(30, 1, 0.05, 1200);
  private w = 1;
  private h = 1;
  private dead = false;
  private built = false;
  private small: boolean;
  private cuts: { shot: Shot; scene: Scene; from: number; to: number }[] = [];
  private jolts: [number, number][] = [];
  private rig = new PerspectiveCamera();
  private shake = new Quaternion();
  private fx: Fx = { flash: 0, zoom: 0, split: 0, rays: 0, raysAt: new Vector3(), bloom: 0.5, dark: 0, rain: 1, sky: 1, env: 1, turn: 0, swell: 1, fog: 0, blur: 1, water: 1, gloss: 1, wood: 0, tint: 1, wet: 1, clean: 0, hole: new Vector4(), rings: [] };
  /** Pixels drawn for each one on the page. Drops when a machine can't keep up. */
  scale = 1;
  /** The most it can have without dropping frames, going by how long the heaviest moments took while it loaded. */
  best = 1;
  progress = 0;
  /** Somebody is waiting for it, so it loads as fast as it can and the page behind may stutter. */
  hurry = false;

  constructor(canvas: HTMLCanvasElement, private base: string, small: boolean) {
    this.small = this.kit.small = small;
    this.renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" });
    this.renderer.autoClear = false;
    this.renderer.setClearColor(new Color("#030202"), 1);
    this.renderer.info.autoReset = true;
    /* Asking a shader how it went makes the page wait for everything the graphics card still has to do. */
    this.renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
    this.post = new Post(this.renderer, 4);
    this.rain = new Rain(small ? 1300 : 3000);
    this.world.add(this.river.mesh, this.rain.mesh);
    /* Things on layer 1 are never near the water, so its mirror leaves them out. */
    this.camera.layers.enable(1);
  }

  /** Fetches everything the reel needs, then builds each chapter and warms up its shaders. Building is work for the page too, so it waits until `free`. */
  async load(free?: Promise<void>) {
    const { base } = this;
    const steps = 18;
    let done = 0;
    const tick = <T,>(p: Promise<T>) => p.then((v) => { this.progress = ++done / steps; return v; });
    const pictures = new TextureLoader();
    /* Chrome decodes a picture all over again when it goes to the graphics card, with the page waiting. One that comes ready made only has to be copied. */
    const bitmaps = "userAgentData" in navigator ? new ImageBitmapLoader().setOptions({ imageOrientation: "flipY", premultiplyAlpha: "none", colorSpaceConversion: "none" }) : undefined;
    const copied = (b: ImageBitmap) => Object.assign(new Texture(b), { flipY: false, onUpdate: () => b.close(), needsUpdate: true });
    const picture = (name: string, src: string, plain = false) => tick((bitmaps && !plain ? bitmaps.loadAsync(`${base}${src}`).then(copied) : pictures.loadAsync(`${base}${src}`)).then((t) => {
      t.colorSpace = SRGBColorSpace;
      t.minFilter = LinearMipmapLinearFilter;
      t.anisotropy = 8;
      this.kit.textures[name] = t;
      return t;
    }));
    const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const model = (name: string) => tick(gltf.loadAsync(`${base}/reel/${name}.glb`).then((g) => { this.kit.models[name] = g.scene; }));
    const clip = (name: string, src: string) => { const c = new Clip(`${base}${src}`); this.clips[name] = c; this.kit.textures[name] = c.tex; };
    clip("making", `/reel/making${this.small ? "-s" : ""}.mp4`);
    const [face, sky] = await Promise.all([
      tick(fetch(`${base}/reel/serif.json`).then((r) => r.json())),
      picture("sky", "/reel/sky.webp", true),
      picture("gallop", "/reel/gallop.webp"),
      picture("drawing", "/reel/drawing.webp"),
      picture("source", "/reel/source.webp"),
      picture("cuts", "/reel/cuts.webp"),
      picture("posts", "/reel/posts.webp"),
      picture("profile", "/reel/profile.webp"),
      picture("night", "/reel/night.webp"),
      picture("ink", "/reel/ink.webp"),
      picture("desk", "/reel/desk.webp"),
      picture("host", "/projects/em-host.webp"),
      picture("tasks", "/reel/clawtrate.webp"),
      picture("bots", "/reel/bots.webp", true),
      ...["headphones", "key", "ipad", "monitor"].map(model),
    ] as [Promise<Parameters<typeof typeSetter>[0]>, Promise<Texture>, ...Promise<unknown>[]]);
    if (this.dead) return;
    Object.values(this.clips).forEach((c) => c.fetch(this.renderer));
    await free;
    if (this.dead) return;
    /* Two of them are only ever drawn from, never put on anything. */
    for (const [name, t] of Object.entries(this.kit.textures)) {
      if (name === "sky" || name === "bots" || t instanceof VideoTexture) continue;
      this.renderer.initTexture(t);
      await this.caughtUp();
      if (this.dead) return;
    }
    this.kit.letters = typeSetter(face, letterLook());
    this.sky = skyline(sky);
    this.world.add(this.sky);
    this.world.environment = lights(this.renderer, sky);
    for (let i = 0; i < SCENES.length; i++) {
      await pause();
      if (this.dead) return;
      const scene = SCENES[i](this.kit);
      this.scenes[i] = scene;
      this.world.add(scene.group);
      await this.warm(scene);
      if (this.dead) return;
    }
    this.cuts = this.scenes.flatMap((scene) => scene!.shots.map((shot) => ({ shot, scene: scene!, from: beat(shot.k), to: 0 })));
    this.cuts.forEach((c, i) => { c.to = this.cuts[i + 1]?.from ?? END; });
    this.jolts = this.scenes.flatMap((scene) => scene!.jolts ?? []);
    /* The world itself never moves, so only the chapter that is on has to be worked out for each frame. */
    this.world.matrixWorldAutoUpdate = false;
    await this.rehearse();
    this.progress = 1;
    this.built = !this.dead;
  }

  /** Waits for the graphics card to finish what it has been given, without holding up the page. */
  private async caughtUp() {
    const gl = this.renderer.getContext() as WebGL2RenderingContext, mark = this.hurry ? null : gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    do await pause(); while (mark && !this.hurry && !this.dead && gl.clientWaitSync(mark, 0, 0) === gl.TIMEOUT_EXPIRED);
    if (mark && !this.dead) gl.deleteSync(mark);
  }

  /**
   * Gets one chapter onto the graphics card before anybody sees it: its shaders, then everything in it drawn once, a few
   * pixels wide. A shader comes out different for each kind of target, so both are done with the ones the reel draws into.
   */
  private async warm(scene: Scene) {
    const { renderer, world, camera } = this, shown: (() => void)[] = [], things: Object3D[] = [];
    this.scenes.forEach((s) => { if (s) s.group.visible = s === scene; });
    this.river.mesh.visible = this.rain.mesh.visible = this.sky!.visible = true;
    scene.group.traverse((o) => {
      const { visible, frustumCulled } = o;
      o.visible = true;
      o.frustumCulled = false;
      shown.push(() => { o.visible = visible; o.frustumCulled = frustumCulled; });
      if (o instanceof Mesh) things.push(o);
    });
    /* With a small viewport alone, every batch would still clear and resolve all of both pictures. */
    this.river.size(8, 8);
    this.post.size(8, 8);
    renderer.setRenderTarget(this.post.rt);
    await renderer.compileAsync(world, camera).catch(() => {});
    /* One thing can hold another, so they are hidden by layer. */
    const layers = things.map((o) => o.layers.mask);
    things.forEach((o) => { o.layers.mask = 0; });
    for (let i = 0; i < things.length && !this.dead; i += BATCH) {
      for (let j = i; j < Math.min(i + BATCH, things.length); j++) things[j].layers.mask = layers[j];
      this.river.reflect(renderer, world, camera);
      renderer.setRenderTarget(this.post.rt);
      renderer.render(world, camera);
      for (let j = i; j < Math.min(i + BATCH, things.length); j++) things[j].layers.mask = 0;
      await this.caughtUp();
    }
    things.forEach((o, i) => { o.layers.mask = layers[i]; });
    renderer.setRenderTarget(null);
    shown.forEach((back) => back());
    scene.group.visible = false;
  }

  /** Plays the start of every shot, tiny and unseen. Some things move from one chapter into the next, so they are only all in place once it runs. */
  private async rehearse() {
    const { scale, renderer } = this, draw = (k: number) => this.draw({ t: beat(k), rate: 1, now: 0, dt: 0, lean: [0, 0], beat: 0 });
    this.size(this.w, this.h, 64 / Math.max(this.w, this.h));
    for (const k of [...HANDOVERS, ...this.cuts.map((c) => c.shot.k + 0.1)]) {
      draw(k);
      await pause();
      if (this.dead) return;
    }
    await this.caughtUp();
    if (this.dead) return;
    this.size(this.w, this.h, scale);
    /* The heaviest moments, timed at full size. A machine that can't hold them starts with fewer pixels, which shows a lot less than stuttering until it gets there. */
    const gl = renderer.getContext(), px = new Uint8Array(4), time = (k: number) => { const s = performance.now(); draw(k); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - s; };
    let worst = 0;
    for (const k of HEAVY) {
      let best = time(k);
      for (let i = 0; i < 4 && best > 9 && (!i || best < 60); i++) { await pause(); if (this.dead) return; best = Math.min(best, time(k)); }
      worst = Math.max(worst, best);
    }
    if (worst > SLOW) this.size(this.w, this.h, this.best = clamp(scale * Math.sqrt(SLOW / worst), 0.45, 1));
    draw(1);
    renderer.setRenderTarget(null);
  }

  /** Downloads finishing is not enough. The scenes have to exist before a frame can be drawn. */
  get ready() { return this.built; }
  /** The phone in "My edits", for anybody who wants to pick it up. */
  get grip() { return this.ready ? (this.kit.shared.get("grip") as Hold) : undefined; }
  wake() { Object.values(this.clips).forEach((c) => c.wake()); }
  /** For when nobody can see it. */
  rest() { Object.values(this.clips).forEach((c) => c.rest()); }

  size(w: number, h: number, scale = this.scale) {
    this.w = w;
    this.h = h;
    this.scale = scale;
    const W = Math.max(2, Math.round(w * this.scale)), H = Math.max(2, Math.round(h * this.scale));
    /* Setting it clears it, even when nothing changed. */
    const { domElement: el } = this.renderer;
    if (el.width !== W || el.height !== H) this.renderer.setSize(W, H, false);
    /* They stay tiny while the chapters are being built. */
    if (!this.cuts.length) return;
    this.post.size(W, H);
    const k = this.small ? 0.4 : 0.55;
    this.river.size(W * k, H * k);
  }

  /** Where the camera would be for one shot on its own. */
  private stand(i: number, t: number, lean: [number, number]): Pose {
    const { shot, from, to } = this.cuts[i];
    const va = this.w / this.h, tall = va < 0.95;
    const v = shot.view(clamp((t - from) / (to - from)), t - from, tall, va);
    /* The bottom quarter belongs to the words, so the middle of a shot sits a little above the middle of the screen. */
    const [sx, sy] = v.shift ?? [0, 0.2];
    /* Written for a wide screen. Narrower ones widen the lens so the same things stay in frame. */
    const half = v.half ?? Math.tan((v.fov * Math.PI) / 360) * (v.shift ? 1 : 1.16) * Math.max(1, Math.pow(1.72 / va, tall ? 0.72 : 0.9));
    const o = this.rig;
    o.position.set(...v.pos);
    const look = new Vector3(...v.look), reach = Math.min(12, o.position.distanceTo(look));
    o.up.set(...(v.up ?? [0, 1, 0]));
    o.lookAt(look);
    o.translateX(lean[0] * reach * 0.045);
    o.translateY(-lean[1] * reach * 0.03);
    o.lookAt(look);
    if (v.roll) o.rotateZ(v.roll);
    return { pos: o.position.clone(), turn: o.quaternion.clone(), half, sx, sy, near: v.near ?? 0.05 };
  }

  private blend(a: Pose, b: Pose, w: number, arc?: [number, number, number]): Pose {
    const pos = a.pos.lerp(b.pos, w);
    if (arc) pos.addScaledVector(new Vector3(...arc), Math.sin(w * Math.PI));
    return { pos, turn: a.turn.slerp(b.turn, w), half: a.half * Math.pow(b.half / a.half, w), sx: mix(a.sx, b.sx, w), sy: mix(a.sy, b.sy, w), near: Math.min(a.near, b.near) };
  }

  /** Pushes a pose along a seam. `e` runs from 0 to 1 on the way out and from -1 to 0 on the way in. */
  private carry(p: Pose, j: Join & { how: "seam" }, e: number, len: number): Pose {
    const o = this.rig, k = (e * len) / 3;
    o.position.copy(p.pos);
    o.quaternion.copy(p.turn);
    if (j.yaw) o.rotateOnWorldAxis(UP, -j.yaw * k);
    if (j.pitch) o.rotateX(j.pitch * k);
    if (j.roll) o.rotateZ(j.roll * k);
    if (j.push) o.translateZ(-j.push * k);
    o.position.y += (j.rise ?? 0) * k;
    return { ...p, pos: o.position.clone(), turn: o.quaternion.clone(), half: p.half * Math.exp(-(j.zoom ?? 0) * k) };
  }

  private cutAt(t: number) { return Math.max(0, this.cuts.findLastIndex((c) => t >= c.from)); }

  /** The camera at any moment, joins included. */
  private pose(t: number, lean: [number, number]): Pose {
    const i = this.cutAt(t), here = this.cuts[i], next = this.cuts[i + 1];
    let p = this.stand(i, t, lean);
    const into = here.shot.join, onto = next?.shot.join;
    if (into) {
      const y = (t - here.from) / (into.post * BEAT), rest = Math.pow(1 - clamp(y), 3);
      if (y < 1 && into.how === "move" && i > 0) p = this.blend(this.stand(i - 1, t, lean), p, 1 - (into.post / (into.pre + into.post)) * rest, into.arc);
      else if (y < 1 && into.how === "seam") p = this.carry(p, into, -rest, into.post);
    }
    if (onto) {
      const x = 1 - (next.from - t) / (onto.pre * BEAT), gone = Math.pow(clamp(x), 3);
      if (x > 0 && onto.how === "move") p = this.blend(p, this.stand(i + 1, t, lean), (onto.pre / (onto.pre + onto.post)) * gone, onto.arc);
      else if (x > 0 && onto.how === "seam") p = this.carry(p, onto, gone, onto.pre);
    }
    for (const [k, power] of this.jolts) {
      const s = t - beat(k);
      if (s < 0 || s > 0.7) continue;
      const a = power * Math.exp(-s * 7) * 0.012;
      p.turn.multiply(this.shake.setFromEuler(new Euler(Math.sin(s * 71) * a, Math.sin(s * 53 + 1) * a, Math.sin(s * 43) * a * 0.8)));
    }
    return p;
  }

  private aim(cam: PerspectiveCamera, p: Pose, door?: Door) {
    cam.aspect = this.w / this.h;
    cam.fov = (Math.atan(p.half) * 360) / Math.PI;
    cam.near = p.near;
    cam.position.copy(p.pos);
    if (this.fx.water > 0) cam.position.y = Math.max(cam.position.y, 0.1);
    cam.quaternion.copy(p.turn);
    cam.updateProjectionMatrix();
    cam.projectionMatrix.elements[8] = -p.sx - (door?.at[0] ?? 0);
    cam.projectionMatrix.elements[9] = -p.sy - (door?.at[1] ?? 0);
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    cam.updateMatrixWorld();
  }

  render(tick: Tick) { if (this.ready && !this.dead) this.draw(tick); }

  /** Draws one frame of the reel. Everything but the rain and the footage depends on `t` alone. */
  private draw({ t, rate, now, dt, lean, beat: thump, door }: Tick) {
    const { scene } = this.cuts[this.cutAt(t)];
    const tall = this.w / this.h < 0.95;
    this.scenes.forEach((s) => { s!.group.visible = s === scene; });
    const fx = this.fx;
    Object.assign(fx, { flash: 0, zoom: 0, split: 0, rays: 0, bloom: 0.5, dark: 0, rain: 1, sky: 1, env: 1, turn: 0, swell: 1, fog: 0, blur: 1, water: 1, gloss: 1, wood: 0, tint: 1, wet: 1, clean: 0 });
    fx.hole.set(0, 0, 0, 0);
    fx.rings.length = 0;
    fx.raysAt.set(0, 2, 0);
    const grip = this.kit.shared.get("grip") as Hold | undefined;
    grip?.offer(loose(beatOf(t)), rate === 1);
    grip?.step(dt);
    scene.at(t, fx, now, tall, this.w / this.h);

    this.aim(this.camera, this.pose(t, lean), door);
    /* Blur needs to know where the camera just was. Right after a change of place that was somewhere else, so it looks ahead instead. */
    const open = SHUTTER * fx.blur * Math.min(rate, 5), here = this.cuts[this.cutAt(t)];
    const other = t - open < here.from && here.shot.join?.how !== "move" ? t + open : t - open;
    this.aim(this.eye, this.pose(other, lean), door);
    this.before.copy(this.eye.projectionMatrix).multiply(this.eye.matrixWorldInverse);

    if (this.built) this.clips.making.run(t > beat(FOOTAGE.from) && t < beat(FOOTAGE.to), t - beat(FOOTAGE.from), rate === 1);

    const sky = this.sky!;
    sky.position.x = this.camera.position.x;
    sky.position.z = this.camera.position.z;
    (sky.material as unknown as { color: Color }).color.setScalar(fx.sky * 0.5);
    this.world.environmentIntensity = fx.env * (1 + thump * 0.18);
    this.world.environmentRotation.y = fx.turn;
    this.rain.step(dt, fx.rain, fx.wet);
    const water = this.river.mesh.material.uniforms;
    water.uT.value = (water.uT.value + dt * mix(0.05, 1, clamp(fx.rain * fx.wet))) % 600;
    water.uRain.value = clamp(fx.rain * fx.wet);
    water.uSwell.value = fx.swell * (1 + thump * 0.5);
    this.river.rings.forEach((r, i) => { const s = fx.rings[i]; if (s && s.age >= 0) r.set(s.x, s.z, s.age, s.power); else r.set(0, 0, 0, 0); });
    this.river.mesh.position.set(this.camera.position.x, 0, this.camera.position.z);
    for (const o of [this.river.mesh, this.rain.mesh, sky, scene.group]) o.updateMatrixWorld();

    (water.uTint.value as Color).copy(DEEP).multiplyScalar(fx.tint);
    water.uGloss.value = fx.gloss;
    water.uWood.value = fx.wood;
    (water.uHole.value as Vector4).copy(fx.hole);
    sky.visible = fx.sky > 0;
    this.renderer.setClearColor(fx.water > 0 ? air.copy(NIGHT).multiplyScalar(fx.tint) : BLACK, 1);
    this.rain.mesh.visible = false;
    if (fx.water > 0) this.river.reflect(this.renderer, this.world, this.camera);
    this.river.mesh.visible = fx.water > 0;
    this.rain.mesh.visible = fx.rain > 0 && fx.wet > 0;
    this.post.render(this.world, this.camera, this.before, fx, now, door && this.hole(door));
  }

  /** The part of the picture that shows through the hole, in pixels from the bottom left, with room for its blur. */
  private hole({ at, r }: Door): [number, number, number, number] | undefined {
    const W = Math.round(this.w * this.scale), H = Math.round(this.h * this.scale), reach = (r * 1.12 + 0.03) * H;
    const x = (at[0] * 0.5 + 0.5) * W, y = (at[1] * 0.5 + 0.5) * H;
    const x0 = Math.max(0, Math.floor(x - reach)), y0 = Math.max(0, Math.floor(y - reach)), x1 = Math.min(W, Math.ceil(x + reach)), y1 = Math.min(H, Math.ceil(y + reach));
    return x1 - x0 < 2 || y1 - y0 < 2 || (x1 - x0 >= W && y1 - y0 >= H) ? undefined : [x0, y0, x1 - x0, y1 - y0];
  }

  dispose() {
    this.dead = true;
    Object.values(this.clips).forEach((c) => { c.el.pause(); c.el.removeAttribute("src"); c.el.load(); c.tex.dispose(); });
    this.world.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.geometry.dispose();
      for (const m of [o.material].flat() as MeshStandardMaterial[]) m.dispose();
    });
    Object.values(this.kit.textures).forEach((x) => x.dispose());
    this.river.dispose();
    this.post.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
export type { Group };

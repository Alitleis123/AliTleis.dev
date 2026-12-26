import {
  Color, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, PerspectiveCamera, SRGBColorSpace, Scene as World, TextureLoader, Vector3, VideoTexture, WebGLRenderer,
  type Group, type MeshStandardMaterial, type Texture,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { CHAPTERS, beat, chapterAt } from "./cuts";
import { Rain, River, lights, skyline } from "./world";
import { Post } from "./post";
import { clamp, letterLook, mix, typeSetter, type Fx, type Kit, type Scene, type Shot, type View } from "./kit";
import { SCENES } from "./scenes";

const SHUTTER = 1 / 34;

/** Footage. It follows the reel's clock when the reel is running and loops on its own when it is not. */
export class Clip {
  el: HTMLVideoElement;
  tex: VideoTexture;
  private want = false;
  constructor(src: string) {
    const el = document.createElement("video");
    el.muted = el.loop = el.playsInline = true;
    el.preload = "auto";
    el.crossOrigin = "anonymous";
    el.src = src;
    this.el = el;
    this.tex = new VideoTexture(el);
    this.tex.colorSpace = SRGBColorSpace;
    this.tex.minFilter = LinearFilter;
    this.tex.generateMipmaps = false;
  }
  /** `at` is where the clip should be. `inside` keeps it within one shot while the reel waits. */
  run(on: boolean, at?: number, rate = 1, inside?: [number, number]) {
    const el = this.el;
    if (on !== this.want) {
      this.want = on;
      if (on) void el.play().catch(() => {});
      else el.pause();
    }
    if (!on || at === undefined || el.readyState < 1 || el.seeking) return;
    if (rate > 0.02) { if (Math.abs(el.currentTime - at) > 0.16) el.currentTime = clamp(at, 0, el.duration - 0.05); }
    else if (inside && (el.currentTime < inside[0] - 0.05 || el.currentTime > inside[1])) el.currentTime = inside[0];
  }
  /** Phones only let a video start from a tap, so every clip gets started on the first one. */
  wake() { void this.el.play().then(() => { if (!this.want) this.el.pause(); }).catch(() => {}); }
}

export type Tick = { t: number; rate: number; now: number; dt: number; lean: [number, number]; beat: number };

export class Reel {
  private renderer: WebGLRenderer;
  private world = new World();
  private camera = new PerspectiveCamera(30, 1, 0.05, 140);
  private post: Post;
  private river = new River();
  private rain: Rain;
  private sky?: Mesh;
  private scenes: (Scene | undefined)[] = [];
  private kit: Kit = { models: {}, textures: {}, letters: () => { throw new Error("letters are not ready"); } };
  private clips: Record<string, Clip> = {};
  private before = new Matrix4();
  private view = new Matrix4();
  private eye = new PerspectiveCamera(30, 1, 0.05, 140);
  private w = 1;
  private h = 1;
  private dead = false;
  private small: boolean;
  private fx: Fx = { flash: 0, zoom: 0, split: 0, rays: 0, raysAt: new Vector3(), bloom: 0.5, dark: 0, rain: 1, sky: 1, env: 1, turn: 0, swell: 1, fog: 0, rings: [] };
  /** Pixels drawn for each one on the page. Drops when a machine can't keep up. */
  scale = 1;
  progress = 0;

  constructor(canvas: HTMLCanvasElement, private base: string, small: boolean) {
    this.small = small;
    this.renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" });
    this.renderer.autoClear = false;
    this.renderer.setClearColor(new Color("#030202"), 1);
    this.renderer.info.autoReset = true;
    this.post = new Post(this.renderer, 4);
    this.rain = new Rain(small ? 1300 : 3000);
    this.world.add(this.river.mesh, this.rain.mesh);
  }

  /** Fetches everything the reel needs, then builds each chapter and warms up its shaders. */
  async load() {
    const { base } = this;
    const steps = 15;
    let done = 0;
    const tick = <T,>(p: Promise<T>) => p.then((v) => { this.progress = ++done / steps; return v; });
    const pictures = new TextureLoader();
    const picture = (name: string, src: string) => tick(pictures.loadAsync(`${base}${src}`).then((t) => {
      t.colorSpace = SRGBColorSpace;
      t.minFilter = LinearMipmapLinearFilter;
      t.anisotropy = 8;
      this.kit.textures[name] = t;
      return t;
    }));
    const gltf = new GLTFLoader();
    const model = (name: string) => tick(gltf.loadAsync(`${base}/reel/${name}.glb`).then((g) => { this.kit.models[name] = g.scene; }));
    const clip = (name: string, src: string) => { const c = new Clip(`${base}${src}`); this.clips[name] = c; this.kit.textures[name] = c.tex; };
    clip("cut", "/reel/cut.mp4");
    clip("wall", "/reel/wall.mp4");
    const [face, sky] = await Promise.all([
      tick(fetch(`${base}/reel/serif.json`).then((r) => r.json())),
      picture("sky", "/reel/sky.webp"),
      picture("cels", "/reel/cels.webp"),
      picture("page", "/reel/page.webp"),
      picture("panel", "/reel/panel.webp"),
      picture("desk", "/reel/desk.webp"),
      picture("host", "/projects/em-host.webp"),
      picture("tasks", "/projects/clawtrate-tasks.webp"),
      picture("studio", "/projects/sideband-hero.webp"),
      picture("agents", "/projects/top-choice-dashboard.webp"),
      ...["headphones", "key", "ipad", "monitor"].map(model),
    ] as [Promise<Parameters<typeof typeSetter>[0]>, Promise<Texture>, ...Promise<unknown>[]]);
    if (this.dead) return;
    this.kit.letters = typeSetter(face, letterLook());
    this.sky = skyline(sky);
    this.world.add(this.sky);
    this.world.environment = lights(this.renderer, sky);
    for (let i = 0; i < SCENES.length; i++) {
      await new Promise((r) => setTimeout(r, 0));
      if (this.dead) return;
      const scene = SCENES[i](this.kit);
      this.scenes[i] = scene;
      this.world.add(scene.group);
      const seen = this.scenes.map((s) => s!.group.visible);
      this.scenes.forEach((s) => { s!.group.visible = s === scene; });
      const hidden: { visible: boolean }[] = [];
      scene.group.traverse((o) => { if (!o.visible) { o.visible = true; hidden.push(o); } });
      await this.renderer.compileAsync(this.world, this.camera).catch(() => {});
      hidden.forEach((o) => { o.visible = false; });
      this.scenes.forEach((s, k) => { s!.group.visible = seen[k]; });
      this.scenes[i]!.group.visible = false;
    }
    Object.values(this.kit.textures).forEach((t) => { if (!(t instanceof VideoTexture)) this.renderer.initTexture(t); });
    this.progress = 1;
  }

  get ready() { return this.progress === 1; }
  wake() { Object.values(this.clips).forEach((c) => c.wake()); }

  size(w: number, h: number) {
    this.w = w;
    this.h = h;
    const W = Math.max(2, Math.round(w * this.scale)), H = Math.max(2, Math.round(h * this.scale));
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(W, H, false);
    this.post.size(W, H);
    const k = this.small ? 0.4 : 0.55;
    this.river.size(W * k, H * k);
  }

  private shotAt(scene: Scene, t: number): [Shot, number, number] {
    const i = Math.max(0, scene.shots.findLastIndex((s) => t >= beat(s.k)));
    const c = CHAPTERS[this.scenes.indexOf(scene)];
    return [scene.shots[i], beat(scene.shots[i].k), scene.shots[i + 1] ? beat(scene.shots[i + 1].k) : c.to];
  }

  private aim(cam: PerspectiveCamera, v: View, lean: [number, number]) {
    const va = this.w / this.h, tall = va < 0.95;
    cam.aspect = va;
    /* Written for a wide screen. Narrower ones widen the lens so the same things stay in frame. */
    /* The bottom quarter belongs to the words, so most shots are framed a little wide and pushed up. */
    const [sx, sy] = v.shift ?? [0, 0.36];
    const half = Math.tan((v.fov * Math.PI) / 360) * (v.shift ? 1 : 1.16);
    const want = half * Math.max(1, Math.pow(1.72 / va, tall ? 0.72 : 0.9));
    cam.fov = (Math.atan(want) * 360) / Math.PI;
    cam.near = v.near ?? 0.05;
    cam.position.set(...v.pos);
    const look = new Vector3(...v.look);
    const reach = cam.position.distanceTo(look);
    cam.up.set(0, 1, 0);
    cam.lookAt(look);
    cam.translateX(lean[0] * reach * 0.045);
    cam.translateY(-lean[1] * reach * 0.03);
    cam.position.y = Math.max(cam.position.y, 0.1);
    cam.lookAt(look);
    if (v.roll) cam.rotateZ(v.roll);
    cam.updateProjectionMatrix();
    cam.projectionMatrix.elements[8] = -sx;
    cam.projectionMatrix.elements[9] = -sy;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    cam.updateMatrixWorld();
  }

  /** Draws one frame of the reel. Everything but the rain and the footage depends on `t` alone. */
  render({ t, rate, now, dt, lean, beat: thump }: Tick) {
    if (!this.ready || this.dead) return;
    const n = chapterAt(t), scene = this.scenes[n]!;
    const tall = this.w / this.h < 0.95;
    this.scenes.forEach((s) => { s!.group.visible = s === scene; });
    const fx = this.fx;
    Object.assign(fx, { flash: 0, zoom: 0, split: 0, rays: 0, bloom: 0.5, dark: 0, rain: 1, sky: 1, env: 1, turn: 0, swell: 1, fog: 0 });
    fx.rings.length = 0;
    fx.raysAt.set(0, 2, 0);
    scene.at(t, fx, now, tall);

    const [shot, from, to] = this.shotAt(scene, t);
    const u = clamp((t - from) / (to - from));
    this.aim(this.camera, shot.view(u, t - from, tall), lean);
    const back = Math.max(from, t - SHUTTER * Math.min(rate, 5));
    this.aim(this.eye, shot.view(clamp((back - from) / (to - from)), back - from, tall), lean);
    this.before.copy(this.eye.projectionMatrix).multiply(this.eye.matrixWorldInverse);

    const uses = (name: string) => scene.group.userData[name] as boolean | undefined;
    const cut = CHAPTERS[1].from;
    const local = t - cut;
    const steps = [0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((k) => beat(k) - beat(0));
    if (n === 1) {
      const i = Math.max(0, steps.findLastIndex((s) => local >= s));
      this.clips.cut.run(true, local, rate, [steps[i] + 0.06, (steps[i + 1] ?? 8.38) - 0.05]);
    } else this.clips.cut.run(!!uses("cut"));
    this.clips.wall.run(!!uses("wall"));

    const sky = this.sky!;
    sky.position.x = this.camera.position.x;
    sky.position.z = this.camera.position.z;
    (sky.material as unknown as { color: Color }).color.setScalar(fx.sky * 0.5);
    this.world.environmentIntensity = fx.env * (1 + thump * 0.18);
    this.world.environmentRotation.y = fx.turn;
    this.rain.step(dt, fx.rain);
    const water = this.river.mesh.material.uniforms;
    water.uT.value = (water.uT.value + dt * mix(0.05, 1, clamp(fx.rain))) % 600;
    water.uRain.value = clamp(fx.rain);
    water.uSwell.value = fx.swell * (1 + thump * 0.5);
    this.river.rings.forEach((r, i) => { const s = fx.rings[i]; if (s && s.age >= 0) r.set(s.x, s.z, s.age, s.power); else r.set(0, 0, 0, 0); });
    this.river.mesh.position.set(this.camera.position.x, 0, this.camera.position.z);
    this.river.mesh.updateMatrixWorld();

    this.rain.mesh.visible = false;
    this.river.reflect(this.renderer, this.world, this.camera);
    this.rain.mesh.visible = true;
    this.post.render(this.world, this.camera, this.before, fx, now);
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

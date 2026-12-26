import { FRAG, VERT } from "./shaders";

/** Everything the page tells the picture about one frame. */
export type Frame = {
  /** Seconds since the page opened. Held still for visitors who ask for less motion. */
  time: number;
  calm: number;
  pointer: [number, number];
  beat: number;
  bob: number;
  wave: Float32Array;
  lampA: number;
  lampB: number;
  /** Each scene's own clock, in screen heights scrolled since it was pinned. */
  layers: { scene: number; clock: number; alpha: number }[];
  /** How much of the monitor shows the video rather than the reflection. */
  screen: number;
  lit: number;
};

type Cam = { V: [number, number]; O: [number, number]; C: [number, number, number]; h: number };
type Tex = { tex: WebGLTexture; ready: boolean };
type Prog = { p: WebGLProgram; parts: WebGLShader[]; ok: boolean; u: (name: string) => WebGLUniformLocation | null };

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ramp = (x: number, a: number, b: number) => clamp((x - a) / (b - a));
const ease = (x: number) => x * x * (3 - 2 * x);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Width over height of each picture, and how deep its depth map runs. */
const ASPECT = [2400 / 1092, 2.4, 2400 / 1193, 2400 / 1193, 2400 / 1193];
const DEPTH = [0.75, 0.42, 1.25, 2.5, 0.8];
/** The monitor in the desk picture, as left, top, width, height. */
const MONITOR = [0.5505, 0.2398, 0.2985, 0.392];
const MONITOR_NEAR = 0.57;
const ALI = 2.1;
const GLASS = 1.22;

const FILES: string[][] = [
  ["window.webp", "window-d.webp", "ali.webp"],
  ["desk.webp", "desk-d.webp", "glass.webp"],
  ["city.webp", "city-d.webp", "city-l.webp"],
  ["street.webp", "street-d.webp"],
  ["lamp.webp", "lamp-d.webp"],
];

/** A camera that puts `target` mid-screen on the layer at 1/m, showing `vis` of its height. */
function look(V: [number, number], h: number, m: number, target: [number, number], vis: number): Cam {
  const cz = 1 - 1 / m + vis / (h * m);
  return { V, O: [0, 0], C: [V[0] + (target[0] - V[0]) / m, V[1] + (target[1] - V[1]) / m, cz], h };
}

/** The part of the window that is on screen before anything moves, as centre and height. */
export function windowView(va: number) {
  const A = ASPECT[0];
  if (va < 0.9) {
    const h = 1.56;
    return { x: (0.82 - 0.5) * A, y: 0.5 - h / 2, h };
  }
  const h = Math.min(0.97, (A * 0.97) / va);
  return { x: Math.min((0.6 - 0.5) * A, A / 2 - (va * h) / 2 - 0.02), y: 0.5 - h / 2 - 0.004, h };
}

/** The bare glass between the window frame and Ali's hair, as fractions of the screen. */
export function glassSpan(va: number) {
  const v = windowView(va);
  const x = (u: number) => ((u - 0.5) * ASPECT[0] - v.x) / (v.h * va) + 0.5;
  return [Math.max(0.055, x(0.262)), x(0.722)];
}

function camera(scene: number, t: number, va: number, still: boolean): Cam {
  const A = ASPECT[scene];
  const tall = va < 0.9;
  if (still) t = Math.min(t, 0);
  const cover = (k: number) => Math.min(k, (A * k) / va);

  if (scene === 0) {
    const v = windowView(va);
    const V: [number, number] = [v.x, v.y];
    const go = ramp(t, 0.15, 1.75);
    const e = go * go * (1.6 - 0.6 * go);
    const vis = v.h * Math.pow(0.1, e);
    const w = (1 - vis / v.h) / 0.9;
    return look(V, v.h, ALI, [mix(v.x, (0.815 - 0.5) * A, w), mix(v.y, 0.17, w)], vis);
  }
  if (scene === 1) {
    const m = 1 + DEPTH[1] * MONITOR_NEAR;
    const [mx, my, mw, mh] = MONITOR;
    const M: [number, number] = [(mx + mw / 2 - 0.5) * A, my + mh / 2 - 0.5];
    const h = tall ? 1.72 : cover(0.95);
    const V: [number, number] = tall ? [M[0], M[1] + 0.12] : [Math.min(M[0] - 0.1, A / 2 - (va * h) / 2 - 0.02), -0.02];
    const full = Math.min(mh, (mw * A) / va) * 0.985;
    const push = (e: number) => {
      const vis = h * Math.pow(full / h, e);
      const w = (1 - vis / h) / (1 - full / h);
      return { vis, x: mix(V[0], M[0], w), y: mix(V[1], M[1], w) };
    };
    if (t < 3) {
      const p = push(ease(ramp(t, 0.35, 1.15)));
      return look(V, h, m, [p.x, p.y], p.vis);
    }
    /* Back out of the screen, then across the desk and out of the window. */
    const p = push(1 - ease(ramp(t, 6.2, 7.0)));
    const out = ease(ramp(t, 6.7, 7.9));
    const over: [number, number] = [(0.33 - 0.5) * A, -0.1];
    return look(V, h, m, [mix(p.x, over[0], out), mix(p.y, over[1], out)], p.vis * Math.pow(0.3, out));
  }
  if (scene === 2) {
    /* In over the rooftops, then down towards the avenue. */
    const V: [number, number] = [(0.62 - 0.5) * A, -0.12];
    const h = cover(0.94);
    const cx = tall ? (0.79 - 0.5) * A : clamp(-0.095 * A, -A / 2 + (va * h) / 2, A / 2 - (va * h) / 2);
    const fly = clamp(ramp(t, -0.9, 3.2));
    const dive = ease(ramp(t, 2.2, 3.2));
    return { V, O: [cx - V[0], 0.02 + 0.12], C: [V[0] - dive * 0.04, V[1] + 0.03 * (1 - fly) + dive * 0.04, 1 - fly * 0.16 - dive * 0.24], h };
  }
  if (scene === 3) {
    /* The road bends away at this point, so it is what the walk heads for. */
    const V: [number, number] = [(0.755 - 0.5) * A, 0.585 - 0.5];
    const h = cover(0.95);
    const cx = tall ? (0.62 - 0.5) * A : A / 2 - (va * h) / 2 - 0.02;
    /* A few steps between one job and the next, then a pause to read. */
    const legs = [0.95, 1.9, 2.85].map((at) => ease(ramp(t, at - 0.34, at + 0.2)));
    const last = ease(ramp(t, 3.7, 5));
    const walk = 0.02 * ramp(t, -0.6, 4) + 0.125 * legs[0] + 0.07 * legs[1] + 0.06 * legs[2] + 0.12 * last;
    const step = legs.reduce((n, leg) => n + Math.sin(leg * Math.PI * 6) * Math.sin(leg * Math.PI), 0) * 0.0022;
    return { V, O: [cx - V[0], -V[1]], C: [V[0], V[1] + step, 1 - walk], h };
  }
  const h = cover(0.96);
  const V: [number, number] = [tall ? (0.27 - 0.5) * A : Math.max(-0.5 * A + (va * h) / 2 + 0.03, -0.1 * A), 0];
  const e = ease(ramp(t, -1, 0.35));
  return look(V, h, 1.45, [V[0], V[1]], h * mix(0.72, 1, e));
}

/** Where the lamp's shade ends up on screen, as fractions, so it can be pressed. */
export function lampBox(va: number) {
  const { V, h } = camera(4, 1, va, false);
  const A = ASPECT[4];
  const x = (u: number) => ((u - 0.5) * A - V[0]) / (h * va) + 0.5;
  const y = (v: number) => (v - 0.5 - V[1]) / h + 0.5;
  const left = Math.max(0, x(0.17));
  return { left, top: 0, width: x(0.34) - left, height: y(0.3) };
}

export class Night {
  private gl: WebGL2RenderingContext;
  private progs: (Prog | null)[] = [null, null, null, null, null];
  private tex = new Map<string, Tex>();
  private pending = new Set<string>();
  private blank: WebGLTexture;
  private video: Tex | null = null;
  private wipe: Tex;
  private name: Tex;
  private rect = [0, 0, 1, 1];
  private cast = [0.5, 0.3, 0.14];
  private probe: CanvasRenderingContext2D | null;
  private probeAt = 0;
  private dead = false;
  private before: Frame | null = null;
  private parallel: { COMPLETION_STATUS_KHR: number } | null;
  scale = 1;

  constructor(private canvas: HTMLCanvasElement, private base: string, private onReady: (scene: number) => void) {
    const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, depth: false, powerPreference: "high-performance" });
    if (!gl) throw new Error("no webgl2");
    this.gl = gl;
    this.parallel = gl.getExtension("KHR_parallel_shader_compile");
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.blank = this.make().tex;
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
    this.wipe = this.make();
    this.name = this.make();
    const small = document.createElement("canvas");
    small.width = small.height = 4;
    this.probe = small.getContext("2d", { willReadFrequently: true });
  }

  private make(): Tex {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return { tex, ready: false };
  }

  private program(scene: number): Prog {
    const had = this.progs[scene];
    if (had) return had;
    const gl = this.gl;
    const p = gl.createProgram();
    const parts: WebGLShader[] = [];
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG[scene]]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(p, s);
      parts.push(s);
    }
    gl.bindAttribLocation(p, 0, "a");
    gl.linkProgram(p);
    const seen = new Map<string, WebGLUniformLocation | null>();
    const prog: Prog = {
      p,
      parts,
      ok: false,
      u: (n: string) => {
        if (!seen.has(n)) seen.set(n, gl.getUniformLocation(p, n));
        return seen.get(n)!;
      },
    };
    return (this.progs[scene] = prog);
  }

  /** Fetches a scene's pictures once. Safe to call every frame. */
  async load(scene: number) {
    const files = FILES[scene];
    if (!files) return;
    const need = files.filter((f) => !this.tex.has(f) && !this.pending.has(f));
    if (!need.length) return;
    need.forEach((f) => this.pending.add(f));
    this.program(scene);
    try {
      const images = await Promise.all(need.map(async (f) => {
        const img = new Image();
        img.src = `${this.base}/night/${f}`;
        await img.decode();
        return img;
      }));
      if (this.dead) return;
      const gl = this.gl;
      images.forEach((img, i) => {
        const f = need[i];
        const t = this.make();
        const mirror = !/ali|glass/.test(f);
        if (mirror) {
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
        }
        gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, f === "ali.webp");
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        if (f === "city-l.webp") {
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        } else if (!f.endsWith("-d.webp")) {
          gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        }
        t.ready = true;
        this.tex.set(f, t);
      });
    } catch {
      need.forEach((f) => this.pending.delete(f));
    }
  }

  ready(scene: number) {
    if (!FILES[scene].every((f) => this.tex.get(f)?.ready)) return false;
    const prog = this.program(scene);
    if (prog.ok) return true;
    /* Asking a program how it went makes the page wait for it, so ask first whether it has finished. */
    const gl = this.gl;
    if (this.parallel && !gl.getProgramParameter(prog.p, this.parallel.COMPLETION_STATUS_KHR)) return false;
    if (!gl.getProgramParameter(prog.p, gl.LINK_STATUS)) {
      if (!gl.isContextLost()) console.error(prog.parts.map((s) => gl.getShaderInfoLog(s)).join("\n"));
      return false;
    }
    prog.ok = true;
    this.onReady(scene);
    return true;
  }

  size(w: number, h: number) {
    const W = Math.max(1, Math.round(w * this.scale));
    const H = Math.max(1, Math.round(h * this.scale));
    if (this.canvas.width !== W || this.canvas.height !== H) {
      this.canvas.width = W;
      this.canvas.height = H;
      /* A canvas goes blank when its size changes. */
      if (this.before) this.render(this.before);
    }
  }

  /** The glass the two drawings below cover, in picture units. */
  setRect(rect: number[]) {
    this.rect = rect;
  }

  draw2d(which: "wipe" | "name", source: HTMLCanvasElement) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this[which].tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    this[which].ready = true;
  }

  setVideo(video: HTMLVideoElement, now: number) {
    if (video.readyState < 2) return;
    const gl = this.gl;
    this.video ??= this.make();
    gl.bindTexture(gl.TEXTURE_2D, this.video.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
    this.video.ready = true;
    /* The desk picks up the colour of whatever is playing. */
    if (this.probe && now - this.probeAt > 0.09) {
      this.probeAt = now;
      this.probe.drawImage(video, 0, 0, 4, 4);
      const d = this.probe.getImageData(0, 0, 4, 4).data;
      const sum = [0, 0, 0];
      for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) sum[k] += d[i + k] / 255 / 16;
      this.cast = this.cast.map((c, k) => c + (sum[k] - c) * 0.5);
    }
  }

  private bind(p: Prog, name: string, unit: number, tex?: Tex | null) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex?.ready ? tex.tex : this.blank);
    gl.uniform1i(p.u(name), unit);
  }

  render(f: Frame) {
    this.before = f;
    const gl = this.gl;
    const { width: W, height: H } = this.canvas;
    const va = W / H;
    gl.viewport(0, 0, W, H);
    gl.clearColor(0.028, 0.026, 0.027, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    for (const { scene, clock, alpha } of f.layers) {
      if (alpha <= 0.002 || !this.ready(scene)) continue;
      const p = this.program(scene);
      const cam = camera(scene, clock, va, !f.calm);
      const files = FILES[scene];
      gl.useProgram(p.p);
      const drift = scene === 0 ? 0.035 : scene === 1 ? 0.05 : 0.04;
      const near = clamp(cam.C[2]);
      gl.uniform2f(p.u("uRes"), W, H);
      gl.uniform1f(p.u("uA"), ASPECT[scene]);
      gl.uniform1f(p.u("uK"), DEPTH[scene]);
      gl.uniform1f(p.u("uH"), cam.h);
      gl.uniform2f(p.u("uV"), ...cam.V);
      gl.uniform2f(p.u("uO"), ...cam.O);
      /* The view leans with the pointer about a point part way into the picture. */
      const mx = f.pointer[0] * drift * near * f.calm;
      const my = f.pointer[1] * drift * 0.5 * near * f.calm;
      gl.uniform3f(p.u("uC"), cam.C[0] + mx, cam.C[1] + my, cam.C[2]);
      if (scene !== 1 || f.screen < 0.5) gl.uniform2f(p.u("uO"), cam.O[0] - mx * 1.3, cam.O[1] - my * 1.3);
      else gl.uniform3f(p.u("uC"), ...cam.C);
      gl.uniform2f(p.u("uM"), ...f.pointer);
      gl.uniform1f(p.u("uT"), f.time);
      gl.uniform1f(p.u("uCalm"), f.calm);
      gl.uniform1f(p.u("uBeat"), f.beat);
      gl.uniform1f(p.u("uAlpha"), alpha);
      gl.uniform1f(p.u("uFade"), 1);
      this.bind(p, "uPic", 0, this.tex.get(files[0]));
      this.bind(p, "uDep", 1, this.tex.get(files[1]));
      if (scene === 0) {
        this.bind(p, "uAli", 2, this.tex.get("ali.webp"));
        this.bind(p, "uWipe", 3, this.wipe);
        this.bind(p, "uName", 4, this.name);
        gl.uniform4f(p.u("uRect"), this.rect[0], this.rect[1], this.rect[2], this.rect[3]);
        gl.uniform1f(p.u("uLamp"), f.lampA);
        gl.uniform1f(p.u("uBob"), f.bob);
        gl.uniform1f(p.u("uMA"), ALI);
        gl.uniform1f(p.u("uMG"), GLASS);
      } else if (scene === 1) {
        this.bind(p, "uFace", 2, this.tex.get("glass.webp"));
        this.bind(p, "uVid", 3, this.video);
        gl.uniform4f(p.u("uMon"), MONITOR[0], MONITOR[1], MONITOR[2], MONITOR[3]);
        gl.uniform3f(p.u("uCast"), this.cast[0], this.cast[1], this.cast[2]);
        gl.uniform1f(p.u("uMM"), 1 + DEPTH[1] * MONITOR_NEAR);
        gl.uniform1f(p.u("uOn"), this.video?.ready ? f.screen : 0);
        gl.uniform1fv(p.u("uWave[0]"), f.wave);
      } else if (scene === 2) {
        this.bind(p, "uOrd", 2, this.tex.get("city-l.webp"));
        gl.uniform1f(p.u("uLit"), f.lit);
      } else if (scene === 4) {
        gl.uniform1f(p.u("uLamp"), f.lampB);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  }

  destroy() {
    this.dead = true;
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}

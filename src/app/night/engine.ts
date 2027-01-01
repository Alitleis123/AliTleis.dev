import { VERT, WINDOW } from "./shaders";

/** Everything the page tells the picture about one frame. */
export type Frame = {
  /** Seconds since the page opened. Held still for visitors who ask for less motion. */
  time: number;
  calm: number;
  pointer: [number, number];
  beat: number;
  bob: number;
  lamp: number;
  /** Where the camera stands on its way through the dot. */
  way: Way;
  /** How much of the reel shows in the dot. */
  lit: number;
};

/** A dot in the fog, in picture units. */
export type Dot = { x: number; y: number; r: number };
/** The camera on its way to a dot. `at` and `r` are where the dot is on screen, from -1 to 1 and in screen heights. */
export type Way = { cam: Cam; view: [number, number, number]; dot: Dot; at: [number, number]; r: number; rush: number };

type Cam = { V: [number, number]; O: [number, number]; C: [number, number, number]; h: number };
type Tex = { tex: WebGLTexture; ready: boolean };

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ramp = (x: number, a: number, b: number) => clamp((x - a) / (b - a));

/** Width over height of the picture, and how deep its depth map runs. */
const ASPECT = 2400 / 1092;
const DEPTH = 0.75;
/** How near Ali and the glass are. */
const ALI = 2.1;
const GLASS = 1.22;
const FILES = ["window.webp", "window-d.webp", "ali.webp"];

/** Screens narrower than this get a view of their own. Ali stands further back in it, so the city shows over his shoulder. */
const TALL = 0.9;
const stand = (va: number): [number, number, number] => (va < TALL ? [0.539 * va - 0.549, 0, 0.62] : [0, 0, 1]);

/** A camera that puts `target` mid-screen on the layer at 1/m, showing `vis` of its height. */
function look(V: [number, number], h: number, m: number, target: [number, number], vis: number): Cam {
  const cz = 1 - 1 / m + vis / (h * m);
  return { V, O: [0, 0], C: [V[0] + (target[0] - V[0]) / m, V[1] + (target[1] - V[1]) / m, cz], h };
}

/** The part of the window that is on screen before anything moves, as centre and height. */
export function windowView(va: number) {
  /* The bridge and the Hancock tower, high enough to clear the words along the bottom of a phone. */
  if (va < TALL) return { x: 0.78 * va - 0.513, y: 0.047, h: 1.56 };
  const h = Math.min(0.97, (ASPECT * 0.97) / va);
  return { x: Math.min((0.6 - 0.5) * ASPECT, ASPECT / 2 - (va * h) / 2 - 0.02), y: 0.5 - h / 2 - 0.004, h };
}

/** The bare glass between the window frame and Ali's hair, as fractions of the screen. */
export function glassSpan(va: number) {
  const v = windowView(va);
  const x = (u: number) => ((u - 0.5) * ASPECT - v.x) / (v.h * va) + 0.5;
  return [Math.max(0.055, x(0.262)), x(0.702)];
}

/** Straight at a dot on the glass, past Ali's shoulder, until the dot is wider than the screen. */
export function approach(dive: number, va: number, dot: Dot, rush = 0): Way {
  const v = windowView(va);
  const wide = Math.hypot(va, 1) * 0.5 * 1.18;
  const vis = v.h * Math.pow(dot.r / wide / v.h, dive);
  /* The dot slides to the middle early, so the end of the push is dead straight. */
  const off = Math.pow(1 - ramp(dive, 0, 0.62), 2);
  const sx = ((dot.x - v.x) / v.h) * off, sy = ((dot.y - v.y) / v.h) * off;
  const mid: [number, number] = [dot.x - sx * vis, dot.y - sy * vis];
  return { cam: look([v.x, v.y], v.h, GLASS, mid, vis), view: [mid[0], mid[1], vis], dot, at: [(2 * sx) / va, -2 * sy], r: dot.r / vis, rush };
}

export class Night {
  private gl: WebGL2RenderingContext;
  private prog: WebGLProgram;
  private parts: WebGLShader[] = [];
  private spots = new Map<string, WebGLUniformLocation | null>();
  private tex = new Map<string, Tex>();
  private blank: WebGLTexture;
  private wipe: Tex;
  private name: Tex;
  private rect = [0, 0, 1, 1];
  private sheet = [0, 0, 1, 1];
  private linked = false;
  private dead = false;
  private before: Frame | null = null;
  private changed = true;
  private parallel: { COMPLETION_STATUS_KHR: number } | null;
  scale = 1;

  constructor(private canvas: HTMLCanvasElement, base: string, private onReady: () => void) {
    const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, depth: false, powerPreference: "high-performance" });
    if (!gl) throw new Error("no webgl2");
    this.gl = gl;
    this.parallel = gl.getExtension("KHR_parallel_shader_compile");
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.blank = this.make().tex;
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
    this.wipe = this.make();
    this.name = this.make();
    this.prog = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, WINDOW]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(this.prog, s);
      this.parts.push(s);
    }
    gl.bindAttribLocation(this.prog, 0, "a");
    gl.linkProgram(this.prog);
    void this.load(base);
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

  private async load(base: string) {
    const images = await Promise.all(FILES.map(async (f) => {
      const img = new Image();
      img.src = `${base}/night/${f}`;
      await img.decode();
      return img;
    })).catch(() => null);
    if (this.dead || !images) return;
    const gl = this.gl;
    images.forEach((img, i) => {
      const f = FILES[i];
      const t = this.make();
      if (f !== "ali.webp") {
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
      }
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, f === "ali.webp");
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      if (f !== "window-d.webp") {
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      }
      t.ready = true;
      this.tex.set(f, t);
    });
  }

  ready() {
    if (this.linked) return true;
    if (!FILES.every((f) => this.tex.get(f)?.ready)) return false;
    /* Asking a program how it went makes the page wait for it, so ask first whether it has finished. */
    const gl = this.gl;
    if (this.parallel && !gl.getProgramParameter(this.prog, this.parallel.COMPLETION_STATUS_KHR)) return false;
    if (!gl.getProgramParameter(this.prog, gl.LINK_STATUS)) {
      if (!gl.isContextLost()) console.error(this.parts.map((s) => gl.getShaderInfoLog(s)).join("\n"));
      return false;
    }
    this.linked = true;
    this.onReady();
    return true;
  }

  size(w: number, h: number) {
    const W = Math.max(1, Math.round(w * this.scale));
    const H = Math.max(1, Math.round(h * this.scale));
    if (this.canvas.width !== W || this.canvas.height !== H) {
      this.changed = true;
      this.canvas.width = W;
      this.canvas.height = H;
      /* A canvas goes blank when its size changes. */
      if (this.before) this.render(this.before);
    }
  }

  /** The glass the two drawings below cover, in picture units. */
  setRect(rect: number[]) {
    this.changed = true;
    this.rect = rect;
  }

  /** `sheet` is the glass the words cover. It shrinks with the view, so they stay sharp up close. */
  draw2d(which: "wipe" | "name", source: HTMLCanvasElement, sheet?: number[]) {
    const gl = this.gl;
    this.changed = true;
    if (sheet) this.sheet = sheet;
    gl.bindTexture(gl.TEXTURE_2D, this[which].tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    this[which].ready = true;
  }

  private u(name: string) {
    if (!this.spots.has(name)) this.spots.set(name, this.gl.getUniformLocation(this.prog, name));
    return this.spots.get(name)!;
  }

  private bind(name: string, unit: number, tex?: Tex) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex?.ready ? tex.tex : this.blank);
    gl.uniform1i(this.u(name), unit);
  }

  render(f: Frame) {
    const prev = this.before;
    this.before = f;
    if (!this.ready()) return;
    /* Reduced motion fixes the camera and time. Redraw on a new sheet or a change in light. */
    if (!this.changed && !f.calm && prev && !prev.calm && prev.way.dot === f.way.dot &&
        Math.fround(prev.lamp) === Math.fround(f.lamp) && Math.fround(prev.beat) === Math.fround(f.beat) &&
        Math.fround(prev.bob) === Math.fround(f.bob) && prev.lit === f.lit) return;
    this.changed = false;
    const gl = this.gl;
    const { width: W, height: H } = this.canvas;
    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const { cam, dot, view, rush } = f.way;
    gl.useProgram(this.prog);
    const near = clamp(cam.C[2]);
    /* The view leans with the pointer about a point part way into the picture. */
    const lean = f.calm * ramp(view[2] / cam.h, 0.1, 0.9);
    const mx = f.pointer[0] * 0.035 * near * lean;
    const my = f.pointer[1] * 0.0175 * near * lean;
    gl.uniform2f(this.u("uRes"), W, H);
    gl.uniform1f(this.u("uA"), ASPECT);
    gl.uniform1f(this.u("uK"), DEPTH);
    gl.uniform1f(this.u("uH"), cam.h);
    gl.uniform2f(this.u("uV"), ...cam.V);
    gl.uniform2f(this.u("uO"), cam.O[0] - mx * 1.3, cam.O[1] - my * 1.3);
    gl.uniform3f(this.u("uC"), cam.C[0] + mx, cam.C[1] + my, cam.C[2]);
    gl.uniform2f(this.u("uM"), ...f.pointer);
    gl.uniform1f(this.u("uT"), f.time);
    gl.uniform1f(this.u("uCalm"), f.calm);
    gl.uniform1f(this.u("uBeat"), f.beat);
    gl.uniform1f(this.u("uAlpha"), 1);
    gl.uniform1f(this.u("uFade"), 1);
    this.bind("uPic", 0, this.tex.get("window.webp"));
    this.bind("uDep", 1, this.tex.get("window-d.webp"));
    this.bind("uAli", 2, this.tex.get("ali.webp"));
    this.bind("uWipe", 3, this.wipe);
    this.bind("uName", 4, this.name);
    gl.uniform4f(this.u("uRect"), this.rect[0], this.rect[1], this.rect[2], this.rect[3]);
    gl.uniform1f(this.u("uLamp"), f.lamp);
    gl.uniform1f(this.u("uBob"), f.bob);
    gl.uniform4f(this.u("uSheet"), this.sheet[0], this.sheet[1], this.sheet[2], this.sheet[3]);
    gl.uniform4f(this.u("uDot"), dot.x, dot.y, dot.r, f.lit);
    gl.uniform1f(this.u("uNear"), 1 - ramp(view[2] / cam.h, 0.06, 0.4));
    gl.uniform1f(this.u("uRush"), rush);
    gl.uniform3f(this.u("uAliAt"), ...stand(W / H));
    gl.uniform1f(this.u("uMA"), ALI);
    gl.uniform1f(this.u("uMG"), GLASS);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  destroy() {
    this.dead = true;
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}

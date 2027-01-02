import { FX } from "./fx";
import { fragment, shaders, vertex } from "./shaders";
import type { Compositor, Layer, Tex } from "./types";

type Target = Tex & { fb: WebGLFramebuffer };
type Program = { id: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };
const definitions = new Map(FX.map((fx) => [fx.id, fx.params]));
const zero = [0, 0, 0, 0];
const center = [0.5, 0.5];
const radians = Math.PI / 180;

export function createCompositor(canvas: HTMLCanvasElement | OffscreenCanvas): Compositor {
  const gl = canvas.getContext("webgl2", {
    alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false,
  }) as WebGL2RenderingContext;
  if (!gl) throw new Error("This editor needs WebGL 2.");

  const programs = new Map<string, Program>();
  const textures = new Set<WebGLTexture>();
  const mipmapped = new Set<WebGLTexture>();
  const targets: Target[] = [];
  let bitmap: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null = null;
  let w = canvas.width, h = canvas.height, time = 0, seed = 0, full = true;
  let stopped = false;
  const stop = () => { stopped = true; };
  canvas.addEventListener("webglcontextlost", stop);
  gl.disable(gl.DITHER);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);

  const mirror = gl.createSampler()!;
  gl.samplerParameteri(mirror, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.samplerParameteri(mirror, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
  gl.samplerParameteri(mirror, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);

  function compile(type: number, source: string) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  }
  const vs = compile(gl.VERTEX_SHADER, vertex);

  function program(name: string): Program {
    const cached = programs.get(name);
    if (cached) return cached;
    const fs = compile(gl.FRAGMENT_SHADER, `${fragment}\nvoid main() {\n${shaders[name]}\n}`);
    const id = gl.createProgram()!;
    gl.attachShader(id, vs);
    gl.attachShader(id, fs);
    gl.linkProgram(id);
    if (!gl.getProgramParameter(id, gl.LINK_STATUS)) {
      const log = gl.getShaderInfoLog(fs) || gl.getShaderInfoLog(vs) || gl.getProgramInfoLog(id);
      gl.deleteShader(fs);
      gl.deleteProgram(id);
      throw new Error(`${name}: ${log}`);
    }
    gl.deleteShader(fs);
    gl.useProgram(id);
    const u: Program["u"] = {};
    for (const key of ["frame", "clock", "amt", "a", "b", "c", "full", "back", "wide"]) {
      u[key] = gl.getUniformLocation(id, key);
    }
    gl.uniform1i(u.back, 1);
    gl.uniform1i(u.wide, 2);
    const result = { id, u };
    programs.set(name, result);
    return result;
  }

  function tex(): Tex {
    const id = gl.createTexture()!;
    textures.add(id);
    gl.bindTexture(gl.TEXTURE_2D, id);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return { id, w: 0, h: 0 };
  }

  function drop(t: Tex) {
    textures.delete(t.id);
    mipmapped.delete(t.id);
    gl.deleteTexture(t.id);
  }

  function put(t: Tex, src: TexImageSource, width: number, height: number) {
    if (stopped || gl.isContextLost()) return;
    // ImageBitmap ignores WebGL unpack flags. Normalize both possible alpha modes.
    if (typeof ImageBitmap !== "undefined" && src instanceof ImageBitmap) {
      if (!bitmap) {
        const surface = typeof OffscreenCanvas !== "undefined" ?
          new OffscreenCanvas(width, height) : document.createElement("canvas");
        bitmap = surface.getContext("2d") as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
      }
      if (bitmap.canvas.width !== width) bitmap.canvas.width = width;
      if (bitmap.canvas.height !== height) bitmap.canvas.height = height;
      bitmap.globalCompositeOperation = "copy";
      bitmap.drawImage(src, 0, 0, width, height);
      src = bitmap.canvas;
    }
    gl.bindTexture(gl.TEXTURE_2D, t.id);
    if (mipmapped.delete(t.id)) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    if (t.w !== width || t.h !== height) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      t.w = width;
      t.h = height;
    } else {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, src);
    }
  }

  function target(index: number, divisor = 1) {
    let t = targets[index];
    if (!t) {
      t = targets[index] = { ...tex(), fb: gl.createFramebuffer()! };
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.id, 0);
    }
    const width = Math.ceil(w/divisor), height = Math.ceil(h/divisor);
    if (t.w !== width || t.h !== height) {
      gl.bindTexture(gl.TEXTURE_2D, t.id);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      t.w = width;
      t.h = height;
    }
    return t;
  }

  // Keep the composite and current layer alive while writing the next pass.
  function spare(base: Target | null, layer?: Target) {
    for (let i = 0; ; i++) {
      if (!targets[i] || (targets[i] !== base && targets[i] !== layer)) return target(i);
    }
  }

  function pass(name: string, out: Target | null, src: Tex, amount = 1,
    a = zero, b = zero, c = zero, back?: Tex, wide?: Tex) {
    const { id, u } = program(name);
    gl.useProgram(id);
    gl.bindFramebuffer(gl.FRAMEBUFFER, out?.fb ?? null);
    gl.viewport(0, 0, out?.w ?? w, out?.h ?? h);
    if (back) {
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, back.id);
      if (wide) {
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, wide.id);
      }
      gl.activeTexture(gl.TEXTURE0);
    }
    gl.bindTexture(gl.TEXTURE_2D, src.id);
    gl.bindSampler(0, u.full && full ? mirror : null);
    gl.uniform2f(u.frame, w, h);
    gl.uniform2f(u.clock, seed, time);
    gl.uniform1i(u.full, +full);
    gl.uniform1f(u.amt, amount);
    gl.uniform4f(u.a, a[0] ?? 0, a[1] ?? 0, a[2] ?? 0, a[3] ?? 0);
    gl.uniform4f(u.b, b[0], b[1], b[2] ?? 0, b[3] ?? 0);
    gl.uniform4f(u.c, c[0], c[1], c[2] ?? 0, c[3] ?? 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return out;
  }

  function place(l: Layer, t: Tex, out: Target) {
    const [x, y, right, bottom] = l.crop;
    const cw = 1-x-right, ch = 1-y-bottom;
    if (cw <= 0 || ch <= 0 || l.scale <= 0) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, out.fb);
      gl.clear(gl.COLOR_BUFFER_BIT);
      return;
    }
    const fit = l.fit === "cover" ? Math.max : Math.min;
    const scale = fit(w/(cw*t.w), h/(ch*t.h))*l.scale;
    const width = t.w*cw*scale, height = t.h*ch*scale;
    const angle = l.rot*radians, cos = Math.cos(angle), sin = Math.sin(angle);
    full = Math.abs(l.x*w*cos+l.y*h*sin)*2 + Math.abs(cos)*w + Math.abs(sin)*h <= width+.001 &&
      Math.abs(l.y*h*cos-l.x*w*sin)*2 + Math.abs(sin)*w + Math.abs(cos)*h <= height+.001;
    if (scale < .8 || mipmapped.has(t.id)) {
      gl.bindTexture(gl.TEXTURE_2D, t.id);
      if (!mipmapped.has(t.id)) {
        gl.generateMipmap(gl.TEXTURE_2D);
        mipmapped.add(t.id);
      }
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, scale < .8 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    }
    pass("place", out, t, 1, [l.x+.5, l.y+.5, angle, l.flip ? -1 : 1], [width, height], [x, y, cw, ch]);
  }

  function lighting(name: string, out: Target, src: Target, amt: number, a: number[]) {
    const half = target(3, 2), near = target(4, 4);
    if (name === "rays") {
      pass("highlights", half, src, 1, [.72, 0]);
      pass("beams", near, half, 1, a);
      pass(name, out, src, amt, a, zero, zero, near);
      return;
    }
    const far = target(5, 8), temp = target(6, 8);
    const radius = .001 + .006*(name === "glow" ? a[2] : a[0]);
    pass(name === "glow" ? "select" : "highlights", half, src, 1, name === "glow" ? a : [a[1], 0]);
    pass("spread", near, half, 1, [radius, radius]);
    pass("spread", far, near, 1, [radius*2, radius*2]);
    pass("spread", temp, far, 1, [radius*4, radius*4]);
    pass("spread", far, temp, 1, [radius*6, radius*6]);
    pass(name, out, src, amt, a, zero, zero, near, far);
  }

  // Motion vectors are x, y, rotation and log scale, in picture sampling space.
  function motion(out: Target, src: Target, pose: number[], shutter: number[], pivot = center) {
    const long = Math.hypot(...shutter)*h > 44;
    if (long) {
      const half = target(3, 2);
      pass("motion", half, src, 1, zero, shutter.map((v) => v/12), pivot);
      src = half;
    }
    pass("motion", out, src, long ? .13 : .62, pose, shutter, pivot);
  }

  function effect(out: Target, src: Target, name: string, amt: number, a: number[]) {
    const [x, y, z] = a;
    switch (name) {
      case "bloom": case "glow": case "rays":
        return lighting(name, out, src, amt, a);
      case "shake": {
        const tick = Math.floor(time*x);
        const position = (i: number) => {
          const phase = i*2.4 + seed*17;
          return [Math.sin(phase)*.047, Math.cos(phase*1.3)*.061, Math.sin(phase*.77)*.046, -.065]
            .map((v) => v*amt);
        };
        const pose = position(tick), previous = position(tick-1);
        return motion(out, src, pose, pose.map((v,i) => (v-previous[i])*y));
      }
      case "punch": return motion(out, src, [0,0,0,-.46*amt], [0,0,0,.29*z*amt], a);
      case "zoom": return motion(out, src, [0,0,0,-.22*amt], [0,0,0,.49*amt], a);
      case "spin": return motion(out, src, zero, [0,0,.48*amt,0], a);
      case "blur": return motion(out, src, zero, [.18*amt*Math.cos(x*radians),.18*amt*Math.sin(x*radians),0,0]);
      default: pass(name, out, src, amt, a);
    }
  }

  function transition(out: Target, src: Target, cut: NonNullable<Layer["cut"]>, under: Target | null) {
    const { id, p, side } = cut;
    const f = 1-Math.abs(2*p-1), speed = f*f;
    const move = (side === "out" ? 1 : -1)*speed*f;
    switch (id) {
      case "zoom": return motion(out, src, [0,0,0,-.64*move], [0,0,0,.58*speed]);
      case "spin": return motion(out, src, [0,0,-1.28*move,-.22*speed], [0,0,.9*speed,0]);
      case "left": return motion(out, src, [.57*w/h*move,0,0,-.12*speed], [.44*w/h*speed,0,0,0]);
      case "up": return motion(out, src, [0,.58*move,0,-.12*speed], [0,.48*speed,0,0]);
      case "glitch": return pass(id, out, src, speed, [.64,.87]);
      case "flash": return pass(id, out, src, speed);
      case "dip": return pass(id, out, src, f*f*(3-2*f));
      case "slash": return pass(id, out, src, p, [under ? 1 : 0, 0], zero, zero, under ?? src);
    }
  }

  function draw(layers: Layer[], t: number) {
    if (stopped || gl.isContextLost()) return;
    time = t;
    let base: Target | null = null;
    for (const layer of layers) {
      const { tex, cut, blend } = layer;
      let opacity = layer.opacity;
      if (cut?.side === "in") {
        if (cut.id === "dissolve") opacity *= cut.p;
        if (cut.id === "slash" && cut.p <= 0) continue;
      }
      if (opacity <= 0 || (!tex && !base)) continue;
      seed = layer.seed;
      full = true;
      let current: Target = tex ? spare(base) : base!;
      if (tex) place(layer, tex, current);
      for (const { id, v } of layer.fx) {
        const params = definitions.get(id);
        if (!params || v.amt <= 0) continue;
        const out = spare(base, current);
        const values = params.slice(1).map((p) => v[p.id] ?? p.def);
        effect(out, current, id, v.amt ?? params[0].def, values);
        current = out;
      }
      if (cut && cut.id !== "dissolve" && (cut.id !== "slash" || cut.side === "in") && cut.p > 0 && cut.p < 1) {
        const out = spare(base, current);
        transition(out, current, cut, tex ? null : base);
        current = out;
      }
      if (!tex && current === base) continue;
      if ((!base || !tex) && opacity === 1) {
        base = current;
      } else if (!base) {
        base = pass("opacity", spare(null, current), current, opacity);
      } else if (!tex) {
        base = pass("adjust", spare(base, current), current, opacity, zero, zero, zero, base);
      } else if (blend === "normal" || blend === "add" || blend === "screen") {
        gl.enable(gl.BLEND);
        const dst = blend === "normal" ? gl.ONE_MINUS_SRC_ALPHA : blend === "screen" ? gl.ONE_MINUS_SRC_COLOR : gl.ONE;
        gl.blendFuncSeparate(gl.ONE, dst, gl.ONE, blend === "add" ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);
        pass("opacity", base, current, opacity);
        gl.disable(gl.BLEND);
      } else {
        const mode = blend === "multiply" ? 0 : blend === "overlay" ? 1 : 2;
        base = pass("blend", spare(base, current), current, opacity, [mode, 0], zero, zero, base);
      }
    }
    if (base) pass("present", null, base);
    else {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
  }

  return {
    canvas, tex, put, drop, draw,
    size(width, height) {
      if (w !== width) canvas.width = w = width;
      if (h !== height) canvas.height = h = height;
    },
    dispose() {
      stopped = true;
      canvas.removeEventListener("webglcontextlost", stop);
      for (const t of targets) if (t) gl.deleteFramebuffer(t.fb);
      for (const id of textures) gl.deleteTexture(id);
      for (const p of programs.values()) gl.deleteProgram(p.id);
      gl.deleteSampler(mirror);
      gl.deleteShader(vs);
    },
  };
}

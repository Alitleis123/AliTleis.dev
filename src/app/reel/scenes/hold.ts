import { Raycaster, Vector2, Vector3, type Camera, type Object3D } from "three";
import { clamp } from "../kit";
import { PT, SCREEN, TILE, tileAt, type Phone } from "./iphone";

/** Where a finger landed: on the screen, in points from its top left, or on the rest of the phone. */
export type Touch = { at?: [number, number]; post: number };
/** A box on the picture, from 0 to 1 across and down. */
export type Box = { x: number; y: number; w: number; h: number };

const TURN = Math.PI * 2;

/**
 * The phone, for as long as it stands there with the profile on it. You can take
 * hold of it, spin it round and let go. It coasts, then settles with its front
 * or its back to you. As soon as the reel moves on it turns to the front again.
 */
export function hold(phone: Phone) {
  const ray = new Raycaster(), p = new Vector3(), ndc = new Vector2();
  let yaw = 0, tip = 0, spin = 0, nod = 0, held = false, free = false, busy = false, tap: [number, number] | null = null, since = 9, home = false;
  const corners = [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => new Vector3(x * 0.24, y * 0.5, z * 0.03))));
  const around = (o: Object3D, list: Vector3[], camera: Camera): Box => {
    let x0 = 9, y0 = 9, x1 = -9, y1 = -9;
    for (const c of list) { p.copy(c).applyMatrix4(o.matrixWorld).project(camera); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
    return { x: x0 / 2 + 0.5, y: 0.5 - y1 / 2, w: (x1 - x0) / 2, h: (y1 - y0) / 2 };
  };
  return {
    get yaw() { return yaw; },
    get tip() { return tip; },
    get free() { return free; },
    /** Whether it shows what can be tapped. Not while the reel plays. */
    get asks() { return free && !busy; },
    get held() { return held; },
    /** The reel says every frame whether the phone is there to be held, and whether it is playing. */
    offer(on: boolean, playing: boolean) { free = on; busy = playing; if (!on) held = false; },
    /** How far a finger moved, in phone heights. */
    drag(dx: number, dy: number, dt: number) {
      held = true;
      home = false;
      const a = dx * 3.4, b = dy * 1.7 * (1 - Math.min(1, Math.abs(tip) / 0.75) * (Math.sign(dy) === Math.sign(tip) ? 1 : 0));
      yaw += a;
      tip += b;
      const k = Math.min(1, dt * 18);
      spin += (a / Math.max(dt, 1 / 240) - spin) * k;
      nod += (b / Math.max(dt, 1 / 240) - nod) * k;
    },
    drop() { held = false; spin = clamp(spin, -14, 14); nod = clamp(nod, -5, 5); },
    /** Turns the front to you again. */
    face() { home = true; },
    step(dt: number) {
      since += dt;
      if (held) { spin *= Math.exp(-dt * 9); nod *= Math.exp(-dt * 9); return; }
      if (!free || busy) {
        /* The next shot needs it straight, so it hurries. */
        yaw = (yaw - Math.round(yaw / TURN) * TURN) * Math.exp(-dt * 11);
        tip *= Math.exp(-dt * 11);
        spin = nod = 0;
        if (Math.abs(yaw) < 1e-4) yaw = 0;
        return;
      }
      for (let left = dt; left > 0; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120), half = home ? TURN : Math.PI, to = Math.round((yaw + (home ? 0 : spin * 0.12)) / half) * half;
        /* It only starts to settle once it has slowed down. */
        const pull = home ? 1 : clamp(1.5 - Math.abs(spin) / 4);
        spin += ((to - yaw) * 34 * pull - spin * (1.3 + 7.5 * pull)) * h;
        nod += (-tip * 42 - nod * 8.5) * h;
        yaw += spin * h;
        tip += nod * h;
      }
      if (home && Math.abs(spin) < 0.05 && Math.abs(yaw - Math.round(yaw / TURN) * TURN) < 0.01) home = false;
    },
    /** What is under a place on the picture, from -1 to 1 both ways. */
    under(x: number, y: number, camera: Camera): Touch | undefined {
      ray.setFromCamera(ndc.set(x, y), camera as never);
      const seen = ray.intersectObject(phone.screen, false)[0];
      if (!seen) return ray.intersectObject(phone, true).length ? { post: -1 } : undefined;
      phone.worldToLocal(p.copy(seen.point));
      const at: [number, number] = [(p.x / SCREEN.w + 0.5) * PT.w, (0.5 - p.y / SCREEN.h) * PT.h];
      const post = [0, 1].findIndex((i) => { const c = tileAt(i, new Vector3()); return Math.abs(p.x - c.x) < TILE.w / 2 && Math.abs(p.y - c.y) < TILE.h / 2; });
      return { at, post };
    },
    tap(at: [number, number]) { tap = at; since = 0; },
    /** The touch still fading on the glass, if there is one. */
    get mark(): [number, number, number] | undefined { return tap && since < 1 ? [tap[0], tap[1], since] : undefined; },
    box: (camera: Camera) => around(phone, corners, camera),
    /** Where one of the posts is, for the player to open out of. */
    tile: (i: number, camera: Camera) => { const c = tileAt(i, new Vector3()); return around(phone, [-1, 1].flatMap((x) => [-1, 1].map((y) => new Vector3(c.x + (x * TILE.w) / 2, c.y + (y * TILE.h) / 2, c.z))), camera); },
    /** Which of the two posts is being pointed at, or neither. */
    hot: -1,
  };
}
export type Hold = ReturnType<typeof hold>;

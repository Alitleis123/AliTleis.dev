import { RESUME_HREF, coreStack, featuredProjects, socials, withBasePath } from "../data";
import { newFx } from "./editor";
import type { Media } from "./media";
import { FPS, clip, type Clip, type Fx, type Project, type Words } from "./project";

const at = (p: string) => withBasePath(`/studio/${p}`);
const SHOTS_FILE = at("source.mp4");
/** My finished edit, for comparing. */
export const FINAL = at("eyes.mp4");

/** Every shot of the edit before any effects: its first frame, its last and a name. */
const SHOTS: [number, number, string][] = [
  [0, 50, "Title card"], [50, 76, "Four at the sea"], [76, 100, "The glare"], [100, 151, "The scream"], [151, 177, "Lightning"], [177, 205, "Titans clash"],
  [205, 224, "Skulls in smoke"], [224, 236, "Man shouting"], [236, 248, "Tears"], [248, 281, "Running"], [281, 306, "Explosion"], [306, 327, "Titan forest"],
  [327, 338, "Green eyes"], [338, 384, "Her smile"], [384, 397, "Falling"], [397, 410, "Wings"], [410, 441, "Stairwell"], [441, 456, "Sparks"],
  [456, 488, "She turns"], [488, 514, "Eyes closed"], [514, 564, "Under the sky"], [564, 591, "Figure in the arch"], [591, 615, "Glowing arch"], [615, 635, "Flowers"],
  [635, 665, "Reaching hands"], [665, 692, "Sinking"], [692, 718, "Boy shouting"], [718, 745, "White light"], [745, 770, "Closing hand"], [770, 795, "Against the sun"],
  [795, 822, "Cold blue"], [822, 847, "Taking aim"], [847, 873, "Back to the wall"], [873, 899, "Hand to cheek"], [899, 925, "Hand to the sky"], [925, 951, "Coat in the wind"],
  [951, 976, "Arms out"], [976, 1027, "Titans march"], [1027, 1047, "Wide eye"], [1047, 1060, "Shock"], [1060, 1076, "The charge"], [1076, 1105, "White horse"],
  [1105, 1128, "Red sky"], [1128, 1156, "The grin"], [1156, 1182, "Facing the sunset"], [1182, 1208, "Arms wide"], [1208, 1227, "Last look"], [1227, 1285, "Reflection"],
  [1285, 1360, "My outro"],
];

const song = (id: string, name: string, file: string, to: number, bpm: number, first: number): Media => ({ id, name, kind: "audio", group: "Songs", file, from: 0, to, beat: { gap: 60 / bpm, first } });
const sound = (file: string, name: string, to: number): Media => ({ id: `sfx-${file}`, name, kind: "audio", group: "Sounds", file: at(`sfx/${file}.m4a`), from: 0, to });
const still = (src: string, name: string, group = "Pictures"): Media => ({ id: src, name, kind: "image", group, file: withBasePath(src), from: 0, to: 5 });

export const MEDIA: Media[] = [
  ...SHOTS.map(([a, b, name], i): Media => ({ id: `shot-${i}`, name, kind: "video", group: "Attack on Titan shots", file: SHOTS_FILE, from: a / FPS, to: b / FPS })),
  song("eyes", "Eyes Without a Face", at("eyes.m4a"), 45.37, 139.95, 0.406),
  song("reel", "Reel instrumental", withBasePath("/audio/reel.m4a"), 75, 85.8, 0.615),
  sound("impact", "Impact", 1.5), sound("whoosh", "Whoosh", 0.62), sound("riser", "Riser", 1.71), sound("sub", "Sub drop", 1.9),
  sound("reverse", "Reverse", 0.9), sound("glitch", "Glitch", 0.34), sound("press", "Press", 0.45), sound("land", "Thud", 0.35),
  still("/studio/boston.webp", "Boston"), still("/studio/skyline.webp", "Skyline"), still("/studio/beacon-hill.webp", "Beacon Hill"), still("/studio/lens.webp", "Lens"),
  still("/studio/reflection.webp", "Reflection"), still("/studio/stage-end.webp", "Stage"), still("/studio/after-hours.webp", "After hours"),
  ...featuredProjects.map((p) => still(p.gallery![0].src.replace(withBasePath(""), ""), p.title, "My projects")),
  still("/offclock/eye-edit.webp", "After Effects session", "My projects"),
];
/** The strip of small pictures under the shots, already made. */
export const STRIPS = { [SHOTS_FILE]: { src: at("source-strip.webp"), w: 128, h: 72, cols: 16, gap: 5 / FPS, n: 272 } };

const fx = (type: string, v: Record<string, number> = {}, more: Partial<Fx> = {}): Fx => { const e = newFx(type); return { ...e, ...more, v: { ...e.v, ...v } }; };

/** The raw shots in the order and at the lengths of the real edit. The first seconds have a few effects on them, as a way in. */
function eyes(): Clip[] {
  const shots = SHOTS.map(([a, b], i) => clip({ track: "V1", at: a, len: b - a, media: `shot-${i}`, from: a / FPS }));
  const on = (i: number, c: Partial<Clip>) => { shots[i] = { ...shots[i], ...c }; };
  on(1, { cut: { id: "zoom", len: 14 } });
  on(2, { cut: { id: "flash", len: 10 }, fx: [fx("glow"), fx("punch")] });
  on(3, { cut: { id: "left", len: 12 }, fx: [fx("shake")] });
  return [...shots, clip({ track: "A1", at: 0, len: SHOTS[SHOTS.length - 1][1], media: "eyes" })];
}

const words = (text: string, w: Partial<Words> = {}): Words => ({ text, font: "serif", size: 0.2, color: "#fff3e0", outline: false, enter: "rise", ...w });

/** My portfolio as a timeline. Everything in it can be moved, retyped or taken out. */
function portfolio(): Clip[] {
  const out: Clip[] = [], sec = (s: number) => Math.round(s * FPS);
  const scene = (from: number, to: number, art: string, title: string, line: string, o: { shot?: string; link?: Clip["link"]; enter?: Words["enter"]; first?: boolean } = {}) => {
    const a = sec(from), len = sec(to) - a, x = o.shot ? -0.24 : 0;
    out.push(clip({ track: "V1", at: a, len, media: `/studio/${art}.webp`, scale: [{ f: 0, v: 1.02 }, { f: len, v: 1.1 }], fx: [fx("grade", { exposure: -0.35 })], cut: a ? { id: o.first ? "zoom" : "dissolve", len: 14 } : undefined, link: o.link }));
    if (o.shot) out.push(clip({ track: "V2", at: a + 8, len: len - 8, media: o.shot, fit: "contain", x: 0.24, scale: [{ f: 0, v: 0.44 }, { f: 16, v: 0.48 }], fadeIn: 8, fadeOut: 6, link: o.link }));
    out.push(clip({ track: "V3", at: a + 12, len: len - 12, x, y: o.shot ? 0.1 : 0.14, words: words(line, { font: "sans", size: o.shot ? 0.034 : 0.042, color: "#f6f2eb", enter: o.enter ?? "rise" }), fadeOut: 6, link: o.link }));
    out.push(clip({ track: "V4", at: a + 4, len: len - 4, x, y: o.shot ? -0.06 : -0.06, words: words(title, { size: o.shot ? 0.13 : 0.2 }), fadeOut: 6, link: o.link }));
  };
  scene(0, 6, "boston", "Ali Tleis", "Software developer and video editor");
  const lines: Record<string, string> = {
    upflow2x: "A Resolve plugin that draws the missing\nframes in anime and doubles the size",
    "eternal-monitor": "Turns an iPad into a second screen\nfor a Windows PC",
    clawtrate: "An app for running your own\nteam of AI bots",
    "eternal-summary": "Highlight a sentence in Chrome\nand ask about it",
  };
  featuredProjects.slice(0, 4).forEach((p, i) => scene(6 + i * 5.5, 11.5 + i * 5.5, "skyline", p.title, lines[p.id] ?? "", {
    shot: p.gallery![0].src.replace(withBasePath(""), ""), first: !i, link: { label: `Open ${p.title}`, href: p.demo ?? p.repo! },
  }));
  const more = { label: "Read my experience", href: withBasePath("/galaxy/#timeline") };
  scene(28, 35, "beacon-hill", "MIT Lincoln Laboratory", "I cut query latency by 70% on the lab's internal AI search", { link: more, first: true });
  scene(35, 42, "beacon-hill", "Sideband", "I co-founded a studio that makes video tools", { link: more });
  scene(42, 48, "beacon-hill", "Northeastern", "Computer science and sociology", { link: more });
  scene(48, 55, "lens", "My toolkit", coreStack.slice(0, 6).map((t) => t.name).join("  "), { enter: "beat", first: true, link: { label: "See every skill", href: withBasePath("/galaxy/#stack") } });
  scene(55, 64, "reflection", "I edit anime", "My Attack on Titan edit has 2.3M views", { first: true, link: { label: "See it on TikTok", href: socials.tiktok } });
  scene(64, 69, "stage-end", "On paper", "One page, as a PDF", { first: true, link: { label: "Open my resume", href: RESUME_HREF } });
  scene(69, 75, "after-hours", "Say hi", socials.email, { enter: "type", link: { label: "Email me", href: `mailto:${socials.email}` } });
  return [...out, clip({ track: "A1", at: 0, len: sec(75), media: "reel" })];
}

/** Built when they are opened, because effects need an id of their own. */
export const PROJECTS = {
  eyes: (): Project => ({ id: "eyes", name: "Attack on Titan edit", size: [1280, 720], clips: eyes() }),
  reel: (): Project => ({ id: "reel", name: "Portfolio reel", size: [1280, 720], clips: portfolio() }),
  blank: (): Project => ({ id: "blank", name: "Blank project", size: [1280, 720], clips: [] }),
};
export type ProjectId = keyof typeof PROJECTS;
/** Old links to a chapter of the reel, and where it starts. */
export const CHAPTERS: Record<string, number> = { intro: 0, projects: 6, timeline: 28, stack: 48, offclock: 55, resume: 64, contact: 69 };

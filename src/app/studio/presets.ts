import { withBasePath } from "../data";
import type { Media } from "./media";
import { FPS, clip, newFx, type Clip, type Project } from "./project";

const at = (p: string) => withBasePath(`/studio/${p}`);
const SHOTS_FILE = at("source.mp4");
/** My finished edit, for comparing. */
export const FINAL = at("eyes-720.mp4");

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
const still = (src: string, name: string): Media => ({ id: src, name, kind: "image", group: "Pictures", file: withBasePath(src), from: 0, to: 5 });

export const MEDIA: Media[] = [
  ...SHOTS.map(([a, b, name], i): Media => ({ id: `shot-${i}`, name, kind: "video", group: "Attack on Titan shots", file: SHOTS_FILE, from: a / FPS, to: b / FPS })),
  song("eyes", "Eyes Without a Face", at("eyes.m4a"), 45.37, 139.95, 0.406),
  sound("impact", "Impact", 1.5), sound("whoosh", "Whoosh", 0.62), sound("riser", "Riser", 1.71), sound("sub", "Sub drop", 1.9),
  sound("reverse", "Reverse", 0.9), sound("glitch", "Glitch", 0.34), sound("press", "Press", 0.45), sound("land", "Thud", 0.35),
  still("/studio/boston.webp", "Boston"), still("/studio/skyline.webp", "Skyline"), still("/studio/beacon-hill.webp", "Beacon Hill"), still("/studio/lens.webp", "Lens"),
  still("/studio/reflection.webp", "Reflection"), still("/studio/stage-end.webp", "Stage"), still("/studio/after-hours.webp", "After hours"),
];
/** The strip of small pictures under the shots, already made. */
export const STRIPS = { [SHOTS_FILE]: { src: at("source-strip.webp"), w: 128, h: 72, cols: 16, gap: 5 / FPS, n: 272 } };

/** The raw shots in the order and at the lengths of the real edit. The first seconds have a few effects on them, as a way in. */
function eyes(): Clip[] {
  const shots = SHOTS.map(([a, b], i) => clip({ track: "V1", at: a, len: b - a, media: `shot-${i}`, from: a / FPS }));
  const on = (i: number, c: Partial<Clip>) => { shots[i] = { ...shots[i], ...c }; };
  on(1, { auto: true, cut: { id: "zoom", len: 14 } });
  on(2, { auto: true, cut: { id: "flash", len: 10 }, fx: [newFx("glow"), newFx("punch")] });
  on(3, { auto: true, cut: { id: "left", len: 12 }, fx: [newFx("shake")] });
  return [...shots, clip({ track: "A1", at: 0, len: SHOTS[SHOTS.length - 1][1], media: "eyes" })];
}

/** Built when they are opened, because effects need an id of their own. */
export const PROJECTS = {
  eyes: (): Project => ({ id: "eyes", name: "Attack on Titan edit", size: [1280, 720], clips: eyes() }),
  blank: (): Project => ({ id: "blank", name: "Blank project", size: [1280, 720], clips: [] }),
};
export type ProjectId = keyof typeof PROJECTS;

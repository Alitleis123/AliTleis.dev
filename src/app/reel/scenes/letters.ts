import { back, into, ramp, type Word } from "../kit";

/** Letters that stand up out of a picture and fold back into it. */
export function flip(word: Word, s: number, end: number) {
  word.visible = s > 0 && s < end + 0.25;
  word.children.forEach((m, i) => {
    const up = back(ramp(s - i * 0.022, 0, 0.36), 1.2) * (1 - into(ramp(s - end - i * 0.012, 0, 0.18), 2));
    m.rotation.x = (1 - up) * -1.57;
    m.visible = up > 0.02;
  });
}

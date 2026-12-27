import { CanvasTexture, Color, ExtrudeGeometry, Mesh, MeshStandardMaterial, PlaneGeometry, ShaderMaterial, Shape, SRGBColorSpace, type Texture } from "three";

export const MINT = "#3ee6c2", AMBER = "#f2b155";
/** Clawtrate's own screenshot and the message in it, in its pixels. x and y are the middle of the message. */
export const CHAT = { w: 1100, h: 720 }, BUBBLE = { x: 770, y: 221.2, w: 560, h: 63 };
/** How much shows on the cut into Clawtrate, in widths of the message, and how bright the message is there. */
export const SEEN = [1.06, 0.92, 0.92];

/** Draws a texture in the site's own font. */
export function paint(w: number, h: number, draw: (x: CanvasRenderingContext2D, font: (weight: number, size: number) => string) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const family = getComputedStyle(document.body).fontFamily;
  draw(c.getContext("2d")!, (weight, size) => `${weight} ${size}px ${family}`);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
export const legend = () => paint(1024, 700, (x, font) => {
  x.fillStyle = "#000";
  x.fillRect(0, 0, 1024, 700);
  x.fillStyle = "#fff";
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.font = font(600, 196);
  x.fillText("Approve", 512, 360, 880);
});
/** The message from the screenshot, drawn again so it stays sharp up close. */
export const message = () => paint(BUBBLE.w * 4, BUBBLE.h * 4, (x, font) => {
  x.fillStyle = MINT;
  x.beginPath();
  x.roundRect(0, 0, BUBBLE.w * 4, BUBBLE.h * 4, 70);
  x.fill();
  x.fillStyle = "#0a3b32";
  const one = "Check that last night's backups finished, and clear the old files off the media";
  x.font = font(500, 60);
  x.font = font(500, (60 * 2044) / x.measureText(one).width);
  x.fillText(one, 56, 104);
  x.fillText("box. Ask me before you delete anything.", 56, 192);
});
/** The button on the waiting task, in that card's pixels. */
export const BUTTON = { x: 1012, y: 222, w: 232, h: 154 };
/** One of its bots at work, drawn bigger. `pose` is which picture of it to use. The one that is waiting has a button on it. */
export const task = (bots: Texture, pose: number, name: string, title: string, line: string, waiting = false) => paint(1200, 420, (x, font) => {
  x.fillStyle = "#1b1d1f";
  x.strokeStyle = waiting ? AMBER : "#34383b";
  x.lineWidth = waiting ? 9 : 4;
  x.beginPath();
  x.roundRect(8, 8, 1184, 404, 58);
  x.fill();
  x.stroke();
  x.drawImage(bots.image as CanvasImageSource, pose * 256, 0, 256, 256, 34, 48, 268, 268);
  x.fillStyle = "#a3a6a8";
  x.font = font(500, 50);
  x.fillText(name, 326, 108);
  x.fillStyle = "#fff";
  x.font = font(600, 82);
  x.fillText(title, 326, 212, waiting ? 550 : 800);
  x.fillStyle = "#a3a6a8";
  x.font = font(500, 46);
  x.fillText(line, 326, 290, waiting ? 550 : 800);
  x.fillStyle = waiting ? AMBER : MINT;
  x.font = font(600, 56);
  x.textAlign = "right";
  x.fillText(waiting ? "Waiting for you" : "Working", 1130, 108);
  if (!waiting) return;
  x.strokeStyle = AMBER;
  x.lineWidth = 4;
  x.beginPath();
  x.roundRect(BUTTON.x - BUTTON.w / 2, BUTTON.y - BUTTON.h / 2, BUTTON.w, BUTTON.h, 24);
  x.stroke();
});

/** A flat piece of Clawtrate. `uOther` is what it looks like while it waits. */
export const plate = (w: number, h: number, map: Texture, other = map) => new Mesh(new PlaneGeometry(w, h), new ShaderMaterial({
  transparent: true, side: 2,
  uniforms: { uTex: { value: map }, uOther: { value: other }, uWait: { value: 0 }, uRun: { value: -1 }, uGain: { value: 1 }, uFade: { value: 1 }, uMint: { value: new Color(MINT) }, uAmber: { value: new Color(AMBER) } },
  vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
  fragmentShader: /* glsl */ `
    uniform sampler2D uTex, uOther; uniform float uWait, uRun, uGain, uFade; uniform vec3 uMint, uAmber; varying vec2 v;
    void main(){
      vec4 c = mix(texture2D(uTex, v), texture2D(uOther, v), uWait);
      if (uRun >= 0.) {
        /* A light runs along the bottom of a task while it is being worked on. */
        float x = (v.x - .058) / .884, on = step(0., x) * step(x, 1.) * step(.115, v.y) * step(v.y, .155);
        float head = fract(uRun), tail = head - x;
        float lit = tail >= 0. ? exp(-tail * 3.2) : exp(-(tail + 1.) * 3.2) * .6;
        c.rgb = mix(c.rgb, mix(vec3(.05), mix(uMint, uAmber, uWait) * 1.5, mix(lit, .85, uWait)), on);
      }
      c.a *= uFade;
      if (c.a < .02) discard;
      gl_FragColor = vec4(c.rgb * uGain, c.a);
    }`,
}));

/** What a card or a message is made of, with round corners. Its pictures go on the front and the back. */
export function block(w: number, h: number, r: number, d: number, color: string) {
  const s = new Shape(), x = w / 2, y = h / 2;
  s.moveTo(-x + r, -y).lineTo(x - r, -y).absarc(x - r, -y + r, r, -Math.PI / 2, 0, false).lineTo(x, y - r).absarc(x - r, y - r, r, 0, Math.PI / 2, false)
    .lineTo(-x + r, y).absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false).lineTo(-x, -y + r).absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false);
  const g = new ExtrudeGeometry(s, { depth: d, curveSegments: 10, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelOffset: -0.012, bevelSegments: 2 });
  g.translate(0, 0, -d / 2);
  return new Mesh(g, new MeshStandardMaterial({ color, metalness: 0.85, roughness: 0.3, envMapIntensity: 1.4 }));
}

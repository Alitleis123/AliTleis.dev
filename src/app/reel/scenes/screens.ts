import { BoxGeometry, Color, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, ShaderMaterial, Vector2, Vector4, VideoTexture, type Texture } from "three";

const VERT = "varying vec2 v; varying vec3 vW; void main(){ v = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }";

/** A big outdoor screen. Up close you can see the lamps it is made of. `cell` picks one picture out of a sheet. */
export function wall(tex: Texture, w: number, h: number, cell: [number, number, number, number] = [0, 0, 1, 1], lamps = 420) {
  const g = new Group();
  const face = new Mesh(new PlaneGeometry(w, h), new ShaderMaterial({
    uniforms: { uTex: { value: tex }, uCell: { value: new Vector4(...cell) }, uGain: { value: 1.15 }, uN: { value: new Vector2(lamps, Math.round((lamps * h) / w)) }, uVideo: { value: tex instanceof VideoTexture ? 1 : 0 } },
    vertexShader: VERT,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTex; uniform vec4 uCell; uniform float uGain, uVideo; uniform vec2 uN; varying vec2 v; varying vec3 vW;
      void main(){
        vec2 g = v * uN; float px = max(fwidth(g.x), fwidth(g.y));
        float near = smoothstep(.55, .12, px);
        vec2 q = mix(v, (floor(g) + .5) / uN, near);
        vec3 c = texture2D(uTex, uCell.xy + q * uCell.zw).rgb;
        if (uVideo > .5) c = pow(c, vec3(2.2));
        vec2 d = fract(g) - .5;
        c *= mix(1., smoothstep(.5, .2, length(d)) * 1.9, near);
        gl_FragColor = vec4(c * uGain, 1.);
      }`,
  }));
  const back = new Mesh(new BoxGeometry(w + 0.09, h + 0.09, 0.16), new MeshStandardMaterial({ color: "#0b0b0c", metalness: 0.8, roughness: 0.35 }));
  back.position.z = -0.085;
  g.add(face, back);
  return Object.assign(g, { face });
}

/** The models store their screens top down, and pictures here load bottom up. */
export function upright(m: Mesh) {
  const uv = m.geometry.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
  uv.needsUpdate = true;
  return m;
}

/** A lit picture with nothing around it. */
export const sheet = (tex: Texture, gain = 1) => new MeshBasicMaterial({ map: tex, color: new Color().setScalar(gain), fog: false });

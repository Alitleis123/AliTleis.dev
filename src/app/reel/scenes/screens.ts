import type { Mesh } from "three";

/** The models store their screens top down, and pictures here load bottom up. */
export function upright(m: Mesh) {
  const uv = m.geometry.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
  uv.needsUpdate = true;
  return m;
}

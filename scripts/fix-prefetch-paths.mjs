import { copyFileSync, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

// Next 16.4.5 flattens forward slashes only. On Windows the router asks for
// __next.galaxy.__PAGE__.txt but the export writes __next.galaxy\__PAGE__.txt.
if (process.platform === "win32") {
  for (const path of readdirSync("out", { recursive: true })) {
    const start = path.indexOf("__next.");
    if (start < 0 || !path.endsWith(".txt")) continue;
    const flat = path.slice(0, start) + path.slice(start).replaceAll("\\", ".");
    const target = join("out", flat);
    if (flat !== path && !existsSync(target)) copyFileSync(join("out", path), target);
  }
}

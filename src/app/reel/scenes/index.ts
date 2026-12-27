import type { Kit, Scene } from "../kit";
import { who } from "./who";
import { dive } from "./dive";
import { crowd } from "./crowd";
import { monitor } from "./monitor";
import { approve } from "./approve";
import { city } from "./city";

/** In the order they play. */
export const SCENES: ((kit: Kit) => Scene)[] = [who, dive, crowd, monitor, approve, city];

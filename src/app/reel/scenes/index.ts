import type { Kit, Scene } from "../kit";
import { who } from "./who";
import { edits } from "./edits";
import { upflow } from "./upflow";
import { monitor } from "./monitor";
import { summary } from "./summary";
import { approve } from "./approve";
import { city } from "./city";
import { jobs } from "./jobs";

/** In the order they play. */
export const SCENES: ((kit: Kit) => Scene)[] = [who, edits, upflow, monitor, summary, approve, city, jobs];

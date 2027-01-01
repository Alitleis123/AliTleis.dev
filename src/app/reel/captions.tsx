import type { ReactNode } from "react";
import { LuGithub, LuPlay } from "react-icons/lu";
import { featuredProjects, followerLabel, socials } from "../data";
import { CHAPTERS } from "./cuts";

const at = (id: string) => featuredProjects.find((p) => p.id === id)!;
const upflow = at("upflow2x"), monitor = at("eternal-monitor"), clawtrate = at("clawtrate");

const Out = ({ href, children }: { href: string; children: ReactNode }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
const Code = ({ href }: { href: string }) => <Out href={href}><LuGithub aria-hidden /> GitHub</Out>;

/** A line of a caption and the beat it comes in on. */
export type Line = [number, string];
export type Caption = { id: string; from: number; to: number; title: string; lines: Line[]; body: ReactNode; links?: ReactNode; still: string };

/** Asks the page to open the whole edit. */
export const EDIT_EVENT = "night:edit";

const span = (id: string) => { const c = CHAPTERS.find((x) => x.id === id)!; return { from: c.from, to: c.to }; };

/** What the words say in each part of the reel. The lines come in one at a time while it plays, and the body is there when it stops. */
export const captions: Caption[] = [
  {
    id: "who", ...span("who"), still: "who", title: "I'm Ali",
    lines: [
      [1.6, "I study computer science and sociology at Northeastern, and I co-founded Sideband, where five of us build video tools."],
      [5.2, "Everything in this reel is something I made or helped make."],
    ],
    body: "I study computer science and sociology at Northeastern, and I co-founded Sideband, where five of us build video tools. Everything in this reel is something I made or helped make.",
    links: <Out href="https://sideband.studio">sideband.studio</Out>,
  },
  {
    id: "edits", ...span("edits"), still: "edits", title: "My edits",
    lines: [
      [9.8, `I'm Lightt on TikTok, where ${followerLabel} people follow what I cut.`],
      [13.4, "On top is the footage I start with. The water shows what I turn it into."],
      [19.2, "The glow, the lettering and the double exposures are what I add."],
      [26.4, "This is the finished edit. It's from Attack on Titan and has 2.2M views."],
    ],
    body: `I'm Lightt on TikTok, where ${followerLabel} people follow what I cut. Each shot starts as plain footage. The glow, the lettering and the double exposures are what I add. This one is from Attack on Titan and has 2.2M views.`,
    links: <><button type="button" onClick={() => window.dispatchEvent(new Event(EDIT_EVENT))}><LuPlay aria-hidden /> Watch the whole edit</button><Out href={socials.tiktok}>TikTok</Out></>,
  },
  {
    id: "upflow2x", ...span("upflow2x"), still: "upflow2x", title: "Upflow2x",
    lines: [
      [34.8, "Anime holds each drawing for two or three frames, so slow motion stutters."],
      [36.8, "My DaVinci Resolve plugin draws the missing ones and upscales everything 2x. It drew 18 of the 24 frames here."],
      [41.6, "The 2x upscale clears blocky compression and keeps thin lines crisp. This is one real frame, before and after."],
    ],
    body: "Anime holds each drawing for two or three frames, so slow motion stutters. My DaVinci Resolve plugin draws the missing ones and upscales everything 2x. It drew 18 of the 24 frames here. The upscale clears blocky compression and keeps thin lines crisp.",
    links: <><Out href={upflow.demo!}>upflow2x.com</Out><Code href={upflow.repo!} /></>,
  },
  {
    id: "eternalmonitor", ...span("eternalmonitor"), still: "eternalmonitor", title: "EternalMonitor",
    lines: [
      [47.3, "It turns an iPad into a second screen for a Windows PC."],
      [50.4, "I co-founded it and own the display driver setup and AMD encoding."],
      [53.9, "It has 10,000+ installs, and 1,000+ people use it every week."],
    ],
    body: "It turns an iPad into a second screen for a Windows PC. I co-founded it and own the display driver setup and AMD encoding. It has 10,000+ installs, and 1,000+ people use it every week.",
    links: <><Out href={monitor.demo!}>eternalmonitor.dev</Out><Code href={monitor.repo!} /></>,
  },
  {
    id: "clawtrate", ...span("clawtrate"), still: "clawtrate", title: "Clawtrate",
    lines: [
      [57.8, "A free, open-source app for running your own team of AI bots. Give each one a job and see what it brings back."],
      [62, "You choose what they have to ask about first. I co-own it and build the Windows version."],
    ],
    body: "A free, open-source app for running your own team of AI bots. Give each one a job, see what it brings back, and choose what it has to ask about first. I co-own it and build the Windows version, including packaging and updates.",
    links: <><Out href={clawtrate.demo!}>clawtrate.dev</Out><Code href={clawtrate.repo!} /></>,
  },
  {
    id: "lincoln-lab", ...span("lincoln-lab"), still: "lincoln-lab", title: "MIT Lincoln Laboratory",
    lines: [
      [73.4, "Every window that lights up is an engineer using the AI search I built there."],
      [80.2, "I took it from proposal to production."],
      [85.3, "Each wave is one search. This is the old wait."],
      [89.2, "This is the new one, 70% shorter, and it uses 40% fewer tokens."],
    ],
    body: "4,500 windows, one for each engineer using the AI search I built there. I took it from proposal to production, cut query latency by 70% and used 40% fewer tokens.",
  },
];

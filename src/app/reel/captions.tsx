import type { ReactNode } from "react";
import { LuGithub, LuPlay } from "react-icons/lu";
import { featuredProjects, followerLabel, socials } from "../data";
import { beat, CHAPTERS } from "./cuts";

const at = (id: string) => featuredProjects.find((p) => p.id === id)!;
const upflow = at("upflow2x"), monitor = at("eternal-monitor"), summary = at("eternal-summary"), clawtrate = at("clawtrate");

const Out = ({ href, children }: { href: string; children: ReactNode }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
const Code = ({ href }: { href: string }) => <Out href={href}><LuGithub aria-hidden /> GitHub</Out>;

export type Caption = { id: string; from: number; to: number; title: string; short: string; body: ReactNode; links?: ReactNode; still: string };

/** Asks the page to open the whole edit. */
export const EDIT_EVENT = "night:edit";

const span = (id: string) => { const c = CHAPTERS.find((x) => x.id === id)!; return { from: c.from, to: c.to }; };
const job = (k: number) => ({ from: beat(k), to: beat(k + 4) });

/** What the words say while each part of the reel is on. The short line is for while it plays, and the rest is there when it stops. */
export const captions: Caption[] = [
  {
    id: "who", ...span("who"), still: "who", title: "I edit anime and I build software",
    short: "I'm Ali. I study computer science and sociology at Northeastern.",
    body: "I'm Ali. I study computer science and sociology at Northeastern, and everything in this reel is something I made or helped make.",
  },
  {
    id: "edits", ...span("edits"), still: "edits", title: "My edits",
    short: "I'm Lightt on TikTok, and this is one of my anime edits.",
    body: `I'm Lightt on TikTok, where ${followerLabel} people follow what I cut. This one is from Attack on Titan and has 2.2M views.`,
    links: <><button type="button" onClick={() => window.dispatchEvent(new Event(EDIT_EVENT))}><LuPlay aria-hidden /> Watch the whole edit</button><Out href={socials.tiktok}>TikTok</Out></>,
  },
  {
    id: "upflow2x", ...span("upflow2x"), still: "upflow2x", title: "Upflow2x",
    short: "My DaVinci Resolve plugin draws the frames anime leaves out.",
    body: "Anime holds each drawing for two or three frames, so slow motion stutters. My DaVinci Resolve plugin draws the missing ones and upscales everything 2x. It drew the ones you see being filled in here. One 4K render went from 93 seconds to 33.",
    links: <><Out href={upflow.demo!}>upflow2x.com</Out><Code href={upflow.repo!} /></>,
  },
  {
    id: "eternalmonitor", ...span("eternalmonitor"), still: "eternalmonitor", title: "EternalMonitor",
    short: "It turns an iPad into a second screen for a Windows PC.",
    body: "It turns an iPad into a second screen for a Windows PC. I co-founded it and own the display driver setup and AMD encoding. It has 10,000+ installs, and 1,000+ people use it every week.",
    links: <><Out href={monitor.demo!}>eternalmonitor.dev</Out><Code href={monitor.repo!} /></>,
  },
  {
    id: "eternal-summary", ...span("eternal-summary"), still: "eternal-summary", title: "Eternal Summary",
    short: "A Chrome extension that sums up a page and shows its sources.",
    body: "A Chrome extension that sums up the page you're on and answers questions about it. Each answer links to the passage it came from.",
    links: <><Out href={summary.store!}>Chrome Web Store</Out><Code href={summary.repo!} /></>,
  },
  {
    id: "clawtrate", ...span("clawtrate"), still: "clawtrate", title: "Clawtrate",
    short: "A desktop app for giving tasks to AI agents and approving what they do.",
    body: "A desktop app for handing tasks to AI agents and approving what they ask to do. I co-own it and run the Windows client, from packaging to updates.",
    links: <><Out href={clawtrate.demo!}>clawtrate.dev</Out><Code href={clawtrate.repo!} /></>,
  },
  {
    id: "lincoln-lab", ...span("lincoln-lab"), still: "lincoln-lab", title: "MIT Lincoln Laboratory",
    short: "I built the AI search their engineers use, from proposal to production.",
    body: "4,500 windows, one for each engineer who can use the AI search I built there. I took it from proposal to production, cut query latency by 70% and used 40% fewer tokens.",
  },
  {
    id: "experience", ...job(81), still: "experience", title: "Sideband",
    short: "Five of us build video tools here.",
    body: "Co-founder and full-stack engineer since January 2026. Five of us build video tools here.",
    links: <Out href="https://sideband.studio">sideband.studio</Out>,
  },
  {
    id: "top-choice", ...job(85), still: "top-choice", title: "Top Choice Realty",
    short: "I built the agent dashboard, summer 2025.",
    body: "Frontend intern, summer 2025. I built the agent dashboard and cut reconciliation time by 30%.",
  },
  {
    id: "defalco", ...job(89), still: "defalco", title: "Robert DeFalco Realty",
    short: "I scripted the setup of 20+ office computers, summer 2023.",
    body: "Technician intern, summer 2023. I scripted the setup of 20+ office computers.",
  },
  {
    id: "northeastern", ...job(93), still: "northeastern", title: "Northeastern University",
    short: "Class of 2028, and in the Video Editing Club.",
    body: "Computer science and sociology, class of 2028. I'm in the Video Editing Club.",
  },
];

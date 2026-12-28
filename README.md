# alitleis.dev

Ali Tleis's portfolio. A Next.js site statically exported to GitHub Pages, with a small Vercel backend in `ask/`.

**Live:** [alitleis.dev](https://alitleis.dev)

## Pages

- `/` is the portfolio as a 75-second reel. It opens on Ali's fogged window in Boston, where moving the pointer wipes the glass. "Play the reel" runs a real-time 3D edit cut to the beat of the song, with a chapter each for Ali, the edits, Upflow2x, EternalMonitor, Clawtrate and Lincoln Lab. Scrolling moves through the same reel by hand, and the timeline along the bottom jumps to a chapter or scrubs when dragged. Without WebGL or JavaScript, or with reduced motion on, each chapter is a still picture with the same words.
- `/galaxy/` is the recruiter view, one scrolling page with Intro, Experience and education, Projects, Skills, Video editing, Resume and Contact. Its command palette searches the site and holds the Ask panel.
- `/studio/` sends old links to the matching chapter, so `/studio/?c=projects` opens the projects.
- `/mediapool/` is the owner's way into Media Pool, his own app, where the log of visits and Ask questions is read. It sends a browser that can reach the app on to it, shows anyone else a lock, and asks search engines not to index it.

## Stack

- **Next.js 16** (App Router, `output: "export"`)
- **React 19** + **TypeScript**
- **Tailwind CSS 4**
- **Framer Motion** for scroll and stagger animations
- **three.js** for the reel and plain WebGL 2 for the fogged window
- **Geist** Sans / Mono and Instrument Serif Italic
- **react-icons** for stack and social glyphs

## Local development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Build

```bash
npm run build   # static export to ./out
```

The build checks that `public/studio/resume-page.webp` was drawn from the current `public/resume/resume.pdf`. A mismatch fails the build in CI and only warns locally. Redraw it with `python scripts/render-resume-preview.py`.

## Structure

```
src/app/
  data.ts                  # all site content: timeline, projects, stack, about
  tiktokStats.ts           # TikTok counts, rewritten by a weekly workflow
  layout.tsx               # metadata (OG/Twitter), fonts, SiteShell
  page.tsx                 # the home page at /
  night/                   # the window, handwriting, sound, timeline and layout
  reel/                    # the 3D reel: cuts.ts holds the timing, scenes/ one file per chapter
  galaxy/                  # the recruiter view
  studio/                  # sends old suite links to the reel, and holds the old suite
  mediapool/               # the lock in front of Media Pool
  ask-context.txt/         # plain-text profile the Ask backend reads
  opengraph-image.png      # 1200x630 share card (+ .alt.txt for alt text)
  sitemap.ts / robots.ts   # generated as static files on export
  globals.css              # design tokens, keyframes, studio and door styles
  components/
    SiteShell.tsx          # nav, footer and command palette for the recruiter view
    sections/              # the recruiter view's sections
    projectCovers/         # hand-built SVG covers per project
  lib/                     # shared hooks and helpers
ask/                       # Vercel functions for Ask and visits
scripts/                   # image, search index, resume preview and TikTok helpers
public/
  resume/resume.pdf        # linked from both views
  reel/ night/ choose/ projects/ timeline/ portrait/ offclock/ studio/
```

### Editing content

Edit the experience entries, projects, skills and social links in `src/app/data.ts`. For a featured project in the recruiter view, add its short description in `components/sections/Projects.tsx`. The words in the reel are in `reel/captions.tsx`, and its chapters and beats are in `reel/cuts.ts`.

`isCurrentEntry` checks each role's start and end months against the build month in `NEXT_PUBLIC_NOW_SORTKEY`. Leave `endKey` out for an ongoing role.

The share card is a static `opengraph-image.png` rather than a generated route. GitHub Pages sets `Content-Type` from the file extension, so an extensionless `/opengraph-image` route gets served as `application/octet-stream` and scrapers like LinkedIn reject it.

## Deployment

Pushing to `main` triggers `.github/workflows/pages.yml`, which builds the
static export and publishes `./out` to GitHub Pages. The custom domain is set
via `public/CNAME`. The same workflow rebuilds at 07:00 UTC on the 1st of each
month, so current roles and the copyright year stay up to date.

`.github/workflows/tiktok-stats.yml` refreshes `src/app/tiktokStats.ts` every
Monday and commits it when the numbers change.

`ask/` deploys on its own with the Vercel CLI. Merging to `main` does not
deploy it. See `ask/README.md`.
